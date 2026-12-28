// Lune – Widget für die App Scriptable (iPhone, iPad)
// Anleitung: SETUP.md, Teil H. Parameter im Widget: heute, naechster, woche, monat (leer = heute).
// Anmeldung: einmal in Scriptable auf dieses Skript tippen. Gespeichert wird nur der Anmelde-Schlüssel
// im Schlüsselbund des Geräts, nie das Passwort. Dasselbe Konto wie in armoire, Lumi, Lune und Livre.

const SB = 'https://oguqbnggfoddmdeeyiym.supabase.co';
const KEY = 'sb_publishable_xGv7DkVj8iMQCAKCqBOlTQ_C_7VxcWp'; // öffentlicher Schlüssel, wie in config.js
const APP = 'https://marv1n120.github.io/notify/';
const KC = 'armoire-konto'; // gemeinsam mit dem Livre-Widget: einmal anmelden reicht

// ---------- Konto ----------
function kcGet(k) { return Keychain.contains(KC + '.' + k) ? Keychain.get(KC + '.' + k) : ''; }
function kcSet(k, v) { if (v) Keychain.set(KC + '.' + k, String(v)); else if (Keychain.contains(KC + '.' + k)) Keychain.remove(KC + '.' + k); }
async function authCall(grant, body) {
  const r = new Request(SB + '/auth/v1/token?grant_type=' + grant);
  r.method = 'POST'; r.headers = { apikey: KEY, 'Content-Type': 'application/json' }; r.body = JSON.stringify(body);
  const j = await r.loadJSON();
  if (!j || !j.access_token) { const m = (j && (j.error_description || j.msg || j.error)) || 'Anmeldung fehlgeschlagen'; throw new Error(m); }
  kcSet('rt', j.refresh_token); kcSet('at', j.access_token); kcSet('exp', Date.now() + (j.expires_in || 3600) * 1000);
  return j.access_token;
}
async function token() {
  if (kcGet('at') && +kcGet('exp') - 60000 > Date.now()) return kcGet('at');
  const rt = kcGet('rt'); if (!rt) return '';
  try { return await authCall('refresh_token', { refresh_token: rt }); }
  catch (e) { if (/invalid|not found|revoked|expired/i.test(e.message)) { kcSet('rt', ''); kcSet('at', ''); return ''; } throw e; }
}
async function login() {
  const a = new Alert(); a.title = 'Anmelden'; a.message = 'Mit deinem Konto aus armoire, Lumi, Lune und Livre. Das Passwort wird nicht gespeichert.';
  a.addTextField('E-Mail'); a.addSecureTextField('Passwort'); a.addAction('Anmelden'); a.addCancelAction('Abbrechen');
  if (await a.presentAlert() !== 0) return false;
  try { await authCall('password', { email: a.textFieldValue(0).trim(), password: a.textFieldValue(1) }); return true; }
  catch (e) { const b = new Alert(); b.title = 'Das hat nicht geklappt'; b.message = /invalid/i.test(e.message) ? 'E-Mail oder Passwort stimmt nicht.' : e.message; b.addAction('OK'); await b.presentAlert(); return false; }
}
async function rest(path, tk) {
  const r = new Request(SB + '/rest/v1/' + path); r.headers = { apikey: KEY, Authorization: 'Bearer ' + tk };
  const j = await r.loadJSON(); if (!Array.isArray(j)) throw new Error((j && j.message) || 'Abruf fehlgeschlagen'); return j;
}

