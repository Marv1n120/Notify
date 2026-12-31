/* Lune – Extras: Schulferien, Geburtstage, Checklisten, Farbe je Person, Wetter, Fahrzeit, Kommentare und Fotos */
'use strict';
ICO.cam = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const lsJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const lsS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* ---------- Schulferien (OpenHolidays API, auf dem Gerät zwischengespeichert) ---------- */
let FER = lsJ('lune-fer', { at: {}, d: {} });
const FCOL = '#3E9BD4';
// gewählte Bundesländer; ohne eigene Wahl das Bundesland aus den Einstellungen
function ferL() { return Array.isArray(S.set.fer) ? S.set.fer.filter(l => LAND[l]) : (S.set.land ? [S.set.land] : []); }
let FERB = 0;
async function ferGet(force) {
  if (FERB || !navigator.onLine || !S.set.ferOn) return;
  const y = new Date().getFullYear(), todo = ferL().filter(l => force || !FER.at[l] || Date.now() - FER.at[l] > 7 * 864e5);
  if (!todo.length) return;
  FERB = 1; let ch = 0;
  for (const l of todo) {
    try {
      const r = await fetch(`https://openholidaysapi.org/SchoolHolidays?countryIsoCode=DE&subdivisionCode=DE-${l}&languageIsoCode=DE&validFrom=${y}-01-01&validTo=${y + 1}-12-31`, { headers: { accept: 'application/json' } });
      if (!r.ok) continue;
      const a = await r.json(); if (!Array.isArray(a)) continue;
      const out = [], seen = {};
      for (const x of a) {
        const nm = (Array.isArray(x.name) && ((x.name.find(z => z.language === 'DE') || x.name[0] || {}).text)) || 'Ferien';
        const s = String(x.startDate || '').slice(0, 10), e = String(x.endDate || '').slice(0, 10);
        if (!/^\d{4}-\d\d-\d\d$/.test(s) || !/^\d{4}-\d\d-\d\d$/.test(e) || e < s) continue;
        const n = String(nm).slice(0, 40), k = s + e + n; if (seen[k]) continue; seen[k] = 1;
        out.push({ n, s, e });
      }
      FER.d[l] = out; FER.at[l] = Date.now(); ch = 1;
    } catch (e) { console.warn(e); }
  }
  FERB = 0;
  if (ch) { lsS('lune-fer', FER); if (!U.sh) { U.keepY = 1; render(); } else if (U.sh.t === 'cals' || U.sh.t === 'day') { U.dirtyView = 1; keepSh(); } }
}
function ferOcc(from, to) {
  if (!S.set.ferOn) return [];
  const ls = ferL(), g = {};
  for (const l of ls) for (const f of FER.d[l] || []) { const k = f.s + '|' + f.e + '|' + f.n; (g[k] = g[k] || { f, l: [] }).l.push(l); }
  const out = [];
  for (const { f, l } of Object.values(g)) {
    const a = pd(f.s), b = addD(pd(f.e), 1); if (!(b > from && a < to)) continue;
    out.push({ x: 'fer', id: 'fer@' + f.s + '@' + f.n, t: f.n + (ls.length > 1 ? ' (' + l.join(', ') + ')' : ''), ad: 1, s: a, e: b, col: FCOL, src: 'Schulferien', soft: 1 });
  }
  return out;
}
function ferGrp() {
  const on = S.set.ferOn, ls = ferL();
  const known = ls.some(l => FER.at[l]), none = ls.length && known && !ls.some(l => (FER.d[l] || []).length);
  return `<div class="grp">${xRow('ferOn', FCOL, 'Schulferien', on ? (ls.length ? ls.map(l => LAND[l]).join(', ') : 'Bitte Bundesland antippen') : 'Aus')}
    ${on ? `<div class="chips">${Object.entries(LAND).map(([k, n]) => `<button class="chip${ls.includes(k) ? ' on' : ''}" data-a="ferl" data-v="${k}">${n}</button>`).join('')}</div>` : ''}</div>
    ${on ? `<p class="hint" style="margin:-6px 4px 14px">${none ? 'Für dieses Jahr sind noch keine Ferien veröffentlicht. ' : ''}${!navigator.onLine && !known ? 'Die Ferien werden geholt, sobald du online bist. ' : ''}Mehrere Bundesländer gehen auch, zum Beispiel wenn ihr in verschiedenen wohnt.</p>` : ''}`;
}
Object.assign(H, {
  ferl(l) {
    const ls = ferL(); S.set.fer = ls.includes(l) ? ls.filter(x => x !== l) : [...ls, l];
    prefsDirty(); U.dirtyView = 1; keepSh(); ferGet();
  }
});

/* ---------- Farbe je Person in gemeinsamen Kalendern ---------- */
function evCol(e, c) {
  const m = S.mem[c.id];
  if (m && m.length > 1 && !(S.set.byp || {})[c.id] && e.cb) { const p = m.find(x => x.user_id === e.cb); if (p && p.color) return p.color; }
  return c.color;
}
const PCOL = ['#E5484D', '#F76B15', '#E2A336', '#30A46C', '#12A594', '#0090FF', '#3E63DD', '#6E56CF', '#D6409F', '#A18072'];
function pcolGrp(id) {
  const mine = S.set.pcol || '';
  return `<div class="grp"><div class="row" style="border:0;padding-bottom:0"><span class="lb sm mut">Deine Farbe in gemeinsamen Kalendern</span></div><div class="cols">${PCOL.map(x => `<button style="background:${x}" class="${x === mine ? 'on' : ''}" data-a="pcol" data-v="${x}" aria-label="Farbe"></button>`).join('')}</div>
    ${id ? `<div class="row"><div class="lb"><div>Farben nach Person</div><div class="xs mut">Termine in der Farbe der Person, die sie eingetragen hat</div></div>${tgl(!(S.set.byp || {})[id], 'byp', id)}</div>` : ''}</div>`;
}
Object.assign(H, {
  pcol(v) { S.set.pcol = S.set.pcol === v ? '' : v; prefsDirty(); cColSync(); U.dirtyView = 1; keepSh(); },
  byp(id) { S.set.byp = Object.assign({}, S.set.byp); if (S.set.byp[id]) delete S.set.byp[id]; else S.set.byp[id] = 1; prefsDirty(); U.dirtyView = 1; keepSh(); }
});
async function cColSync() {
  for (const l of Object.values(S.mem)) for (const m of l) if (m.user_id === CL.uid) m.color = S.set.pcol || '';
  save();
  if (!sb || !CL.uid || !MCOL) return;
  try { await sb.from('kal_members').update({ color: S.set.pcol || '' }).eq('user_id', CL.uid); } catch (e) {}
}
let MCOL = 1; // gibt es die Spalte color schon (setup.sql neu ausgeführt)?

/* ---------- Geburtstage ---------- */
const bdName = t => String(t || '').replace(/^\s*geburtstag(\s+von)?\s*/i, '').replace(/\s+hat\s+geburtstag\s*$/i, '').trim() || 'Geburtstag';
function evTitle(e, st) {
  const d = e.d; if (!d.bd) return d.t || 'Neuer Termin';
  const age = d.bd.y ? st.getFullYear() - d.bd.y : 0;
  return 'Geburtstag ' + bdName(d.t) + (age > 0 && age < 130 ? ' (' + age + ')' : '');
}
function bdLine(o) {
  const d = o.ev && o.ev.d; if (!d || !d.bd) return '';
  const n = dayDiff(new Date(), o.s), age = d.bd.y ? o.s.getFullYear() - d.bd.y : 0, nm = bdName(d.t);
  const when = n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n > 1 && n <= 60 ? 'In ' + n + ' Tagen' : '';
  if (!when && !age) return '';
  return `<p class="sm mut" style="margin:-8px 4px 14px">${when ? when + (age > 0 ? ' wird ' + esc(nm) + ' ' + age : ' hat ' + esc(nm) + ' Geburtstag') : esc(nm) + ' wird ' + age}.</p>`;
}

