// Liste einfügen: "Alle 3 Tage: Geschirrtücher, …" → je Zeile ein regelmäßiger Termin mit Checkliste
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
const LISTE = `Alle 3 Tage: Geschirrtücher, Spüllappen, Handtücher
• Jede Woche: Bad putzen, staubsaugen und wischen, Spülschwamm
• Alle 2 Wochen: Bettwäsche, Staub wischen, Badematte
• Jeden Monat: 60-Grad-Wäsche, Kühlschrank, Wasserkocher und Duschkopf entkalken, Sporttasche und Trinkflasche
• Alle 3 Monate: Zahnbürstenaufsatz, Kissen und Bettdecke`;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.clock.setFixedTime(new Date('2026-12-29T10:00:00+01:00')); await ctx.addInitScript(() => { window.__noOnb = 1; let clip = ''; Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => clip, writeText: async t => { clip = t; } }, configurable: true }); });
  await serve(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  const got = await p.evaluate(t => spParse(t, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => [rrText(x.d.rr), x.lst, x.fx]), LISTE);
  ok(got.length === 5, '5 Zeilen erkannt ' + JSON.stringify(got));
  const E = [['Alle 3 Tage', 3, 0], ['Wöchentlich', 3, 1], ['Alle 2 Wochen', 3, 1], ['Monatlich', 4, 1], ['Alle 3 Monate', 2, 1]];
  E.forEach(([r, n, fx], i) => ok(got[i] && got[i][0].startsWith(r) && got[i][1].length === n && got[i][2] === fx, `Zeile ${i + 1}: ${r}, ${n} Sachen`));
  ok(JSON.stringify(got[3][1]) === JSON.stringify(['60-Grad-Wäsche', 'Kühlschrank', 'Wasserkocher und Duschkopf entkalken', 'Sporttasche und Trinkflasche']), '„und“ bleibt in einer Sache');
  { const g = await p.evaluate(() => spParse('Jede Woche: Bad putzen\nmorgen um 9 Zahnarzt', { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => [x.d.t, x.d.s])); ok(JSON.stringify(g) === JSON.stringify([['Bad putzen', '2026-12-29'], ['Zahnarzt', '2026-12-30T09:00']]), 'Liste und normaler Satz gemischt ' + JSON.stringify(g)); }
  ok((await p.evaluate(() => spParse('Einmal pro Woche: Pflanzen gießen', { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => rrText(x.d.rr))))[0].startsWith('Wöchentlich'), '„Einmal pro Woche:“');
  // Blatt: Liste aus der Zwischenablage
  await p.evaluate(t => navigator.clipboard.writeText(t), LISTE);
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx'); await p.click('[data-a=splst]'); await p.waitForTimeout(500);
  ok(await p.locator('.vc').count() === 5, '5 Einträge in der Vorschau');
  ok((await p.textContent('#vlst')).includes('Haushalt (neu)'), 'Ziel: Kalender Haushalt (neu)');
  ok(await p.locator('.vtop').count() === 1 && !(await p.locator('.vfx').count()), 'eine gemeinsame Frage statt fünf');
  await p.click('[data-a=spwka][data-v=we]'); await p.click('[data-a=spwda][data-v="5"]');
  const t = await p.textContent('#vlst');
  ok(t.includes('Alle 3 Tage') && t.includes('Wöchentlich') && t.includes('Alle 2 Wochen, samstags') && t.includes('Alle 4 Wochen, samstags') && t.includes('Alle 12 Wochen, samstags'), 'alle auf Samstag ' + t.replace(/\s+/g, ' '));
  ok((await p.textContent('[data-a=spsave]')).includes('Alle 5 eintragen'), 'Knopf: Alle 5');
  await p.screenshot({ path: SHOT + '/liste.png', fullPage: true });
  await p.click('[data-a=spsep][data-v="0"]'); ok((await p.textContent('[data-a=spsave]')).includes('Alle 7 eintragen'), 'Einzeln: 3 Termine statt 1');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(300);
  const ev = await p.evaluate(() => Object.values(S.ev).filter(e => !e.del).map(e => [e.d.t, e.d.s, rrText(e.d.rr), (e.d.ck || []).length]));
  const hh = await p.evaluate(() => Object.values(S.cals).filter(c => c.name === 'Haushalt').map(c => [c.id, c.kind, Object.values(S.ev).filter(e => e.cal === c.id).length]));
  ok(hh.length === 1 && hh[0][1] === 'cal' && hh[0][2] === 7, 'Kalender Haushalt angelegt, alle 7 darin ' + JSON.stringify(hh));
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx'); await p.fill('#vtx', 'Jede Woche: Müll rausbringen'); await p.waitForTimeout(400);
  ok(!(await p.textContent('#vlst')).includes('(neu)') && (await p.textContent('#vlst')).includes('Haushalt'), 'nächste Liste geht in den vorhandenen Haushalt');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.values(S.cals).filter(c => c.name === 'Haushalt').length === 1), 'kein zweiter Haushalt');
  ok(ev.length === 7, '7 Termine gespeichert ' + JSON.stringify(ev));
  ok(ev.some(e => e[0] === 'Handtücher' && e[2] === 'Alle 3 Tage' && e[3] === 0), 'einzeln: Handtücher alle 3 Tage');
  ok(ev.some(e => e[0].startsWith('Bad putzen') && e[1] === '2027-01-02' && e[2] === 'Wöchentlich' && e[3] === 3), 'Bad putzen ab Sa 2.1. wöchentlich, 3 zum Abhaken');
  // Abhaken im Termin
  await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t.startsWith('Bettwäsche')); openSh({ t: 'ev', o: occ(pd(e.d.s), addD(pd(e.d.s), 1)).find(o => o.ev && o.ev.id === e.id) }); });
  ok(await p.locator('[data-a=ckt]').count() === 3, 'Checkliste mit 3 Punkten im Termin');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
