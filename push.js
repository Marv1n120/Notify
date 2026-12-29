/* Lune – Mitteilungen aufs Handy (Web-Push über die Supabase-Funktion "push"), Zahl am App-Symbol */
'use strict';
const PU = { on: 0, key: '', reg: null, busy: 0, err: '', msg: '', ready: 0 };
const puSup = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const puIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const puHome = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const puB64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
// Stand dieses Geräts prüfen und Schlüssel vorab holen (das Einschalten selbst muss direkt beim Tippen passieren, sonst blockiert iOS)
async function puInit() {
  if (!puSup()) { PU.ready = 1; return; }
  try {
    PU.reg = window.__swr || await navigator.serviceWorker.getRegistration() || null;
    const sub = PU.reg && await PU.reg.pushManager.getSubscription();
    PU.on = sub && Notification.permission === 'granted' ? 1 : 0;
    if (sb && CL.uid && !PU.key) { const { data } = await sb.rpc('kal_vapid_pub'); PU.key = data || ''; }
    if (PU.on && sub && sb && CL.uid && localStorage.getItem('lune-push-u') !== CL.uid) puReg(sub).catch(e => console.warn(e));
  } catch (e) { console.warn(e); }
  PU.ready = 1;
}
async function puReg(sub) {
  const j = sub.toJSON();
  const { error } = await sb.rpc('kal_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  if (error) throw error;
  localStorage.setItem('lune-push-u', CL.uid);
}
function puCard() {
  const row = (k, t, sub) => `<div class="row"><div class="lb"><div>${t}</div>${sub ? `<div class="xs mut">${sub}</div>` : ''}</div>${tgl(S.set[k], 'pux', k)}</div>`;
  let body = '';
  if (!CL.uid) body = '<p class="hint" style="margin:0 4px 14px">Melde dich an (Konto weiter unten), dann kommen Erinnerungen auch, wenn Lune geschlossen ist.</p>';
  else if (!puSup() || (puIOS() && !puHome())) body = `<p class="hint" style="margin:0 4px 14px">${puIOS() ? 'Auf iPhone und iPad gehen Mitteilungen nur, wenn du Lune über das Symbol auf dem Home-Bildschirm öffnest (ab iOS 16.4). Im Safari-Tab geht es nicht.' : 'Dieser Browser kann keine Mitteilungen von Lune anzeigen.'}</p>`;
  else if (Notification.permission === 'denied') body = `<p class="hint" style="margin:0 4px 14px">Mitteilungen sind für Lune ausgeschaltet. Einschalten: ${puIOS() ? 'Einstellungen-App › Mitteilungen › Lune › Mitteilungen erlauben' : 'in den Einstellungen des Browsers'}.</p>`;
  else if (!PU.on) body = `<button class="btn" data-a="puon" ${PU.busy ? 'disabled' : ''}>${PU.busy ? 'Einen Moment …' : 'Mitteilungen einschalten'}</button><p class="hint" style="margin:-4px 4px 14px">Dann erinnert dich Lune an Termine, auch wenn die App zu ist, und meldet, wenn jemand in einem gemeinsamen Kalender etwas einträgt.</p>`;
  else body = `<div class="grp"><div class="row"><div class="lb"><div>Mitteilungen auf diesem Gerät</div><div class="xs mut">Eingeschaltet</div></div>${tgl(1, 'puoff')}</div>
    ${row('pRem', 'Erinnerungen an Termine', 'Zur Zeit, die beim Termin eingestellt ist')}${xPushRows()}${row('pnew', 'Neues in gemeinsamen Kalendern', 'Neue Termine und Kommentare von anderen')}${row('pOth', 'Auch an Termine anderer erinnern', 'Termine, die jemand anderes in einem gemeinsamen Kalender eingetragen hat')}</div>${xPushHint()}
    <button class="btn2" data-a="putest">Test-Mitteilung senden</button>`;
  return `<div id="pucd"><div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">MITTEILUNGEN</div>${PU.err ? `<div class="err">${esc(PU.err)}</div>` : ''}${PU.msg ? `<div class="ok">${esc(PU.msg)}</div>` : ''}${body}</div>`;
}
const puR = () => { const n = $('#pucd'); if (n) n.outerHTML = puCard(); };
Object.assign(H, {
  puon() {
    PU.err = ''; PU.msg = '';
    if (!PU.reg || !PU.key) { PU.err = !PU.key ? 'Mitteilungen werden im Konto gerade eingerichtet (SETUP.md, Teil E). Versuche es in einer Minute nochmal.' : 'Lune ist noch nicht ganz geladen. Bitte gleich nochmal tippen.'; puInit(); puR(); return; }
    PU.busy = 1; puR();
    // direkt beim Tippen: iOS fragt jetzt, ob Lune Mitteilungen senden darf
    PU.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: puB64(PU.key) })
      .then(async sub => { await puReg(sub); PU.on = 1; if (!S.set.push) { S.set.push = 1; prefsDirty(); } PU.msg = 'Mitteilungen sind an.'; puPlan(1); })
      .catch(e => { console.warn(e); PU.err = Notification.permission === 'denied' ? 'Du hast Mitteilungen nicht erlaubt. Einschalten: Einstellungen-App › Mitteilungen › Lune.' : 'Einschalten hat nicht geklappt: ' + (e && e.message || e); })
      .finally(() => { PU.busy = 0; puR(); });
  },
  async puoff() {
    if (!confirm('Mitteilungen auf diesem Gerät ausschalten?')) return;
    try { const sub = PU.reg && await PU.reg.pushManager.getSubscription(); if (sub) { await sb.rpc('kal_push_unsub', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch (e) { console.warn(e); }
    PU.on = 0; PU.msg = ''; localStorage.removeItem('lune-push-u'); puR();
  },
  pux(k) { S.set[k] = S.set[k] ? 0 : 1; prefsDirty(); puR(); localStorage.removeItem('lune-pph'); },
  async putest() {
    PU.err = ''; PU.msg = '';
    const { error } = await sb.rpc('kal_push_test');
    if (error) PU.err = 'Das hat nicht geklappt: ' + error.message; else PU.msg = 'Kommt in spätestens einer Minute. Du kannst Lune dafür schließen.';
    puR();
  }
});
// Abmelden: dieses Gerät bekommt keine Mitteilungen des Kontos mehr
async function puDrop() {
  try { const sub = PU.reg && await PU.reg.pushManager.getSubscription(); if (sub) { await sb.rpc('kal_push_unsub', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch (e) { console.warn(e); }
  PU.on = 0; PU.key = ''; localStorage.removeItem('lune-push-u'); localStorage.removeItem('lune-pph');
}
// Erinnerungen der nächsten 30 Tage an den Server geben (der verschickt sie zur richtigen Zeit)
let PPT = 0;
async function puPlan(force) {
  if (!sb || !CL.uid || !S.set.push || !navigator.onLine) return;
  const now = new Date(), items = [];
  if (S.set.pRem !== 0) for (const o of occ(addD(now, -1), addD(now, 31))) {
    if (o.x === 'fer') continue;
    if (o.x === 'lsk') { if (+o.s >= +now - 6e4) items.push({ k: o.key + '|0', at: o.s.toISOString(), t: o.t, b: 'Öffne Lumi › Haut, fünf kurze Fragen.', u: '?d=' + dk(o.s) }); continue; }
    if (!o.ev) continue; const al = o.ev.d.al; if (al == null || al === -1) continue;
    if (o.ev.cb && o.ev.cb !== CL.uid && !S.set.pOth) continue;
    const ft = new Date(+o.s - al * 6e4); if (+ft < +now - 6e4) continue;
    const dd = dayDiff(ft, o.s), day = dd === 0 ? 'Heute' : dd === 1 ? 'Morgen' : fmtDL(o.s);
    items.push({ k: o.key + '|' + al, at: ft.toISOString(), t: o.t || 'Termin', b: (o.ad ? day + ', ganztägig' : day + ', ' + tk(o.s) + ' Uhr') + (o.loc ? ' · ' + o.loc : ''), u: '?d=' + dk(o.s) });
    if (items.length >= 500) break;
  }
  try { items.push(...(await xPlanItems(now))); } catch (e) { console.warn(e); }
  try { items.push(...costPlan(now)); } catch (e) { console.warn(e); }
  const h = JSON.stringify(items), last = localStorage.getItem('lune-pph') || '', lt = +localStorage.getItem('lune-ppt') || 0;
  if (!force && h.length + ':' + hashS(h) === last && Date.now() - lt < 12 * 36e5) return;
  clearTimeout(PPT);
  try {
    const { error } = await sb.rpc('kal_alerts_put', { p_items: items });
    if (error) { if (!/function|schema/i.test(error.message || '')) console.warn(error); return; }
    localStorage.setItem('lune-pph', h.length + ':' + hashS(h)); localStorage.setItem('lune-ppt', Date.now());
  } catch (e) { console.warn(e); }
}
function hashS(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
// Neue Termine in gemeinsamen Kalendern: die anderen bekommen eine Mitteilung
async function puNew(list) {
  if (!sb || !CL.uid) return;
  const by = {}; for (const e of list) (by[e.cal] = by[e.cal] || []).push(e);
  for (const [cal, es] of Object.entries(by)) {
    const c = S.cals[cal]; if (!c) continue;
    const who = S.name || 'Jemand', e = es[0], o = { s: pdt(e.d.s), en: e.d.ad ? addD(pd(e.d.e), 1) : pdt(e.d.e), ad: e.d.ad };
    const body = es.length === 1 ? `${who} hat eingetragen: ${e.d.t || 'Termin'}, ${whenText(o)}` : `${who} hat ${es.length} Termine eingetragen, zum Beispiel ${e.d.t || 'Termin'}`;
    try { await sb.rpc('kal_notify', { p_cal: cal, p_title: c.name, p_body: body.slice(0, 200), p_url: '?d=' + e.d.s.slice(0, 10) }); } catch (err) { console.warn(err); }
  }
}
// Zahl am App-Symbol zurücksetzen, sobald Lune offen ist
function puBadge0() {
  try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch (e) {}
  // Zähler direkt im Speicher zurücksetzen (nicht über den Service Worker: clearAppBadge im Worker lässt Chrome abstürzen)
  try { if (window.caches) caches.open('lune-badge').then(c => c.put('n', new Response('0'))).catch(() => {}); } catch (e) {}
}
// Mitteilung angetippt: zum Tag springen
function puGo(d, n) { if (n) { U.sh = null; render(); H.news(); return; } if (!/^\d{4}-\d\d-\d\d$/.test(d || '')) return; U.sel = d; U.cur = pd(d); U.sh = null; U.scrollT = 1; render(); openSh({ t: 'day', k: d }); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.lune === 'go') puGo(e.data.d, e.data.n); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') puBadge0(); });
setTimeout(() => { puBadge0(); puInit(); }, 1200);
