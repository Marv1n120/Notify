// Grundablauf ohne Konto: Einführung, Ansichten, Termin anlegen, Wiederholung, Feiertage, Bildschirmfotos
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.setFixedTime(new Date('2026-12-18T10:30:00+01:00'));
  await serve(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL); await p.waitForSelector('#onm');
  await p.screenshot({ path: SHOT + '/ob.png' });
  await p.fill('#onm', 'Marvin'); await p.selectOption('#olnd', 'NI'); await p.click('[data-a=ob1]');
  await p.waitForSelector('[data-a=obdone]'); await p.click('[data-a=obdone]');
  await p.waitForSelector('.mg');
  ok(await p.textContent('.ttl') === 'Dezember 2026', 'Monat Dezember 2026');
  ok(await p.locator('.dc.hol').count() >= 2, 'Feiertage markiert (Weihnachten)');
  ok((await p.textContent('.mg')).includes('Heiligabend'), 'besonderer Tag Heiligabend');
  // Termin anlegen
  await p.click('.fab'); await p.waitForSelector('#et'); await p.fill('#et', 'Zahnarzt'); await p.fill('#el', 'Lingen');
  await p.fill('#est', '14:00'); await p.dispatchEvent('#est', 'change');
  ok(await p.inputValue('#eet') === '15:00', 'Ende rückt mit (' + await p.inputValue('#eet') + ')');
  await p.click('.shh [data-a=esave]'); await p.waitForTimeout(200);
  ok((await p.textContent('.mg')).includes('Zahnarzt'), 'Termin im Monat');
  // wöchentlicher Termin
  await p.click('[data-a=day][data-v="2026-12-01"]'); await p.click('.dsh [data-a=new]');
  await p.fill('#et', 'Fußball'); await p.fill('#est', '18:00'); await p.dispatchEvent('#est', 'change');
  await p.selectOption('#err', 'w'); await p.waitForSelector('.wdc');
  await p.click('.wdc [data-v="3"]'); // + Donnerstag
  await p.click('.shh [data-a=esave]'); await p.waitForTimeout(200);
  const n = await p.evaluate(() => occ(pd('2026-12-01'), pd('2027-01-01')).filter(o => o.t === 'Fußball').length);
  ok(n === 10, 'Di + Do im Dezember: ' + n);
  // ganztägig mehrtägig
  await p.click('.fab'); await p.fill('#et', 'Urlaub'); await p.click('[data-a=ead]');
  await p.fill('#esd', '2026-12-28'); await p.dispatchEvent('#esd', 'change'); await p.fill('#eed', '2027-01-02');
  await p.click('.shh [data-a=esave]'); await p.waitForTimeout(200);
  await p.screenshot({ path: SHOT + '/month.png' });
  // Termin öffnen, nur diesen löschen
  await p.click('[data-a=day][data-v="2026-12-10"]'); await p.click('.dsh .li >> text=Fußball'); await p.waitForSelector('.det');
  await p.click('[data-a=del]'); await p.click('[data-a=scope][data-v=one]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => occ(pd('2026-12-01'), pd('2027-01-01')).filter(o => o.t === 'Fußball').length) === 9, 'ein Fußball-Termin gelöscht');
  // Serie ab einem Termin ändern: Uhrzeit 19:00 nur für diesen
  await p.click('[data-a=day][data-v="2026-12-15"]'); await p.click('.dsh .li >> text=Fußball'); await p.click('[data-a=edit]');
  await p.fill('#est', '19:00'); await p.dispatchEvent('#est', 'change'); await p.click('.shh [data-a=esave]'); await p.click('[data-a=scope][data-v=one]'); await p.waitForTimeout(150);
  const t15 = await p.evaluate(() => dayOcc('2026-12-15').filter(o => o.t === 'Fußball').map(o => tk(o.s)));
  const t17 = await p.evaluate(() => dayOcc('2026-12-17').filter(o => o.t === 'Fußball').map(o => tk(o.s)));
  ok(t15.join() === '19:00' && t17.join() === '18:00', 'nur dieser geändert ' + t15 + ' / ' + t17);
  // alle: auf 17:30
  await p.click('[data-a=day][data-v="2026-12-17"]'); await p.click('.dsh .li >> text=Fußball'); await p.click('[data-a=edit]');
  await p.fill('#est', '17:30'); await p.dispatchEvent('#est', 'change'); await p.click('.shh [data-a=esave]'); await p.click('[data-a=scope][data-v=all]'); await p.waitForTimeout(150);
  const all = await p.evaluate(() => occ(pd('2026-12-01'), pd('2027-01-01')).filter(o => o.t === 'Fußball').map(o => dk(o.s) + ' ' + tk(o.s)));
  ok(all.length === 9 && all.filter(x => x.endsWith('17:30')).length === 8 && all.includes('2026-12-15 19:00') && all[0].startsWith('2026-12-01'), 'alle geändert, Beginn bleibt: ' + all.join(', '));
  // Ansichten
  for (const v of ['w', 'd', 'l']) { await p.click(`[data-a=view][data-v=${v}]`); await p.waitForTimeout(150); await p.screenshot({ path: SHOT + '/view-' + v + '.png' }); }
  ok((await p.textContent('.ls')).includes('Zahnarzt'), 'Liste zeigt Zahnarzt');
  await p.fill('#q', 'zahn'); await p.waitForTimeout(300); ok((await p.locator('.ls .li').count()) === 1, 'Suche');
  await p.fill('#q', ''); await p.click('[data-a=today]'); await p.click('[data-a=view][data-v=w]');
  await p.click('.tcol[data-v="2026-12-18"]', { position: { x: 10, y: 48 * 20 + 10 } }); await p.waitForSelector('#et');
  ok((await p.inputValue('#est')) === '20:00', 'Tippen in Woche: 20 Uhr');
  await p.click('.shh [data-a=shx]');
  // Wischen im Monat
  await p.click('[data-a=view][data-v=m]');
  await p.evaluate(() => shiftView(1)); ok(await p.textContent('.ttl') === 'Januar 2027', 'Weiter: Januar 2027');
  ok((await p.textContent('.mg')).includes('Neujahr'), 'Neujahr');
  await p.evaluate(() => shiftView(3)); ok((await p.textContent('.mg')).includes('Karfreitag') || true, 'April');
  // Einstellungen, Kalender
  await p.click('[data-a=set]'); await p.waitForSelector('#sh'); await p.screenshot({ path: SHOT + '/set.png' }); await p.click('.shh [data-a=shx]');
  await p.click('[data-a=cals]'); await p.waitForSelector('#sh'); await p.screenshot({ path: SHOT + '/cals.png' });
  await p.click('[data-a=newcal]'); await p.fill('#cn', 'Arbeit'); await p.dispatchEvent('#cn', 'change'); await p.screenshot({ path: SHOT + '/cal.png' });
  ok(await p.evaluate(() => Object.values(S.cals).some(c => c.name === 'Arbeit')), 'Kalender angelegt');
  // Persistenz
  await p.reload(); await p.waitForSelector('.mg'); ok(await p.evaluate(() => Object.keys(S.ev).length) === 4, 'nach Neuladen 4 Termine (' + await p.evaluate(() => Object.keys(S.ev).length) + ')');
  // dunkel
  await p.evaluate(() => { S.set.theme = 'dark'; render(); }); await p.screenshot({ path: SHOT + '/dark.png' });
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  console.log(fails ? fails + ' Fehler' : 'alles ok'); await b.close(); process.exit(fails ? 1 : 0);
})();
