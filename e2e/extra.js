// Extras: Schulferien, Geburtstag, Checkliste, Farbe je Person, Wetter/Fahrzeit, Kommentare mit Foto, Nachrichten, Tagesübersicht/Losfahren
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
const SHOT = process.env.SHOT || '/tmp/claude-0/s/520948152255/scratchpad/lune';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' }; DB.users['l@x.de'] = { pw: 'geheim123', id: 'u-l' };
  const errs = [];
  async function dev(name, w = 390) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', geolocation: { latitude: 52.69, longitude: 7.29 }, permissions: ['geolocation'] });
    await serve(ctx);
    await ctx.addInitScript(() => { window.__subs = []; let sub = null; window.__perm = 'default';
      Object.defineProperty(window, 'Notification', { value: { get permission() { return window.__perm; }, requestPermission: async () => window.__perm }, configurable: true });
      window.PushManager = function () {};
      const pm = { getSubscription: async () => sub, subscribe: async o => { window.__perm = 'granted'; const ep = 'https://web.push.apple.com/' + Math.random(); sub = { endpoint: ep, toJSON: () => ({ endpoint: ep, keys: { p256dh: 'PK', auth: 'AU' } }), unsubscribe: async () => { sub = null; return true; } }; return sub; } };
      window.__swr = { pushManager: pm, update: async () => {} };
      Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (ok) => setTimeout(() => ok({ coords: { latitude: 52.6941, longitude: 7.2912 } }), 20) }, configurable: true });
      if (!navigator.serviceWorker) Object.defineProperty(navigator, 'serviceWorker', { value: { addEventListener() {}, getRegistration: async () => window.__swr, controller: null }, configurable: true }); });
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
  // Schulferien: Niedersachsen automatisch
  await A.waitForFunction(() => FER.d.NI && FER.d.NI.length);
  const y = new Date().getFullYear();
  ok(await A.evaluate(y => occ(new Date(y, 6, 10), new Date(y, 6, 11)).some(o => o.x === 'fer' && o.t === 'Sommerferien'), y), 'Sommerferien Niedersachsen im Kalender');
  await A.evaluate(() => H.cals()); await A.waitForSelector('[data-a=ferl][data-v=NW]');
  await A.click('[data-a=ferl][data-v=NW]'); await A.waitForFunction(() => FER.d.NW && FER.d.NW.length);
  ok(await A.evaluate(y => { const t = occ(new Date(y, 3, 1), new Date(y, 3, 2)).filter(o => o.x === 'fer').map(o => o.t); return t.includes('Osterferien (NI)') && t.includes('Osterferien (NW)'); }, y), 'zwei Bundesländer, gekennzeichnet');
  await A.click('[data-a=ferl][data-v=NW]');
  ok(await A.evaluate(() => JSON.stringify(ferL()) === '["NI"]'), 'Bundesland wieder abgewählt');
  await A.click('[data-a=sx][data-v=ferOn]');
  ok(await A.evaluate(y => !occ(new Date(y, 6, 10), new Date(y, 6, 11)).some(o => o.x === 'fer'), y), 'Schulferien ausschaltbar');
  await A.click('[data-a=sx][data-v=ferOn]'); await A.evaluate(() => H.shx());
  // Ferien antippen
  await A.evaluate(y => { U.cur = new Date(y, 6, 1); U.sel = y + '-07-10'; render(); H.day(y + '-07-10'); }, y);
  await A.click('.dsh .li >> text=Sommerferien'); ok((await A.textContent('.det')).includes('Niedersachsen'), 'Ferien-Detail');
  await A.evaluate(() => H.shx());
  // Geburtstag mit Checkliste
  await A.evaluate(() => { U.sel = dk(addD(new Date(), 5)); H.new(); });
  await A.click('[data-a=ebd]'); await A.fill('#et', 'Lisa'); await A.fill('#eby', String(y - 29));
  ok(await A.locator('.cki').count() === 1 && await A.inputValue('.cki') === 'Geschenk kaufen', 'Geburtstag: Checkliste mit „Geschenk kaufen“');
  await A.click('[data-a=cka]'); await A.fill('.cki >> nth=1', 'Karte schreiben');
  await A.click('#sh [data-a=esave] >> nth=0');
  const bd = await A.evaluate(() => Object.values(S.ev).find(e => e.d.bd));
  ok(bd && bd.d.rr.f === 'y' && bd.d.ad && bd.d.bd.y === y - 29 && bd.d.ck.length === 2 && bd.d.al === -540, 'Geburtstag gespeichert (jährlich, ganztägig, 9 Uhr)');
  const ttl = await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.bd); return occ(addD(new Date(), 4), addD(new Date(), 7)).find(o => o.id === e.id).t; });
  ok(/^Geburtstag Lisa \((29|30)\)$/.test(ttl), 'Titel mit Alter: ' + ttl);
  ok(await A.evaluate(y => occ(new Date(y + 3, 0, 1), new Date(y + 4, 0, 1)).some(o => o.ev && o.ev.d.bd), y), 'jedes Jahr wieder');
  await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.bd); const o = occ(addD(new Date(), 4), addD(new Date(), 7)).find(o => o.id === e.id); openSh({ t: 'ev', o }); });
  const det = await A.textContent('.det');
  ok(det.includes('In 5 Tagen wird Lisa') && det.includes('CHECKLISTE'), 'Detail: dezenter Hinweis und Checkliste');
  await A.click('[data-a=ckt] >> nth=0');
  ok(await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.bd); return Object.values(e.d.ckd || {})[0].length === 1; }), 'abgehakt');
  ok(await A.locator('.ck.on').count() === 1, 'Haken sichtbar');
  ok(await A.evaluate(y => { const e = Object.values(S.ev).find(e => e.d.bd); const o = occ(new Date(y + 2, 0, 1), new Date(y + 3, 0, 1)).find(o => o.id === e.id); return ckOpen(e, dk(o.s)).length === 2; }, y), 'nächstes Jahr wieder offen');
  await A.screenshot({ path: SHOT + '/bd.png' });
  await A.evaluate(() => H.shx());
  ok((await A.evaluate(() => listView())).includes('1 von 2 erledigt'), 'Liste zeigt Fortschritt');
  // Termin mit Ort: Wetter und Fahrzeit
  await A.evaluate(() => { S.set.home = { q: 'Meppen', lat: 52.694, lon: 7.291, n: 'Meppen' }; const s = addD(new Date(), 1); s.setHours(20, 0, 0, 0); const e = { id: rid(), cal: ownCal().id, d: { t: 'Kino Lingen mit Lisa', ad: false, s: dk(s) + 'T20:00', e: dk(s) + 'T22:30', loc: 'Lingen', al: 15 } }; evSave(e); const o = occ(pd(dk(s)), addD(pd(dk(s)), 1)).find(x => x.id === e.id); openSh({ t: 'ev', o }); });
  await A.waitForFunction(() => $('#evx') && !/geladen/.test($('#evx').textContent), null, { timeout: 8000 });
  const ex = await A.textContent('#evx');
  ok(/5 °C, Regen \(70 %\)/.test(ex), 'Wetter am Termin: ' + ex.slice(0, 60));
  ok(/ca\. 30 Min\. mit dem Auto/.test(ex), 'Fahrzeit');
  ok((await A.textContent('.det')).includes('Öffne armoire'), 'Outfit-Hinweis für morgen');
  await A.evaluate(() => H.shx());
  // Mitteilungen einschalten, Tagesübersicht, Losfahren, Checkliste
  DB.vapid = 'BOr8zUGa2Y0h0cRk9F3v8tZ4hQ0n2d1VqZ2cYb7wG0x6n0Yk3v9s8h5q1q2w3e4r5t6y7u8i9o0p1a2s3d4f5g6h7j8';
  await A.evaluate(() => puInit()); await A.waitForFunction(() => PU.key);
  await A.evaluate(() => H.set()); await A.click('[data-a=puon]'); await A.waitForFunction(() => PU.on && !PU.busy);
  await A.click('[data-a=pux2][data-v=pGo]'); await A.waitForFunction(() => POS);
  await syncd(A); await A.waitForTimeout(400);
  const al = (DB.alerts || []).filter(x => x.user_id === 'u-m');
  const am = al.filter(x => /^am\|/.test(x.k)), go = al.find(x => /^go\|/.test(x.k)), ck = al.find(x => /^ck\|/.test(x.k));
  ok(am.length >= 6 && am.every(x => new Date(x.at).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' }).startsWith('07:30')), 'Tagesübersicht um 7:30 (' + am.length + ' Tage)');
  const amT = am.find(x => /Kino Lingen/.test(x.b));
  ok(amT && /20:00 Kino Lingen mit Lisa/.test(amT.b) && /Wetter: 2 bis 8 °C/.test(amT.b) && /&n=ts$/.test(amT.u), 'Übersicht mit Termin, Wetter, Nachrichten: ' + (amT && amT.b + ' ' + amT.u));
  ok(go && go.t === 'Losfahren: Kino Lingen mit Lisa' && /ca\. 30 Min\./.test(go.b) && new Date(go.at).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' }).startsWith('19:20'), 'Losfahren 19:20 (30 Min. + 10 Puffer): ' + (go && go.b));
  ok(ck && /In einer Woche: Geburtstag Lisa/.test(ck.t) && ck.b === 'Noch offen: Karte schreiben' || (!ck), 'Checklisten-Erinnerung ' + (ck ? ck.t : '(Geburtstag weniger als 7 Tage entfernt, keine)'));
  await A.evaluate(() => H.shx());
  // Nachrichten
  await A.click('[data-a=news]'); await A.waitForSelector('.nw');
  ok(await A.locator('.nw').count() === 5 && (await A.textContent('#sh')).includes('TAGESSCHAU'), 'Nachrichten: 5 Meldungen der Tagesschau');
  await A.click('[data-a=nwpick]'); await A.click('[data-a=nwsrc][data-v=npr]'); await A.click('[data-a=nwpick]');
  await A.waitForFunction(() => document.querySelectorAll('.nw').length === 10);
  ok((await A.textContent('#sh')).includes('NPR'), 'USA-Nachrichten dazu');
  await A.click('[data-a=nwall][data-v=npr]'); ok(await A.locator('.nw').count() === 12, 'Mehr von NPR');
  await A.screenshot({ path: SHOT + '/news.png' });
  await A.evaluate(() => H.shx());
  // Gemeinsamer Kalender: Farbe je Person, Kommentare mit Foto
  await A.evaluate(() => { H.newcal(); }); await A.fill('#cn', 'Wir'); await A.dispatchEvent('#cn', 'change'); await syncd(A);
  const cal = await A.evaluate(() => Object.values(S.cals).find(c => c.name === 'Wir').id);
  const code = await A.evaluate(id => cInvite(id), cal);
  const L = await dev('L', 320); await onb(L, 'Lisa', 'l@x.de'); await L.evaluate(c => cJoin(c), code); await syncd(A);
  await L.evaluate(() => { H.cal(Object.values(S.cals).find(c => c.name === 'Wir').id); }); await L.click('[data-a=pcol][data-v="#D6409F"]');
  await syncd(L);
  ok(DB.T.kal_members.filter(m => m.user_id === 'u-l').every(m => m.color === '#D6409F'), 'Lisas Farbe in der Cloud');
  await L.evaluate(c => { const s = addD(new Date(), 2); const e = { id: rid(), cal: c, d: { t: 'Essen bei Mama', ad: false, s: dk(s) + 'T18:00', e: dk(s) + 'T20:00', loc: '' } }; evSave(e); }, cal);
  await syncd(L); await syncd(A);
  ok(await A.evaluate(() => occ(new Date(), addD(new Date(), 5)).find(o => o.t === 'Essen bei Mama').col === '#D6409F'), 'Marvin sieht Lisas Termin in Lisas Farbe');
  await A.evaluate(c => { H.cal(c); }, cal); await A.click('[data-a=byp]');
  ok(await A.evaluate(c => occ(new Date(), addD(new Date(), 5)).find(o => o.t === 'Essen bei Mama').col === S.cals[c].color, cal), 'Farben nach Person abschaltbar');
  await A.click('[data-a=byp]'); await A.evaluate(() => H.shx());
  // Kommentar mit Foto
  await A.evaluate(() => { const o = occ(new Date(), addD(new Date(), 5)).find(o => o.t === 'Essen bei Mama'); openSh({ t: 'ev', o }); });
  await A.waitForSelector('#cmt');
  await A.fill('#cmt', 'Ich bringe Nachtisch mit');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwHwyBNAMDA8N/AAD+Cf9ZCyHGAAAAAElFTkSuQmCC', 'base64');
  await A.setInputFiles('#cmf', { name: 'a.png', mimeType: 'image/png', buffer: png }); await A.waitForSelector('.cmp');
  ok(await A.inputValue('#cmt') === 'Ich bringe Nachtisch mit', 'Text bleibt beim Foto');
  await A.click('[data-a=cmsend]'); await A.waitForSelector('.cm .cmi');
  ok(DB.T.kal_comments.length === 1 && DB.T.kal_comments[0].img.startsWith('data:image/jpeg') && DB.T.kal_comments[0].name === 'Marvin', 'Kommentar mit Foto gespeichert');
  ok((DB.alerts || []).some(x => x.user_id === 'u-l' && x.kind === 'new' && /Marvin zu Essen bei Mama: „Ich bringe Nachtisch mit“/.test(x.b)), 'Lisa bekommt Mitteilung');
  await A.screenshot({ path: SHOT + '/cm.png' });
  await L.evaluate(() => { const o = occ(new Date(), addD(new Date(), 5)).find(o => o.t === 'Essen bei Mama'); openSh({ t: 'ev', o }); });
  await L.waitForSelector('.cm .cmi');
  ok((await L.textContent('.cmg')).includes('Marvin') && (await L.textContent('.cmg')).includes('Nachtisch'), 'Lisa sieht den Kommentar');
  ok(await L.locator('[data-a=cmdel]').count() === 0, 'Lisa kann Marvins Kommentar nicht löschen');
  await L.click('.cmi'); ok(await L.locator('#sh img').count() === 1, 'Foto groß');
  ok(await L.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '320 px ohne Querscrollen');
  await L.evaluate(() => H.shback());
  await A.click('[data-a=cmdel]'); await A.waitForFunction(() => !document.querySelector('.cm .cmi'));
  ok(DB.T.kal_comments.length === 0, 'eigener Kommentar gelöscht');
  // ohne Spalte color (setup.sql noch nicht neu ausgeführt): Abgleich geht weiter
  DB.noColor = 1; await syncd(A); ok(await A.evaluate(() => !CL.err && MCOL === 0), 'ohne color-Spalte kein Fehler'); DB.noColor = 0;
  // Nachrichten-Funktion fehlt
  DB.noNews = 1; await A.evaluate(() => { NWC = null; H.news(); }); await A.waitForSelector('#sh .err');
  ok((await A.textContent('#sh .err')).includes('noch nicht eingerichtet'), 'Hinweis ohne Funktion'); DB.noNews = 0;
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' Fehler' : 'alles ok'); process.exit(fails ? 1 : 0);
})();
