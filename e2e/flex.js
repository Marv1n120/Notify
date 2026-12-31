// "alle 3 Wochen zum Friseur, kostet 30 Euro": Serie mit gleichem Abstand, Frage unter der Woche / Wochenende
const { chromium } = require('playwright'); const { serve, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.setFixedTime(new Date('2026-12-29T10:00:00+01:00')); await ctx.addInitScript(() => { window.__noOnb = 1; });
  await serve(ctx); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'Marvin'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  const P = t => p.evaluate(t => spParse(t, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }).map(x => [x.d.t, x.d.rr && rrText(x.d.rr), x.d.cost ?? null, x.fx]), t);
  const C = [
    ['Ich gehe jetzt alle 3 Wochen zum Friseur und das kostet 30 Euro', ['Friseur', 'Alle 3 Wochen, dienstags', 30, 1]],
    ['alle sechs Wochen Friseur um 10 Uhr', ['Friseur', 'Alle 6 Wochen, dienstags', null, 1]],
    ['jede zweite Woche Putzen', ['Putzen', 'Alle 2 Wochen, dienstags', null, 1]],
    ['alle 3 Monate Zahnreinigung', ['Zahnreinigung', 'Alle 3 Monate', null, 1]],
    ['jeden Montag um 18 Uhr Training', ['Training', 'Wöchentlich', null, 0]],
    ['alle 14 Tage Fenster putzen', ['Fenster putzen', 'Alle 2 Wochen, dienstags', null, 1]],
    ['montags um 18 Uhr Training', ['Training', 'Wöchentlich', null, 0]],
    ['am 5. Januar alle 3 Wochen Friseur', ['Friseur', 'Alle 3 Wochen, dienstags', null, 0]],
  ];
  for (const [t, e] of C) { const g = await P(t); ok(g.length === 1 && JSON.stringify(g[0]) === JSON.stringify(e), `„${t}“ → ${JSON.stringify(g)}`); }
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx');
  await p.fill('#vtx', 'Ich gehe jetzt alle 3 Wochen zum Friseur und das kostet 30 Euro'); await p.waitForTimeout(400);
  ok((await p.textContent('#vlst')).includes('Lieber unter der Woche oder am Wochenende?'), 'Frage in der Vorschau');
  await p.click('[data-a=spwk][data-v="0|we"]');
  ok(await p.locator('[data-a=spwd]').count() === 2, 'Wochenende: Sa und So zur Wahl');
  let t = await p.textContent('#vlst'); ok(/Sa\.?,? ?2\. Jan|2\. Januar/.test(t) && t.includes('Alle 3 Wochen, samstags'), 'Samstag 2. Januar, alle 3 Wochen ' + t);
  ok(await p.evaluate(() => { const b = [...document.querySelectorAll('.vch')][0].children; return b[0].getBoundingClientRect().top === b[1].getBoundingClientRect().top; }), 'Knöpfe in einer Zeile');
  await p.screenshot({ path: SHOT + '/flex.png' });
  await p.click('[data-a=spwd][data-v="0|6"]'); t = await p.textContent('#vlst');
  ok(t.includes('sonntags') && /3\. Jan/.test(t), 'Sonntag gewählt ' + t);
  await p.click('[data-a=spwk][data-v="0|wt"]'); ok(await p.locator('[data-a=spwd]').count() === 5, 'unter der Woche: Mo bis Fr');
  ok((await p.textContent('#vlst')).includes('mittwochs'), 'Vorschlag: nächster Werktag (Mi)');
  await p.click('[data-a=spwd][data-v="0|3"]'); // Donnerstag
  await p.fill('#vtx', 'Ich gehe jetzt alle 3 Wochen zum Friseur und das kostet 30 Euro '); await p.waitForTimeout(400);
  ok((await p.textContent('#vlst')).includes('donnerstags'), 'Wahl bleibt beim Weitertippen');
  await p.click('[data-a=spsave]'); await p.waitForTimeout(300);
  const ev = await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Friseur'); return e && { s: e.d.s, rr: e.d.rr, cost: S.set.cost[e.id], occ: occ(new Date(2026, 11, 29), new Date(2027, 2, 1)).filter(o => o.ev && o.ev.id === e.id).map(o => dk(o.s)) }; });
  ok(ev && ev.s === '2026-12-31' && ev.rr.i === 3 && ev.rr.wd[0] === 3 && ev.cost === 30, 'gespeichert: ab Do 31.12., alle 3 Wochen, 30 € ' + JSON.stringify(ev));
  ok(ev && JSON.stringify(ev.occ) === JSON.stringify(['2026-12-31', '2027-01-21', '2027-02-11']), 'gleicher Abstand ' + JSON.stringify(ev && ev.occ));
  // Monat → alle 4 Wochen am Wochenende
  await p.click('[data-a=spo]'); await p.waitForSelector('#vtx'); await p.fill('#vtx', 'jeden Monat Nägel machen für 40 Euro'); await p.waitForTimeout(400);
  await p.click('[data-a=spwk][data-v="0|we"]'); ok((await p.textContent('#vlst')).includes('Alle 4 Wochen, samstags'), 'monatlich wird alle 4 Wochen am Samstag');
  // Editor zeigt "Alle 3 Wochen"
  await p.click('[data-a=spdel][data-v="0"]'); await p.click('.shh [data-a=shx]').catch(() => p.evaluate(() => { U.sh = null; render(); }));
  await p.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Friseur'); U.ed = { id: e.id, cal: e.cal, d: clone(e.d) }; openSh({ t: 'ed' }); });
  await p.waitForSelector('#err'); ok(await p.inputValue('#err') === 'w3', 'Editor: Alle 3 Wochen');
  await p.selectOption('#err', 'w6'); ok(await p.evaluate(() => U.ed.d.rr.i === 6 && U.ed.d.rr.f === 'w'), 'Editor: auf alle 6 Wochen');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