// Fehler in Worte fassen, damit man im Widget sieht, was los ist
function why(e) {
  const m = String((e && e.message) || e || '');
  if (/does not exist|could not find the table|schema cache|PGRST205|42P01/i.test(m)) return 'Lune ist in deinem Konto noch nicht eingerichtet. Führe setup.sql aus Lune (SETUP.md Teil B) in Supabase aus.';
  if (/permission denied|42501/i.test(m)) return 'Kein Zugriff auf die Daten. Führe setup.sql aus Lune (SETUP.md Teil B) in Supabase noch einmal aus.';
  if (/offline|internet|network|timed out|zeitüberschreitung|verbindung|could not connect|-1009|-1001/i.test(m)) return 'Kein Internet. Versucht es gleich wieder.';
  return 'Gerade nicht erreichbar (' + m.slice(0, 80) + ').';
}
// ---------- Daten ----------
const fm = FileManager.local(), CACHE = fm.joinPath(fm.documentsDirectory(), 'lune-widget.json');
async function data() {
  const tk = await token(); if (!tk) return { login: 1 };
  try {
    const cals = await rest('kal_cals?select=id,name,color', tk); let ev = [];
    for (let o = 0; o < 10000; o += 1000) { const p = await rest(`kal_events?select=cal_id,data&deleted=eq.false&order=id&limit=1000&offset=${o}`, tk); ev = ev.concat(p); if (p.length < 1000) break; }
    const d = { cals, ev, at: Date.now() }; fm.writeString(CACHE, JSON.stringify(d)); return d;
  } catch (e) { if (fm.fileExists(CACHE)) return Object.assign(JSON.parse(fm.readString(CACHE)), { old: 1 }); throw e; }
}

