-- Lune: Kalender. Läuft im selben Supabase-Projekt wie armoire und Lumi (ein Konto für alle Apps).
-- Alle Objekte heißen kal_…, armoire und Lumi bleiben unverändert. Darf mehrfach ausgeführt werden.

-- Kalender (persönlich oder gemeinsam)
create table if not exists public.kal_cals (
  id text primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default 'Kalender',
  color text not null default '#E5484D',
  kind text not null default 'own',
  updated_at timestamptz not null default now()
);
-- Wer gehört zu welchem Kalender (Name = wie die Person den anderen angezeigt wird)
create table if not exists public.kal_members (
  cal_id text not null references public.kal_cals(id) on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null default '',
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (cal_id, user_id)
);
-- Termine
create table if not exists public.kal_events (
  id text primary key,
  cal_id text not null references public.kal_cals(id) on delete cascade,
  data jsonb,
  deleted boolean not null default false,
  created_by uuid references auth.users on delete set null,
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists kal_events_upd on public.kal_events (updated_at);
create index if not exists kal_events_cal on public.kal_events (cal_id, updated_at);
-- Einladungscodes (nur über die Funktionen erreichbar)
create table if not exists public.kal_invites (
  code text primary key,
  cal_id text not null references public.kal_cals(id) on delete cascade,
  created_by uuid references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  uses int not null default 0
);
-- Einstellungen je Konto (Bundesland, Name, Ansicht …)
create table if not exists public.kal_prefs (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb,
  updated_at timestamptz not null default now()
);

-- Ist der angemeldete Nutzer Mitglied? (security definer, damit die Regeln sich nicht selbst abfragen)
create or replace function public.kal_is_member(p_cal text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kal_members where cal_id = p_cal and user_id = auth.uid());
$$;

-- Kalender: Besitzer bleibt Besitzer, Zeitstempel vom Server, Besitzer wird automatisch Mitglied
create or replace function public.kal_cals_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.owner := old.owner; new.kind := old.kind; else new.owner := coalesce(auth.uid(), new.owner); end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists kal_cals_touch on public.kal_cals;
create trigger kal_cals_touch before insert or update on public.kal_cals for each row execute function public.kal_cals_touch();

create or replace function public.kal_cals_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.kal_members (cal_id, user_id, role, name)
  values (new.id, new.owner, 'owner', coalesce((select data->>'name' from public.kal_prefs where user_id = new.owner), ''))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists kal_cals_owner on public.kal_cals;
create trigger kal_cals_owner after insert on public.kal_cals for each row execute function public.kal_cals_owner();

-- Termine: wer hat angelegt / geändert, Zeitstempel vom Server
create or replace function public.kal_events_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.created_by := old.created_by; else new.created_by := coalesce(auth.uid(), new.created_by); end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists kal_events_touch on public.kal_events;
create trigger kal_events_touch before insert or update on public.kal_events for each row execute function public.kal_events_touch();

alter table public.kal_cals enable row level security;
alter table public.kal_members enable row level security;
alter table public.kal_events enable row level security;
alter table public.kal_invites enable row level security;
alter table public.kal_prefs enable row level security;

drop policy if exists kal_cals_sel on public.kal_cals;
drop policy if exists kal_cals_ins on public.kal_cals;
drop policy if exists kal_cals_upd on public.kal_cals;
drop policy if exists kal_cals_del on public.kal_cals;
create policy kal_cals_sel on public.kal_cals for select to authenticated using (owner = auth.uid() or public.kal_is_member(id));
create policy kal_cals_ins on public.kal_cals for insert to authenticated with check (owner = auth.uid());
create policy kal_cals_upd on public.kal_cals for update to authenticated using (public.kal_is_member(id)) with check (public.kal_is_member(id));
create policy kal_cals_del on public.kal_cals for delete to authenticated using (owner = auth.uid());

drop policy if exists kal_mem_sel on public.kal_members;
drop policy if exists kal_mem_upd on public.kal_members;
drop policy if exists kal_mem_del on public.kal_members;
create policy kal_mem_sel on public.kal_members for select to authenticated using (public.kal_is_member(cal_id));
create policy kal_mem_upd on public.kal_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- austreten (eigene Zeile, nicht als Besitzer) oder als Besitzer jemanden entfernen
create policy kal_mem_del on public.kal_members for delete to authenticated using (
  (user_id = auth.uid() and role <> 'owner')
  or (user_id <> auth.uid() and exists (select 1 from public.kal_cals c where c.id = cal_id and c.owner = auth.uid())));

drop policy if exists kal_ev_sel on public.kal_events;
drop policy if exists kal_ev_ins on public.kal_events;
drop policy if exists kal_ev_upd on public.kal_events;
create policy kal_ev_sel on public.kal_events for select to authenticated using (public.kal_is_member(cal_id));
create policy kal_ev_ins on public.kal_events for insert to authenticated with check (public.kal_is_member(cal_id));
create policy kal_ev_upd on public.kal_events for update to authenticated using (public.kal_is_member(cal_id)) with check (public.kal_is_member(cal_id));

drop policy if exists kal_prefs_all on public.kal_prefs;
create policy kal_prefs_all on public.kal_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Einladen: Code für einen Kalender, in dem man Mitglied ist (7 Tage gültig, bis zu 10 Personen)
create or replace function public.kal_invite(p_cal text) returns text
language plpgsql security definer set search_path = public as $$
declare c text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if auth.uid() is null or not public.kal_is_member(p_cal) then raise exception 'nomember'; end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.kal_invites where code = c);
  end loop;
  delete from public.kal_invites where expires_at < now();
  insert into public.kal_invites (code, cal_id, created_by) values (c, p_cal, auth.uid());
  return c;
