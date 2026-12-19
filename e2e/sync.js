// Zwei Konten, zwei Geräte: Anmelden, Abgleich, gemeinsamer Kalender, Einladung, Lumi/armoire, Konflikt, offline, Verlassen, Löschen
const { chromium } = require('playwright'); const { serve, DB, URL } = require('./srv');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  DB.users['m@x.de'] = { pw: 'geheim123', id: 'u-m' }; DB.users['l@x.de'] = { pw: 'geheim123', id: 'u-l' };
  const today = new Date(); const k = d => { const x = new Date(today); x.setDate(x.getDate() + d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  DB.T.lumi_records.push({ user_id: 'u-m', k: 'share', deleted: false, data: { v: 1, days: { [k(0)]: { t: 'kraft', n: 'Push' }, [k(2)]: { t: 'cardio', n: 'Laufen', done: 1 } } } });
  DB.T.lumi_records.push({ user_id: 'u-l', k: 'share', deleted: false, data: { v: 1, days: { [k(1)]: { t: 'kraft', n: 'Beine', cy: 'm' } } } });
  DB.T.records.push({ user_id: 'u-m', kind: 'k', id: 'trip', deleted: false, data: { dest: 'Rom', from: k(5), to: k(8) } });
  const errs = [];
  async function dev(name) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' }); await serve(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto(URL); return p;
  }
  async function onb(p, nm, email, before) {
    await p.waitForSelector('#onm'); await p.fill('#onm', nm); await p.selectOption('#olnd', 'NI'); await p.click('[data-a=ob1]');
    if (before) await before();
    await p.fill('#em', email); await p.fill('#pw', 'geheim123'); await p.click('[data-a=login]');
    await p.waitForFunction(() => CL.uid && CL.last); await p.click('[data-a=obdone]'); await p.waitForSelector('.mg');
  }
  const syncd = async p => { await p.evaluate(() => { CL.last = 0; return cSync(); }); await p.waitForFunction(() => !CL.busy && (CL.last || CL.err)); };
  // Marvin, Gerät 1: vor der Anmeldung schon ein Termin (über die Konsole, Einführung danach)
  const A = await dev('A');
  await onb(A, 'Marvin', 'm@x.de');
  ok(DB.T.kal_cals.filter(c => c.owner === 'u-m' && c.kind === 'own').length === 1, 'persönlicher Kalender in der Cloud');
  ok(DB.T.kal_prefs.some(r => r.user_id === 'u-m' && r.data.name === 'Marvin' && r.data.set.land === 'NI'), 'Einstellungen in der Cloud');
  await A.evaluate(() => { U.ed = newDraft(dk()); U.ed.d.t = 'Kino'; U.ed.d.s = dk() + 'T20:00'; U.ed.d.e = dk() + 'T22:00'; U.sh = { t: 'ed' }; edCommit('all'); });
  await syncd(A); ok(DB.T.kal_events.some(e => e.data && e.data.t === 'Kino' && e.created_by === 'u-m'), 'Kino hochgeladen');
  // Lumi und armoire
  await A.waitForFunction(() => EXT.lumi && EXT.trip);
  ok(await A.evaluate(() => dayOcc(dk()).some(o => o.t === 'Training: Push')), 'Training aus Lumi');
  ok(await A.evaluate(k => dayOcc(k).some(o => o.t === 'Reise nach Rom'), k(6)), 'Reise aus armoire');
  ok(await A.evaluate(k => dayOcc(k).find(o => o.x === 'lumi').done, k(2)), 'Cardio erledigt markiert');
  // Schalter: Training aus Lumi über das Training selbst ausblenden, in den Einstellungen wieder an
  await A.evaluate(() => { const o = dayOcc(dk()).find(o => o.x === 'lumi'); openSh({ t: 'ev', o }); });
  await A.click('[data-a="xoff"][data-v="lumi"]');
  ok(await A.evaluate(() => !S.set.lumi && !U.sh && !dayOcc(dk()).some(o => o.x === 'lumi')), 'Training ausgeblendet');
  await A.evaluate(() => openSh({ t: 'set' }));
  ok(await A.locator('[data-a="sx"][data-v="lumi"]').count() === 1, 'Schalter in Einstellungen');
  await A.click('[data-a="sx"][data-v="lumi"]');
  ok(await A.evaluate(() => S.set.lumi === 1 && dayOcc(dk()).some(o => o.t === 'Training: Push')), 'Training wieder an');
  await A.evaluate(() => H.shx());
  await syncd(A);
  // Gerät 2 von Marvin (iPad): bekommt Kino und Name, Einführung übernimmt Cloud-Einstellungen
  const A2 = await dev('A2');
  await onb(A2, 'M', 'm@x.de', async () => {});
  ok(await A2.evaluate(() => Object.values(S.ev).some(e => e.d.t === 'Kino')), 'iPad hat Kino');
  ok(await A2.evaluate(() => Object.values(S.cals).filter(c => c.kind === 'own').length === 1), 'iPad: ein persönlicher Kalender (kein doppelter)');
  ok(DB.T.kal_cals.filter(c => c.owner === 'u-m').length === 1, 'Cloud: kein zweiter persönlicher Kalender');
  // gemeinsamer Kalender
  await A.click('[data-a=cals]'); await A.click('[data-a=newcal]'); await A.fill('#cn', 'Wir zwei'); await A.dispatchEvent('#cn', 'change');
  await syncd(A); await A.waitForSelector('[data-a=invite]');
  await A.click('[data-a=invite]'); await A.waitForSelector('.code'); const code = (await A.textContent('.code')).trim();
  ok(/^C[A-Z0-9]{5}$/.test(code), 'Code ' + code);
  await A.click('.shh [data-a=shx]');
  // Lisa öffnet den Einladungslink, ist neu (Einführung) und meldet sich an
  const L = await dev('L'); await L.goto(URL + '?join=' + code);
  await onb(L, 'Lisa', 'l@x.de');
  await L.waitForSelector('#jc'); ok((await L.inputValue('#jc')) === code, 'Code aus dem Link übernommen');
  await L.click('[data-a=joingo]'); await L.waitForFunction(() => Object.values(S.cals).some(c => c.name === 'Wir zwei'));
  ok(await L.evaluate(() => { const c = Object.values(S.cals).find(c => c.name === 'Wir zwei'); return S.mem[c.id].map(m => m.name).sort().join(); }) === 'Lisa,Marvin', 'Lisa sieht beide Namen');
  ok(!(await L.evaluate(() => Object.values(S.ev).some(e => e.d.t === 'Kino'))), 'Lisa sieht Marvins persönliche Termine nicht');
  ok(!(await L.evaluate(() => dayOcc(dk()).some(o => o.t === 'Training: Push'))), 'Lisa sieht Marvins Training nicht');
  // Lisa trägt in "Wir zwei" ein
  await L.evaluate(() => { const c = Object.values(S.cals).find(c => c.name === 'Wir zwei'); U.ed = newDraft(dk()); U.ed.cal = c.id; U.ed.d.t = 'Essen bei Oma'; U.ed.d.s = dk() + 'T18:00'; U.ed.d.e = dk() + 'T20:00'; edCommit('all'); });
  await syncd(L); await syncd(A);
  ok(await A.evaluate(() => Object.values(S.ev).some(e => e.d.t === 'Essen bei Oma')), 'Marvin sieht Lisas Termin');
  await A.click('[data-a=today]'); await A.click(`[data-a=day][data-v="${k(0)}"]`); await A.click('.dsh .li >> text=Essen bei Oma');
  ok((await A.textContent('.det')).includes('von Lisa'), 'Eingetragen von Lisa');
  await A.screenshot({ path: '/tmp/claude-0/s/520948152255/scratchpad/lune/shared.png' }); await A.click('.shh [data-a=shx]');
  // Konflikt: beide ändern, spätere Änderung gewinnt
  await A.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Essen bei Oma'); e.d.loc = 'Meppen'; evSave(e); });
  await sleep(30);
  await L.evaluate(() => { const e = Object.values(S.ev).find(e => e.d.t === 'Essen bei Oma'); e.d.loc = 'Lingen'; evSave(e); });
  await syncd(A); await syncd(L); await syncd(A);
  ok(await A.evaluate(() => Object.values(S.ev).find(e => e.d.t === 'Essen bei Oma').d.loc) === 'Lingen', 'spätere Änderung gewinnt');
  // offline arbeiten
  DB.offline = 1; await A.evaluate(() => { U.ed = newDraft(dk()); U.ed.d.t = 'Offline-Termin'; edCommit('all'); }); await A.evaluate(() => cSync()); await sleep(200);
  ok(await A.evaluate(() => !!CL.err), 'offline: Hinweis'); DB.offline = 0; await syncd(A);
  ok(DB.T.kal_events.some(e => e.data && e.data.t === 'Offline-Termin'), 'offline-Termin nachgeladen');
  // Löschen synchronisiert
  await L.evaluate(() => evDel(Object.values(S.ev).find(e => e.d.t === 'Essen bei Oma'))); await syncd(L); await syncd(A);
  ok(!(await A.evaluate(() => Object.values(S.ev).some(e => e.d.t === 'Essen bei Oma'))), 'Löschen kommt an');
  // Namensänderung
  await L.evaluate(() => { S.name = 'Lisa M.'; cNameSync(); }); await sleep(200); await syncd(A);
  ok(await A.evaluate(() => Object.values(S.mem).flat().some(m => m.name === 'Lisa M.')), 'Namensänderung sichtbar');
  // Lisa verlässt den Kalender
  await L.evaluate(() => { U.sh = { t: 'cal', id: Object.values(S.cals).find(c => c.name === 'Wir zwei').id }; shR0(); }); await L.click('[data-a=cleave]'); await sleep(300);
  ok(!(await L.evaluate(() => Object.values(S.cals).some(c => c.name === 'Wir zwei'))), 'Lisa hat verlassen');
  await syncd(A); ok(await A.evaluate(() => S.mem[Object.values(S.cals).find(c => c.name === 'Wir zwei').id].length) === 1, 'Marvin sieht nur noch sich');
  // Marvin löscht den Kalender, iPad bekommt es mit
  await syncd(A2); ok(await A2.evaluate(() => Object.values(S.cals).some(c => c.name === 'Wir zwei')), 'iPad hat Wir zwei');
  await A.evaluate(() => { U.sh = { t: 'cal', id: Object.values(S.cals).find(c => c.name === 'Wir zwei').id }; shR0(); }); await A.click('[data-a=cdel]'); await sleep(300);
  await syncd(A2); ok(!(await A2.evaluate(() => Object.values(S.cals).some(c => c.name === 'Wir zwei'))), 'iPad: gelöscht');
  // falscher Code
  await L.evaluate(() => { U.sh = { t: 'join' }; shR0(); }); await L.fill('#jc', 'ZZZZZZ'); await L.click('[data-a=joingo]'); await L.waitForSelector('#sh .err');
  ok((await L.textContent('#sh .err')).includes('gibt es nicht'), 'falscher Code: Hinweis');
  // Zyklus nur mit Schalter, nur für Lisa
  ok(!(await L.evaluate(k => cycOn(k), k(1))), 'Zyklus standardmäßig aus');
  await L.evaluate(() => { S.set.cyc = 1; }); ok((await L.evaluate(k => cycOn(k), k(1))) === 'm', 'Zyklus an: Periode');
  // ohne eingerichtete Tabellen
  DB.noKal = 1; await syncd(A); ok((await A.evaluate(() => CL.err)).includes('SETUP.md'), 'ohne SQL: Hinweis'); DB.noKal = 0;
  ok(!errs.length, 'keine Fehler ' + errs.join(' | '));
  console.log(fails ? fails + ' Fehler' : 'alles ok'); await b.close(); process.exit(fails ? 1 : 0);
})();
