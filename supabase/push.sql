-- Lune: Mitteilungen aufs Handy (Web-Push), auch wenn die App geschlossen ist.
-- Nach setup.sql ausführen. Darf mehrfach ausgeführt werden.
-- Ablauf: Die App plant ihre Erinnerungen (kal_alerts), jede Minute ruft pg_cron die Funktion "push" auf,
-- die fällige Erinnerungen an alle Geräte des Kontos schickt (kal_push).

-- Geräte, die Mitteilungen bekommen (ein Eintrag je Gerät)
create table if not exists public.kal_push (
  endpoint text primary key,
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_ok timestamptz
);
create index if not exists kal_push_user on public.kal_push (user_id);
-- Geplante Mitteilungen (Erinnerungen, neue Termine in gemeinsamen Kalendern, Test)
create table if not exists public.kal_alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  kind text not null default 'rem',
  at timestamptz not null,
  title text not null default '',
  body text not null default '',
  url text not null default '',
  src uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (user_id, key)
);
create index if not exists kal_alerts_due on public.kal_alerts (at) where sent_at is null;
-- Schlüssel für Web-Push (VAPID), legt die Funktion "push" beim ersten Lauf selbst an
create table if not exists public.kal_vapid (
  id int primary key default 1 check (id = 1),
  pub text not null,
  priv jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.kal_push enable row level security;
alter table public.kal_alerts enable row level security;
alter table public.kal_vapid enable row level security;
-- Lesen nur die eigenen Einträge; schreiben nur über die Funktionen unten
drop policy if exists kal_push_sel on public.kal_push;
create policy kal_push_sel on public.kal_push for select using (user_id = auth.uid());
drop policy if exists kal_alerts_sel on public.kal_alerts;
create policy kal_alerts_sel on public.kal_alerts for select using (user_id = auth.uid());
-- kal_vapid: keine Regel = für Nutzer unsichtbar

-- Gerät anmelden (ein Gerät gehört immer dem zuletzt angemeldeten Konto)
create or replace function public.kal_push_sub(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'bad'; end if;
  if (select count(*) from public.kal_push where user_id = uid and endpoint <> p_endpoint) >= 10 then
    delete from public.kal_push where endpoint = (select endpoint from public.kal_push where user_id = uid order by created_at limit 1);
  end if;
  insert into public.kal_push (endpoint, user_id, p256dh, auth) values (p_endpoint, uid, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end $$;
create or replace function public.kal_push_unsub(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.kal_push where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- Erinnerungen des Kontos ersetzen: p_items = [{k, at, t, b, u}]; was nicht mehr in der Liste steht und noch nicht gesendet ist, fällt weg
create or replace function public.kal_alerts_put(p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'login'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 600 then raise exception 'bad'; end if;
  delete from public.kal_alerts a where a.user_id = uid and a.kind = 'rem' and a.sent_at is null
    and not exists (select 1 from jsonb_array_elements(p_items) x where x->>'k' = a.key);
  insert into public.kal_alerts (user_id, key, kind, at, title, body, url)
  select uid, left(x->>'k', 200), 'rem', (x->>'at')::timestamptz, left(coalesce(x->>'t', ''), 120), left(coalesce(x->>'b', ''), 200), left(coalesce(x->>'u', ''), 60)
  from jsonb_array_elements(p_items) x
  where x->>'k' is not null and (x->>'at')::timestamptz between now() - interval '1 hour' and now() + interval '60 days'
  on conflict (user_id, key) do update set at = excluded.at, title = excluded.title, body = excluded.body, url = excluded.url
    where public.kal_alerts.sent_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Jemand hat in einem gemeinsamen Kalender etwas eingetragen: die anderen Mitglieder bekommen eine Mitteilung
-- (außer sie haben es in ihren Einstellungen ausgeschaltet: set.pnew = 0)
create or replace function public.kal_notify(p_cal text, p_title text, p_body text, p_url text default '') returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null or not public.kal_is_member(p_cal) then raise exception 'nomember'; end if;
  if (select count(*) from public.kal_alerts where src = uid and kind = 'new' and created_at > now() - interval '1 hour') >= 60 then return 0; end if;
  insert into public.kal_alerts (user_id, key, kind, at, title, body, url, src)
  select m.user_id, 'new:' || gen_random_uuid(), 'new', now(), left(coalesce(p_title, ''), 120), left(coalesce(p_body, ''), 200), left(coalesce(p_url, ''), 60), uid
  from public.kal_members m
  left join public.kal_prefs p on p.user_id = m.user_id
  where m.cal_id = p_cal and m.user_id <> uid and coalesce(p.data->'set'->>'pnew', '1') <> '0';
  get diagnostics n = row_count;
  return n;
end $$;

-- Test-Mitteilung an die eigenen Geräte (kommt mit dem nächsten Lauf, spätestens nach einer Minute)
create or replace function public.kal_push_test() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'login'; end if;
  insert into public.kal_alerts (user_id, key, kind, at, title, body)
  values (uid, 'test:' || gen_random_uuid(), 'test', now(), 'Lune', 'Mitteilungen funktionieren.');
end $$;

-- Öffentlicher Schlüssel für die App (null, solange die Funktion "push" noch nie gelaufen ist)
create or replace function public.kal_vapid_pub() returns text
language sql stable security definer set search_path = public as $$ select pub from public.kal_vapid where id = 1 $$;

-- Nur für die Funktion "push" (service_role): Schlüssel, fällige Mitteilungen holen und als gesendet markieren
create or replace function public.kal_vapid_get() returns jsonb
language sql stable security definer set search_path = public as $$ select jsonb_build_object('pub', pub, 'priv', priv) from public.kal_vapid where id = 1 $$;
create or replace function public.kal_vapid_set(p_pub text, p_priv jsonb) returns jsonb
language sql security definer set search_path = public as $$
  insert into public.kal_vapid (id, pub, priv) values (1, p_pub, p_priv) on conflict (id) do nothing;
  select jsonb_build_object('pub', pub, 'priv', priv) from public.kal_vapid where id = 1;
$$;
create or replace function public.kal_push_take() returns table (alert bigint, user_id uuid, title text, body text, url text, kind text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  delete from public.kal_alerts where coalesce(sent_at, at) < now() - interval '3 days';
  return query
  with due as (
    update public.kal_alerts a set sent_at = now()
    where a.id in (select id from public.kal_alerts where sent_at is null and at <= now() order by at limit 300 for update skip locked)
    returning a.id, a.user_id, a.title, a.body, a.url, a.kind, a.at
  )
  select d.id, d.user_id, d.title, d.body, d.url, d.kind, p.endpoint, p.p256dh, p.auth
  from due d join public.kal_push p on p.user_id = d.user_id
  where d.at > now() - interval '2 hours'; -- sehr alte nicht mehr nachschicken
end $$;
create or replace function public.kal_push_done(p_ok text[], p_gone text[]) returns void
language sql security definer set search_path = public as $$
  update public.kal_push set last_ok = now() where endpoint = any(p_ok);
  delete from public.kal_push where endpoint = any(p_gone);
$$;

-- Rechte: Nutzer dürfen nur die App-Funktionen, die Funktion "push" (service_role) den Rest
revoke all on public.kal_push, public.kal_alerts, public.kal_vapid from anon, authenticated;
grant select on public.kal_push, public.kal_alerts to authenticated;
grant all on public.kal_push, public.kal_alerts, public.kal_vapid to service_role;
revoke execute on function public.kal_push_sub(text, text, text), public.kal_push_unsub(text), public.kal_alerts_put(jsonb), public.kal_notify(text, text, text, text), public.kal_push_test(), public.kal_vapid_pub(), public.kal_vapid_get(), public.kal_vapid_set(text, jsonb), public.kal_push_take(), public.kal_push_done(text[], text[]) from public, anon;
grant execute on function public.kal_push_sub(text, text, text), public.kal_push_unsub(text), public.kal_alerts_put(jsonb), public.kal_notify(text, text, text, text), public.kal_push_test(), public.kal_vapid_pub() to authenticated;
revoke execute on function public.kal_vapid_get(), public.kal_vapid_set(text, jsonb), public.kal_push_take(), public.kal_push_done(text[], text[]) from authenticated;
grant execute on function public.kal_vapid_get(), public.kal_vapid_set(text, jsonb), public.kal_push_take(), public.kal_push_done(text[], text[]) to service_role;

-- Jede Minute die Funktion "push" aufrufen (pg_cron + pg_net, beide bei Supabase dabei)
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.unschedule(jobid) from cron.job where jobname = 'kal-push';
select cron.schedule('kal-push', '* * * * *', $job$
  select net.http_post(
    url := 'https://oguqbnggfoddmdeeyiym.supabase.co/functions/v1/push',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$job$);