end $$;

-- Beitreten mit Code. Rückgabe: Kalender-id. Fehler: nocode, expired
create or replace function public.kal_join(p_code text, p_name text default '') returns text
language plpgsql security definer set search_path = public as $$
declare r public.kal_invites;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  select * into r from public.kal_invites where code = upper(trim(p_code));
  if not found then raise exception 'nocode'; end if;
  if r.expires_at < now() or r.uses >= 10 then raise exception 'expired'; end if;
  insert into public.kal_members (cal_id, user_id, name) values (r.cal_id, auth.uid(), left(coalesce(p_name, ''), 40))
  on conflict (cal_id, user_id) do nothing;
  update public.kal_invites set uses = uses + 1 where code = r.code;
  return r.cal_id;
end $$;

revoke all on public.kal_cals, public.kal_members, public.kal_events, public.kal_invites, public.kal_prefs from anon;
grant select, insert, update, delete on public.kal_cals to authenticated;
grant select, update, delete on public.kal_members to authenticated;
grant select, insert, update on public.kal_events to authenticated;
grant select, insert, update, delete on public.kal_prefs to authenticated;
revoke all on function public.kal_invite(text), public.kal_join(text, text), public.kal_is_member(text) from public, anon;
grant execute on function public.kal_invite(text), public.kal_join(text, text), public.kal_is_member(text) to authenticated;

-- ---------- Ergänzung 25.12.2026: Farbe je Person, Kommentare und Fotos an Terminen ----------
alter table public.kal_members add column if not exists color text not null default '';

create table if not exists public.kal_comments (
  id text primary key default gen_random_uuid()::text,
  ev_id text not null,
  cal_id text not null references public.kal_cals(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  body text not null default '',
  img text,
  created_at timestamptz not null default now(),
  constraint kal_comments_size check (length(body) <= 2000 and (img is null or (length(img) <= 400000 and img like 'data:image/%')))
);
create index if not exists kal_comments_ev on public.kal_comments (ev_id, created_at);

-- Absender, Name und Zeit setzt der Server
create or replace function public.kal_comments_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.name := coalesce((select name from public.kal_members where cal_id = new.cal_id and user_id = auth.uid()), '');
  new.created_at := now();
  return new;
end $$;
drop trigger if exists kal_comments_touch on public.kal_comments;
create trigger kal_comments_touch before insert on public.kal_comments for each row execute function public.kal_comments_touch();

-- Mitglieder dürfen an der eigenen Zeile nur Name und Farbe ändern (nicht Kalender, Person oder Rolle)
create or replace function public.kal_members_keep() returns trigger
language plpgsql as $$
begin
  new.cal_id := old.cal_id; new.user_id := old.user_id; new.role := old.role;
  new.color := left(coalesce(new.color, ''), 9); new.name := left(coalesce(new.name, ''), 60);
  return new;
end $$;
drop trigger if exists kal_members_keep on public.kal_members;
create trigger kal_members_keep before update on public.kal_members for each row execute function public.kal_members_keep();

alter table public.kal_comments enable row level security;
drop policy if exists kal_cm_sel on public.kal_comments;
drop policy if exists kal_cm_ins on public.kal_comments;
drop policy if exists kal_cm_del on public.kal_comments;
create policy kal_cm_sel on public.kal_comments for select to authenticated using (public.kal_is_member(cal_id));
create policy kal_cm_ins on public.kal_comments for insert to authenticated with check (public.kal_is_member(cal_id) and exists (select 1 from public.kal_events e where e.id = ev_id and e.cal_id = kal_comments.cal_id));
create policy kal_cm_del on public.kal_comments for delete to authenticated using (user_id = auth.uid());
revoke all on public.kal_comments from anon;
grant select, insert, delete on public.kal_comments to authenticated;
