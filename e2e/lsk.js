// Skincare-Updates aus Lumi: Termin mit Uhrzeit, Detail, Mitteilung, Schalter. node e2e/lsk.js
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' };
  const k = d => new Date(Date.now() + d * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  DB.T.lumi_records.push({ user_id: 'u-m', k: 'share', deleted: false, data: { v: 1, days: { [k(0)]: { t: 'kraft', n: 'Push' } }, sk: [{ at: k(3), t: '20:30' }, { at: 'kaputt' }] } });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(URL);
  await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.selectOption('#olnd', 'NI'); await p.click('[data-a=ob1]');
  await p.fill('#em', 'm@x.de'); await p.fill('#pw', 'geheim123'); await p.click('[data-a=login]');
  await p.waitForFunction(() => CL.uid && CL.last); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  await p.waitForFunction(() => EXT.lumi);
  const o = await p.evaluate(k => { const o = dayOcc(k).find(o => o.x === 'lsk'); return o && { t: o.t, ad: o.ad, h: tk(o.s), e: tk(o.en) }; }, k(3));
  ok(o && o.t === 'Skincare Routine Update' && o.ad === 0 && o.h === '20:30' && o.e === '20:40', 'Termin am richtigen Tag um 20:30 bis 20:40');
  ok(await p.evaluate(() => EXT.lumi.sk.length === 2) && await p.evaluate(() => occ(addD(new Date(), -2), addD(new Date(), 30)).filter(o => o.x === 'lsk').length === 1), 'ungültiger Eintrag ignoriert');
  ok(await p.evaluate(() => dayOcc(dk()).some(o => o.t === 'Training: Push')), 'Training weiter da');
  // Tagesansicht und Detail
  await p.evaluate(k => { U.v = 'd'; U.sel = k; U.cur = pd(k); render(); }, k(3));
  ok(/Skincare Routine Update/.test(await p.textContent('#app')), 'in der Tagesansicht sichtbar');
  await p.click('.ev[data-v^="lsk@"]');
  let t = await p.textContent('body');
  ok(/Haut-Routine in Lumi/.test(t) && /20:30 bis 20:40/.test(t) && /Skincare-Updates ausblenden/.test(t), 'Detail mit Erklärung und Uhrzeit');
  await p.screenshot({ path: process.env.SHOT || '/tmp/lsk.png' });
  // Mitteilung geplant
  const it = await p.evaluate(async () => { S.set.push = 1; const items = []; const orig = sb.rpc.bind(sb); sb.rpc = async (n, a) => { if (n === 'kal_alerts_put') { items.push(...a.p_items); return { data: 1, error: null }; } return orig(n, a); }; const on = navigator.onLine; await puPlan(1); sb.rpc = orig; if (!items.length) return 'leer ' + on + ' ' + !!sb + ' ' + CL.uid; return items.filter(i => /^lsk@/.test(i.k)); });
  ok(it.length === 1 && it[0].t === 'Skincare Routine Update' && new Date(it[0].at).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }) === '20:30' && /Lumi/.test(it[0].b), 'Mitteilung zur Uhrzeit geplant');
  // Ausblenden
  await p.click('[data-a="xoff"][data-v="lsk"]');
  ok(await p.evaluate(k => S.set.lsk === 0 && !dayOcc(k).some(o => o.x === 'lsk') && dayOcc(dk()).some(o => o.x === 'lumi'), k(3)), 'ausgeblendet, Training bleibt');
  await p.evaluate(() => { U.sh = null; openSh({ t: 'set' }); });
  ok(await p.locator('[data-a="sx"][data-v="lsk"]').count() >= 1, 'Schalter in Einstellungen');
  await p.click('[data-a="sx"][data-v="lsk"] >> nth=0');
  ok(await p.evaluate(k => S.set.lsk === 1 && dayOcc(k).some(o => o.x === 'lsk'), k(3)), 'wieder an');
  ok(!errs.length, 'keine JS-Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'Alles OK'); process.exit(fails ? 1 : 0);
})();
