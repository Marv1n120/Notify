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
  ok(await p.locator('.vtop').count() === 1 && !(await p.locator('.vfx').count()), 'eine gemeinsame Frage (Putztag)');
  await p.click('[data-a=spwka][data-v=we]'); await p.click('[data-a=spwda][data-v="6"]');
  let t = (await p.textContent('#vlst')).replace(/\s+/g, ' ');
  ok(t.includes('Alle 3 Tage, ab morgen') && t.includes('Jede Woche, sonntags') && t.includes('Alle 2 Wochen, sonntags') && t.includes('Jeden Monat, sonntags') && t.includes('Alle 3 Monate, sonntags'), 'Vorschau mit Putztag Sonntag ' + t);
  await p.screenshot({ path: SHOT + '/liste.png' });
  await p.click('[data-a=spsave]'); await p.waitForTimeout(300);
  const hh = await p.evaluate(() => { const c = hhCal(); return c && { n: c.name, k: c.kind, day: S.set.hday, ev: Object.values(S.ev).filter(e => e.cal === c.id && !e.del).map(e => [hhText(e.d.rr), e.d.ck.length, wdi(pd(e.d.s)), e.d.hh]) }; });
  ok(hh && hh.n === 'Haushalt' && hh.k === 'cal' && hh.day === 6, 'Kalender Haushalt angelegt, Putztag Sonntag ' + JSON.stringify(hh));
  ok(hh && hh.ev.length === 5 && JSON.stringify(hh.ev.map(x => x[1])) === '[3,3,3,4,2]' && hh.ev.every(x => x[3] === 1) && hh.ev.filter(x => x[0] !== 'Alle 3 Tage').every(x => x[2] === 6), 'je Abstand ein Termin mit Checkliste, alles am Sonntag');
  // nächste Liste: kommt in die vorhandenen Termine
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx'); await p.fill('#vtx', 'Jede Woche: Müll rausbringen, Bad putzen'); await p.waitForTimeout(400);
  ok(!(await p.textContent('#vlst')).includes('(neu)'), 'nächste Liste geht in den vorhandenen Haushalt');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.values(S.cals).filter(c => c.name === 'Haushalt').length === 1 && Object.values(S.ev).find(e => e.d.hh && e.d.rr.f === 'w' && e.d.rr.i === 1).d.ck.length === 4), 'kein zweiter Haushalt, Müll kommt dazu, Bad putzen nicht doppelt');
  // fester Wochentag: eigener Termin, bleibt beim Putztag-Wechsel
  await p.evaluate(() => H.haus()); await p.waitForSelector('#hhl'); await p.fill('#hhl', 'Montags: Müll rausbringen, Altpapier'); await p.click('[data-a=hhlok]'); await p.waitForTimeout(200);
  const mo = await p.evaluate(() => Object.values(S.ev).filter(e => e.d.hhd).map(e => [wdi(pd(e.d.s)), e.d.ck.length, e.d.rr.wd[0]]));
  ok(JSON.stringify(mo) === '[[0,2,0]]', 'Montags: eigener Termin am Montag ' + JSON.stringify(mo));
  await p.click('[data-a=hhday][data-v="5"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.hhd); const w = Object.values(S.ev).find(e => e.d.hh && !e.d.hhd && e.d.rr.f === 'w' && e.d.rr.i === 1); return wdi(pd(e.d.s)) === 0 && wdi(pd(w.d.s)) === 5; }), 'Putztag Samstag: Montag bleibt, Rest wandert');
  await p.evaluate(() => { U.sh = null; render(); });
  // im Blatt Haushalt: eigene Liste einfügen
  await p.evaluate(() => navigator.clipboard.writeText('Alle 6 Monate: Matratze drehen\nquatsch'));
  await p.evaluate(() => H.haus()); await p.waitForSelector('#hhl'); await p.click('[data-a=hhlp]'); await p.waitForTimeout(200);
  ok((await p.inputValue('#hhl')).includes('Matratze drehen'), 'Haushalt: Einfügen aus der Zwischenablage');
  await p.click('[data-a=hhlok]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.values(S.ev).some(e => e.d.hh && hhText(e.d.rr) === 'Alle 6 Monate' && e.d.ck[0].t === 'Matratze drehen')), 'Haushalt: Liste eingetragen');
  await p.fill('#hhl', 'nur Text'); await p.click('[data-a=hhlok]'); ok((await p.textContent('#sh')).includes('keine Zeile') && await p.evaluate(() => document.querySelector('#sh .err').compareDocumentPosition(document.querySelector('#hhl')) & Node.DOCUMENT_POSITION_PRECEDING), 'Haushalt: Hinweis ohne Erkennung, unter der Liste');
  await p.screenshot({ path: SHOT + '/liste-haus.png' });
  // Abhaken im Termin
  await p.evaluate(() => { U.sh = null; const e = Object.values(S.ev).find(e => e.d.hh && e.d.rr.i === 2); openSh({ t: 'ev', o: occ(pd(e.d.s), addD(pd(e.d.s), 1)).find(o => o.ev && o.ev.id === e.id) }); });
  ok(await p.locator('[data-a=ckt]').count() === 3, 'Checkliste mit 3 Punkten im Termin');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