// ---------- Datum und Wiederholungen (wie occOf in Lune) ----------
const p2 = n => String(n).padStart(2, '0');
const dk = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const pd = k => { const [y, m, d] = String(k).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const pdt = k => { const d = pd(k); if (String(k).length > 10) { const [h, mi] = String(k).slice(11, 16).split(':').map(Number); d.setHours(h, mi); } return d; };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wdi = d => (d.getDay() + 6) % 7;
const mondayOf = d => addD(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -wdi(d));
const dayDiff = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const evEnd = d => d.ad ? addD(pd(d.e || d.s), 1) : pdt(d.e || d.s);
function occOf(d, from, to) {
  const s0 = pdt(d.s), e0 = evEnd(d), dur = Math.max(0, e0 - s0), out = [], rr = d.rr;
  if (!rr || !rr.f) { if (e0 > from && s0 < to || (+s0 === +e0 && s0 >= from && s0 < to)) out.push(s0); return out; }
  const until = rr.u ? addD(pd(rr.u), 1) : null, ex = new Set(d.ex || []), iv = Math.max(1, rr.i || 1), hh = s0.getHours(), mm = s0.getMinutes(), durD = Math.ceil(dur / 864e5) + 1;
  const mk = (y, m, day) => new Date(y, m, day, hh, mm); let stop = false;
  const push = st => { if (st >= to || (until && st >= until)) { stop = true; return; } if (st < s0) return; const en = new Date(+st + dur); if ((en > from || (dur === 0 && st >= from)) && !ex.has(dk(st))) out.push(st); };
  const back = Math.max(0, dayDiff(s0, from) - durD);
  if (rr.f === 'd') for (let n = Math.floor(back / iv), c = 0; !stop && c < 1000; n++, c++) push(mk(s0.getFullYear(), s0.getMonth(), s0.getDate() + n * iv));
  else if (rr.f === 'w') { const w0 = mondayOf(s0), wds = (rr.wd && rr.wd.length ? [...rr.wd] : [wdi(s0)]).sort(); for (let n = Math.max(0, Math.floor((back - 7) / (7 * iv))), c = 0; !stop && c < 600; n++, c++) for (const w of wds) { if (stop) break; push(mk(w0.getFullYear(), w0.getMonth(), w0.getDate() + n * 7 * iv + w)); } }
  else if (rr.f === 'm') { const md = (from.getFullYear() - s0.getFullYear()) * 12 + from.getMonth() - s0.getMonth(); for (let n = Math.max(0, Math.floor((md - 1 - Math.floor(durD / 28)) / iv)), c = 0; !stop && c < 400; n++, c++) { const st = mk(s0.getFullYear(), s0.getMonth() + n * iv, s0.getDate()); if (st.getDate() !== s0.getDate()) { if (st >= to) break; continue; } push(st); } }
  else if (rr.f === 'y') for (let n = Math.max(0, from.getFullYear() - s0.getFullYear() - 1 - Math.floor(durD / 365)), c = 0; !stop && c < 300; n++, c++) { const st = mk(s0.getFullYear() + n * iv, s0.getMonth(), s0.getDate()); if (st.getMonth() !== s0.getMonth()) { if (st >= to) break; continue; } push(st); }
  return out;
}
function occ(D, from, to) {
  const col = {}; for (const c of D.cals || []) col[c.id] = c.color || '#E5484D';
  const out = [];
  for (const r of D.ev || []) {
    const d = r.data; if (!d || !d.s) continue;
    for (const st of occOf(d, from, to)) {
      const dur = evEnd(d) - pdt(d.s), en = new Date(+st + dur);
      let t = d.t || 'Termin'; if (d.bd) { const n = t.replace(/^geburtstag\s+(von\s+)?/i, ''); const age = d.bd.y ? st.getFullYear() - d.bd.y : 0; t = 'Geburtstag ' + n + (age > 0 && age < 130 ? ' (' + age + ')' : ''); }
      out.push({ t, st, en, ad: !!d.ad, loc: d.loc || '', col: col[r.cal_id] || '#E5484D', bd: !!d.bd });
    }
  }
  return out.sort((a, b) => dk(a.st).localeCompare(dk(b.st)) || (b.ad - a.ad) || (a.st - b.st) || a.t.localeCompare(b.t));
}

// ---------- Aussehen ----------
const C = {
  bg: Color.dynamic(new Color('#FFFFFF'), new Color('#1C1C1E')), ink: Color.dynamic(new Color('#1C1C1E'), new Color('#F2F2F4')),
  mut: Color.dynamic(new Color('#6E6E73'), new Color('#A1A1A6')), line: Color.dynamic(new Color('#ECEAE4'), new Color('#2C2C30')),
  red: Color.dynamic(new Color('#D93B40'), new Color('#FF6369')), redT: new Color('#FFFFFF'),
};
const F = (s, w) => w === 'b' ? Font.boldSystemFont(s) : w === 's' ? Font.semiboldSystemFont(s) : w === 'm' ? Font.mediumSystemFont(s) : w === 'l' ? Font.lightSystemFont(s) : Font.systemFont(s);
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], WDL = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const hm = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
function txt(st, s, size, w, color, lines) { const t = st.addText(s); t.font = F(size, w); t.textColor = color || C.ink; if (lines) t.lineLimit = lines; return t; }
function bar(st, color, h) { const b = st.addStack(); b.size = new Size(4, h); b.backgroundColor = new Color(color); b.cornerRadius = 2; return b; }
function dayLabel(d, now) { const n = dayDiff(now, d); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : WD[wdi(d)] + ', ' + d.getDate() + '. ' + MON[d.getMonth()].slice(0, 3) + '.'; }
// eine Termin-Zeile: Farbstrich, Uhrzeit, Titel
function row(st, o, now, size, showDay) {
  const r = st.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.spacing = 6; r.url = APP + '?d=' + dk(o.st);
  bar(r, o.col, size + 6);
  const tx = r.addStack(); tx.layoutVertically(); tx.spacing = 0;
  txt(tx, o.t, size, 's', C.ink, 1);
  txt(tx, (showDay ? dayLabel(o.st, now) + ', ' : '') + (o.ad ? (o.bd ? 'Geburtstag' : 'ganztägig') : hm(o.st) + ' Uhr') + (o.loc ? ' · ' + o.loc : ''), size - 3, 'r', C.mut, 1);
  r.addSpacer();
  return r;
}
function dateHead(st, now, big) {
  txt(st, WDL[wdi(now)].toUpperCase(), big ? 12 : 11, 's', C.red);
  txt(st, String(now.getDate()), big ? 40 : 34, 'l', C.ink);
}

