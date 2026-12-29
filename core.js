/* Lune – Kern: Zustand, Speicher, Datum, Feiertage, Wiederholungen.
   Drei Skripte (core.js, ui.js, cloud.js) teilen sich den globalen Namensraum: nie zwei Funktionen gleichen Namens anlegen. */
'use strict';
const CFG = window.LUNE_CONFIG || {};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

/* ---------- Zustand ---------- */
const DEF = {
  v: 1, onb: 0, name: '',
  set: { land: '', hol: 1, spec: 1, kw: 0, lumi: 1, lsk: 1, cyc: 0, arm: 1, al: 15, alAd: -540, def: '', theme: 'auto', hide: {}, view: 'm', push: 0, pRem: 1, pnew: 1, pOth: 0, ferOn: 1, fer: null, pcol: '', byp: {}, home: null, wx: 1, goMode: 'car', pAm: 1, amT: '07:30', pGo: 0, goSrc: 'gps', goBuf: 10, news: ['ts'], pNw: 1, cost: {}, cpay: {}, hcal: '', hday: 5 },
  cals: {}, // id → {id, name, color, kind, owner, loc}
  mem: {},  // cal id → [{user_id, name, role}]
  ev: {}    // id → {id, cal, d:{t, ad, s, e, loc, note, rr, al}, del, ua, cb, ub}
};
let S = clone(DEF);
const MDEF = { uid: '', cur: '', dirty: {}, cdirty: {}, pdirty: 0, known: {} };
let M = clone(MDEF);

let DB0 = null;
function idbOpen() {
  if (DB0) return DB0;
  DB0 = new Promise((ok, no) => { const r = indexedDB.open('lune', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => { DB0 = null; no(r.error); }; });
  return DB0;
}
async function kvGet(k) { const db = await idbOpen(); return new Promise((ok, no) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function kvSet(k, v) { const db = await idbOpen(); return new Promise((ok, no) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); }
let saveT;
function save(now) { clearTimeout(saveT); const f = () => kvSet('state', S).catch(() => {}); if (now) f(); else saveT = setTimeout(f, 250); }
function fixS() {
  S = Object.assign(clone(DEF), S || {});
  S.set = Object.assign(clone(DEF.set), S.set || {});
  if (!S.set.hide || typeof S.set.hide !== 'object') S.set.hide = {};
  if (!S.set.byp || typeof S.set.byp !== 'object') S.set.byp = {};
  for (const k of ['cals', 'mem', 'ev']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
  for (const [id, e] of Object.entries(S.ev)) if (!e || !e.d || !e.d.s) delete S.ev[id];
  // es gibt immer einen persönlichen Kalender
  if (!Object.values(S.cals).some(c => c.kind === 'own')) { const id = 'own-' + rid(); S.cals[id] = { id, name: 'Persönlich', color: '#0090FF', kind: 'own', owner: '', loc: 1 }; }
  if (!S.cals[S.set.def]) S.set.def = ownCal().id;
}
const ownCal = () => Object.values(S.cals).find(c => c.kind === 'own' && (!CL.uid || c.owner === CL.uid || c.loc)) || Object.values(S.cals).find(c => c.kind === 'own') || Object.values(S.cals)[0];

/* ---------- Datum ---------- */
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON3 = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const WD2 = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const p2 = n => String(n).padStart(2, '0');
const dk = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const tk = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
const pd = k => { const [y, m, d] = String(k).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
function pdt(s) { if (String(s).length <= 10) return pd(s); const [a, b] = String(s).split('T'); const d = pd(a); const [h, m] = b.split(':').map(Number); d.setHours(h || 0, m || 0, 0, 0); return d; }
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wdi = d => (d.getDay() + 6) % 7; // 0 = Montag
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addD(x, -wdi(x)); };
const dayDiff = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
function kwOf(d) { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); t.setDate(t.getDate() + 3 - wdi(t)); const y1 = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - y1) / 864e5 - 3 + wdi(y1)) / 7); }
const fmtD = (d, y) => d.getDate() + '. ' + MON[d.getMonth()] + (y ? ' ' + d.getFullYear() : '');
const fmtDL = d => WD[wdi(d)] + ', ' + fmtD(d, d.getFullYear() !== new Date().getFullYear());

