// Kosten am Termin: Eingabe, Sprache, Frage nach dem Termin, Weitergabe an Livre (fixum_records)
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.install({ time: new Date('2027-03-10T10:00:00+01:00') });
  await ctx.addInitScript(() => { window.__noOnb = 1; });
  await serve(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  // Sprache
  const SP = [
    ['Morgen um 15 Uhr Friseur, kostet 30 Euro', 'Friseur', 30],
    ['Am Samstag Schwimmbad, voraussichtlich 12,50 €', 'Schwimmbad', 12.5],
    ['Freitag Geschenk für Lisa kaufen für 40 Euro', null, 40],
    ['morgen um 18 Uhr Essen mit Tom. Kostet ungefähr dreißig Euro', 'Essen mit Tom', 30],
    ['übermorgen Kino um 20 Uhr, Kosten 25 Euro', 'Kino', 25],
    ['morgen um 9 Zahnarzt', 'Zahnarzt', undefined],
    ['morgen um 10 Uhr Friseur für 1.200 Euro', 'Friseur', 1200],
    ['Friseur kostet 30,- Euro', 'Friseur', 30],
    ['Konzert am 5. März, die Tickets kosten 89 Euro', 'Konzert', 89],
    ['Tisch für 4 Personen am Freitag um 19 Uhr reservieren', 'Tisch für 4 Personen reservieren', undefined],
  ];
  for (const [said, t, a] of SP) {
    const got = await p.evaluate(x => spParse(x, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(i => [i.d.t, i.d.cost]), said);
    ok(got.length === 1 && (t === null || got[0][0] === t) && got[0][1] == a && (a == null || got[0][1] === a) && !/euro|€|kost/i.test(got[0][0]), `„${said}“ → ${JSON.stringify(got)}`);
  }
  // Anmelden, damit an Livre weitergegeben wird
  await p.evaluate(async () => { await sb.auth.signUp({ email: 'm@x.de', password: 'geheim123' }); });
  await p.evaluate(async () => { await sb.auth.signInWithPassword({ email: 'm@x.de', password: 'geheim123' }); });
  await p.waitForFunction(() => CL.uid && CL.last, null, { timeout: 8000 });
  // Termin von Hand mit Kosten
  await p.click('[data-a=new]'); await p.waitForSelector('#et'); await p.fill('#et', 'Friseur');
  await p.fill('#esd', '2027-03-10'); await p.fill('#eed', '2027-03-10'); await p.fill('#est', '11:00'); await p.fill('#eet', '12:00');
  ok(await p.locator('#eco').count() === 1, 'Feld „Voraussichtliche Kosten“ im Termin');
  await p.fill('#eco', '30'); await p.click('.shh [data-a=esave]'); await p.waitForTimeout(300);
  const id = await p.evaluate(() => Object.values(S.ev).find(e => e.d.t === 'Friseur').id);
  ok(await p.evaluate(i => S.set.cost[i] === 30 && !('cost' in S.ev[i].d), id), 'Betrag privat gespeichert, nicht im Termin');
  await p.evaluate(() => cSync()); await p.waitForTimeout(2500);
  const row = k => DB.T.fixum_records.find(r => r.k === k);
  ok(row('e/ev:' + id) && row('e/ev:' + id).data.a === 30, 'Livre bekommt den geplanten Betrag');
  ok(!DB.T.kal_events.some(r => JSON.stringify(r.data).includes('"cost"')), 'Betrag nicht in den Termindaten der Cloud');
  { const pl = await p.evaluate(() => costPlan(new Date())); ok(pl.some(x => /Friseur: 30 € ausgegeben\?/.test(x.t) && x.at === new Date('2027-03-10T12:00:00+01:00').toISOString()), 'Mitteilung zum Terminende geplant ' + JSON.stringify(pl)); }
  // Detail vor dem Termin
  await p.evaluate(i => { const e = S.ev[i]; openSh({ t: 'ev', o: occ(pd(e.d.s), addD(pd(e.d.s), 1)).find(o => o.ev && o.ev.id === i) }); }, id);
  ok((await p.textContent('#sh')).includes('30 € voraussichtlich'), 'Detail: 30 € voraussichtlich');
  ok(!(await p.locator('[data-a=cyes]').count()), 'vor dem Ende keine Frage');
  await p.evaluate(() => { U.sh = null; render(); });
  ok(!(await p.locator('.cbar').count()), 'keine Leiste vor dem Ende');
  // nach dem Termin
  await ctx.clock.fastForward('02:10:00'); await p.evaluate(() => render()); await p.waitForTimeout(100);
  ok((await p.textContent('.cbar')).includes('Friseur') && (await p.textContent('.cbar')).includes('30 € ausgegeben?'), 'Leiste fragt nach dem Termin');
  await p.screenshot({ path: SHOT + '/kosten-leiste.png' });
    await p.click('.cbar .tx'); await p.waitForSelector('[data-a=cyes]');
  await p.waitForTimeout(400); await p.screenshot({ path: SHOT + '/kosten-frage.png' });
  await p.click('#sh [data-a=coth]'); await p.waitForSelector('#cav'); await p.fill('#cav', '35,50'); await p.click('[data-a=cset]'); await p.waitForTimeout(200);
  const key = id + '@2027-03-10';
  ok(await p.evaluate(k => S.set.cpay[k] && S.set.cpay[k].a === 35.5 && S.set.cpay[k].ok === 1, key), 'anderer Betrag 35,50 gespeichert');
  ok((await p.textContent('#sh')).includes('35,50 € ausgegeben'), 'Detail zeigt 35,50 € ausgegeben');
  await p.waitForTimeout(2000);
  ok(row('e/' + key) && row('e/' + key).data.a === 35.5 && row('e/' + key).data.ok === 1, 'Livre bekommt die Antwort');
  await p.click('[data-a=cundo]'); await p.click('#sh [data-a=cno]'); await p.waitForTimeout(1800);
  ok(row('e/' + key).data.a === 0 && row('e/' + key).data.ok === 0, 'Nein: Livre rechnet mit 0');
  await p.evaluate(() => { U.sh = null; render(); }); ok(!(await p.locator('.cbar').count()), 'Leiste weg nach Antwort');
  // Termin löschen: Betrag weg, auch in Livre
  await p.evaluate(i => { evDel(S.ev[i]); }, id); await p.waitForTimeout(2000);
  ok(await p.evaluate(i => S.set.cost[i] === undefined, id) && row('e/ev:' + id).deleted, 'Löschen entfernt den Betrag, auch in Livre');
  // ohne Livre-Tabelle: still
  DB.noFixum = 1; await p.evaluate(() => { const e = { id: 'x1', cal: S.set.def, d: { t: 'Schwimmbad', ad: true, s: '2027-03-11', e: '2027-03-11', loc: '', note: '', cost: 8 }, del: 0 }; evSave(e); }); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => S.set.cost.x1 === 8), 'ohne Livre bleibt der Betrag in Lune');
  // Voice speichern übernimmt Kosten
  await p.evaluate(() => { U.vs = { t: '', items: spParse('Morgen um 15 Uhr Friseur, kostet 30 Euro', { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }) }; openSh({ t: 'voice' }); });
  ok((await p.textContent('#vlst')).includes('Kosten: 30 €'), 'Vorschau zeigt Kosten');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Friseur' && !e.del); return e && S.set.cost[e.id] === 30; }), 'Kosten aus der Sprache gespeichert');
  // Bearbeiten zeigt den Betrag, leeren entfernt ihn
  await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Friseur' && !e.del); openSh({ t: 'ev', o: occ(pd(e.d.s), addD(pd(e.d.s), 1)).find(o => o.ev && o.ev.id === e.id) }); });
  await p.click('#sh [data-a=edit]'); await p.waitForSelector('#eco');
  ok(await p.inputValue('#eco') === '30', 'Bearbeiten zeigt 30');
  await p.fill('#eco', ''); await p.click('.shh [data-a=esave]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Friseur' && !e.del); return S.set.cost[e.id] === undefined; }), 'leer = keine Kosten');
  ok(!errs.length, 'keine Fehler ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
