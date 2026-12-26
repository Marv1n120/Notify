// Termine per Sprache: Text verstehen (viele Sätze) und Blatt "Sprechen" mit nachgebauter Spracherkennung
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
// [Satz, erwartete Termine: [Titel, Beginn, Ende, Ort]]
const CASES = [
  ['Lisa hat am 3. Mai Geburtstag', [['Lisa', '2027-05-03', '2027-05-03']]],
  ['Ben wird am 4. Juli 30', [['Ben', '2027-07-04']]],
  ['Geburtstag von Tom am 12. Juni', [['Tom', '2027-06-12']]],
  ['Jetzt 11. Februar um 20 Uhr gehe ich ins Kino in Lingen zum Beispiel', [['Kino Lingen', '2027-02-11T20:00', '2027-02-11T22:30', 'Lingen']]],
  ['Am 11. Februar um 20 Uhr gehe ich mit Lisa ins Kino in Lingen', [['Kino Lingen mit Lisa', '2027-02-11T20:00']]],
  ['morgen um 9 Zahnarzt und am Freitag um halb 8 Essen mit Lisa und Tom', [['Zahnarzt', '2026-12-26T09:00', '2026-12-26T10:00'], ['Essen mit Lisa und Tom', '2027-01-01T19:30']]],
  ['Hey Lune, trag ein: übermorgen Friseur um 15 Uhr. Danach Einkaufen', [['Friseur', '2026-12-27T15:00'], ['Einkaufen', '2026-12-27', '2026-12-27']]],
  ['nächste Woche Dienstag von 14 bis 16 Uhr Meeting', [['Meeting', '2026-12-29T14:00', '2026-12-29T16:00']]],
  ['Urlaub vom 3. bis 10. August in Italien', [['Urlaub Italien', '2027-08-03', '2027-08-10', 'Italien']]],
  ['Am Samstag Geburtstag von Oma', [['Oma', '2026-12-26', '2026-12-26']]],
  ['Ich fahre am 2.1. nach Hamburg', [['Fahrt nach Hamburg', '2027-01-02']]],
  ['heute abend um 8 Treffen mit Max, erinnere mich eine Stunde vorher', [['Treffen mit Max', '2026-12-25T20:00']]],
  ['am elften März um viertel nach drei Arzttermin beim Hausarzt', [['Arzttermin Hausarzt', '2027-03-11T15:15']]],
  ['morgen um 3 Kaffee', [['Kaffee', '2026-12-26T15:00']]],
  ['morgen früh um 7 Joggen', [['Joggen', '2026-12-26T07:00']]],
  ['am Montag den 12.1. um 10 Bewerbungsgespräch', [['Bewerbungsgespräch', '2027-01-12T10:00']]],
  ['in 2 Wochen Zahnarzt', [['Zahnarzt', '2027-01-08']]],
  ['nächsten Freitag um 19:30 Uhr Abendessen bei Mama', [['Abendessen bei Mama', '2027-01-01T19:30']]],
  ['Morgen gehe ich ins Kino mit Luca und ich glaub 20:15 Uhr Und ich schaue Dune drei', [['Kino: Dune 3 mit Luca', '2026-12-26T20:15', '2026-12-26T22:45']]],
  ['Samstag um 19 Uhr gucken wir uns mit Lisa Oppenheimer an', [['Oppenheimer mit Lisa', '2026-12-26T19:00']]],
  ['Freitag um 20 Uhr schauen wir das Spiel bei Jonas', [['Spiel bei Jonas', '2027-01-01T20:00']]],
  ['morgen um 10 Uhr sehe ich Oma', [['Oma', '2026-12-26T10:00']]],
  ['morgen um 18 Uhr Essen mit Tom, glaube ich', [['Essen mit Tom', '2026-12-26T18:00']]],
  ['übermorgen ähm so gegen 15 Uhr Zahnarzt oder so', [['Zahnarzt', '2026-12-27T15:00']]],
  ['Am 11.02. um 20:00 Uhr Kino', [['Kino', '2027-02-11T20:00']]],
  ['morgen um 20 Uhr ins Kino und um 23 Uhr in die Bar', [['Kino', '2026-12-26T20:00'], ['Bar', '2026-12-26T23:00', '2026-12-27T00:00']]],
  ['Kino um 20 Uhr 30 am Sonntag', [['Kino', '2026-12-27T20:30']]],
  ['am 3. Januar um acht Uhr abends Konzert in Münster mit Lisa, Tom und Ben', [['Konzert Münster mit Lisa, Tom und Ben', '2027-01-03T20:00', '2027-01-03T23:00', 'Münster']]],
  ['Freitag 18 bis 22 Uhr Arbeiten', [['Arbeit', '2027-01-01T18:00', '2027-01-01T22:00']]],
  ['Termin beim Zahnarzt am 14.1. um 8:15', [['Zahnarzt', '2027-01-14T08:15']]],
  ['Ich gehe am Wochenende mit dem Auto nach Berlin', [['Fahrt nach Berlin', '2026-12-26', '2026-12-26', 'Berlin']]],
  ['morgen Mittag Essen mit Mama', [['Essen mit Mama', '2026-12-26T12:00']]],
  ['Heute um 17 Uhr Physio für eine halbe Stunde', [['Physio', '2026-12-25T17:00', '2026-12-25T17:30']]],
  ['Mit Lisa morgen um 8 frühstücken', [['Frühstücken mit Lisa', '2026-12-26T08:00']]],
  ['Essen mit Lisa, erinnere mich einen Tag vorher, am 5.1. um 19 Uhr', [['Essen mit Lisa', '2027-01-05T19:00']]],
  ['Am 11. Februar um 20 Uhr Kino mit Lisa, und am 12. Februar um 10 Uhr Zahnarzt', [['Kino mit Lisa', '2027-02-11T20:00'], ['Zahnarzt', '2027-02-12T10:00']]],
  ['Silvester Party bei Jonas', [['Party bei Jonas', '2026-12-31']]],
  ['Weihnachtsfeier am 20. Dezember um 18 Uhr', [['Weihnachtsfeier', '2027-12-20T18:00']]]
];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.setFixedTime(new Date('2026-12-25T10:00:00+01:00'));
  // nachgebaute Spracherkennung: liefert den Text aus window.__say, wie iOS ohne "end"
  await ctx.addInitScript(() => {
    window.__noOnb = 1;
    const FakeSR = class { start() { window.__rec = this; setTimeout(() => { const t = window.__say || ''; const half = t.slice(0, Math.floor(t.length / 2)); this.onresult && this.onresult({ results: [[{ transcript: half }]] }); setTimeout(() => this.onresult && this.onresult({ results: [[{ transcript: t }]] }), 150); }, 100); } stop() { this.stopped = 1; } abort() {} };
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: FakeSR, configurable: true, writable: true });
    Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true, writable: true });
  });
  await serve(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  // Erkennung
  for (const [said, exp] of CASES) {
    const got = await p.evaluate(t => spParse(t, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => [x.d.t, x.d.s, x.d.e, x.d.loc]), said);
    const good = got.length === exp.length && exp.every((e, i) => e.every((v, j) => got[i][j] === v));
    ok(good, `„${said}“ → ${JSON.stringify(got)}`);
  }
  // Aufgaben → Checkliste mit Link
  const TASKS = [
    ['Morgen gehe ich ins Kino mit Luca und ich glaub 20:15 Uhr Und ich schaue Dune drei. Ich muss noch ein Ticket kaufen', 'Kino: Dune 3 mit Luca', ['Ticket kaufen'], /google\.com\/search\?q=Kino(%20|\+)+Dune(%20|\+)3(%20|\+)Tickets/],
    ['Am 11. Februar um 20 Uhr Kino in Lingen, ich muss noch Karten kaufen', 'Kino Lingen', ['Karten kaufen'], /Kino%20Lingen%20%20?Tickets|Kino%20Lingen/],
    ['Freitag um 19 Uhr Essen mit Lisa, wir müssen noch einen Tisch reservieren', 'Essen mit Lisa', ['Tisch reservieren'], /reservieren/],
    ['Lisa hat am 3. Mai Geburtstag, nicht vergessen Blumen besorgen', 'Lisa', ['Geschenk kaufen', 'Blumen besorgen'], null],
    ['am 2.1. fahre ich nach Hamburg und ich muss noch ein Zugticket buchen', 'Fahrt nach Hamburg', ['Zugticket buchen'], /bahn\.de/],
    ['morgen um 15 Uhr Grillen bei Jonas, ich muss vorher Fleisch kaufen und Bier mitbringen', 'Grillen bei Jonas', ['Fleisch kaufen', 'Bier mitbringen'], /Fleisch(%20|\+)kaufen/],
  ];
  for (const [said, t, ck, link] of TASKS) {
    const got = await p.evaluate(t => spParse(t, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => ({ t: x.d.t, ck: (x.d.ck || []).map(c => c.t), u: (x.d.ck || []).map(c => ckUrl(c.t, x.d)) })), said);
    const g = got[0] || {};
    ok(got.length === 1 && g.t === t && JSON.stringify(g.ck) === JSON.stringify(ck) && (!link || link.test(g.u[g.ck.length - 1] || g.u[0] || '')), `Aufgabe „${said}“ → ${JSON.stringify(got)}`);
  }
  // Termin mit Aufgabe eintragen: Checkliste im Termin, Link öffnet, Abhaken geht weiter
  await p.evaluate(() => { const it = spParse('Morgen um 20:15 Uhr Kino in Lingen, ich schaue Dune drei, ich muss noch ein Ticket kaufen', { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def })[0]; window.__ckurl = ckUrl(it.d.ck[0].t, it.d); const id = rid(); S.ev[id] = { id, cal: it.cal, d: it.d, ua: Date.now() }; save(); render(); window.__evid = id; });
  console.log('   Link:', await p.evaluate(() => window.__ckurl));
  await p.evaluate(() => { const e = S.ev[window.__evid]; openSh({ t: 'ev', o: occ(pd(e.d.s), addD(pd(e.d.s), 1)).find(o => o.ev && o.ev.id === e.id) }); });
  await p.waitForSelector('a.ckl');
  ok(await p.getAttribute('a.ckl', 'target') === '_blank' && (await p.textContent('a.ckl')).includes('Kaufen'), 'Link „Kaufen“ am Punkt');
  const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 3000 }).catch(() => null), p.click('a.ckl')]);
  ok(pop && /google\.com\/search/.test(await p.getAttribute('a.ckl', 'href')) && !(await p.evaluate(() => Object.keys(S.ev[window.__evid].d.ckd || {}).length)), 'Link öffnet die Suche, ohne abzuhaken'); if (pop) await pop.close();
  await p.click('[data-a=ckt]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.keys(S.ev[window.__evid].d.ckd || {}).length === 1) && !(await p.locator('a.ckl').count()), 'Abhaken geht, Link verschwindet');
  await p.screenshot({ path: SHOT + '/voice-ck.png' });
  await p.evaluate(() => { delete S.ev[window.__evid]; U.sh = null; save(); render(); });
  // Blatt: Mikrofon-Knopf, Sprache, Vorschau, Ändern, Eintragen
  await p.evaluate(() => { window.__say = 'Am 11. Februar um 20 Uhr gehe ich mit Lisa ins Kino in Lingen. Morgen um 9 Uhr Zahnarzt'; });
  await p.click('[data-a=spo]'); await p.waitForSelector('.vmic.on');
  await p.waitForFunction(() => U.vs && U.vs.items.length === 2);
  await p.waitForTimeout(2500); // 2 Sek. Pause = fertig
  ok(await p.evaluate(() => !U.vs.rec && window.__rec.stopped), 'Aufnahme endet nach Pause');
  ok(await p.locator('.vc').count() === 2, 'zwei Termine in der Vorschau');
  await p.screenshot({ path: SHOT + '/voice.png' });
  // zweiten Termin ändern: Titel
  await p.click('.vc >> nth=1 >> [data-a=sped].chip'); await p.waitForSelector('#et');
  await p.fill('#et', 'Zahnarzt Dr. Meyer'); await p.click('.shh [data-a=esave]'); await p.waitForSelector('.vmic');
  ok((await p.textContent('#vlst')).includes('Zahnarzt Dr. Meyer'), 'geänderter Titel in der Vorschau');
  // Abbrechen im Editor führt zurück
  await p.click('.vc >> nth=0 >> [data-a=sped].chip'); await p.waitForSelector('#et'); await p.click('.shh [data-a=shx]'); await p.waitForSelector('.vmic');
  ok(await p.locator('.vc').count() === 2, 'Abbrechen: zurück zur Vorschau');
  // entfernen und wieder hinzufügen über Text
  await p.click('.vc >> nth=1 >> [data-a=spdel]'); ok(await p.locator('.vc').count() === 1, 'entfernt');
  await p.fill('#vtx', 'Am 11. Februar um 20 Uhr gehe ich mit Lisa ins Kino in Lingen. Am Silvester Party bei Jonas'); await p.waitForTimeout(400);
  ok(await p.locator('.vc').count() === 2, 'Tippen erkennt mit');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(200);
  const evs = await p.evaluate(() => Object.values(S.ev).map(e => [e.d.t, e.d.s, e.d.loc]));
  ok(evs.some(e => e[0] === 'Kino Lingen mit Lisa' && e[1] === '2027-02-11T20:00' && e[2] === 'Lingen'), 'Kino eingetragen');
  ok(evs.some(e => e[0] === 'Party bei Jonas' && e[1] === '2026-12-31'), 'Party eingetragen');
  ok(await p.evaluate(() => !U.sh && U.sel === '2027-02-11'), 'springt zum ersten Termin');
  ok((await p.textContent('.toast')).includes('2 Termine eingetragen'), 'Meldung');
  // Abbrechen verwirft
  await p.evaluate(() => { window.__say = 'morgen um 10 Uhr Testtermin'; });
  await p.click('[data-a=spo]'); await p.waitForFunction(() => U.vs && U.vs.items.length === 1);
  await p.click('.shh [data-a=shx]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !Object.values(S.ev).some(e => e.d.t === 'Testtermin') && !U.vs), 'Abbrechen trägt nichts ein');
  // ohne Spracherkennung: Tastatur
  await p.evaluate(() => { window.webkitSpeechRecognition = undefined; });
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx'); await p.waitForTimeout(200);
  ok(await p.locator('.vmic').count() === 0 && await p.evaluate(() => document.activeElement.id === 'vtx'), 'ohne Erkennung: Textfeld mit Fokus');
  await p.click('.shh [data-a=shx]');
  // 320 px: kein Querscrollen im Blatt
  await p.setViewportSize({ width: 320, height: 640 });
  await p.click('[data-a=spo]'); await p.fill('#vtx', 'Am 3. Januar um acht Uhr abends Konzert in Münster mit Lisa, Tom und Ben, erinnere mich einen Tag vorher'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const s = $('#sh'); return s.scrollWidth <= s.clientWidth + 1; }), '320 px ohne Querscrollen');
  await p.screenshot({ path: SHOT + '/voice320.png' });
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
