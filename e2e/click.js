// Alle Knöpfe in allen Ansichten und Blättern einmal antippen (320 und 390 px), keine JS-Fehler
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
(async () => {
  const b = await chromium.launch(); let errs = [], n = 0;
  DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' };
  for (const w of [320, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 700 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(w + ': ' + e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(URL); await p.waitForSelector('#onm'); await p.fill('#onm', 'M'); await p.click('[data-a=ob1]'); await p.click('[data-a=obdone]');
    await p.evaluate(() => { for (let i = 0; i < 6; i++) { U.ed = newDraft(dk(addD(new Date(), i * 3))); U.ed.d.t = 'Termin ' + i; if (i === 2) U.ed.d.rr = { f: 'w', i: 1, wd: [] }; edCommit('all'); } });
    const states = ['m', 'w', 'd', 'l'];
    for (const v of states) for (const sh of [null, 'cals', 'set', 'jump', 'join', 'day', 'ev', 'ed', 'cal', 'legal', 'haus']) {
      const setup = ([v, sh]) => {
        U.v = v; U.sh = null; S.set.hide = {}; S.onb = 1; if (!occ(addD(new Date(), -1), addD(new Date(), 20)).some(o => o.ev)) { U.ed = newDraft(dk()); U.ed.d.t = 'Neu'; edCommit('all'); } render();
        if (sh === 'day') H.day(dk()); else if (sh === 'ev') { const o = occ(addD(new Date(), -1), addD(new Date(), 20)).find(o => o.ev); openSh({ t: 'ev', o }); }
        else if (sh === 'ed') H.new(); else if (sh === 'cal') openSh({ t: 'cal', id: ownCal().id }); else if (sh === 'jump') H.jump(); else if (sh) openSh({ t: sh });
        return [...document.querySelectorAll('[data-a]')].map((e, i) => (e.dataset.i = i, i));
      };
      const sel = await p.evaluate(setup, [v, sh]);
      // Breite: kein Querscrollen
      const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (ov) errs.push(`${w} ${v} ${sh}: Querscrollen`);
      for (const i of sel) {
        await p.evaluate(setup, [v, sh]);
        const el = await p.$(`[data-i="${i}"]`); if (!el) continue;
        const a = await el.getAttribute('data-a'); if (['logout', 'ics', 'shx'].includes(a) && sh) { /* schließen geprüft */ }
        try { await el.click({ timeout: 800, force: true }); n++; } catch (e) {}
        await p.waitForTimeout(20);
      }
    }
    await ctx.close();
  }
  console.log(n + ' Klicks', errs.length ? 'FEHLER:\n' + [...new Set(errs)].join('\n') : 'ohne Fehler'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
