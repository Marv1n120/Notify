// Import einer .ics-Datei (Apple/Google/TimeTree-Export)
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
let f = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) f++; };
const ICS = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TimeTree//DE',
  'BEGIN:VEVENT', 'UID:a1', 'SUMMARY:Kino mit Lisa\\, Tom', 'DTSTART;TZID=Europe/Berlin:20270211T200000', 'DTEND;TZID=Europe/Berlin:20270211T223000', 'LOCATION:Lingen', 'DESCRIPTION:Zeile 1\\nZeile 2', 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'END:VALARM', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a2', 'SUMMARY:Urlaub', 'DTSTART;VALUE=DATE:20270801', 'DTEND;VALUE=DATE:20270811', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a3', 'SUMMARY:Sport', 'DTSTART:20270104T170000Z', 'DURATION:PT1H30M', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20270331T000000Z', 'EXDATE:20270107T170000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a4', 'SUMMARY:Abgesagt', 'STATUS:CANCELLED', 'DTSTART:20270105T100000', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a5', 'SUMMARY:Lange Zeile die umgebrochen', ' wurde', 'DTSTART;VALUE=DATE:20270301', 'RRULE:FREQ=YEARLY', 'END:VEVENT',
  'END:VCALENDAR'].join('\r\n');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(URL);
  await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obskip], [data-a=obdone]').catch(() => {}); await p.waitForSelector('.mg');
  await p.click('[data-a=set]'); await p.setInputFiles('#icsin', { name: 'timetree.ics', mimeType: 'text/calendar', buffer: Buffer.from(ICS) });
  await p.waitForSelector('.toast');
  ok((await p.textContent('.toast')).includes('4 Termine übernommen'), 'Toast: 4 übernommen (abgesagter fehlt)');
  const ev = await p.evaluate(() => Object.values(S.ev).map(e => e.d));
  const k = ev.find(d => d.t === 'Kino mit Lisa, Tom'), u = ev.find(d => d.t === 'Urlaub'), s = ev.find(d => d.t === 'Sport'), l = ev.find(d => /^Lange/.test(d.t));
  ok(k && k.s === '2027-02-11T20:00' && k.e === '2027-02-11T22:30' && k.loc === 'Lingen' && k.note === 'Zeile 1\nZeile 2' && k.al === 30, 'Kino: Zeit, Ort, Notiz, Erinnerung');
  ok(u && u.ad && u.s === '2027-08-01' && u.e === '2027-08-10', 'Urlaub ganztägig, Ende inklusive');
  ok(s && s.s === '2027-01-04T18:00' && s.e === '2027-01-04T19:30' && s.rr.f === 'w' && s.rr.wd.join() === '0,3' && s.rr.u === '2027-03-31' && s.ex.join() === '2027-01-07', 'Sport: UTC → Ortszeit, Mo/Do, bis, Ausnahme');
  ok(l && l.t === 'Lange Zeile die umgebrochenwurde' || l && l.t.startsWith('Lange Zeile die umgebrochen'), 'umgebrochene Zeile');
  ok(await p.evaluate(() => occ(new Date(2027, 0, 1), new Date(2027, 1, 1)).filter(o => o.t === 'Sport').length) === 7, 'Serie im Januar: 7 Vorkommen (ohne 7.1.)');
  await p.click('[data-a=set]'); await p.setInputFiles('#icsin', { name: 'timetree.ics', mimeType: 'text/calendar', buffer: Buffer.from(ICS) });
  await p.waitForFunction(() => /schon da/.test((document.querySelector('.toast') || {}).textContent || ''));
  ok(await p.evaluate(() => Object.keys(S.ev).length) === 4, 'zweiter Import: keine Doppelten');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(f ? f + ' Fehler' : 'alles ok'); process.exit(f ? 1 : 0);
})();