/* ---------- Feiertage ---------- */
const LAND = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz', SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
const HCACHE = {};
// h: 1 = gesetzlicher Feiertag (rot), 0 = besonderer Tag (grau)
function holYear(y, land) {
  const key = y + land; if (HCACHE[key]) return HCACHE[key];
  const E = easter(y), L = land, out = [];
  const add = (d, n, h, only, note) => { if (only && !only.includes(L)) return; out.push({ k: dk(d), n, h, note: note || '' }); };
  const D = (m, d) => new Date(y, m - 1, d);
  add(D(1, 1), 'Neujahr', 1);
  add(D(1, 6), 'Heilige Drei Könige', 1, ['BW', 'BY', 'ST']);
  if (y >= 2019) add(D(3, 8), 'Frauentag', 1, y >= 2023 ? ['BE', 'MV'] : ['BE']);
  add(addD(E, -2), 'Karfreitag', 1);
  add(E, 'Ostersonntag', 1);
  add(addD(E, 1), 'Ostermontag', 1);
  add(D(5, 1), 'Tag der Arbeit', 1);
  add(addD(E, 39), 'Christi Himmelfahrt', 1);
  add(addD(E, 49), 'Pfingstsonntag', 1);
  add(addD(E, 50), 'Pfingstmontag', 1);
  add(addD(E, 60), 'Fronleichnam', 1, ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']);
  add(D(8, 15), 'Mariä Himmelfahrt', 1, ['SL', 'BY'], L === 'BY' ? 'In Bayern nur in Gemeinden mit überwiegend katholischer Bevölkerung.' : '');
  if (y >= 2019) add(D(9, 20), 'Weltkindertag', 1, ['TH']);
  add(D(10, 3), 'Tag der Deutschen Einheit', 1);
  add(D(10, 31), 'Reformationstag', 1, ['BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH']);
  add(D(11, 1), 'Allerheiligen', 1, ['BW', 'BY', 'NW', 'RP', 'SL']);
  const bb = D(11, 22); while (bb.getDay() !== 3) bb.setDate(bb.getDate() - 1);
  add(bb, 'Buß- und Bettag', 1, ['SN']);
  add(D(12, 25), '1. Weihnachtstag', 1);
  add(D(12, 26), '2. Weihnachtstag', 1);
  // besondere Tage (keine Feiertage)
  const sun = (m, from, dir) => { const d = D(m, from); while (d.getDay() !== 0) d.setDate(d.getDate() + dir); return d; };
  add(D(2, 14), 'Valentinstag', 0);
  add(addD(E, -52), 'Weiberfastnacht', 0);
  add(addD(E, -48), 'Rosenmontag', 0);
  add(addD(E, -46), 'Aschermittwoch', 0);
  add(addD(E, -7), 'Palmsonntag', 0);
  add(addD(E, -3), 'Gründonnerstag', 0);
  add(sun(3, 31, -1), 'Beginn der Sommerzeit', 0);
  const mu = sun(5, 1, 1); mu.setDate(mu.getDate() + 7); add(mu, 'Muttertag', 0);
  add(addD(E, 39), 'Vatertag', 0);
  add(sun(10, 1, 1), 'Erntedankfest', 0);
  add(sun(10, 31, -1), 'Ende der Sommerzeit', 0);
  add(D(10, 31), 'Halloween', 0);
  add(D(11, 11), 'Martinstag', 0);
  const adv4 = sun(12, 24, -1);
  add(addD(adv4, -35), 'Volkstrauertag', 0);
  add(addD(adv4, -28), 'Totensonntag', 0);
  for (let i = 1; i <= 4; i++) add(addD(adv4, -7 * (4 - i)), i + '. Advent', 0);
  add(D(12, 6), 'Nikolaus', 0);
  add(D(12, 24), 'Heiligabend', 0);
  add(D(12, 31), 'Silvester', 0);
  return HCACHE[key] = out;
}
// Feiertage und besondere Tage eines Tages (gemäß Einstellungen)
function holOn(k) {
  if (!S.set.hol && !S.set.spec) return [];
  return holYear(+k.slice(0, 4), S.set.land || '').filter(h => h.k === k && (h.h ? S.set.hol : S.set.spec));
}

/* ---------- Wiederholung ---------- */
// d.rr = {f: 'd'|'w'|'m'|'y', i: Abstand, wd: [0..6] (nur wöchentlich), u: 'YYYY-MM-DD' Ende (inklusive)}, d.ex = ['YYYY-MM-DD', …] ausgelassene Termine
const evEnd = d => d.ad ? addD(pd(d.e || d.s), 1) : pdt(d.e || d.s);
function occOf(e, from, to) {
  const d = e.d, s0 = pdt(d.s), e0 = evEnd(d), dur = Math.max(0, e0 - s0), out = [];
  const rr = d.rr;
  if (!rr || !rr.f) { if (e0 > from && s0 < to || (+s0 === +e0 && s0 >= from && s0 < to)) out.push(s0); return out; }
  const until = rr.u ? addD(pd(rr.u), 1) : null, ex = new Set(d.ex || []), iv = Math.max(1, rr.i || 1);
  const hh = s0.getHours(), mm = s0.getMinutes(), durD = Math.ceil(dur / 864e5) + 1;
  const mk = (y, m, day) => new Date(y, m, day, hh, mm);
  let stop = false;
  const push = st => {
    if (st >= to || (until && st >= until)) { stop = true; return; }
    if (st < s0) return;
    const en = new Date(+st + dur);
    if ((en > from || (dur === 0 && st >= from)) && !ex.has(dk(st))) out.push(st);
  };
  const back = Math.max(0, dayDiff(s0, from) - durD);
  if (rr.f === 'd') {
    for (let n = Math.floor(back / iv), c = 0; !stop && c < 1000; n++, c++) push(mk(s0.getFullYear(), s0.getMonth(), s0.getDate() + n * iv));
  } else if (rr.f === 'w') {
    const w0 = mondayOf(s0), wds = (rr.wd && rr.wd.length ? [...rr.wd] : [wdi(s0)]).sort();
    for (let n = Math.max(0, Math.floor((back - 7) / (7 * iv))), c = 0; !stop && c < 600; n++, c++)
      for (const w of wds) { if (stop) break; push(mk(w0.getFullYear(), w0.getMonth(), w0.getDate() + n * 7 * iv + w)); }
  } else if (rr.f === 'm') {
    const md = (from.getFullYear() - s0.getFullYear()) * 12 + from.getMonth() - s0.getMonth();
    for (let n = Math.max(0, Math.floor((md - 1 - Math.floor(durD / 28)) / iv)), c = 0; !stop && c < 400; n++, c++) {
      const st = mk(s0.getFullYear(), s0.getMonth() + n * iv, s0.getDate());
      if (st.getDate() !== s0.getDate()) { if (st >= to) break; continue; } // Monat ohne diesen Tag (z. B. 31.) wird übersprungen
      push(st);
    }
  } else if (rr.f === 'y') {
    for (let n = Math.max(0, from.getFullYear() - s0.getFullYear() - 1 - Math.floor(durD / 365)), c = 0; !stop && c < 300; n++, c++) {
      const st = mk(s0.getFullYear() + n * iv, s0.getMonth(), s0.getDate());
      if (st.getMonth() !== s0.getMonth()) { if (st >= to) break; continue; } // 29. Februar nur in Schaltjahren
      push(st);
    }
  }
  return out;
}
function rrText(rr) {
  if (!rr || !rr.f) return 'Nie';
  let t = rr.f === 'd' ? 'Täglich' : rr.f === 'w' ? (rr.i > 1 ? 'Alle ' + rr.i + ' Wochen' : 'Wöchentlich') : rr.f === 'm' ? (rr.i > 1 ? 'Alle ' + rr.i + ' Monate' : 'Monatlich') : 'Jährlich';
  if (rr.f === 'd' && rr.i > 1) t = 'Alle ' + rr.i + ' Tage';
  if (rr.f === 'w' && rr.wd && rr.wd.length === 1 && rr.i > 1) t += ', ' + WD[rr.wd[0]].toLowerCase() + 's';
  if (rr.f === 'w' && rr.wd && rr.wd.length > 1) t += ' am ' + rr.wd.slice().sort().map(w => WD2[w]).join(', ');
  if (rr.u) t += ', bis ' + fmtD(pd(rr.u), true);
  return t;
}

/* ---------- Einträge aus Lumi und armoire (gerätelokal zwischengespeichert) ---------- */
let EXT = (() => { try { return JSON.parse(localStorage.getItem('lune-ext') || 'null') || {}; } catch (e) { return {}; } })();
const XCOL = { lsk: '#B07A5A', lumi: '#4E7356', cyc: '#C9705A', arm: '#9A6B4F', hol: '#E5484D' };
const CYN = { m: 'Periode', pm: 'Periode (erwartet)', pre: 'Periode kommt bald' };
function extOcc(from, to) {
  const out = [];
  const days = EXT.lumi && EXT.lumi.days;
  if (days && S.set.lumi) for (const [k, o] of Object.entries(days)) {
    const d = pd(k); if (d < from || d >= to || !o || !o.t) continue;
    const n = o.t === 'kraft' ? 'Training' + (o.n ? ': ' + o.n : '') : (o.n || 'Cardio');
    out.push({ x: 'lumi', id: 'lumi@' + k, t: n, ad: 1, s: d, e: addD(d, 1), col: XCOL.lumi, done: !!o.done, src: 'Lumi' });
  }
  // Skincare-Updates aus Lumi: Termin mit Uhrzeit, 10 Minuten
  const sk = EXT.lumi && EXT.lumi.sk;
  if (Array.isArray(sk) && S.set.lsk !== 0) for (const o of sk) {
    if (!o || !/^\d{4}-\d{2}-\d{2}$/.test(o.at || '')) continue;
    const tm = /^\d{2}:\d{2}$/.test(o.t || '') ? o.t : '20:00', s = pdt(o.at + 'T' + tm); if (s < from || s >= to) continue;
    out.push({ x: 'lsk', id: 'lsk@' + o.at, t: 'Skincare Routine Update', ad: 0, s, e: new Date(+s + 10 * 6e4), col: XCOL.lsk, src: 'Lumi' });
  }
  const t = EXT.trip;
  if (t && S.set.arm && t.from && t.to) {
    const a = pd(t.from), b = addD(pd(t.to), 1);
    if (b > from && a < to) out.push({ x: 'arm', id: 'arm@' + t.from, t: t.dest ? 'Reise nach ' + t.dest : 'Reise', ad: 1, s: a, e: b, col: XCOL.arm, src: 'armoire' });
  }
  if (typeof ferOcc === 'function') out.push(...ferOcc(from, to));
  return out;
}
// Zyklus (nur für dich, nie in gemeinsamen Kalendern): Markierung am Tag
function cycOn(k) { const o = S.set.cyc && EXT.lumi && EXT.lumi.days && EXT.lumi.days[k]; return o && o.cy ? o.cy : ''; }

/* ---------- Alle Termine eines Zeitraums ---------- */
function calOf(e) { return S.cals[e.cal]; }
function visible(e) { return !e.del && S.cals[e.cal] && !S.set.hide[e.cal]; }
// liefert sortierte Vorkommen {id, e (Termin oder null), t, ad, s, e2, col, x}
function occ(from, to) {
  const out = [];
  for (const e of Object.values(S.ev)) {
    if (!visible(e)) continue;
    const c = calOf(e), dur = evEnd(e.d) - pdt(e.d.s);
    for (const st of occOf(e, from, to)) out.push({ id: e.id, key: e.id + '@' + dk(st), ev: e, t: evTitle(e, st), ad: !!e.d.ad, s: st, en: new Date(+st + dur), col: evCol(e, c), loc: e.d.loc || '', done: hhDone(e) && !ckOpen(e, dk(st)).length });
  }
  for (const o of extOcc(from, to)) out.push({ id: o.id, key: o.id, ev: null, t: o.t, ad: o.ad === 0 ? 0 : 1, s: o.s, en: o.e, col: o.col, x: o.x, done: o.done, src: o.src, soft: o.soft });
  return out.sort((a, b) => (b.ad - a.ad) || (a.s - b.s) || ((b.en - b.s) - (a.en - a.s)) || a.t.localeCompare(b.t));
}
function dayOcc(k) { const d = pd(k); return occ(d, addD(d, 1)); }
const multi = o => o.ad || dayDiff(o.s, new Date(+o.en - 1)) > 0;
// Textfarbe auf farbigem Grund
function fg(hex) { const h = String(hex).replace('#', ''); if (h.length < 6) return '#fff'; const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#1C1C1E' : '#fff'; }
const tint = (hex, a) => `color-mix(in srgb, ${hex} ${a}%, transparent)`;
const CCOL = ['#E5484D', '#F76B15', '#FFC53D', '#30A46C', '#12A594', '#0090FF', '#3E63DD', '#6E56CF', '#D6409F', '#A18072', '#8D8D86'];

/* ---------- Erinnerungen (solange Lune offen ist) ---------- */
const ALT = [[-1, 'Keine'], [0, 'Zum Termin'], [5, '5 Minuten vorher'], [15, '15 Minuten vorher'], [30, '30 Minuten vorher'], [60, '1 Stunde vorher'], [120, '2 Stunden vorher'], [1440, '1 Tag vorher'], [2880, '2 Tage vorher'], [10080, '1 Woche vorher']];
const ALA = [[-1, 'Keine'], [-540, 'Am Tag (9 Uhr)'], [900, '1 Tag vorher (9 Uhr)'], [2340, '2 Tage vorher (9 Uhr)'], [9540, '1 Woche vorher (9 Uhr)']];
const alText = (v, ad) => ((ad ? ALA : ALT).find(x => x[0] === v) || [0, v + ' Minuten vorher'])[1];