/* ---------- Checkliste am Termin (abgehakt je Vorkommen, z. B. jedes Jahr neu) ---------- */
function ckState(e, k) { return ((e.d.ckd || {})[k] || []); }
function ckOpen(e, k) { const dn = ckState(e, k); return (e.d.ck || []).filter(x => x.t && !dn.includes(x.i)); }
function ckTxt(o) { const e = o.ev; if (!e || !(e.d.ck || []).length) return ''; const all = e.d.ck.length, op = ckOpen(e, dk(o.s)).length; return (all - op) + ' von ' + all + ' erledigt'; }
function ckEd(d) {
  const ck = d.ck || [];
  return `<div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">CHECKLISTE</div><div class="grp" id="ckg">${ck.map(x => `<div class="row"><span class="ck" style="border-color:var(--line)"></span><input class="cki" data-i="${esc(x.i)}" value="${esc(x.t)}" placeholder="Zum Beispiel: Geschenk kaufen" maxlength="80" autocomplete="off"><button class="ib" data-a="ckx" data-v="${esc(x.i)}" aria-label="Entfernen" style="color:var(--mut);font-size:20px">×</button></div>`).join('')}
    <div class="row${ck.length ? '' : ' nb'}"><button class="lk" style="color:var(--red);font-size:15px" data-a="cka">+ Punkt hinzufügen</button></div></div>`;
}
function ckRead(d) { const ns = document.querySelectorAll('.cki'); if (!ns.length && !(d.ck || []).length) return; const m = {}; for (const n of ns) m[n.dataset.i] = n.value; d.ck = (d.ck || []).map(x => ({ i: x.i, t: m[x.i] != null ? m[x.i] : x.t })); }
// Link zum Erledigen eines Checklisten-Punkts: Kino-Tickets, Zug, Tisch, Geschenk, sonst Suche
function ckUrl(t, d) {
  const T = String(t || ''), L = T.toLowerCase(), title = String((d && d.t) || ''), loc = String((d && d.loc) || ''), tl = title.toLowerCase();
  if (!/(kaufen|besorgen|buchen|reservieren|bestellen|vorbestellen|ausleihen|leihen)$/.test(L)) return null;
  const g = q => 'https://www.google.com/search?q=' + encodeURIComponent(q.replace(/\s+/g, ' ').trim());
  const where = loc || (title.match(/\b(?:in|im)\s+(\p{Lu}[\p{L}-]+)/u) || [])[1] || '';
  const film = (title.split(':')[1] || '').replace(/\s+mit\s+.*$/i, '').replace(where ? new RegExp('\\s*\\b' + where.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i') : /$^/, '').trim();
  if (/(ticket|karte)/.test(L)) {
    if (/kino|film/.test(tl) || /kino/.test(L)) return g('Kino ' + where + ' ' + film + ' Tickets');
    if (/zug|bahn/.test(L) || /fahrt|zug|bahn/.test(tl)) return 'https://www.bahn.de/';
    if (/flug/.test(L + tl)) return 'https://www.google.com/travel/flights?hl=de&q=' + encodeURIComponent('Flug nach ' + (loc || title.replace(/^.*nach\s+/i, '')));
    return g(title.replace(/\s+mit\s+.*$/i, '') + ' ' + where + ' Tickets');
  }
  if (/(zug|bahn)/.test(L)) return 'https://www.bahn.de/';
  if (/flug/.test(L)) return 'https://www.google.com/travel/flights?hl=de&q=' + encodeURIComponent('Flug nach ' + (loc || title.replace(/^.*nach\s+/i, '')));
  if (/hotel|unterkunft|zimmer/.test(L)) return g('Hotel ' + (loc || title.replace(/^.*nach\s+/i, '')));
  if (/tisch/.test(L) || /reservieren$/.test(L)) return g(title.replace(/\s+mit\s+.*$/i, '').replace(/^(essen|abendessen|brunch|frühstück)\s*/i, 'Restaurant ') + ' ' + where + ' reservieren');
  if (/geschenk/.test(L)) { const who = d && d.bd ? title : (title.match(/geburtstag\s+(?:von\s+)?(\S+)/i) || [])[1] || ''; return g('Geschenkideen' + (who ? ' für ' + who : '')); }
  return g(T.replace(/\s+(kaufen|besorgen|bestellen|vorbestellen)$/i, ' kaufen').replace(/\s+(buchen|reservieren|ausleihen|leihen)$/i, ' $1') + (/(kaufen|bestellen)$/i.test(T) ? '' : ' ' + where));
}
function ckLbl(t) { const L = String(t).toLowerCase(); return /reservieren$/.test(L) ? 'Reservieren' : /(buchen)$/.test(L) ? 'Buchen' : /(ausleihen|leihen)$/.test(L) ? 'Suchen' : 'Kaufen'; }
function ckView(o) {
  const e = o.ev; if (!e || !(e.d.ck || []).filter(x => x.t).length) return '';
  const k = dk(o.s), dn = ckState(e, k), c = calOf(e);
  return `<div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">CHECKLISTE</div><div class="grp">${e.d.ck.filter(x => x.t).map(x => { const on = dn.includes(x.i); const u = !on && ckUrl(x.t, e.d); return `<div class="row tap" data-a="ckt" data-v="${esc(x.i)}"><span class="ck${on ? ' on' : ''}" style="border-color:${c.color};background:${on ? c.color : 'transparent'}"></span><span class="lb${on ? ' mut' : ''}" style="${on ? 'text-decoration:line-through' : ''}">${esc(x.t)}</span>${u ? `<a class="chip ckl" href="${esc(u)}" target="_blank" rel="noopener" data-a="nop">${ckLbl(x.t)} ›</a>` : ''}</div>`; }).join('')}</div>`;
}
Object.assign(H, {
  nop() {},
  cka() { edRead(); const d = U.ed.d; d.ck = [...(d.ck || []), { i: rid().slice(0, 8), t: '' }]; shKeep(); setTimeout(() => { const n = document.querySelectorAll('.cki'); if (n.length) n[n.length - 1].focus(); }, 30); },
  ckx(i) { edRead(); const d = U.ed.d; d.ck = (d.ck || []).filter(x => x.i !== i); shKeep(); },
  ckt(i) {
    const o = U.sh.o, e = S.ev[o.ev.id]; if (!e) return;
    const k = dk(o.s), ckd = Object.assign({}, e.d.ckd || {}), l = ckd[k] || [];
    ckd[k] = l.includes(i) ? l.filter(x => x !== i) : [...l, i]; if (!ckd[k].length) delete ckd[k];
    const lim = dk(addD(new Date(), -400)); for (const x of Object.keys(ckd)) if (x < lim) delete ckd[x];
    e.d.ckd = ckd; evSave(e); o.ev = e; U.dirtyView = 1; keepSh();
  },
  ebd() {
    edRead(); const d = U.ed.d;
    if (d.bd) { delete d.bd; d.rr = null; shKeep(); return; }
    d.bd = { y: 0 }; d.ad = true; d.s = d.s.slice(0, 10); d.e = d.s; d.rr = { f: 'y', i: 1, wd: [], u: '' }; d.al = -540;
    if (!(d.ck || []).length) d.ck = [{ i: rid().slice(0, 8), t: 'Geschenk kaufen' }];
    shKeep(); setTimeout(() => $('#et') && $('#et').focus(), 30);
  }
});

/* ---------- Ort finden, Wetter (Open-Meteo), Fahrzeit (OSRM) ---------- */
let GEO = lsJ('lune-geo', {}), WXC = lsJ('lune-wx', {}), RTC = lsJ('lune-rt', {});
const GEOP = {};
// Ort zu Koordinaten: erst OpenStreetMap (versteht Adressen), sonst Open-Meteo (Orte)
async function geoFind(q) {
  q = String(q || '').trim(); const k = q.toLowerCase(); if (!q) return null;
  const c = GEO[k]; if (c && (c.lat != null || Date.now() - c.at < 864e5)) return c.lat != null ? c : null;
  if (!navigator.onLine) return null;
  if (GEOP[k]) return GEOP[k];
  return GEOP[k] = (async () => {
    let r = null;
    try {
      const j = await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=de&q=' + encodeURIComponent(q))).json();
      if (j && j[0]) r = { lat: +j[0].lat, lon: +j[0].lon, n: String(j[0].name || j[0].display_name || q).split(',')[0] };
    } catch (e) {}
    if (!r) for (const w of [q, q.split(',').pop(), q.split(/\s+/).pop()]) {
      try { const j = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=' + encodeURIComponent(w.trim()))).json(); const x = j && j.results && j.results[0]; if (x) { r = { lat: x.latitude, lon: x.longitude, n: x.name }; break; } } catch (e) {}
    }
    GEO[k] = r ? Object.assign({ at: Date.now() }, r) : { at: Date.now() };
    const ks = Object.keys(GEO); if (ks.length > 300) for (const x of ks.slice(0, ks.length - 300)) delete GEO[x];
    lsS('lune-geo', GEO); delete GEOP[k]; return r;
  })();
}
const WXT = [[[0], 'sonnig'], [[1], 'überwiegend sonnig'], [[2], 'leicht bewölkt'], [[3], 'bewölkt'], [[45, 48], 'Nebel'], [[51, 53, 55, 56, 57], 'Nieselregen'], [[61, 63, 65, 66, 67], 'Regen'], [[71, 73, 75, 77], 'Schnee'], [[80, 81, 82], 'Regenschauer'], [[85, 86], 'Schneeschauer'], [[95, 96, 99], 'Gewitter']];
const wxName = c => (WXT.find(x => x[0].includes(+c)) || [0, ''])[1];
async function wxGet(p) {
  if (!p) return null; const k = p.lat.toFixed(2) + ',' + p.lon.toFixed(2), c = WXC[k];
  if (c && Date.now() - c.at < 3 * 36e5) return c.f;
  if (!navigator.onLine) return c ? c.f : null;
  try {
    const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=16`)).json();
    if (!f || !f.hourly || !f.daily) return c ? c.f : null;
    WXC[k] = { at: Date.now(), f: { h: f.hourly, d: f.daily } };
    for (const x of Object.keys(WXC)) if (Date.now() - WXC[x].at > 2 * 864e5) delete WXC[x];
    lsS('lune-wx', WXC); return WXC[k].f;
  } catch (e) { return c ? c.f : null; }
}
// Wetter zu einem Zeitpunkt (Stunde) bzw. ganzen Tag (ad)
function wxAt(f, s, ad) {
  if (!f) return null; const k = dk(s);
  if (ad) { const i = f.d.time.indexOf(k); if (i < 0) return null; return { t: Math.round(f.d.temperature_2m_min[i]) + ' bis ' + Math.round(f.d.temperature_2m_max[i]) + ' °C', w: wxName(f.d.weather_code[i]), p: f.d.precipitation_probability_max[i] }; }
  const i = f.h.time.indexOf(k + 'T' + p2(s.getHours()) + ':00'); if (i < 0) return null;
  return { t: Math.round(f.h.temperature_2m[i]) + ' °C', w: wxName(f.h.weather_code[i]), p: f.h.precipitation_probability[i] };
}
const wxStr = x => x ? x.t + (x.w ? ', ' + x.w : '') + (x.p >= 30 ? (/regen|schauer|niesel|gewitter|schnee/i.test(x.w) ? ' (' + x.p + ' %)' : ' (Regen ' + x.p + ' %)') : '') : '';
// Zuhause und Standort
const homeP = () => S.set.home && S.set.home.lat != null ? S.set.home : null;
let POS = lsJ('lune-pos', null), POST = 0;
function posGet(force) {
  if (!navigator.geolocation || !S.set.pGo || S.set.goSrc === 'home') return;
  if (!force && Date.now() - POST < 15 * 6e4) return; POST = Date.now();
  navigator.geolocation.getCurrentPosition(p => {
    const n = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), at: Date.now() };
    const moved = !POS || Math.abs(POS.lat - n.lat) + Math.abs(POS.lon - n.lon) > 0.01; POS = n; lsS('lune-pos', POS);
    if (moved && typeof puPlan === 'function') puPlan();
  }, () => {}, { maximumAge: 10 * 6e4, timeout: 15000 });
}
// Startpunkt für die Fahrzeit: Standort (höchstens 12 Std. alt) oder Zuhause
function goFrom() { if (S.set.goSrc !== 'home' && POS && Date.now() - POS.at < 12 * 36e5) return Object.assign({ n: 'deinem Standort' }, POS); const h = homeP(); return h ? Object.assign({}, h, { n: 'zu Hause' }) : null; }
const GOM = { car: ['car', 'mit dem Auto', 'd'], bike: ['bike', 'mit dem Fahrrad', 'w'], foot: ['foot', 'zu Fuß', 'w'] };
async function routeMin(a, b, mode) {
  const m = GOM[mode] || GOM.car, k = [m[0], a.lat.toFixed(3), a.lon.toFixed(3), b.lat.toFixed(3), b.lon.toFixed(3)].join(','), c = RTC[k];
  if (c && Date.now() - c.at < 864e5) return c.min;
  if (!navigator.onLine) return c ? c.min : null;
  try {
    const j = await (await fetch(`https://routing.openstreetmap.de/routed-${m[0]}/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`)).json();
    const s = j && j.routes && j.routes[0] && j.routes[0].duration; if (s == null) return null;
    const min = Math.max(1, Math.round(s / 60));
    RTC[k] = { at: Date.now(), min }; for (const x of Object.keys(RTC)) if (Date.now() - RTC[x].at > 3 * 864e5) delete RTC[x];
    lsS('lune-rt', RTC); return min;
  } catch (e) { return c ? c.min : null; }
}
const minTxt = m => m < 60 ? m + ' Min.' : Math.floor(m / 60) + ' Std.' + (m % 60 ? ' ' + (m % 60) + ' Min.' : '');

/* ---------- Mehr am Termin: Wetter, Fahrzeit, Outfit (asynchron nachgeladen) ---------- */
function evMore(o) {
  const e = o.ev; if (!e) return '';
  const days = dayDiff(new Date(), o.s), soon = o.en > new Date() && days <= 15 && !e.d.hh; // Haushalt: kein Wetter, kein Outfit
  setTimeout(() => evFill(o), 0);
  return bdLine(o) + ckView(o) + (soon && S.set.wx !== 0 ? `<div class="grp" id="evx" data-k="${esc(o.key)}"><div class="kv"><span class="k">Wetter</span><span class="mut">Wird geladen …</span></div></div>` : '') + (e.d.hh ? '' : outfitHint(o)) + cmView(o);
}
async function evFill(o) {
  const box = $('#evx'); if (!box || box.dataset.k !== o.key) return;
  const d = o.ev.d, dest = d.loc ? await geoFind(d.loc) : null, wp = dest || homeP();
  let rows = '';
  if (wp) { const w = wxAt(await wxGet(wp), o.s, o.ad); rows += w ? `<div class="kv"><span class="k">Wetter</span><span>${esc(wxStr(w))}${dest ? '' : ' <span class="mut">(zu Hause)</span>'}</span></div>` : ''; }
  else if (!d.loc) rows += `<div class="kv"><span class="k">Wetter</span><span class="mut">Trag in den Einstellungen dein Zuhause ein, dann steht hier das Wetter.</span></div>`;
  if (dest && !o.ad) {
    const from = goFrom(), mode = S.set.goMode || 'car';
    const mn = from ? await routeMin(from, dest, mode) : null;
    const url = `https://maps.apple.com/?daddr=${dest.lat},${dest.lon}&dirflg=${GOM[mode][2]}`;
    rows += `<div class="kv"><span class="k">Fahrzeit</span><span>${mn ? 'ca. ' + minTxt(mn) + ' ' + GOM[mode][1] + ' von ' + from.n : from ? '<span class="mut">Gerade nicht abrufbar</span>' : '<span class="mut">Zuhause oder Standort in den Einstellungen festlegen</span>'}</span></div><div class="kv"><span class="k"></span><a href="${url}" target="_blank" rel="noopener">Route in Karten öffnen</a></div>`;
  }
  const b2 = $('#evx'); if (!b2 || b2.dataset.k !== o.key) return;
  if (rows) b2.innerHTML = rows; else b2.remove();
}

/* ---------- Outfit aus armoire: armoire liest Termine von heute und morgen ---------- */
function outfitHint(o) {
  const n = dayDiff(new Date(), o.s); if (n < 0 || n > 1 || o.ev.d.bd || !(CFG.apps || {}).armoire) return '';
  return `<p class="hint" style="margin:-4px 4px 14px">Outfit: Öffne armoire, dort steht ${n ? 'morgen' : 'heute'} „${esc(o.t)}“ mit einem passenden Outfit (gleiches Konto).</p>`;
}

/* ---------- Kommentare und Fotos an gemeinsamen Terminen ---------- */
const CMT = {};
const cmOk = c => c && !c.loc && (S.mem[c.id] || []).length > 1;
function cmView(o) {
  const e = o.ev, c = calOf(e); if (!cmOk(c)) return '';
  if (!CL.uid) return '';
  const st = CMT[e.id]; if (!st) setTimeout(() => cmLoad(e.id), 0);
  const nm = uid => uid === CL.uid ? 'Du' : ((S.mem[c.id] || []).find(m => m.user_id === uid) || {}).name || 'Jemand';
  const rows = st && st.rows ? st.rows.map(r => `<div class="cm"><div class="cmh"><b>${esc(r.user_id === CL.uid ? 'Du' : r.name || nm(r.user_id))}</b><span class="xs mut">${esc(cmWhen(r.created_at))}</span>${r.user_id === CL.uid ? `<button class="lk" style="font-size:13px;color:var(--mut);margin-left:auto" data-a="cmdel" data-v="${esc(r.id)}">Löschen</button>` : ''}</div>${r.body ? `<div class="cmb">${esc(r.body)}</div>` : ''}${r.img ? `<img class="cmi" src="${esc(r.img)}" alt="Foto" data-a="cmimg" data-v="${esc(r.id)}">` : ''}</div>`).join('') : '';
  const pic = U.cmPic && U.cmPic.ev === e.id ? U.cmPic.img : '';
  return `<div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">KOMMENTARE UND FOTOS</div><div class="grp cmg" id="cmg">
    ${!st || st.busy && !st.rows ? '<div class="row"><span class="sm mut">Wird geladen …</span></div>' : st.err ? `<div class="row"><span class="sm mut">${esc(st.err)}</span></div>` : rows || '<div class="row"><span class="sm mut">Noch nichts. Schreib etwas oder häng ein Foto an.</span></div>'}
    ${st && st.err && st.nosql ? '' : `<div class="row cmn">${pic ? `<img class="cmp" src="${pic}" alt=""><button class="ib" data-a="cmpx" aria-label="Foto entfernen" style="color:var(--mut);font-size:20px">×</button>` : ''}<textarea id="cmt" rows="1" placeholder="Kommentar schreiben" maxlength="1000"></textarea><label class="cmf" aria-label="Foto">${ICO.cam}<input type="file" id="cmf" accept="image/*" hidden></label><button class="lk" style="color:var(--red);font-weight:600" data-a="cmsend">Senden</button></div>`}</div>`;
}
function cmWhen(t) { const d = new Date(t); if (isNaN(d)) return ''; return (dk(d) === dk() ? 'heute' : dayDiff(d, new Date()) === 1 ? 'gestern' : fmtD(d)) + ', ' + tk(d); }
async function cmLoad(id) {
  if (!sb || !CL.uid || (CMT[id] && CMT[id].busy)) return;
  const st = CMT[id] = Object.assign(CMT[id] || {}, { busy: 1 });
  try {
    const { data, error } = await sb.from('kal_comments').select('id,user_id,name,body,img,created_at').eq('ev_id', id).order('created_at').limit(200);
    if (error) throw error; st.rows = data || []; st.err = '';
  } catch (e) { const ns = /kal_comments|does not exist|schema/i.test(e.message || ''); st.err = ns ? 'Kommentare sind noch nicht eingerichtet (SETUP.md, Teil B nochmal ausführen).' : navigator.onLine ? 'Kommentare gerade nicht abrufbar.' : 'Offline. Kommentare kommen, sobald du online bist.'; st.nosql = ns || !navigator.onLine; }
  st.busy = 0; st.at = Date.now();
  if (U.sh && U.sh.t === 'ev' && U.sh.o.ev && U.sh.o.ev.id === id) { const t = $('#cmt'), v = t ? t.value : ''; shKeep(); const t2 = $('#cmt'); if (t2 && v) t2.value = v; }
}
// Foto verkleinern (JPEG, längste Seite 1000 px)
async function cmShrink(f) {
  const url = URL.createObjectURL(f);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    let w = im.naturalWidth, h = im.naturalHeight; const s = Math.min(1, 1000 / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h);
    let q = .78, d = cv.toDataURL('image/jpeg', q); while (d.length > 380000 && q > .4) { q -= .12; d = cv.toDataURL('image/jpeg', q); }
    return d.length <= 400000 ? d : null;
  } finally { URL.revokeObjectURL(url); }
}
Object.assign(H, {
  async cmsend() {
    const o = U.sh.o, e = o.ev, c = calOf(e), t = $('#cmt'), body = (t ? t.value : '').trim(), img = U.cmPic && U.cmPic.ev === e.id ? U.cmPic.img : null;
    if (!body && !img) return;
    if (!navigator.onLine) { toast('Offline', 'Kommentare gehen nur mit Internet.'); return; }
    const { data, error } = await sb.from('kal_comments').insert([{ ev_id: e.id, cal_id: e.cal, body, img }]).select('id,user_id,name,body,img,created_at');
    if (error) { toast('Senden ging nicht', /does not exist|schema/i.test(error.message || '') ? 'Kommentare sind noch nicht eingerichtet (SETUP.md).' : error.message); return; }
    const st = CMT[e.id] = CMT[e.id] || {}; st.rows = [...(st.rows || []), ...(data || [])]; st.err = '';
    U.cmPic = null; shKeep();
    const s0 = o.s, txt = body ? '„' + body.slice(0, 80) + (body.length > 80 ? '…' : '') + '“' : 'ein Foto';
    try { await sb.rpc('kal_notify', { p_cal: e.cal, p_title: c.name, p_body: `${S.name || 'Jemand'} zu ${evTitle(e, s0)}: ${txt}`.slice(0, 200), p_url: '?d=' + dk(s0) }); } catch (err) {}
  },
  async cmdel(id) {
    if (!confirm('Kommentar löschen?')) return;
    const e = U.sh.o.ev, { error } = await sb.from('kal_comments').delete().eq('id', id);
    if (error) { toast('Löschen ging nicht', error.message); return; }
    const st = CMT[e.id]; if (st && st.rows) st.rows = st.rows.filter(r => r.id !== id); shKeep();
  },
  cmpx() { U.cmPic = null; shKeep(); },
  cmimg(id) { const e = U.sh.o.ev, r = ((CMT[e.id] || {}).rows || []).find(x => x.id === id); if (r && r.img) openSh({ t: 'img', src: r.img, back: U.sh }); }
});
SH.img = s => ['sh full', shHead('Foto', `<button class="lk" data-a="shback">Zurück</button>`, closeL()) + `<img src="${esc(s.src)}" alt="" style="width:100%;border-radius:12px;display:block">`];
document.addEventListener('change', async ev => {
  if (ev.target.id !== 'cmf') return; const f = ev.target.files && ev.target.files[0]; if (!f || !U.sh || !U.sh.o) return;
  const v = ($('#cmt') || {}).value || '';
  try { const img = await cmShrink(f); if (!img) { toast('Foto zu groß', 'Bitte ein anderes Foto wählen.'); return; } U.cmPic = { ev: U.sh.o.ev.id, img }; shKeep(); const t = $('#cmt'); if (t) t.value = v; } catch (e) { toast('Foto ging nicht', 'Dieses Bild konnte nicht gelesen werden.'); }
});

/* ---------- Einstellungen: Zuhause, Wetter, Fahrzeit ---------- */
function homeGrp() {
  const h = S.set.home;
  return `<div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">WETTER UND FAHRZEIT</div><div class="grp">
    <div class="row"><span class="lb">Zuhause</span><input id="hm" value="${esc(h && h.q || '')}" placeholder="Ort oder Adresse" maxlength="120" style="text-align:right" data-c="home"></div>
    ${h && h.q && h.lat == null ? '<div class="row"><span class="sm" style="color:var(--red)">Diesen Ort habe ich nicht gefunden.</span></div>' : ''}
    <div class="row"><span class="lb">Wetter an Terminen</span>${tgl(S.set.wx !== 0, 'stg2', 'wx')}</div>
    <div class="row"><span class="lb">Unterwegs</span><select data-c="goMode">${Object.entries(GOM).map(([k, v]) => `<option value="${k}" ${(S.set.goMode || 'car') === k ? 'selected' : ''}>${v[1][0].toUpperCase() + v[1].slice(1)}</option>`).join('')}</select></div></div>
  <p class="hint">Für das Wetter am Termin (ohne Ort am Termin: bei dir zu Hause) und die Fahrzeit.</p>`;
}
Object.assign(CH, {
  async home(el) {
    const q = el.value.trim(); if (!q) { S.set.home = null; prefsDirty(); return; }
    const r = await geoFind(q); S.set.home = r ? { q, lat: +r.lat.toFixed(3), lon: +r.lon.toFixed(3), n: r.n } : { q };
    prefsDirty(); keepSh();
  },
  goMode(el) { S.set.goMode = el.value; prefsDirty(); localStorage.removeItem('lune-pph'); puPlan(); },
  amT(el) { S.set.amT = el.value || '07:30'; prefsDirty(); localStorage.removeItem('lune-pph'); puPlan(); },
  goBuf(el) { S.set.goBuf = +el.value; prefsDirty(); localStorage.removeItem('lune-pph'); puPlan(); },
  goSrc(el) { S.set.goSrc = el.value; prefsDirty(); localStorage.removeItem('lune-pph'); if (el.value !== 'home') posGet(1); puPlan(); keepSh(); }
});
Object.assign(H, {
  stg2(v) { S.set[v] = S.set[v] === 0 ? 1 : 0; prefsDirty(); keepSh(); }
});

/* ---------- Zusätzliche Mitteilungen: Tagesübersicht, Losfahren, offene Checkliste ---------- */
async function xPlanItems(now) {
  const out = [], own = o => o.ev ? (!o.ev.cb || o.ev.cb === CL.uid || S.set.pOth) : true;
  // Tagesübersicht am Morgen (nur an Tagen mit Terminen)
  if (S.set.pAm !== 0) {
    const [hh, mm] = String(S.set.amT || '07:30').split(':').map(Number), hf = homeP() ? await wxGet(homeP()) : null;
    for (let i = 0; i < 7; i++) {
      const day = addD(pd(dk(now)), i), at = new Date(day); at.setHours(hh || 0, mm || 0, 0, 0); if (at <= now) continue;
      const its = dayOcc(dk(day)).filter(o => o.x !== 'fer' || dk(o.s) === dk(day)), nw = S.set.pNw !== 0 && nwL().length;
      if (!its.length && !nw) continue;
      const parts = its.map(o => o.ev && o.ev.d.bd ? evTitle(o.ev, o.s) : o.ad || multi(o) ? o.t : tk(o.s) + ' ' + o.t);
      const w = wxAt(hf, day, 1);
      const body = (its.length ? (its.length === 1 ? '' : its.length + ' Termine: ') + parts.join(', ') : 'Keine Termine') + (w ? '. Wetter: ' + wxStr(w) : '');
      out.push({ k: 'am|' + dk(day), at: at.toISOString(), t: 'Dein Tag', b: body.slice(0, 200), u: ('?d=' + dk(day) + (nw ? '&n=' + nwL().join('.') : '')).slice(0, 60).replace(/\.[a-z]*$/, m => NWN[m.slice(1)] ? m : '') });
    }
  }
  // offene Checkliste: Geburtstag eine Woche vorher, sonst am Abend davor (18 Uhr)
  for (const o of occ(addD(now, -1), addD(now, 31))) {
    if (!o.ev || o.ev.d.hh || !own(o)) continue; const op = ckOpen(o.ev, dk(o.s)); if (!op.length) continue;
    const bd = !!o.ev.d.bd, at = addD(pd(dk(o.s)), bd ? -7 : -1); at.setHours(18, 0, 0, 0); if (at <= now) continue;
    out.push({ k: 'ck|' + o.key, at: at.toISOString(), t: (bd ? 'In einer Woche: ' : 'Morgen: ') + evTitle(o.ev, o.s), b: 'Noch offen: ' + op.map(x => x.t).join(', ').slice(0, 170), u: '?d=' + dk(o.s) });
  }
  // Losfahren: Termine mit Ort in den nächsten 3 Tagen (geplant wird nur, wenn Lune offen ist)
  if (S.set.pGo) {
    posGet(); const from = goFrom(), mode = S.set.goMode || 'car', buf = S.set.goBuf ?? 10;
    if (from) for (const o of occ(now, new Date(+now + 72 * 36e5))) {
      if (!o.ev || o.ad || !o.ev.d.loc || !own(o) || o.s <= now) continue;
      const dest = await geoFind(o.ev.d.loc); if (!dest) continue;
      const mn = await routeMin(from, dest, mode); if (!mn || mn < 5) continue;
      const at = new Date(+o.s - (mn + buf) * 6e4); if (at <= now) continue;
      out.push({ k: 'go|' + o.key, at: at.toISOString(), t: 'Losfahren: ' + o.t, b: `${tk(o.s)} Uhr in ${o.ev.d.loc}. Du brauchst ${GOM[mode][1]} ca. ${minTxt(mn)} von ${from.n}.`.slice(0, 200), u: '?d=' + dk(o.s) });
    }
  }
  return out;
}
function xPushRows() {
  const st = S.set;
  return `<div class="row"><div class="lb"><div>Tagesübersicht am Morgen</div><div class="xs mut">Deine Termine und das Wetter</div></div>${st.pAm !== 0 ? `<input type="time" value="${esc(st.amT || '07:30')}" data-c="amT" style="width:auto">` : ''}${tgl(st.pAm !== 0, 'pux2', 'pAm')}</div>
    ${st.pAm !== 0 ? `<div class="row"><div class="lb"><div>Mit Nachrichten</div><div class="xs mut">${nwL().length ? 'Die drei wichtigsten Schlagzeilen, auch an Tagen ohne Termine' : 'Erst Quellen wählen (Zeitungssymbol oben)'}</div></div>${tgl(st.pNw !== 0, 'pux2', 'pNw')}</div>` : ''}
    <div class="row"><div class="lb"><div>Losfahr-Hinweis</div><div class="xs mut">Bei Terminen mit Ort, passend zur Fahrzeit</div></div>${tgl(st.pGo, 'pux2', 'pGo')}</div>
    ${st.pGo ? `<div class="row"><span class="lb sm">Losfahren ab</span><select data-c="goSrc"><option value="gps" ${st.goSrc !== 'home' ? 'selected' : ''}>Mein Standort</option><option value="home" ${st.goSrc === 'home' ? 'selected' : ''}>Zuhause</option></select></div>
    <div class="row"><span class="lb sm">Puffer</span><select data-c="goBuf">${[0, 5, 10, 15, 20, 30].map(v => `<option value="${v}" ${(st.goBuf ?? 10) === v ? 'selected' : ''}>${v ? v + ' Minuten früher' : 'Keiner'}</option>`).join('')}</select></div>` : ''}`;
}
function xPushHint() {
  const st = S.set; if (!st.pGo) return '';
  return `<p class="hint" style="margin:-4px 4px 14px">${st.goSrc === 'home' ? (homeP() ? 'Die Fahrzeit wird von zu Hause berechnet.' : 'Bitte unten bei „Zuhause“ deinen Ort eintragen.') : 'Lune merkt sich deinen Standort, wenn du die App öffnest (im Hintergrund geht das bei Web-Apps nicht). Ist er älter als 12 Stunden, rechnet Lune von zu Hause.'}</p>`;
}
Object.assign(H, {
  pux2(k) { S.set[k] = k === 'pAm' || k === 'pNw' ? (S.set[k] === 0 ? 1 : 0) : (S.set[k] ? 0 : 1); prefsDirty(); localStorage.removeItem('lune-pph'); if (k === 'pGo' && S.set.pGo) posGet(1); puR(); puPlan(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { posGet(); ferGet(); } });
setTimeout(() => { posGet(); ferGet(); }, 2000);

/* ---------- Nachrichten des Tages (über die Supabase-Funktion "push", die die RSS-Feeds abruft) ---------- */
const NWS = [
  ['Deutschland', [['ts', 'Tagesschau'], ['zdf', 'ZDFheute'], ['dlf', 'Deutschlandfunk'], ['sp', 'Spiegel'], ['zeit', 'Zeit']]],
  ['Niedersachsen', [['ndr', 'NDR Niedersachsen']]],
  ['USA', [['npr', 'NPR'], ['nyt', 'New York Times'], ['cbs', 'CBS News']]],
  ['Welt', [['bbc', 'BBC World'], ['gu', 'The Guardian']]],
  ['Sport und Technik', [['sps', 'Sportschau'], ['ks', 'kicker'], ['hs', 'heise']]]
];
const NWN = Object.fromEntries(NWS.flatMap(g => g[1]));
const nwL = () => (Array.isArray(S.set.news) ? S.set.news : ['ts']).filter(k => NWN[k]);
let NWC = lsJ('lune-news', null), NWB = 0;
async function nwGet(force) {
  const ls = nwL(); if (!ls.length || NWB) return;
  const key = ls.join('.');
  if (!force && NWC && NWC.k === key && Date.now() - NWC.at < 15 * 6e4) return;
  if (!navigator.onLine || !CFG.supabaseUrl) { if (U.sh && U.sh.t === 'news') { U.sh.err = navigator.onLine ? '' : 'Offline. Hier stehen die zuletzt geladenen Nachrichten.'; shKeep(); } return; }
  NWB = 1; if (U.sh && U.sh.t === 'news') { U.sh.busy = 1; shKeep(); }
  let err = '';
  try {
    const r = await fetch(CFG.supabaseUrl + '/functions/v1/push?news=' + key, { headers: { apikey: CFG.supabaseKey || '' } });
    if (!r.ok) throw new Error(r.status === 404 ? 'nofn' : 'http ' + r.status);
    const j = await r.json(); NWC = { k: key, at: Date.now(), d: j }; lsS('lune-news', NWC);
  } catch (e) { err = /nofn|Failed to fetch|NetworkError|Load failed/i.test(e.message || '') ? 'Nachrichten sind noch nicht eingerichtet: Die Funktion „push“ in Supabase braucht den neuen Stand (SETUP.md, Teil E, Schritt 1 wiederholen).' : 'Nachrichten gerade nicht abrufbar.'; }
  NWB = 0; if (U.sh && U.sh.t === 'news') { U.sh.busy = 0; U.sh.err = err; shKeep(); }
}
// Zeitraum: morgens "seit gestern Abend", sonst die letzten 24 Stunden
function nwSince() { const n = new Date(); if (n.getHours() < 12) { const y = addD(pd(dk(n)), -1); y.setHours(18); return y; } return new Date(+n - 864e5); }
function nwAgo(ts) { const m = Math.round((Date.now() - ts) / 6e4); return m < 60 ? 'vor ' + Math.max(1, m) + ' Min.' : m < 24 * 60 ? 'vor ' + Math.round(m / 60) + ' Std.' : fmtD(new Date(ts)); }
SH.news = s => {
  const ls = nwL(), d = NWC && NWC.d || {}, since = +nwSince(), seen = {}, morning = new Date().getHours() < 12;
  let body = '';
  for (const k of ls) {
    const all = d[k]; if (!all) continue;
    let its = all.filter(x => !x.ts || x.ts >= since); if (its.length < 3) its = all.slice(0, 3);
    its = its.filter(x => { const t = x.t.toLowerCase(); if (seen[t]) return false; seen[t] = 1; return true; }).slice(0, s.all === k ? 20 : 5);
    if (!its.length) continue;
    body += `<div class="xs mut" style="margin:10px 4px 6px;font-weight:600;letter-spacing:.3px">${esc(NWN[k].toUpperCase())}</div><div class="grp">${its.map(x => `<a class="nw" href="${esc(x.l || '#')}" target="_blank" rel="noopener"><b>${esc(x.t)}</b>${x.d ? `<span>${esc(x.d)}</span>` : ''}${x.ts ? `<small>${esc(nwAgo(x.ts))}</small>` : ''}</a>`).join('')}${s.all !== k && all.length > 5 ? `<div class="row"><button class="lk" style="color:var(--red);font-size:14px" data-a="nwall" data-v="${k}">Mehr von ${esc(NWN[k])}</button></div>` : ''}</div>`;
  }
  const pick = s.pick || !ls.length;
  const chooser = `<div class="xs mut" style="margin:14px 4px 6px;font-weight:600;letter-spacing:.3px">QUELLEN</div>${NWS.map(([g, xs]) => `<div class="grp"><div class="row" style="border:0;padding-bottom:0"><span class="lb sm mut">${g}</span></div><div class="chips">${xs.map(([k, n]) => `<button class="chip${ls.includes(k) ? ' on' : ''}" data-a="nwsrc" data-v="${k}">${n}</button>`).join('')}</div></div>`).join('')}<p class="hint" style="margin:-6px 4px 14px">Lune zeigt die wichtigsten Meldungen ${morning ? 'seit gestern Abend' : 'der letzten 24 Stunden'}, höchstens fünf je Quelle. Antippen öffnet den ganzen Artikel.</p>`;
  return ['sh full', shHead(morning ? 'Was über Nacht passiert ist' : 'Nachrichten heute', `<button class="lk" data-a="nwpick">${pick ? 'Fertig' : 'Quellen'}</button>`, closeL()) +
    (s.err ? `<div class="err">${esc(s.err)}</div>` : '') +
    (pick ? chooser : (body || `<div class="empty">${s.busy || NWB ? 'Nachrichten werden geladen …' : ls.length ? 'Noch keine Nachrichten geladen.' : 'Wähle oben unter „Quellen“, was du lesen willst.'}</div>`) +
      (NWC && NWC.at ? `<p class="hint" style="margin:4px 4px 14px">Stand ${tk(new Date(NWC.at))} Uhr. <button class="lk" style="color:var(--red);font-size:12.5px" data-a="nwre">Neu laden</button></p>` : ''))];
};
Object.assign(H, {
  news() { openSh({ t: 'news' }); nwGet(); },
  nwpick() { U.sh.pick = !(U.sh.pick || !nwL().length); if (!U.sh.pick) nwGet(); shKeep(); },
  nwsrc(k) { const ls = nwL(); S.set.news = ls.includes(k) ? ls.filter(x => x !== k) : [...ls, k]; prefsDirty(); localStorage.removeItem('lune-pph'); shKeep(); },
  nwall(k) { U.sh.all = k; shKeep(); },
  nwre() { nwGet(1); }
});

/* ---------- Import aus anderen Kalendern (.ics von Apple, Google, Outlook, TimeTree-Export …) ---------- */
function icsParse(txt) {
  const lines = String(txt).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n'), out = [];
  const un = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  const tm = (v, p) => { // → 'YYYY-MM-DD' oder 'YYYY-MM-DDTHH:MM' (Ortszeit)
    const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(v); if (!m) return '';
    if (!m[4] || /VALUE=DATE(?!-)/.test(p)) return `${m[1]}-${m[2]}-${m[3]}`;
    if (m[7]) { const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return dk(d) + 'T' + tk(d); }
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
  };
  let e = null, inAl = 0;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { e = { ex: [] }; continue; }
    if (!e) continue;
    if (l === 'BEGIN:VALARM') { inAl = 1; continue; } if (l === 'END:VALARM') { inAl = 0; continue; }
    if (l === 'END:VEVENT') { if (e.s && e.st !== 'CANCELLED') out.push(e); e = null; continue; }
    const i = l.indexOf(':'); if (i < 0) continue;
    const key = l.slice(0, i), v = l.slice(i + 1), [n, ...ps] = key.split(';'), p = ps.join(';');
    if (inAl) { if (n === 'TRIGGER' && e.al == null) { const m = /^(-)?P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(v); if (m) e.al = ((+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0)) * (m[1] ? 1 : -1); } continue; }
    if (n === 'UID') e.uid = v; else if (n === 'SUMMARY') e.t = un(v); else if (n === 'LOCATION') e.loc = un(v); else if (n === 'DESCRIPTION') e.note = un(v);
    else if (n === 'STATUS') e.st = v; else if (n === 'DTSTART') e.s = tm(v, p); else if (n === 'DTEND') e.e = tm(v, p);
    else if (n === 'DURATION') e.dur = v; else if (n === 'X-LUNE-BD') e.bd = 1; else if (n === 'RRULE') e.rr = v; else if (n === 'EXDATE') for (const x of v.split(',')) { const t = tm(x, p); if (t) e.ex.push(t.slice(0, 10)); }
  }
  return out.map(x => {
    const ad = x.s.length === 10, d = { t: (x.t || '').slice(0, 120) || 'Termin', ad, s: x.s, e: '', loc: (x.loc || '').slice(0, 160), note: (x.note || '').slice(0, 4000) };
    if (ad) { const en = x.e && x.e.length === 10 ? addD(pd(x.e), -1) : pd(x.s); d.e = dk(en < pd(x.s) ? pd(x.s) : en); }
    else { let en = x.e && x.e.length > 10 ? x.e : ''; if (!en) { const m = /PT?(?:(\d+)H)?(?:(\d+)M)?/.exec(x.dur || ''); const s = pdt(x.s), mins = m ? (+m[1] || 0) * 60 + (+m[2] || 0) : 60; const z = new Date(+s + (mins || 60) * 6e4); en = dk(z) + 'T' + tk(z); } d.e = en < x.s ? x.s : en; }
    d.al = x.al == null ? -1 : ad ? (x.al > 0 ? -540 : x.al) : Math.max(0, x.al);
    if (x.rr) { const R = Object.fromEntries(x.rr.split(';').map(a => a.split('='))), f = { DAILY: 'd', WEEKLY: 'w', MONTHLY: 'm', YEARLY: 'y' }[R.FREQ];
      if (f && !R.COUNT && !(R.BYDAY && f === 'm')) d.rr = { f, i: +R.INTERVAL || 1, wd: f === 'w' && R.BYDAY ? R.BYDAY.split(',').map(w => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].indexOf(w.slice(-2))).filter(w => w >= 0) : f === 'w' ? [wdi(pd(x.s))] : [], u: R.UNTIL ? `${R.UNTIL.slice(0, 4)}-${R.UNTIL.slice(4, 6)}-${R.UNTIL.slice(6, 8)}` : '' };
      else if (f && R.COUNT) { const n = +R.COUNT, i = +R.INTERVAL || 1, st = pd(x.s.slice(0, 10)); let u = new Date(st); if (f === 'd') u = addD(st, (n - 1) * i); else if (f === 'w' && !R.BYDAY) u = addD(st, (n - 1) * i * 7); else if (f === 'm' && !R.BYDAY) u.setMonth(u.getMonth() + (n - 1) * i); else if (f === 'y') u.setFullYear(u.getFullYear() + (n - 1) * i); else u = null; if (u) d.rr = { f, i, wd: f === 'w' ? [wdi(st)] : [], u: dk(u) }; }
      if (d.rr && x.ex.length) d.ex = x.ex; }
    if (x.bd) { d.bd = {}; d.ad = true; d.s = x.s.slice(0, 10); d.e = d.s; d.rr = { f: 'y', i: 1, wd: [], u: '' }; d.al = -540; d.t = d.t.replace(/^(geburtstag( von)?|birthday)\s*:?\s*/i, '').replace(/(['’]s|s)?\s+(geburtstag|birthday)$/i, '') || d.t; }
    return { uid: x.uid || '', d };
  });
}
async function icsImport(file) {
  if (!file) return;
  if (file.size > 5e6) { toast('Die Datei ist zu groß (höchstens 5 MB).'); return; }
  let list; try { list = icsParse(await file.text()); } catch (e) { list = []; }
  if (!list.length) { toast('In der Datei wurden keine Termine gefunden.'); return; }
  const cal = (S.cals[U.sh && U.sh.id] && U.sh.id) || S.set.def || ownCal().id, r = icsAdd(list, cal);
  U.sh = null; render();
  toast(r.n ? `${r.n} Termine übernommen` : 'Alle Termine waren schon da', (r.skip ? r.skip + ' schon vorhanden. ' : '') + 'Kalender: ' + ((S.cals[cal] || {}).name || ''), (S.cals[cal] || {}).color);
}
// Termine aus icsParse in einen Kalender legen, doppelte (gleiche UID) überspringen
function icsAdd(list, cal) {
  const seen = new Set(Object.values(S.ev).filter(e => !e.del && e.d && e.d.imp).map(e => e.d.imp));
  let n = 0, skip = 0;
  for (const it of list) {
    const key = it.uid || it.d.t + '|' + it.d.s;
    if (seen.has(key)) { skip++; continue; } seen.add(key);
    evSave({ id: rid(), cal, d: Object.assign(it.d, { ex: it.d.ex || [], imp: key.slice(0, 200) }), del: 0 }); n++;
  }
  return { n, skip };
}

// ---- Aus TimeTree übernehmen (Funktion "timetree" in Supabase, Passwort wird nicht gespeichert) ----
const TTERR = { auth: 'E-Mail oder Passwort von TimeTree stimmt nicht. Wenn du dich bei TimeTree mit Apple oder Google anmeldest, lege dort zuerst ein Passwort fest (TimeTree › Einstellungen › Konto).', rate: 'TimeTree hat zu viele Versuche gezählt. Bitte versuche es in ein paar Minuten nochmal.', login: 'TimeTree hat die Anmeldung nicht angenommen. Bitte später nochmal versuchen.', read: 'Die Termine ließen sich nicht lesen. Vielleicht hat TimeTree etwas geändert. Bitte später nochmal versuchen.', bad: 'Bitte E-Mail und Passwort eingeben.', nofn: 'Die Übernahme ist noch nicht eingerichtet: In Supabase fehlt die Funktion „timetree“ (SETUP.md, Teil G).', net: 'Keine Verbindung. Bitte prüfe dein Internet.' };
SH.tt = s => {
  let body;
  if (!CL.uid) body = `<p class="sm" style="margin:0 4px 12px">Melde dich dafür zuerst in Lune an. Es ist dasselbe Konto wie in armoire und Lumi.</p>${acctCard()}`;
  else if (!s.cals) body = `<p class="sm" style="margin:0 4px 10px">Gib deine Anmeldung von TimeTree ein. Lune holt damit einmal alle deine Termine. Das Passwort wird nicht gespeichert.</p>
    <div class="grp"><div class="row"><input id="tte" type="email" placeholder="E-Mail bei TimeTree" autocomplete="off" autocapitalize="none" value="${esc(s.em || '')}"></div><div class="row"><input id="ttp" type="password" placeholder="Passwort bei TimeTree" autocomplete="off"></div></div>
    ${s.err ? `<div class="err">${esc(s.err)}</div>` : ''}<button class="btn" data-a="ttgo" ${s.busy ? 'disabled' : ''}>${s.busy ? 'Termine werden geholt …' : 'Termine holen'}</button>
    <p class="hint" style="margin:10px 4px 0">TimeTree hat keinen offiziellen Export. Lune meldet sich deshalb wie die TimeTree-Webseite an. Das kann aufhören zu funktionieren, wenn TimeTree etwas ändert. Geburtstage werden zu Geburtstagen in Lune, Notizen ohne Datum bleiben weg.</p>`;
  else {
    const cs = Object.values(S.cals);
    body = s.cals.length ? `<p class="sm" style="margin:0 4px 10px">Wähle, wohin die Termine kommen. Für einen gemeinsamen Kalender lege ihn vorher in Lune an.</p>
      ${s.cals.map((c, i) => `<div class="grp"><div class="row"><span class="lb">${esc(c.name)}<div class="xs mut">${c.n} Termine</div></span><select data-tti="${i}"><option value="">Nicht übernehmen</option>${cs.map(k => `<option value="${esc(k.id)}" ${c.to === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div></div>`).join('')}
      <button class="btn" data-a="ttok">Übernehmen</button>` : `<p class="sm" style="margin:0 4px 10px">In deinem TimeTree-Konto wurden keine Kalender gefunden.</p>`;
  }
  return ['sh full', shHead('Aus TimeTree', '', closeL('Abbrechen')) + body];
};
async function ttFetch(email, password) {
  const ses = sb && (await sb.auth.getSession()).data.session;
  if (!ses) return { err: 'Bitte melde dich zuerst in Lune an.' };
  let r;
  try { r = await fetch(CFG.supabaseUrl + '/functions/v1/timetree', { method: 'POST', headers: { apikey: CFG.supabaseKey || '', Authorization: 'Bearer ' + ses.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); }
  catch (e) { return { err: TTERR.net }; }
  if (r.status === 404) return { err: TTERR.nofn };
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok || j.err) return { err: TTERR[j.err] || TTERR.login };
  return { cals: (j.cals || []).map(c => ({ name: c.name, n: c.n, list: icsParse(c.ics || '') })) };
}
Object.assign(H, {
  ttopen() { openSh({ t: 'tt', back: U.sh }); },
  async ttgo() {
    const em = ($('#tte').value || '').trim(), pw = $('#ttp').value || '';
    if (!em || !pw) { U.sh.err = TTERR.bad; shKeep(); return; }
    U.sh.em = em; U.sh.busy = 1; U.sh.err = ''; shKeep();
    const r = await ttFetch(em, pw); if (!U.sh || U.sh.t !== 'tt') return;
    U.sh.busy = 0;
    if (r.err) U.sh.err = r.err;
    else { const def = S.set.def || ownCal().id; r.cals.forEach((c, i) => { const same = Object.values(S.cals).find(k => k.name.toLowerCase() === c.name.toLowerCase()); c.to = same ? same.id : def; c.n = c.list.length; }); U.sh.cals = r.cals; }
    shKeep();
  },
  ttok() {
    let n = 0, skip = 0;
    for (const c of U.sh.cals) if (c.to && S.cals[c.to]) { const r = icsAdd(c.list, c.to); n += r.n; skip += r.skip; }
    U.sh = null; render();
    toast(n ? `${n} Termine aus TimeTree übernommen` : 'Nichts übernommen', skip ? skip + ' waren schon da.' : '');
  },
});
document.addEventListener('change', e => { const i = e.target.dataset && e.target.dataset.tti; if (i != null && U.sh && U.sh.cals && U.sh.cals[+i]) U.sh.cals[+i].to = e.target.value; });
document.addEventListener('change', e => { if (e.target.id === 'icsin') { const f = e.target.files[0]; e.target.value = ''; icsImport(f); } });
