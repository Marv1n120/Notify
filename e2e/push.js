// Mitteilungen: Einschalten (nachgebauter PushManager), Erinnerungen planen, neue Termine im gemeinsamen Kalender, Schalter, Test, Abmelden, Sprung aus einer Mitteilung
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' }; DB.users['l@x.de'] = { pw: 'geheim123', id: 'u-l' };
  const errs = [];
  async function dev(name, perm = 'default') {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
    await ctx.addInitScript(perm => { // nachgebauter PushManager
      window.__subs = []; let sub = null; window.__perm = perm;
      Object.defineProperty(window, 'Notification', { value: { get permission() { return window.__perm; }, requestPermission: async () => window.__perm }, configurable: true });
      window.PushManager = function () {};
      const pm = { getSubscription: async () => sub, subscribe: async o => { if (window.__perm === 'denied') throw new Error('denied'); window.__perm = 'granted'; window.__subs.push(o); const ep = 'https://web.push.apple.com/' + Math.random().toString(36).slice(2); sub = { endpoint: ep, toJSON: () => ({ endpoint: ep, keys: { p256dh: 'PK', auth: 'AU' } }), unsubscribe: async () => { sub = null; return true; } }; return sub; } };
      window.__swr = { pushManager: pm, update: async () => {} };
      if (!navigator.serviceWorker) Object.defineProperty(navigator, 'serviceWorker', { value: { addEventListener() {}, getRegistration: async () => window.__swr, controller: null }, configurable: true });
    }, perm);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(name + ': ' + m.text())); p.on('dialog', d => d.accept());
    await p.goto(URL); return p;
  }
  async function onb(p, nm, email) {
    await p.waitForSelector('#onm'); await p.fill('#onm', nm); await p.selectOption('#olnd', 'NI'); await p.click('[data-a=ob1]');
    await p.fill('#em', email); await p.fill('#pw', 'geheim123'); await p.click('[data-a=login]');
    await p.waitForFunction(() => CL.uid && CL.last); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  }
  const syncd = async p => { await p.evaluate(() => { CL.last = 0; return cSync(); }); await p.waitForFunction(() => !CL.busy && (CL.last || CL.err)); await p.waitForTimeout(150); };
  const A = await dev('A'); await onb(A, 'Marvin', 'm@x.de');
  // gemeinsamer Kalender mit Lisa
  await A.evaluate(() => { H.newcal(); }); await A.fill('#cn', 'Wir'); await A.dispatchEvent('#cn', 'change'); await syncd(A);
  const cal = await A.evaluate(() => Object.values(S.cals).find(c => c.name === 'Wir').id);
  const code = await A.evaluate(id => cInvite(id), cal);
  const L = await dev('L'); await onb(L, 'Lisa', 'l@x.de'); await L.evaluate(c => cJoin(c), code); await syncd(A);
  // A: Einstellungen, Schlüssel fehlt noch → Hinweis
  await A.evaluate(() => H.set()); await A.waitForSelector('#pucd');
  ok(await A.locator('[data-a=puon]').count() === 1, 'Knopf „Mitteilungen einschalten“');
  await A.click('[data-a=puon]');
  ok((await A.textContent('#pucd')).includes('gerade eingerichtet'), 'ohne Schlüssel: Hinweis');
  DB.vapid = 'BOr8zUGa2Y0h0cRk9F3v8tZ4hQ0n2d1VqZ2cYb7wG0x6n0Yk3v9s8h5q1q2w3e4r5t6y7u8i9o0p1a2s3d4f5g6h7j8';
  await A.evaluate(() => puInit()); await A.waitForFunction(() => PU.key);
  await A.click('[data-a=puon]'); await A.waitForFunction(() => PU.on && !PU.busy);
  ok(await A.evaluate(() => window.__subs.length === 1 && window.__subs[0].userVisibleOnly && window.__subs[0].applicationServerKey.length > 60), 'abonniert mit Schlüssel');
  ok((DB.push || []).some(x => x.user_id === 'u-m'), 'Gerät im Konto gespeichert');
  ok(await A.evaluate(() => S.set.push === 1), 'Konto merkt sich Mitteilungen');
  ok(await A.locator('#pucd [data-a=pux]').count() === 3, 'Schalter sichtbar');
  await A.screenshot({ path: SHOT + '/push-set.png' });
  await A.evaluate(() => H.shx());
  // Erinnerung planen: Termin in 3 Stunden, 15 Minuten vorher
  await A.evaluate(() => { const s = new Date(Date.now() + 3 * 36e5); s.setSeconds(0, 0); U.ed = newDraft(dk(s)); U.ed.d.t = 'Kino Lingen'; U.ed.d.loc = 'Lingen'; U.ed.d.s = dk(s) + 'T' + tk(s); const e = new Date(+s + 2 * 36e5); U.ed.d.e = dk(e) + 'T' + tk(e); U.ed.d.al = 15; U.ed.cal = ownCal().id; U.sh = { t: 'ed' }; edCommit('all'); });
  await syncd(A);
  const rem = (DB.alerts || []).find(x => x.user_id === 'u-m' && x.kind === 'rem' && x.t === 'Kino Lingen');
  const expAt = await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Kino Lingen'); return new Date(+pdt(e.d.s) - 15 * 6e4).toISOString(); });
  ok(rem && rem.at === expAt, 'Erinnerung 15 Min. vorher geplant ' + (rem && rem.at));
  ok(rem && /^(Heute|Morgen), \d\d:\d\d Uhr · Lingen$/.test(rem.b) && /^\?d=\d{4}-/.test(rem.u), 'Text der Erinnerung: ' + (rem && rem.b));
  // ganztägig: 9 Uhr am Tag
  await A.evaluate(() => { const d = dk(addD(new Date(), 3)); U.ed = newDraft(d); U.ed.d.t = 'Geburtstag Oma'; U.ed.d.ad = true; U.ed.d.s = d; U.ed.d.e = d; U.ed.d.al = -540; U.ed.cal = ownCal().id; U.sh = { t: 'ed' }; edCommit('all'); });
  await syncd(A);
  const bd = DB.alerts.find(x => x.t === 'Geburtstag Oma');
  ok(bd && new Date(bd.at).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' }).startsWith('09:00') && bd.b === 'Heute, ganztägig', 'ganztägig um 9 Uhr ' + (bd && bd.at + ' ' + bd.b));
  // ohne Erinnerung: nichts geplant
  await A.evaluate(() => { U.ed = newDraft(dk(addD(new Date(), 2))); U.ed.d.t = 'Ohne'; U.ed.d.al = -1; U.ed.cal = ownCal().id; U.sh = { t: 'ed' }; edCommit('all'); });
  await syncd(A); ok(!DB.alerts.some(x => x.t === 'Ohne'), 'ohne Erinnerung nichts geplant');
  // Termin im gemeinsamen Kalender → Lisa bekommt Mitteilung, Marvin nicht
  await A.evaluate(c => { U.ed = newDraft(dk(addD(new Date(), 5))); U.ed.d.t = 'Essen bei Mama'; U.ed.cal = c; U.sh = { t: 'ed' }; edCommit('all'); }, cal);
  await syncd(A);
  const nw = DB.alerts.filter(x => x.kind === 'new');
  ok(nw.length === 1 && nw[0].user_id === 'u-l' && nw[0].t === 'Wir' && nw[0].b.startsWith('Marvin hat eingetragen: Essen bei Mama'), 'Lisa bekommt: ' + (nw[0] && nw[0].b));
  // Ändern löst keine neue Mitteilung aus
  await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Essen bei Mama'); e.d.t = 'Essen bei Mama und Papa'; evSave(e); }); await syncd(A);
  ok(DB.alerts.filter(x => x.kind === 'new').length === 1, 'Ändern: keine zweite Mitteilung');
  // Lisa schaltet "Neues" aus → Marvins nächster Termin meldet nichts
  await L.evaluate(() => { S.set.pnew = 0; prefsDirty(); }); await syncd(L);
  await A.evaluate(c => { U.ed = newDraft(dk(addD(new Date(), 6))); U.ed.d.t = 'Kino zu zweit'; U.ed.cal = c; U.sh = { t: 'ed' }; edCommit('all'); }, cal); await syncd(A);
  ok(DB.alerts.filter(x => x.kind === 'new').length === 1, 'Lisa hat Neues ausgeschaltet');
  // Termin von Lisa im gemeinsamen Kalender: Erinnerung für Marvin nur mit "Auch an Termine anderer"
  await syncd(L);
  await L.evaluate(c => { const s = addD(new Date(), 1); U.ed = newDraft(dk(s), 10); U.ed.d.t = 'Lisas Termin'; U.ed.d.al = 30; U.ed.cal = c; U.sh = { t: 'ed' }; edCommit('all'); }, cal); await syncd(L); await syncd(A);
  ok(!DB.alerts.some(x => x.user_id === 'u-m' && x.t === 'Lisas Termin'), 'Termin von Lisa: keine Erinnerung für Marvin');
  await A.evaluate(() => H.set()); await A.click('#pucd [data-a=pux][data-v=pOth]'); await A.evaluate(() => H.shx()); await syncd(A);
  ok(DB.alerts.some(x => x.user_id === 'u-m' && x.t === 'Lisas Termin'), 'mit Schalter: Erinnerung auch für Lisas Termin');
  // Erinnerungen aus → alle geplanten weg
  await A.evaluate(() => H.set()); await A.click('#pucd [data-a=pux][data-v=pRem]'); await A.evaluate(() => H.shx()); await syncd(A);
  ok(!DB.alerts.some(x => x.user_id === 'u-m' && x.kind === 'rem' && !/^(am|ck|go)\|/.test(x.k)), 'Erinnerungen aus: nichts mehr geplant');
  // ohne Änderung kein erneutes Hochladen
  const puts = DB.puts; await syncd(A); ok(DB.puts === puts, 'unverändert: nicht nochmal hochgeladen');
  await A.evaluate(() => H.set()); await A.click('#pucd [data-a=pux][data-v=pRem]'); await A.evaluate(() => H.shx()); await syncd(A);
  // Test-Mitteilung
  await A.evaluate(() => H.set()); await A.click('[data-a=putest]'); await A.waitForTimeout(200);
  ok(DB.alerts.some(x => x.kind === 'test' && x.user_id === 'u-m') && (await A.textContent('#pucd')).includes('spätestens einer Minute'), 'Test-Mitteilung');
  await A.evaluate(() => H.shx());
  // In-App-Hinweis entfällt, wenn Mitteilungen an sind
  ok(await A.evaluate(() => { TOAST = null; const e = Object.values(S.ev).find(e => e.d.t === 'Kino Lingen'); const s0 = pdt(e.d.s); const n0 = Date.now; Date.now = () => +s0 - 10 * 6e4; const r = (remTick(), !TOAST); Date.now = n0; return r; }), 'kein doppelter Hinweis in der App');
  // Sprung aus einer Mitteilung (Nachricht vom Service Worker)
  await A.evaluate(() => puGo('2027-02-11'));
  ok(await A.evaluate(() => U.sel === '2027-02-11' && U.sh && U.sh.t === 'day'), 'Mitteilung öffnet den Tag');
  await A.evaluate(() => H.shx());
  // Abmelden: Gerät abgemeldet
  await A.evaluate(() => H.set()); await A.click('[data-a=logout]'); await A.waitForFunction(() => !CL.uid);
  ok(!(DB.push || []).some(x => x.user_id === 'u-m') && await A.evaluate(() => !PU.on), 'Abmelden: keine Mitteilungen mehr auf diesem Gerät');
  // Gerät ohne Erlaubnis
  const D = await dev('D', 'denied'); await onb(D, 'Marvin', 'm@x.de');
  await D.evaluate(() => H.set()); await D.waitForSelector('#pucd');
  ok((await D.textContent('#pucd')).includes('Mitteilungen sind für Lune ausgeschaltet'), 'verweigert: Hinweis auf Einstellungen');
  // Link aus Mitteilung beim Start
  const E = await dev('E'); await E.goto(URL + '?d=2027-02-11'); await E.waitForSelector('#onm');
  await E.evaluate(() => { S.onb = 1; render(); });
  ok(await E.evaluate(() => U.sel === '2027-02-11' && location.search === ''), 'Start mit ?d= springt zum Tag');
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