// ---------- Ansichten ----------
function upcoming(D, now, days) { const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return occ(D, from, addD(from, days)).filter(o => o.ad ? dayDiff(now, o.st) >= 0 || o.en > now : o.en > now); }
function vHeute(w, D, now, fam) {
  const list = upcoming(D, now, 14), today = list.filter(o => dayDiff(now, o.st) <= 0), later = list.filter(o => dayDiff(now, o.st) > 0);
  if (fam === 'small') {
    dateHead(w, now); w.addSpacer(6);
    if (!today.length) { txt(w, 'Heute frei', 13, 's', C.mut); if (later[0]) { w.addSpacer(4); row(w, later[0], now, 12, true); } }
    else { for (const o of today.slice(0, 2)) { row(w, o, now, 12); w.addSpacer(4); } if (today.length > 2) txt(w, '+ ' + (today.length - 2) + ' weitere', 11, 'r', C.mut); }
    w.addSpacer(); return;
  }
  if (fam === 'medium') {
    const top = w.addStack(); top.layoutHorizontally(); top.spacing = 14;
    const left = top.addStack(); left.layoutVertically(); left.size = new Size(78, 0); dateHead(left, now, true); txt(left, MON[now.getMonth()], 12, 'r', C.mut); left.addSpacer();
    const right = top.addStack(); right.layoutVertically();
    const show = today.slice(0, 3); if (!show.length) { txt(right, 'Heute frei', 14, 's', C.mut); right.addSpacer(6); }
    for (const o of show) { row(right, o, now, 13); right.addSpacer(6); }
    if (today.length > 3) txt(right, '+ ' + (today.length - 3) + ' weitere heute', 11, 'r', C.mut);
    for (const o of later.slice(0, 3 - show.length - (show.length ? 0 : 1))) { row(right, o, now, 13, true); right.addSpacer(6); }
    right.addSpacer(); return;
  }
  // groß: Kopf, dann Zeilen bis der Platz voll ist (Zeile 36, Tageskopf 20)
  const hd = w.addStack(); hd.layoutHorizontally(); hd.bottomAlignContent(); const l = hd.addStack(); l.layoutVertically(); dateHead(l, now, true); hd.addSpacer(); txt(hd, MON[now.getMonth()] + ' ' + now.getFullYear(), 13, 'm', C.mut);
  w.addSpacer(10);
  let room = 356 - 62 - 10 - 4, lastDay = 'Heute';
  if (!today.length) { txt(w, 'Heute frei', 14, 's', C.mut); w.addSpacer(8); room -= 25; }
  for (const o of today.concat(later)) {
    const lb = dayLabel(o.st, now), need = 36 + (lb !== lastDay ? 20 : 0); if (need > room) break; room -= need;
    if (lb !== lastDay) { w.addSpacer(2); txt(w, lb.toUpperCase(), 11, 's', C.mut); w.addSpacer(4); lastDay = lb; }
    row(w, o, now, 14); w.addSpacer(6);
  }
  w.addSpacer();
}
function vNext(w, D, now, fam) {
  const list = upcoming(D, now, 60).filter(o => !o.ad || dayDiff(now, o.st) > 0), o = list[0];
  txt(w, 'NÄCHSTER TERMIN', 11, 's', C.red); w.addSpacer(6);
  if (!o) { txt(w, 'Nichts geplant', 15, 's', C.mut); w.addSpacer(); return; }
  w.url = APP + '?d=' + dk(o.st);
  const mins = Math.round((o.st - now) / 6e4);
  txt(w, o.ad ? dayLabel(o.st, now) : mins < 0 ? 'Läuft gerade' : mins < 60 ? 'In ' + Math.max(1, mins) + ' Min.' : dayDiff(now, o.st) === 0 ? 'Heute, ' + hm(o.st) + ' Uhr' : dayLabel(o.st, now) + ', ' + hm(o.st), 12, 's', C.mut);
  w.addSpacer(2); const h = w.addStack(); h.layoutHorizontally(); h.spacing = 6; bar(h, o.col, fam === 'small' ? 40 : 26); const tt = h.addStack(); tt.layoutVertically();
  const t = txt(tt, o.t, fam === 'small' ? 17 : 20, 'b', C.ink, fam === 'small' ? 2 : 1); t.minimumScaleFactor = 0.8;
  if (o.loc) txt(tt, o.loc, 12, 'r', C.mut, 1);
  if (fam !== 'small') { w.addSpacer(10); for (const x of list.slice(1, fam === 'medium' ? 3 : 8)) { row(w, x, now, 13, true); w.addSpacer(5); } }
  w.addSpacer();
}
function vWeek(w, D, now, fam) {
  const m0 = mondayOf(now), list = occ(D, m0, addD(m0, 7));
  const head = w.addStack(); head.layoutHorizontally(); txt(head, 'DIESE WOCHE', 11, 's', C.red); head.addSpacer(); txt(head, 'KW ' + kw(now), 11, 's', C.mut); w.addSpacer(8);
  if (fam === 'large') {
    for (let i = 0; i < 7; i++) {
      const d = addD(m0, i), it = list.filter(o => dk(o.st) === dk(d) || (o.ad && o.st <= d && o.en > d)), isT = dk(d) === dk(now);
      const r = w.addStack(); r.layoutHorizontally(); r.spacing = 10; r.url = APP + '?d=' + dk(d);
      const lb = r.addStack(); lb.size = new Size(44, 0); lb.layoutVertically(); txt(lb, WD[i], 11, 's', isT ? C.red : C.mut); txt(lb, String(d.getDate()), 17, isT ? 'b' : 'm', isT ? C.red : C.ink);
      const col = r.addStack(); col.layoutVertically(); col.spacing = 2;
      if (!it.length) txt(col, '–', 13, 'r', C.mut);
      for (const o of it.slice(0, 2)) { const x = col.addStack(); x.spacing = 5; x.centerAlignContent(); bar(x, o.col, 14); txt(x, (o.ad ? '' : hm(o.st) + ' ') + o.t, 13, 'm', C.ink, 1); }
      if (it.length > 2) txt(col, '+ ' + (it.length - 2), 11, 'r', C.mut);
      r.addSpacer(); w.addSpacer(5);
    }
    w.addSpacer(); return;
  }
  const g = w.addStack(); g.layoutHorizontally(); g.spacing = fam === 'small' ? 2 : 4;
  for (let i = 0; i < 7; i++) {
    const d = addD(m0, i), it = list.filter(o => dk(o.st) === dk(d) || (o.ad && o.st <= d && o.en > d)), isT = dk(d) === dk(now);
    const c = g.addStack(); c.layoutVertically(); c.url = APP + '?d=' + dk(d); c.size = new Size(fam === 'small' ? 15 : 44, 0);
    const a = c.addStack(); a.addSpacer(); txt(a, WD[i].slice(0, fam === 'small' ? 1 : 2), 10, 's', isT ? C.red : C.mut); a.addSpacer();
    const n = c.addStack(); n.addSpacer(); const nn = n.addStack(); nn.size = new Size(fam === 'small' ? 15 : 24, fam === 'small' ? 15 : 24); nn.cornerRadius = fam === 'small' ? 7.5 : 12; nn.centerAlignContent(); if (isT) nn.backgroundColor = C.red; nn.addSpacer(); txt(nn, String(d.getDate()), fam === 'small' ? 9 : 13, isT ? 'b' : 'm', isT ? C.redT : C.ink); nn.addSpacer(); n.addSpacer();
    c.addSpacer(4);
    if (fam === 'small') { const dots = c.addStack(); dots.layoutVertically(); dots.spacing = 2; for (const o of it.slice(0, 4)) { const q = dots.addStack(); q.addSpacer(); const dd = q.addStack(); dd.size = new Size(5, 5); dd.cornerRadius = 2.5; dd.backgroundColor = new Color(o.col); q.addSpacer(); } }
    else for (const o of it.slice(0, 3)) { const x = c.addStack(); x.backgroundColor = new Color(o.col, 0.18); x.cornerRadius = 3; x.setPadding(1, 3, 1, 2); const t = txt(x, o.t, 8, 'm', C.ink, 1); t.minimumScaleFactor = 0.8; x.addSpacer(); c.addSpacer(2); }
    if (fam !== 'small' && it.length > 3) txt(c, '+' + (it.length - 3), 8, 'r', C.mut);
  }
  w.addSpacer();
  if (fam === 'small') { const nx = upcoming(D, now, 30).filter(o => !o.ad || dayDiff(now, o.st) > 0)[0]; if (nx) row(w, nx, now, 12, true); }
}
function kw(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); return Math.ceil(((t - new Date(Date.UTC(t.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7); }
function grid(st, D, now, cell, fs) {
  const f = new Date(now.getFullYear(), now.getMonth(), 1), start = mondayOf(f), list = occ(D, start, addD(start, 42)), busy = new Set();
  for (const o of list) { if (o.ad) { for (let d = new Date(o.st); d < o.en; d = addD(d, 1)) busy.add(dk(d)); } else busy.add(dk(o.st)); }
  const h = st.addStack(); h.layoutHorizontally(); h.spacing = 0;
  for (let i = 0; i < 7; i++) { const c = h.addStack(); c.size = new Size(cell, fs + 4); c.centerAlignContent(); txt(c, WD[i].slice(0, 1), fs - 1, 's', C.mut); }
  for (let r = 0; r < 6; r++) {
    if (r >= 4 && addD(start, r * 7).getMonth() !== now.getMonth()) break; const rowS = st.addStack(); rowS.layoutHorizontally();
    for (let i = 0; i < 7; i++) {
      const d = addD(start, r * 7 + i), inM = d.getMonth() === now.getMonth(), isT = dk(d) === dk(now);
      const c = rowS.addStack(); c.size = new Size(cell, cell); c.layoutVertically(); c.url = APP + '?d=' + dk(d);
      const n = c.addStack(); n.addSpacer(); const nn = n.addStack(); nn.size = new Size(fs + 7, fs + 7); nn.cornerRadius = (fs + 7) / 2; nn.centerAlignContent(); if (isT) nn.backgroundColor = C.red;
      nn.addSpacer(); txt(nn, inM ? String(d.getDate()) : '', fs, isT ? 'b' : 'r', isT ? C.redT : C.ink); nn.addSpacer(); n.addSpacer();
      const dt = c.addStack(); dt.addSpacer(); const dd = dt.addStack(); dd.size = new Size(4, 4); dd.cornerRadius = 2; if (inM && busy.has(dk(d)) && !isT) dd.backgroundColor = C.mut; dt.addSpacer();
    }
  }
}
function vMonth(w, D, now, fam) {
  if (fam === 'small') { txt(w, MON[now.getMonth()].toUpperCase(), 11, 's', C.red); w.addSpacer(2); grid(w, D, now, 18, 9); w.addSpacer(); return; }
  if (fam === 'medium') {
    const s = w.addStack(); s.layoutHorizontally(); s.spacing = 12;
    const l = s.addStack(); l.layoutVertically(); txt(l, MON[now.getMonth()].toUpperCase(), 11, 's', C.red); l.addSpacer(2); grid(l, D, now, 18, 9);
    const r = s.addStack(); r.layoutVertically(); const list = upcoming(D, now, 30).slice(0, 3);
    txt(r, 'Als Nächstes', 11, 's', C.mut); r.addSpacer(4); if (!list.length) txt(r, 'Nichts geplant', 13, 's', C.mut);
    for (const o of list) { row(r, o, now, 12, true); r.addSpacer(5); } r.addSpacer(); return;
  }
  const hd = w.addStack(); txt(hd, MON[now.getMonth()] + ' ' + now.getFullYear(), 17, 'b', C.ink); hd.addSpacer(); txt(hd, 'KW ' + kw(now), 11, 's', C.mut);
  const f = new Date(now.getFullYear(), now.getMonth(), 1), weeks = Math.ceil((wdi(f) + new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()) / 7);
  w.addSpacer(6); grid(w, D, now, 34, 13); w.addSpacer(8);
  const n = Math.max(0, Math.floor((356 - 26 - 17 - weeks * 34 - 8) / 40));
  for (const o of upcoming(D, now, 30).slice(0, n)) { row(w, o, now, 13, true); w.addSpacer(5); }
  w.addSpacer();
}
// Sperrbildschirm
function vLock(w, D, now, fam) {
  const o = upcoming(D, now, 14).filter(x => !x.ad || dayDiff(now, x.st) > 0)[0];
  if (fam === 'accessoryInline') { txt(w, o ? (dayDiff(now, o.st) ? WD[wdi(o.st)] + ' ' : '') + (o.ad ? '' : hm(o.st) + ' ') + o.t : 'Keine Termine'); return; }
  if (fam === 'accessoryCircular') { const n = upcoming(D, now, 1).filter(x => dayDiff(now, x.st) <= 0).length; const s = w.addStack(); s.layoutVertically(); s.centerAlignContent(); txt(s, WD[wdi(now)], 10, 's'); txt(s, String(now.getDate()), 20, 'b'); txt(s, n ? n + ' T.' : '', 9, 'r'); return; }
  if (!o) { txt(w, 'Keine Termine', 13, 's'); return; }
  txt(w, (o.ad ? dayLabel(o.st, now) : dayDiff(now, o.st) ? dayLabel(o.st, now) + ', ' + hm(o.st) : hm(o.st) + ' Uhr'), 12, 's');
  txt(w, o.t, 14, 'b', null, o.loc ? 1 : 2); if (o.loc) txt(w, o.loc, 11, 'r', null, 1);
}

// ---------- Start ----------
async function build(fam, mode) {
  const w = new ListWidget(), now = new Date(), lock = /^accessory/.test(fam);
  if (!lock) { w.backgroundColor = C.bg; w.setPadding(14, 14, 12, 14); }
  w.url = APP; w.refreshAfterDate = new Date(Date.now() + 15 * 6e4);
  let D;
  try { D = await data(); } catch (e) { txt(w, 'Lune', 13, 's', lock ? null : C.red); txt(w, why(e), lock ? 10 : 11, 'r', lock ? null : C.mut, 5); return w; }
  if (D.login) { txt(w, 'Lune', 13, 's', lock ? null : C.red); txt(w, 'Bitte in Scriptable einmal auf „Lune“ tippen und anmelden.', lock ? 11 : 12, 'r', lock ? null : C.mut, 4); return w; }
  if (lock) vLock(w, D, now, fam);
  else if (mode === 'naechster') vNext(w, D, now, fam);
  else if (mode === 'woche') vWeek(w, D, now, fam);
  else if (mode === 'monat') vMonth(w, D, now, fam);
  else vHeute(w, D, now, fam);
  if (D.old && !lock) { const s = w.addStack(); txt(s, 'Offline, Stand ' + hm(new Date(D.at)), 9, 'r', C.mut); }
  return w;
}
const MODE = String(args.widgetParameter || '').toLowerCase().replace('ä', 'ae').trim();
if (config.runsInWidget) { Script.setWidget(await build(config.widgetFamily, MODE)); }
else {
  if (!kcGet('rt')) { await login(); }
  if (kcGet('rt')) { try { await data(); } catch (e) { const x = new Alert(); x.title = 'Daten konnten nicht geladen werden'; x.message = why(e) + '\n\nGenau: ' + String((e && e.message) || e).slice(0, 300); x.addAction('OK'); await x.presentAlert(); } }
  const a = new Alert(); a.title = 'Lune-Widget'; a.message = kcGet('rt') ? 'Angemeldet. Vorschau ansehen:' : 'Nicht angemeldet.';
  const opts = kcGet('rt') ? [['Heute', 'heute'], ['Nächster Termin', 'naechster'], ['Woche', 'woche'], ['Monat', 'monat']] : [];
  for (const [n] of opts) a.addAction(n);
  a.addAction(kcGet('rt') ? 'Abmelden' : 'Anmelden'); a.addCancelAction('Fertig');
  const i = await a.presentAlert();
  if (i >= 0 && i < opts.length) { const s = new Alert(); s.title = 'Größe'; ['Klein', 'Mittel', 'Groß'].forEach(x => s.addAction(x)); const k = await s.presentAlert(); const fam = ['small', 'medium', 'large'][k] || 'medium'; const w = await build(fam, opts[i][1]); await (fam === 'small' ? w.presentSmall() : fam === 'large' ? w.presentLarge() : w.presentMedium()); }
  else if (i === opts.length) { if (kcGet('rt')) { kcSet('rt', ''); kcSet('at', ''); kcSet('exp', ''); } else await login(); }
}
Script.complete();
