// Haushalt: Startliste, eigener Kalender, neue Aufgabe, Abhaken, Putztag, Entfernen, Neuladen, 320 px
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.setFixedTime(new Date('2026-12-29T23:20:00+01:00')); await serve(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  const open = async () => { await p.click('[data-a=cals]'); await p.click('[data-a=haus]'); await p.waitForSelector('#hht'); };
  const days = (t, a, z) => p.evaluate(([t, a, z]) => occ(pd(a), pd(z)).filter(o => o.ev && o.ev.d.hh && o.ev.d.ck.some(x => x.t === t)).map(o => dk(o.s)), [t, a, z]);
  await open(); await p.screenshot({ path: SHOT + '/hh-start.png' });
  await p.click('[data-a=hhall]');
  ok(await p.evaluate(() => { const c = hhCal(); return c.name === 'Haushalt' && c.kind === 'cal' && Object.values(S.ev).length === 6 && Object.values(S.ev).every(e => e.cal === c.id); }), 'sechs Serien, alle im Kalender Haushalt');
  ok((await days('Handtücher wechseln', '2026-12-29', '2027-01-09')).join() === '2026-12-30,2027-01-02,2027-01-05,2027-01-08', 'alle 3 Tage');
  ok((await days('Bad putzen', '2026-12-29', '2027-01-20')).join() === '2027-01-02,2027-01-09,2027-01-16', 'jede Woche samstags');
  ok((await days('Bettwäsche wechseln', '2026-12-29', '2027-02-01')).join() === '2027-01-09,2027-01-23', 'alle 2 Wochen');
  ok((await days('Kühlschrank ausputzen', '2026-12-29', '2027-03-20')).join() === '2027-01-16,2027-02-13,2027-03-13', 'jeden Monat');
  ok((await days('Zahnbürstenaufsatz wechseln', '2026-12-29', '2027-06-01')).join() === '2027-01-30,2027-05-01', 'alle 3 Monate');
  ok((await days('Rauchmelder testen', '2026-12-29', '2028-12-01')).join() === '2027-02-27,2028-02-26', 'jedes Jahr');
  await p.fill('#hht', 'Pflanzen düngen'); await p.selectOption('#hhu', 'm'); ok(await p.inputValue('#hht') === 'Pflanzen düngen', 'Text bleibt beim Umstellen');
  await p.click('[data-a=hhadd]');
  ok((await days('Pflanzen düngen', '2026-12-29', '2027-02-01')).join() === '2027-01-16' && await p.evaluate(() => Object.keys(S.ev).length) === 6, 'neue Aufgabe kommt zum vorhandenen Rhythmus');
  await p.fill('#hht', 'pflanzen düngen'); await p.click('[data-a=hhadd]'); ok((await p.textContent('#sh')).includes('steht schon'), 'keine Doppelten');
  await p.fill('#hht', 'Fenster putzen'); await p.selectOption('#hhn', '2'); await p.press('#hht', 'Enter');
  ok((await days('Fenster putzen', '2026-12-29', '2027-06-01')).join() === '2027-01-02,2027-03-06,2027-05-08', 'eigener Abstand: alle 2 Monate');
  await p.waitForTimeout(200); await p.screenshot({ path: SHOT + '/hh-list.png' }); await p.evaluate(() => { $('#sh').scrollTop = 520; }); await p.screenshot({ path: SHOT + '/hh-list2.png' });
  // abhaken
  await p.click('.shh [data-a=shx]'); await p.evaluate(() => H.dayv('2027-01-02')); await p.evaluate(() => { U.v = 'm'; render(); H.day('2027-01-02'); });
  await p.click('.dsh .li >> text=Bad putzen'); await p.waitForSelector('[data-a=ckt]');
  ok(!(await p.textContent('#sh')).includes('Wetter'), 'kein Wetter am Haushalt'); await p.screenshot({ path: SHOT + '/hh-ev.png' });
  await p.locator('[data-a=ckt]').nth(0).click(); ok(await p.locator('.ck.on').count() === 1 && (await p.textContent('#app')).includes('Bad putzen'), 'einzeln abhaken');
  for (const i of [1, 2]) await p.locator('[data-a=ckt]').nth(i).click();
  ok(await p.evaluate(() => { const f = k => dayOcc(k).find(o => o.t.startsWith('Bad putzen')).done; return f('2027-01-02') === true && f('2027-01-09') === false; }), 'erledigt nur an diesem Tag');
  await p.click('.shh [data-a=shx]'); await p.screenshot({ path: SHOT + '/hh-month.png' });
  // Putztag Sonntag, dann Montag
  await open(); await p.click('[data-a=hhday][data-v="6"]');
  ok((await days('Bettwäsche wechseln', '2026-12-29', '2027-02-01')).join() === '2027-01-10,2027-01-24' && (await days('Bad putzen', '2026-12-29', '2027-01-11')).join() === '2027-01-03,2027-01-10', 'Putztag Sonntag');
  await p.click('[data-a=hhday][data-v="0"]');
  ok((await days('Bad putzen', '2026-12-20', '2027-01-20')).join() === '2027-01-04,2027-01-11,2027-01-18', 'Putztag Montag, nichts in der Vergangenheit');
  // entfernen
  await p.click('[aria-label="Rauchmelder testen entfernen"]'); ok((await days('Rauchmelder testen', '2026-12-29', '2028-12-01')).length === 0, 'letzte Aufgabe entfernt die Serie');
  await p.click('[aria-label="Bad putzen entfernen"]'); ok(await p.evaluate(() => Object.values(S.ev).some(e => e.d.t === 'Staubsaugen und wischen + 1')), 'Titel zieht nach');
  await p.waitForTimeout(400); await p.reload(); await p.waitForSelector('.mg'); ok(await p.evaluate(() => hhEvs().length === 6 && hhDay() === 0), 'nach Neuladen noch da');
  await p.setViewportSize({ width: 320, height: 640 }); await open(); ok(await p.evaluate(() => $('#sh').scrollWidth <= $('#sh').clientWidth + 1), '320 px ohne Querscrollen');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  console.log(fails ? fails + ' Fehler' : 'alles ok'); await b.close(); process.exit(fails ? 1 : 0);
})();
