// Lune: Termine aus TimeTree holen (einmalige Übernahme).
// TimeTree hat keine offizielle Schnittstelle und keinen Export. Diese Funktion meldet sich wie die
// TimeTree-Webseite mit E-Mail und Passwort an, liest die Kalender und Termine und gibt sie als .ics-Text zurück.
// Das Passwort wird nur für diese eine Anmeldung weitergereicht, nirgends gespeichert und nie protokolliert.
// Verify JWT AN: nur angemeldete Lune-Nutzer dürfen die Funktion aufrufen. Spricht nur mit timetreeapp.com.
const API = 'https://timetreeapp.com/api/v1';
const UA = 'web/2.1.0/en';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) });

// Zeitpunkt (ms) → Ortszeit in der Zeitzone des Termins, als iCal-Text ohne Zone (Lune rechnet in Ortszeit).
function local(ms: number, tz: string, dateOnly: boolean): string {
  let z = tz || 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: z }); } catch { z = 'UTC'; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const d = `${p.year}${p.month}${p.day}`;
  return dateOnly ? d : `${d}T${p.hour}${p.minute}00`;
}
const esc = (s: unknown) => String(s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const nextDay = (d: string) => { const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8) + 1)); return x.toISOString().slice(0, 10).replace(/-/g, ''); };

// deno-lint-ignore no-explicit-any
export function toIcs(events: any[]): { ics: string, n: number } {
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lune//TimeTree//DE'];
  let n = 0;
  for (const e of events || []) {
    if (!e || !e.uuid || e.start_at == null) continue;
    if (e.category === 2) continue; // Notiz ohne Termin
    if (e.deactivated_at) continue;
    const ad = !!e.all_day, bd = e.type === 1;
    const s = local(+e.start_at, e.start_timezone, ad);
    let en = local(+(e.end_at ?? e.start_at), e.end_timezone || e.start_timezone, ad);
    if (ad) en = nextDay(en); // iCal: Ende bei ganztägig exklusiv
    out.push('BEGIN:VEVENT', 'UID:tt-' + String(e.uuid).replace(/[^\w-]/g, ''), 'SUMMARY:' + esc(String(e.title || '').slice(0, 200)));
    out.push((ad ? 'DTSTART;VALUE=DATE:' : 'DTSTART:') + s, (ad ? 'DTEND;VALUE=DATE:' : 'DTEND:') + en);
    if (e.location) out.push('LOCATION:' + esc(String(e.location).slice(0, 300)));
    if (e.note) out.push('DESCRIPTION:' + esc(String(e.note).slice(0, 4000)));
    if (bd) out.push('X-LUNE-BD:1');
    for (const r of Array.isArray(e.recurrences) ? e.recurrences : []) {
      const l = String(r).replace(/[\r\n]/g, '');
      if (/^(RRULE|EXDATE)[:;]/i.test(l)) out.push(l);
    }
    if (bd && !(e.recurrences || []).some((r: string) => /^RRULE/i.test(String(r)))) out.push('RRULE:FREQ=YEARLY');
    const al = Array.isArray(e.alerts) && e.alerts.length ? Math.min(...e.alerts.map(Number).filter(x => isFinite(x))) : null;
    if (al != null && isFinite(al)) out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT' + Math.max(0, Math.round(al)) + 'M', 'END:VALARM');
    out.push('END:VEVENT'); n++;
  }
  out.push('END:VCALENDAR');
  return { ics: out.join('\r\n'), n };
}

async function tt(path: string, sid: string) {
  const r = await fetch(API + path, { headers: { 'Content-Type': 'application/json', 'X-Timetreea': UA, Cookie: '_session_id=' + sid } });
  if (!r.ok) throw new Error('get ' + r.status);
  return await r.json();
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ err: 'method' }, 405);
  let b: { email?: string, password?: string };
  try { b = await req.json(); } catch { return json({ err: 'bad' }, 400); }
  const email = String(b.email || '').trim(), password = String(b.password || '');
  if (!email || !password || email.length > 200 || password.length > 200) return json({ err: 'bad' }, 400);
  // Anmelden
  const r = await fetch(API + '/auth/email/signin', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Timetreea': UA }, body: JSON.stringify({ uid: email, password, uuid: crypto.randomUUID().replace(/-/g, '') }) });
  if (r.status !== 200) {
    let code = 0; try { const j = await r.json(); code = j && j.error && j.error.code; } catch { /* leer */ }
    return json({ err: code === -702 ? 'auth' : code === -495 ? 'rate' : 'login' });
  }
  const ck = (r.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() || [r.headers.get('set-cookie') || ''];
  const m = ck.map(c => /_session_id=([^;]+)/.exec(c)).find(Boolean);
  if (!m) return json({ err: 'login' });
  const sid = m[1];
  try {
    const cj = await tt('/calendars?since=0', sid);
    // deno-lint-ignore no-explicit-any
    const cals = (cj.calendars || []).filter((c: any) => c && c.id != null && !c.deactivated_at).slice(0, 20);
    const res = [];
    for (const c of cals) {
      // deno-lint-ignore no-explicit-any
      let ev: any[] = [], since = 0;
      for (let page = 0; page < 40; page++) {
        const j = await tt(`/calendar/${encodeURIComponent(c.id)}/events/sync` + (page ? '?since=' + since : ''), sid);
        ev = ev.concat(j.events || []);
        if (j.chunk !== true || ev.length > 20000) break;
        since = j.since;
      }
      const { ics, n } = toIcs(ev);
      res.push({ id: String(c.id), name: String(c.name || 'Kalender').slice(0, 60), n, ics });
    }
    return json({ cals: res });
  } catch (_e) {
    return json({ err: 'read' });
  } finally {
    fetch(API + '/auth/signout', { method: 'DELETE', headers: { 'X-Timetreea': UA, Cookie: '_session_id=' + sid } }).catch(() => {});
  }
}

if (globalThis.Deno && Deno.serve) Deno.serve(handle);
