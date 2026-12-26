// Funktion "timetree" (TimeTree nachgebaut) und Übernahme in der App
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { handle, toIcs } = await import('../supabase/functions/timetree/index.ts');
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv.js');
let f = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) f++; };
const B = Date.UTC;
// TimeTree nachbauen
const EV = { 1: [
  { uuid: 'e1', title: 'Kino', start_at: B(2027, 1, 11, 19, 0), end_at: B(2027, 1, 11, 21, 30), start_timezone: 'Europe/Berlin', end_timezone: 'Europe/Berlin', all_day: false, location: 'Lingen', note: 'mit Lisa, Tom', alerts: [30, 60], category: 1, type: 0 },
  { uuid: 'e2', title: 'Urlaub', start_at: B(2027, 7, 1), end_at: B(2027, 7, 10), start_timezone: 'UTC', end_timezone: 'UTC', all_day: true, category: 1, type: 0 },
], 2: [
  { uuid: 'e3', title: 'Sport', start_at: B(2027, 0, 4, 17, 0), end_at: B(2027, 0, 4, 18, 30), start_timezone: 'Europe/Berlin', end_timezone: 'Europe/Berlin', all_day: false, recurrences: ['RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20270331T225959Z', 'EXDATE:20270107T170000Z'], category: 1, type: 0 },
  { uuid: 'e4', title: 'Einkaufszettel', start_at: B(2027, 0, 1), end_at: B(2027, 0, 1), all_day: true, category: 2, type: 0 },
  { uuid: 'e5', title: 'Lisa', start_at: B(1998, 4, 3), end_at: B(1998, 4, 3), start_timezone: 'UTC', all_day: true, category: 1, type: 1, recurrences: ['RRULE:FREQ=YEARLY'] },
] };
let calls = [];
globalThis.fetch = async (url, o = {}) => {
  const u = new globalThis.URL(url); calls.push((o.method || 'GET') + ' ' + u.pathname + u.search);
  if (u.host !== 'timetreeapp.com') throw new Error('falscher Host ' + u.host);
  if (u.pathname === '/api/v1/auth/email/signin') { const b = JSON.parse(o.body); if (b.password !== 'tt-pass') return new Response(JSON.stringify({ error: { code: -702 } }), { status: 401 }); return new Response('{}', { status: 200, headers: { 'set-cookie': '_session_id=S123; path=/; HttpOnly' } }); }
  if (u.pathname === '/api/v1/auth/signout') return new Response('{}');
  if (o.headers?.Cookie !== '_session_id=S123') return new Response('{}', { status: 401 });
  if (u.pathname === '/api/v1/calendars') return new Response(JSON.stringify({ calendars: [{ id: 1, name: 'Wir zwei' }, { id: 2, name: 'Marvin' }, { id: 3, name: 'Alt', deactivated_at: 1 }] }));
  const m = /calendar\/(\d+)\/events\/sync/.exec(u.pathname);
  if (m) { const all = EV[m[1]] || [], since = +(u.searchParams.get('since') || 0); const part = all.slice(since, since + 1); return new Response(JSON.stringify({ events: part, chunk: since + 1 < all.length, since: since + 1 })); }
  return new Response('{}', { status: 404 });
};
const call = async b => (await handle(new Request('http://x/', { method: 'POST', body: JSON.stringify(b) }))).json();
const bad = await call({ email: 'm@x.de', password: 'falsch' });
ok(bad.err === 'auth', 'falsches Passwort → auth');
ok((await call({ email: '', password: '' })).err === 'bad', 'leer → bad');
calls = []; const good = await call({ email: 'm@x.de', password: 'tt-pass' });
ok(good.cals && good.cals.length === 2 && good.cals[0].name === 'Wir zwei' && good.cals[0].n === 2 && good.cals[1].n === 2, 'Kalender ohne deaktivierte, Notiz weg, Seiten zusammengesetzt');
ok(calls.filter(c => /events\/sync/.test(c)).length === 5, 'Seiten (chunk) alle geholt');
await new Promise(r => setTimeout(r, 10)); ok(calls.some(c => /signout/.test(c)), 'danach abgemeldet');
const ics = good.cals[0].ics; ok(ics.includes('DTSTART:20270211T200000') && ics.includes('DTEND;VALUE=DATE:20270811') && ics.includes('TRIGGER:-PT30M') && ics.includes('mit Lisa\\, Tom'), 'ICS: Ortszeit, Ende exklusiv, Erinnerung, Komma');
ok(!JSON.stringify(good).includes('tt-pass'), 'Passwort nicht in der Antwort');
// App
DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' };
DB.tt = async b => b.password === 'tt-pass' ? good : { err: 'auth' };
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(URL);
await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]');
await p.fill('#em', 'm@x.de'); await p.fill('#pw', 'geheim123'); await p.click('[data-a=login]'); await p.waitForFunction(() => CL.uid && CL.last); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
await p.click('[data-a=set]'); await p.click('[data-a=ttopen]'); await p.waitForSelector('#tte');
await p.fill('#tte', 'm@x.de'); await p.fill('#ttp', 'falsch'); await p.click('[data-a=ttgo]');
await p.waitForSelector('#sh .err'); ok((await p.textContent('#sh .err')).includes('stimmt nicht'), 'App: falsches Passwort erklärt');
ok(DB.ttAuth.startsWith('Bearer '), 'App schickt Anmeldung von Lune mit');
await p.fill('#ttp', 'tt-pass'); await p.press('#ttp', 'Enter'); await p.waitForSelector('[data-tti]');
ok(await p.$$eval('[data-tti]', s => s.length) === 2, 'zwei Kalender zur Auswahl');
ok(await p.$eval('[data-tti="0"]', s => s.value) !== '' && await p.$eval('[data-tti="1"]', s => s.value) !== '', 'Ziel vorgewählt (Standard bzw. gleicher Name)');
await p.click('[data-a=ttok]'); await p.waitForSelector('.toast');
ok((await p.textContent('.toast')).includes('4 Termine aus TimeTree'), 'Toast 4 übernommen');
const ev = await p.evaluate(() => Object.values(S.ev).map(e => e.d));
const k = ev.find(d => d.t === 'Kino'), u = ev.find(d => d.t === 'Urlaub'), s = ev.find(d => d.t === 'Sport'), l = ev.find(d => d.bd);
ok(k && k.s === '2027-02-11T20:00' && k.e === '2027-02-11T22:30' && k.al === 30 && k.loc === 'Lingen', 'Kino richtig');
ok(u && u.ad && u.s === '2027-08-01' && u.e === '2027-08-10', 'Urlaub ganztägig 1. bis 10.');
ok(s && s.s === '2027-01-04T18:00' && s.rr.f === 'w' && s.rr.wd.join() === '0,3' && s.ex.join() === '2027-01-07', 'Sport Serie mit Ausnahme');
ok(l && l.t === 'Lisa' && l.rr.f === 'y' && l.s === '1998-05-03', 'Geburtstag als Geburtstag');
ok(await p.evaluate(() => occ(new Date(2027, 4, 1), new Date(2027, 4, 31)).some(o => /Geburtstag Lisa/.test(o.t))), 'Geburtstag erscheint jährlich');
await p.click('[data-a=set]'); await p.click('[data-a=ttopen]'); await p.fill('#tte', 'm@x.de'); await p.fill('#ttp', 'tt-pass'); await p.click('[data-a=ttgo]'); await p.waitForSelector('[data-tti]'); await p.click('[data-a=ttok]');
await p.waitForFunction(() => /4 waren schon da/.test((document.querySelector('.toast') || {}).textContent || ''));
ok(await p.evaluate(() => Object.values(S.ev).filter(e => !e.del).length) === 4, 'zweimal: keine Doppelten');
DB.tt = null; await p.click('[data-a=set]'); await p.click('[data-a=ttopen]'); await p.fill('#tte', 'm@x.de'); await p.fill('#ttp', 'x'); await p.click('[data-a=ttgo]'); await p.waitForSelector('#sh .err');
ok((await p.textContent('#sh .err')).includes('noch nicht eingerichtet'), 'ohne Funktion: Hinweis');
ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
await br.close(); console.log(f ? f + ' Fehler' : 'alles ok'); process.exit(f ? 1 : 0);
