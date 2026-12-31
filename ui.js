/* Lune – Oberfläche: Ansichten Monat, Woche, Tag, Liste, Blätter (Termin, Kalender, Einstellungen) */
'use strict';
const U = { v: 'm', cur: new Date(), sel: dk(), sh: null, q: '', ed: null, ob: 0, msg: '', err: '' };
let HH = 150; // gemessene Höhe des Kopfes
const H = {};
const ICO = {
  cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  set: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  srch: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  l: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  r: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  news: '<svg viewBox="0 0 24 24"><path d="M4 5.5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v9.5a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4"/></svg>'
};
function theme() {
  const t = S.set.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.set.theme;
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#111113' : '#FBFAF7';
}

/* ---------- Kopf ---------- */
const MON_FULL = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function title() {
  const c = U.cur, MON = innerWidth < 370 ? MON3 : MON_FULL;
  if (U.v === 'm') return `${MON[c.getMonth()]} <span>${c.getFullYear()}</span>`;
  if (U.v === 'w') { const a = mondayOf(c), b = addD(a, 6); return (a.getMonth() === b.getMonth() ? MON[a.getMonth()] : MON3[a.getMonth()] + ' – ' + MON3[b.getMonth()]) + ` <span>${b.getFullYear()}</span>`; }
  if (U.v === 'd') return `${MON[pd(U.sel).getMonth()]} <span>${pd(U.sel).getFullYear()}</span>`;
  return 'Termine';
}
function header() {
  const kw = S.set.kw;
  let sub = '';
  if (U.v === 'm') sub = `<div class="wdh${kw ? ' kw' : ''}">${kw ? '<div></div>' : ''}${WD2.map((w, i) => `<div class="${i > 4 ? 'we' : ''}">${w}</div>`).join('')}</div>`;
  if (U.v === 'w') sub = weekHead(mondayOf(U.cur), 7);
  if (U.v === 'd') sub = dayStrip() + weekHead(pd(U.sel), 1, 1);
  if (U.v === 'l') sub = `<label class="srch">${ICO.srch.replace('<svg', '<svg style="width:18px;height:18px;stroke:var(--mut);fill:none;stroke-width:2"')}<input id="q" type="search" placeholder="Termine suchen" value="${esc(U.q)}" autocomplete="off"></label>`;
  const kwT = U.v === 'w' && kw ? `<div class="xs mut" style="margin:-6px 0 4px">KW ${kwOf(mondayOf(U.cur))}</div>` : '';
  return `<div class="hd" id="hd"><div class="hr">
    <button class="ttl" data-a="jump">${title()}</button>
    <button class="tdy" data-a="today">Heute</button>
    <button class="ib" data-a="news" aria-label="Nachrichten">${ICO.news}</button>
    <button class="ib" data-a="cals" aria-label="Kalender">${ICO.cal}</button>
    <button class="ib" data-a="set" aria-label="Einstellungen">${ICO.set}</button></div>${kwT}
    <div class="seg">${[['m', 'Monat'], ['w', 'Woche'], ['d', 'Tag'], ['l', 'Liste']].map(([k, n]) => `<button class="${U.v === k ? 'on' : ''}" data-a="view" data-v="${k}">${n}</button>`).join('')}</div>${costBar()}${sub}</div>`;
}

/* ---------- Monat ---------- */
const LANE = 17, TOP = 37;
function monthView() {
  const c = U.cur, first = new Date(c.getFullYear(), c.getMonth(), 1), ws0 = mondayOf(first);
  const last = new Date(c.getFullYear(), c.getMonth() + 1, 0), rows = Math.ceil((dayDiff(ws0, last) + 1) / 7);
  const rowH = Math.max(76, Math.floor((innerHeight - HH - 4) / rows));
  const fit = Math.max(1, Math.floor((rowH - TOP - 2) / LANE));
  const today = dk(), kw = S.set.kw;
  let h = `<div class="mg" id="sw">`;
  for (let r = 0; r < rows; r++) {
    const ws = addD(ws0, 7 * r), we = addD(ws, 7);
    const items = occ(ws, we).map(o => {
      const end = +o.en > +o.s ? new Date(+o.en - 1) : o.s;
      return { o, c0: Math.max(0, dayDiff(ws, o.s)), c1: Math.min(6, dayDiff(ws, end)), m: multi(o), cl: o.s < ws, cr: end >= we };
    }).filter(x => x.c1 >= 0 && x.c0 <= 6);
    items.sort((a, b) => (b.m - a.m) || (a.c0 - b.c0) || ((b.c1 - b.c0) - (a.c1 - a.c0)) || (a.o.s - b.o.s));
    const lanes = [];
    for (const it of items) { let l = 0; for (; ; l++) { const L = lanes[l] || (lanes[l] = []); let free = true; for (let x = it.c0; x <= it.c1; x++) if (L[x]) { free = false; break; } if (free) { for (let x = it.c0; x <= it.c1; x++) L[x] = 1; it.l = l; break; } } }
    const over = lanes.length > fit, show = over ? fit - 1 : fit;
    const hid = [0, 0, 0, 0, 0, 0, 0];
    let bars = '';
    for (const it of items) {
      if (it.l >= show) { for (let x = it.c0; x <= it.c1; x++) hid[x]++; continue; }
      const o = it.o, left = it.c0 / 7 * 100, w = (it.c1 - it.c0 + 1) / 7 * 100, top = it.l * LANE;
      const cls = 'br' + (it.m ? '' : ' t') + (it.cl ? ' cl' : '') + (it.cr ? ' cr' : '') + (o.done ? ' dn2' : '');
      const st = it.m ? (o.soft ? `background:${tint(o.col, 22)};color:var(--ink)` : `background:${o.col};color:${fg(o.col)}`) : `color:var(--ink)`;
      bars += `<div class="${cls}" style="left:calc(${left}% + 1px);width:calc(${w}% - 2px);top:${top}px;${st}">${it.m ? '' : `<b style="background:${o.col}"></b>`}${esc(o.t)}</div>`;
    }
    let cells = kw ? `<div class="kwn">${kwOf(ws)}</div>` : '';
    for (let i = 0; i < 7; i++) {
      const d = addD(ws, i), k = dk(d), hs = holOn(k), lg = hs.find(x => x.h), cy = cycOn(k);
      const cls = 'dc' + (d.getMonth() !== c.getMonth() ? ' out' : '') + (i > 4 ? ' wk' : '') + (k === today ? ' td' : '') + (k === U.sel ? ' sl' : '') + (lg ? ' hol' : '');
      const hn = hs.length ? `<div class="hn${lg ? '' : ' sp'}">${esc((lg || hs[0]).n)}</div>` : '<div class="hn"></div>';
      const more = hid[i] ? `<div class="more" style="top:${TOP + show * LANE}px;left:0;right:0">+${hid[i]}</div>` : '';
      cells += `<div class="${cls}" data-a="day" data-v="${k}"><div class="dn"><i>${d.getDate()}</i></div>${hn}${cy ? `<span class="cyd${cy === 'm' ? '' : ' p'}"></span>` : ''}${more}</div>`;
    }
    h += `<div class="wr${kw ? ' kw' : ''}" style="height:${rowH}px">${cells}<div class="bars">${bars}</div></div>`;
  }
  return h + '</div>';
}

/* ---------- Woche / Tag ---------- */
const HP = 48;
function weekHead(start, n, noHead) {
  const today = dk(); let a = '', b = '';
  for (let i = 0; i < n; i++) {
    const d = addD(start, i), k = dk(d), hs = holOn(k), lg = hs.find(x => x.h);
    if (!noHead) a += `<div class="${k === today ? 'td' : ''}${lg ? ' hol' : ''}" data-a="dayv" data-v="${k}">${WD2[wdi(d)]}<b>${d.getDate()}</b></div>`;
    const ads = dayOcc(k).filter(multi);
    b += `<div>${hs.map(x => `<div class="ad" style="color:${x.h ? 'var(--red)' : 'var(--mut)'};padding:0 2px">${esc(x.n)}</div>`).join('')}${cycOn(k) ? `<div class="ad" style="color:${XCOL.cyc};padding:0 2px">${CYN[cycOn(k)]}</div>` : ''}${ads.map(o => `<div class="ad${o.done ? ' dn2' : ''}" style="${o.soft ? `background:${tint(o.col, 22)};color:var(--ink)` : `background:${o.col};color:${fg(o.col)}`}" data-a="open" data-v="${esc(o.key)}" data-k="${k}">${esc(o.t)}</div>`).join('')}</div>`;
  }
  return (noHead ? '' : `<div class="whd">${a}</div>`) + `<div class="adr">${b}</div>`;
}
function dayStrip() {
  const m = mondayOf(pd(U.sel)), today = dk();
  return `<div class="dstr">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addD(m, i), k = dk(d); return `<button class="${k === U.sel ? 'on' : ''}${k === today ? ' td' : ''}" data-a="dayv" data-v="${k}">${WD2[i]}<i>${d.getDate()}</i></button>`; }).join('')}</div>`;
}
function timeView(start, n) {
  let gut = '', cols = '';
  for (let h = 1; h < 24; h++) gut += `<div style="top:${h * HP}px">${p2(h)}:00</div>`;
  const now = new Date(), today = dk();
  for (let i = 0; i < n; i++) {
    const d = addD(start, i), k = dk(d), de = addD(d, 1);
    const segs = occ(d, de).filter(o => !multi(o)).map(o => {
      const a = Math.max(0, (o.s - d) / 6e4), b = Math.min(1440, Math.max(a + 20, (o.en - d) / 6e4));
      return { o, a, b };
    });
    // überlappende Termine nebeneinander
    segs.sort((x, y) => x.a - y.a || y.b - x.b);
    let grp = [], end = -1; const groups = [];
    for (const s of segs) { if (s.a >= end && grp.length) { groups.push(grp); grp = []; } grp.push(s); end = Math.max(end, s.b); }
    if (grp.length) groups.push(grp);
    let evs = '';
    for (const g of groups) {
      const colEnd = [];
      for (const s of g) { let c = colEnd.findIndex(e => e <= s.a); if (c < 0) { c = colEnd.length; colEnd.push(0); } colEnd[c] = s.b; s.c = c; }
      const nc = colEnd.length;
      for (const s of g) {
        const o = s.o, top = s.a / 60 * HP, ht = Math.max(18, (s.b - s.a) / 60 * HP - 2);
        evs += `<div class="ev" data-a="open" data-v="${esc(o.key)}" data-k="${k}" style="top:${top}px;height:${ht}px;left:calc(${s.c / nc * 100}% + 1px);width:calc(${100 / nc}% - 3px);background:${tint(o.col, 18)};border-color:${o.col};color:var(--ink)"><b>${esc(o.t)}</b>${ht > 30 ? `<span class="mut">${tk(o.s)}${o.loc && ht > 44 ? ' · ' + esc(o.loc) : ''}</span>` : ''}</div>`;
      }
    }
    let hl = ''; for (let h = 1; h < 24; h++) hl += `<div class="hl" style="top:${h * HP}px"></div>`;
    const nw = k === today ? `<div class="now" style="top:${(now.getHours() * 60 + now.getMinutes()) / 60 * HP}px"></div>` : '';
    cols += `<div class="tcol${k === today && n > 1 ? ' td' : ''}" data-a="slot" data-v="${k}">${hl}${evs}${nw}</div>`;
  }
  return `<div class="tg" id="sw" style="height:${24 * HP}px"><div class="tgut">${gut}</div><div class="tcols" style="grid-template-columns:repeat(${n},1fr)">${cols}</div></div><div style="height:90px"></div>`;
}

/* ---------- Liste ---------- */
function liRow(o, k) {
  const tm = o.ad || multi(o) ? `<div class="tm">${o.ad ? 'ganztägig' : tk(o.s)}</div>` : `<div class="tm">${tk(o.s)}<small>${tk(o.en)}</small></div>`;
  const c = o.ev && calOf(o.ev), sh = c && (S.mem[c.id] || []).length > 1;
  const sub = [o.loc, o.src && o.x !== 'fer' ? 'aus ' + o.src : o.src || '', sh ? c.name : '', ckTxt(o)].filter(Boolean).join(' · ');
  return `<div class="li${o.done ? ' dn2' : ''}" data-a="open" data-v="${esc(o.key)}" data-k="${k}">${tm}<div class="cb" style="background:${o.col}"></div><div class="tx"><b>${esc(o.t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div></div>`;
}
function listView() {
  if (U.q.trim()) return searchView();
  const start = pd(dk()), today = dk(); let h = '';
  const all = occ(start, addD(start, 120));
  for (let i = 0; i < 120; i++) {
    const d = addD(start, i), k = dk(d), de = addD(d, 1);
    const its = all.filter(o => o.s < de && (o.en > d || (+o.en === +o.s && o.s >= d)));
    const hs = holOn(k);
    if (!its.length && !hs.length && k !== today) continue;
    h += `<div class="lday${k === today ? ' td' : ''}">${k === today ? 'Heute, ' : i === 1 ? 'Morgen, ' : ''}${fmtDL(d)}${hs.length ? `<small>${esc(hs.map(x => x.n).join(', '))}</small>` : ''}</div>`;
    h += its.length ? its.map(o => liRow(o, k)).join('') : `<div class="empty" style="padding:12px 0">Keine Termine</div>`;
  }
  return `<div class="ls">${h}</div>`;
}
function searchView() {
  const q = U.q.trim().toLowerCase(), now = new Date(), seen = {};
  const hits = occ(addD(now, -400), addD(now, 800)).filter(o => o.ev && (o.t + ' ' + (o.ev.d.loc || '') + ' ' + (o.ev.d.note || '')).toLowerCase().includes(q));
  const up = hits.filter(o => o.en >= now), past = hits.filter(o => o.en < now).reverse();
  const pick = arr => arr.filter(o => seen[o.id] ? false : (seen[o.id] = 1)).slice(0, 60);
  const a = pick(up), b = pick(past);
  if (!a.length && !b.length) return `<div class="ls"><div class="empty">Nichts gefunden für „${esc(U.q)}“.</div></div>`;
  const sec = (t, arr) => arr.length ? `<div class="lday">${t}</div>` + arr.map(o => liRow(o, dk(o.s)).replace('<div class="tx">', `<div class="tx"><span style="color:var(--ink2)">${esc(fmtDL(o.s))}</span>`)).join('') : '';
  return `<div class="ls">${sec('Kommende', a)}${sec('Vergangene', b)}</div>`;
}

/* ---------- Blätter ---------- */
const tgl = (on, a, v) => `<button class="tg2${on ? ' on' : ''}" data-a="${a}" data-v="${v || ''}" role="switch" aria-checked="${on ? 'true' : 'false'}"></button>`;
const shHead = (t, left, right) => `<div class="grab"></div><div class="shh">${left || '<span class="lk"></span>'}<h2>${t}</h2>${right || '<span class="lk"></span>'}</div>`;
const closeL = (t = 'Fertig') => `<button class="lk r" data-a="shx">${t}</button>`;
function sheet() {
  const s = U.sh; if (!s) return '';
  let cls = 'sh', h = '';
  const f = SH[s.t]; if (!f) return '';
  [cls, h] = f(s);
  return `<div class="ov" data-a="shx"></div><div class="${cls}" id="sh">${h}</div>`;
}
const SH = {
  day(s) {
    const d = pd(s.k), its = dayOcc(s.k), hs = holOn(s.k), cy = cycOn(s.k);
    const nt = `${hs.map(x => `<div class="hb" style="${x.h ? '' : 'color:var(--mut)'}">${esc(x.n)}${x.h ? ' (Feiertag)' : ''}</div>`).join('')}${cy ? `<div class="hb" style="color:${XCOL.cyc}">${CYN[cy]} (nur für dich, aus Lumi)</div>` : ''}`;
    return ['sh half dsh', `<div class="grab"></div><div class="dh"><h2>${esc(fmtDL(d))}</h2><button class="add" data-a="new" data-v="${s.k}">+ Neu</button></div>${nt}${its.length ? its.map(o => liRow(o, s.k)).join('') : `<div class="empty">Noch nichts geplant.<br><button class="btn2" style="margin-top:12px" data-a="new" data-v="${s.k}">Termin eintragen</button></div>`}`];
  },
  ev(s) {
    const o = s.o;
    if (!o.ev) return ['sh half det', shHead('', '', closeL()) + extDetail(o)];
    const e = S.ev[o.ev.id] || o.ev, d = e.d, c = calOf(e), mem = S.mem[c.id] || []; o.ev = e;
    const nm = uid => { const m = mem.find(x => x.user_id === uid); return uid === CL.uid ? 'dir' : m && m.name ? m.name : 'jemand anderem'; };
    let rows = `<div class="kv"><span class="k">Kalender</span><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</div>`;
    if (d.rr && d.rr.f) rows += `<div class="kv"><span class="k">Wiederholung</span>${esc(rrText(d.rr))}</div>`;
    if (d.loc) rows += `<div class="kv"><span class="k">Ort</span><a href="https://maps.apple.com/?q=${encodeURIComponent(d.loc)}" target="_blank" rel="noopener">${esc(d.loc)}</a></div>`;
    if (d.al != null && d.al !== -1) rows += `<div class="kv"><span class="k">Erinnerung</span>${esc(alText(d.al, d.ad))}</div>`;
    if (mem.length > 1 && e.cb) rows += `<div class="kv"><span class="k">Eingetragen</span>von ${esc(nm(e.cb))}${e.ub && e.ub !== e.cb ? ', zuletzt geändert von ' + esc(nm(e.ub)) : ''}</div>`;
    return ['sh half det', shHead('', '', closeL()) + `<h1>${esc(o.t)}</h1><p class="when">${esc(whenText(o))}</p>
      <div class="grp">${rows}</div>${costView(o)}${d.note ? `<div class="grp"><div class="kv note">${esc(d.note)}</div></div>` : ''}${evMore(o)}
      <button class="btn" data-a="edit">Bearbeiten</button><button class="btn2" data-a="dup">Duplizieren</button><button class="btn2 red" data-a="del">Termin löschen</button>`];
  },
  scope(s) {
    const del = s.mode === 'del';
    return ['sh half', shHead(del ? 'Termin löschen' : 'Änderung speichern', '', `<button class="lk r" data-a="shback">Zurück</button>`) + `<p class="sm mut" style="text-align:center;margin:0 0 14px">Das ist ein Termin, der sich wiederholt.</p>
      <button class="btn${del ? '' : ''}" data-a="scope" data-v="one">Nur diesen Termin</button>
      <button class="btn2" data-a="scope" data-v="next">Diesen und alle folgenden</button>
      <button class="btn2${del ? ' red' : ''}" data-a="scope" data-v="all">Alle Termine</button>`];
  },
  ed(s) { return ['sh full', edForm()]; },
  cals() {
    const cs = Object.values(S.cals).sort((a, b) => (a.kind === 'own' ? -1 : 0) - (b.kind === 'own' ? -1 : 0) || a.name.localeCompare(b.name));
    const row = c => { const on = !S.set.hide[c.id], n = (S.mem[c.id] || []).length; return `<div class="row"><button class="ck${on ? ' on' : ''}" style="border-color:${c.color};background:${on ? c.color : 'transparent'}" data-a="chide" data-v="${c.id}" aria-label="Anzeigen"></button><div class="lb tap" data-a="cal" data-v="${c.id}"><div>${esc(c.name)}</div>${n > 1 ? `<div class="xs mut">Gemeinsam mit ${esc((S.mem[c.id] || []).filter(m => m.user_id !== CL.uid).map(m => m.name || 'jemandem').join(', '))}</div>` : c.kind === 'own' ? '<div class="xs mut">Nur für dich</div>' : ''}</div><button class="ib" data-a="cal" data-v="${c.id}" aria-label="Bearbeiten"><span class="chev"></span></button></div>`; };
    const x = xRow;
    return ['sh full', shHead('Kalender', '', closeL()) + `<div class="grp">${cs.map(row).join('')}</div>
      ${hhRow()}
      <button class="btn" data-a="newcal">Neuer Kalender</button>
      <button class="btn2" data-a="joinx">Mit Code beitreten</button>
      <p class="hint" style="margin:0 4px 14px">Gemeinsamer Kalender: Kalender anlegen, „Person einladen“ antippen und den Code schicken. Ihr seht dann beide alle Termine darin und könnt sie ändern.</p>
      <div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">FEIERTAGE</div>
      <div class="grp">${x('hol', XCOL.hol, 'Feiertage', S.set.land ? LAND[S.set.land] : 'Bundesweit. Bundesland in den Einstellungen wählen.')}${x('spec', '#8D8D86', 'Besondere Tage', 'Muttertag, Advent, Sommerzeit, Silvester …')}</div>
      <div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">SCHULFERIEN</div>${ferGrp()}
      <div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">AUS DEINEN APPS</div>
      ${appsGrp()}`];
  },
  cal(s) {
    const c = S.cals[s.id]; if (!c) return ['sh', shHead('Kalender', '', closeL()) + '<div class="empty">Diesen Kalender gibt es nicht mehr.</div>'];
    const mem = S.mem[c.id] || [], own = !c.owner || c.owner === CL.uid, lastOwn = c.kind === 'own' && Object.values(S.cals).filter(x => x.kind === 'own').length < 2;
    const mrow = m => `<div class="row mem"><span class="av" style="background:${(m.user_id === CL.uid ? S.set.pcol : m.color) || c.color}">${esc((m.name || '?')[0].toUpperCase())}</span><div class="lb">${esc(m.name || 'Ohne Namen')}${m.user_id === CL.uid ? ' (du)' : ''}<div class="xs mut">${m.role === 'owner' ? 'Hat den Kalender angelegt' : 'Mitglied'}</div></div>${own && m.user_id !== CL.uid ? `<button class="lk" style="color:var(--red);font-size:14px" data-a="kick" data-v="${m.user_id}">Entfernen</button>` : ''}</div>`;
    let inv = '';
    if (s.code) inv = `<p class="sm" style="margin:0 4px 8px">Code für „${esc(c.name)}“ (7 Tage gültig):</p><div class="code">${esc(s.code)}</div><button class="btn" data-a="share" data-v="${esc(s.code)}">Code senden</button><p class="hint" style="margin:0 4px 14px">Die andere Person öffnet den Link oder tippt in Lune auf Kalender › „Mit Code beitreten“. Sie braucht ein Konto (eins für armoire, Lumi und Lune).</p>`;
    else if (CL.uid && !c.loc) inv = `<button class="btn" data-a="invite" data-v="${c.id}">Person einladen</button>`;
    else inv = `<p class="hint" style="margin:0 4px 14px">${CL.uid ? 'Der Kalender wird gerade abgeglichen. Danach kannst du jemanden einladen.' : 'Zum Teilen bitte zuerst in den Einstellungen anmelden.'}</p>`;
    return ['sh full', shHead('Kalender', `<button class="lk" data-a="cals">Zurück</button>`, closeL()) + `
      <div class="grp"><div class="row"><input id="cn" value="${esc(c.name)}" placeholder="Name" maxlength="40" data-c="cname" data-v="${c.id}"></div></div>
      <div class="grp"><div class="cols">${CCOL.map(x => `<button style="background:${x}" class="${x === c.color ? 'on' : ''}" data-a="ccol" data-v="${x}" data-id="${c.id}" aria-label="Farbe"></button>`).join('')}</div></div>
      ${mem.length ? `<div class="xs mut" style="margin:6px 4px;font-weight:600;letter-spacing:.3px">PERSONEN</div><div class="grp">${mem.map(mrow).join('')}</div>` : ''}
      ${mem.length > 1 ? pcolGrp(c.id) : ''}
      ${inv}
      ${S.set.def !== c.id ? `<button class="btn2" data-a="cdef" data-v="${c.id}">Für neue Termine verwenden</button>` : '<p class="hint" style="margin:0 4px 14px">Neue Termine landen in diesem Kalender.</p>'}
      ${own ? (lastOwn ? '' : `<button class="btn2 red" data-a="cdel" data-v="${c.id}">Kalender löschen</button>`) : `<button class="btn2 red" data-a="cleave" data-v="${c.id}">Kalender verlassen</button>`}`];
  },
  join(s) {
    const body = CL.uid ? `<p class="sm" style="margin:0 4px 10px">Gib den Code ein, den du bekommen hast.</p>
      <div class="grp"><div class="row"><input id="jc" value="${esc(s.code || '')}" placeholder="z. B. K7M2QX" maxlength="8" autocapitalize="characters" autocomplete="off" style="font:600 20px ui-monospace,Menlo,monospace;letter-spacing:4px"></div></div>
      ${s.err ? `<div class="err">${esc(s.err)}</div>` : ''}<button class="btn" data-a="joingo" ${s.busy ? 'disabled' : ''}>${s.busy ? 'Einen Moment …' : 'Beitreten'}</button>`
      : `<p class="sm" style="margin:0 4px 12px">${s.code ? `Du wurdest zu einem gemeinsamen Kalender eingeladen (Code <b>${esc(s.code)}</b>). ` : ''}Melde dich dafür an. Es ist dasselbe Konto wie in armoire und Lumi.</p>${acctCard()}`;
    return ['sh full', shHead('Kalender beitreten', '', closeL('Abbrechen')) + body];
  },
  set() {
    const st = S.set, cs = Object.values(S.cals);
    return ['sh full', shHead('Einstellungen', '', closeL()) + `
      <div class="grp"><div class="row"><span class="lb">Dein Name</span><input id="nm" value="${esc(S.name)}" placeholder="Wie andere dich sehen" maxlength="30" style="text-align:right" data-c="name"></div></div>
      <p class="hint">Steht in gemeinsamen Kalendern bei deinen Terminen.</p>
      <div class="grp"><div class="row"><span class="lb">Bundesland</span><select data-c="land"><option value="">Nur bundesweite Feiertage</option>${Object.entries(LAND).map(([k, n]) => `<option value="${k}" ${st.land === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="row"><span class="lb">Kalenderwochen anzeigen</span>${tgl(st.kw, 'stg', 'kw')}</div></div>
      <div class="grp"><div class="row"><span class="lb">Neue Termine in</span><select data-c="def">${cs.map(c => `<option value="${c.id}" ${st.def === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="row"><span class="lb">Erinnerung</span><select data-c="al">${ALT.map(([v, n]) => `<option value="${v}" ${st.al === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="row"><span class="lb">Erinnerung ganztägig</span><select data-c="alAd">${ALA.map(([v, n]) => `<option value="${v}" ${st.alAd === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <p class="hint">${typeof PU !== 'undefined' && PU.on ? 'Erinnerungen kommen als Mitteilung aufs Gerät.' : 'Ohne Mitteilungen erscheinen Erinnerungen nur, solange Lune geöffnet ist.'}</p>
      ${homeGrp()}
      ${Object.values(S.mem).some(l => l.length > 1) ? pcolGrp('') : ''}
      <div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">AUS DEINEN APPS</div>
      ${appsGrp()}
      <div class="grp"><div class="chips">${[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, n]) => `<button class="chip${st.theme === k ? ' on' : ''}" data-a="thm" data-v="${k}">${n}</button>`).join('')}</div></div>
      ${puCard()}
      ${acctCard()}
      <button class="btn2" data-a="ttopen">Aus TimeTree übernehmen</button>
      <label class="btn2" style="display:block;text-align:center;margin-bottom:10px">Termine importieren (.ics)<input type="file" id="icsin" accept=".ics,text/calendar" hidden></label>
      <button class="btn2" data-a="ics">Termine exportieren (.ics)</button>
      <p class="hint" style="margin:-4px 4px 14px">Für Apple Kalender oder als Sicherung.</p>
      <button class="btn2" data-a="legal">Datenschutz und Impressum</button>`];
  },
  jump(s) {
    const y = s.y, cm = U.cur.getMonth(), cy = U.cur.getFullYear();
    return ['sh half', shHead('Springen zu', '', closeL('Abbrechen')) + `<div class="yrh"><button class="ib" data-a="jy" data-v="-1">${ICO.l}</button>${y}<button class="ib" data-a="jy" data-v="1">${ICO.r}</button></div>
      <div class="yr">${MON.map((m, i) => `<button class="${i === cm && y === cy ? 'on' : ''}" data-a="jm" data-v="${i}">${m}</button>`).join('')}</div>`];
  },
  legal() { return ['sh full lg', shHead('Datenschutz', '', closeL()) + legalHtml()]; }
};
function xRow(k, col, t, sub) { return `<div class="row"><span class="dot" style="background:${col}"></span><div class="lb"><div>${t}</div>${sub ? `<div class="xs mut">${esc(sub)}</div>` : ''}</div>${tgl(S.set[k], 'sx', k)}</div>`; }
function appsGrp() {
  return `<div class="grp">${xRow('lumi', XCOL.lumi, 'Training aus Lumi', S.set.lumi ? 'Trainingstage stehen automatisch im Kalender' : 'Aus: Trainingstage werden nicht eingetragen')}${xRow('lsk', XCOL.lsk, 'Skincare-Updates aus Lumi', S.set.lsk !== 0 ? 'Termin für dein nächstes Skincare-Update, mit Erinnerung' : 'Aus: werden nicht eingetragen')}${xRow('cyc', XCOL.cyc, 'Zyklus aus Lumi', 'Nur für dich, nie in gemeinsamen Kalendern')}${xRow('arm', XCOL.arm, 'Reisen aus armoire', 'Reise aus der Packliste')}</div>
      <p class="hint" style="margin:0 4px 14px">Nur für dich sichtbar, nie in gemeinsamen Kalendern. ${CL.uid ? (EXT.at ? 'Zuletzt geholt um ' + new Date(EXT.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Wird beim nächsten Abgleich geholt.') : 'Dafür in Lune mit demselben Konto anmelden wie in Lumi und armoire.'}</p>`;
}
function whenText(o) {
  const s = o.s, e = new Date(+o.en - (o.ad ? 1 : 0)), same = dk(s) === dk(e);
  if (o.ad) return same ? fmtDL(s) + ', ganztägig' : 'Ganztägig von ' + fmtDL(s) + ' bis ' + fmtDL(e);
  if (+o.en === +o.s) return fmtDL(s) + ', ' + tk(s) + ' Uhr';
  return same ? fmtDL(s) + ', ' + tk(s) + ' bis ' + tk(o.en) + ' Uhr' : fmtDL(s) + ', ' + tk(s) + ' bis ' + fmtDL(e) + ', ' + tk(o.en) + ' Uhr';
}
function extDetail(o) {
  if (o.x === 'fer') return `<h1>${esc(o.t)}</h1><p class="when">${esc(whenText(o))}</p><div class="grp"><div class="kv"><span class="k">Schulferien</span><span class="dot" style="background:${o.col}"></span>${esc(ferL().map(l => LAND[l]).join(', '))}</div></div><p class="sm mut" style="margin:0 4px 14px">Quelle: OpenHolidays. Bundesländer wählen unter Kalender › Schulferien.</p><button class="btn2" data-a="cals">Schulferien einstellen</button>`;
  const app = o.x === 'arm' ? 'armoire' : 'Lumi', url = (CFG.apps || {})[o.x === 'arm' ? 'armoire' : 'lumi'];
  const txt = o.x === 'arm' ? 'Die Reise kommt aus deiner Packliste in armoire. Ändern kannst du sie dort.' : o.x === 'lsk' ? 'Der Termin kommt aus deiner Haut-Routine in Lumi. Öffne dann Lumi › Haut: Fünf kurze Fragen, und Lumi passt deine Routine an. Uhrzeit und Abstand stellst du in Lumi ein.' : 'Das Training kommt aus deinem Plan in Lumi. Ändern kannst du es dort.' + (o.done ? ' Für diesen Tag ist es schon erledigt.' : '');
  return `<h1>${esc(o.t)}</h1><p class="when">${esc(whenText(o))}</p><div class="grp"><div class="kv"><span class="k">Aus</span><span class="dot" style="background:${o.col}"></span>${app}</div></div><p class="sm mut" style="margin:0 4px 14px">${txt}</p>${url ? `<a class="btn" style="display:grid;place-items:center;text-decoration:none" href="${esc(url)}">In ${app} öffnen</a>` : ''}<button class="btn2" data-a="xoff" data-v="${o.x}">${o.x === 'arm' ? 'Reisen aus armoire ausblenden' : o.x === 'lsk' ? 'Skincare-Updates ausblenden' : 'Training aus Lumi ausblenden'}</button><p class="hint" style="margin:-4px 4px 0">Wieder einschalten unter Einstellungen › Aus deinen Apps.</p>`;
}

/* ---------- Termin bearbeiten ---------- */
function newDraft(k, hour) {
  const d = pd(k || U.sel), now = new Date();
  let h = hour != null ? hour : (dk(d) === dk() ? Math.min(22, now.getHours() + 1) : 9);
  const s = dk(d) + 'T' + p2(h) + ':00', e = dk(d) + 'T' + p2(Math.min(23, h + 1)) + ':' + (h >= 23 ? '59' : '00');
  return { id: null, cal: S.cals[S.set.def] ? S.set.def : ownCal().id, d: { t: '', ad: false, s, e, loc: '', note: '', rr: null, al: S.set.al } };
}
function edForm() {
  const E = U.ed, d = E.d, ad = d.ad, rr = d.rr || {};
  const sd = d.s.slice(0, 10), ed = (d.e || d.s).slice(0, 10), st = ad ? '' : d.s.slice(11, 16), et = ad ? '' : (d.e || d.s).slice(11, 16);
  const rv = !rr.f ? '' : rr.f === 'w' && rr.i > 1 ? 'w' + rr.i : rr.f === 'm' && rr.i > 1 ? 'm' + rr.i : rr.f === 'd' && rr.i > 1 ? 'd' + rr.i : rr.f, RVO = [['', 'Nie'], ['d', 'Täglich'], ['w', 'Wöchentlich'], ['w2', 'Alle 2 Wochen'], ['w3', 'Alle 3 Wochen'], ['w4', 'Alle 4 Wochen'], ['w6', 'Alle 6 Wochen'], ['m', 'Monatlich'], ['m3', 'Alle 3 Monate'], ['m6', 'Alle 6 Monate'], ['y', 'Jährlich']];
  if (!RVO.some(o => o[0] === rv)) RVO.splice(RVO.length - 1, 0, [rv, rrText(rr).split(',')[0]]);
  const cs = Object.values(S.cals);
  return shHead(E.id ? 'Termin bearbeiten' : 'Neuer Termin', `<button class="lk" data-a="shx">Abbrechen</button>`, `<button class="lk r" data-a="esave">${E.id ? 'Fertig' : 'Hinzufügen'}</button>`) + `
   <div class="grp"><div class="row"><input id="et" value="${esc(d.t)}" placeholder="${d.bd ? 'Wer hat Geburtstag? z. B. Lisa' : 'Titel'}" maxlength="120" autocomplete="off" enterkeyhint="done"></div>
   ${d.bd ? `<div class="row"><span class="lb">Geburtsjahr</span><input id="eby" type="number" inputmode="numeric" min="1900" max="${new Date().getFullYear()}" value="${d.bd.y || ''}" placeholder="optional" style="text-align:right;max-width:120px"></div>` : `<div class="row"><input id="el" value="${esc(d.loc)}" placeholder="Ort" maxlength="160" autocomplete="off"></div>`}</div>
   <div class="grp"><div class="row"><div class="lb"><div>Geburtstag</div>${d.bd ? '<div class="xs mut">Jedes Jahr, ganztägig</div>' : ''}</div>${tgl(!!d.bd, 'ebd')}</div></div>
   <div class="grp"${d.bd ? ' style="display:none"' : ''}><div class="row"><span class="lb">Ganztägig</span>${tgl(ad, 'ead')}</div>
   <div class="row"><span class="lb">Beginn</span><input type="date" id="esd" value="${sd}" data-c="estart">${ad ? '' : `<input type="time" id="est" value="${st}" data-c="estart">`}</div>
   <div class="row"><span class="lb">Ende</span><input type="date" id="eed" value="${ed}">${ad ? '' : `<input type="time" id="eet" value="${et}">`}</div></div>
   ${U.err ? `<div class="err">${esc(U.err)}</div>` : ''}
   <div class="grp"><div class="row"><span class="lb">Wiederholen</span><select id="err" data-c="err">${RVO.map(([v, l]) => `<option value="${v}" ${rv === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
   ${rr.f === 'w' ? `<div class="wdc">${WD2.map((w, i) => `<button class="${(rr.wd && rr.wd.length ? rr.wd : [wdi(pd(sd))]).includes(i) ? 'on' : ''}" data-a="ewd" data-v="${i}">${w}</button>`).join('')}</div>` : ''}
   ${rr.f ? `<div class="row"><span class="lb">Endet</span><select id="ere" data-c="ere"><option value="">Nie</option><option value="u" ${rr.u ? 'selected' : ''}>Am Datum</option></select>${rr.u ? `<input type="date" id="eru" value="${rr.u}">` : ''}</div>` : ''}</div>
   <div class="grp"><div class="row" style="border:0;padding-bottom:0"><span class="lb sm mut">Kalender</span></div><div class="chips">${cs.map(c => `<button class="chip${c.id === E.cal ? ' on' : ''}" data-a="ecal" data-v="${c.id}"><span class="dot" style="background:${c.color};width:10px;height:10px"></span>${esc(c.name)}</button>`).join('')}</div></div>
   <div class="grp"><div class="row"><span class="lb">Erinnerung</span><select id="eal">${(ad ? ALA : ALT).map(([v, n]) => `<option value="${v}" ${d.al === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
   ${costEd(d)}
   ${ckEd(d)}
   <div class="grp"><div class="row"><textarea id="en" placeholder="Notizen" maxlength="4000">${esc(d.note)}</textarea></div></div>
   <button class="btn" data-a="esave">${E.id ? 'Speichern' : 'Hinzufügen'}</button>`;
}
// Formular → Entwurf (vor jedem Neuzeichnen, damit nichts verloren geht)
function edRead() {
  const E = U.ed; if (!E || !$('#et')) return;
  const d = E.d, v = id => ($(id) || {}).value;
  d.t = v('#et') || ''; if ($('#el')) d.loc = v('#el') || ''; d.note = v('#en') || ''; ckRead(d); costRead(d);
  if (d.bd && $('#eby')) { const y = +v('#eby'); d.bd = { y: y >= 1900 && y <= new Date().getFullYear() ? y : 0 }; }
  const sd = v('#esd') || d.s.slice(0, 10), ed = v('#eed') || sd;
  if (d.ad) { d.s = sd; d.e = ed; } else { d.s = sd + 'T' + (v('#est') || '09:00'); d.e = ed + 'T' + (v('#eet') || v('#est') || '10:00'); }
  const a = v('#eal'); if (a != null) d.al = +a;
  if (d.rr && $('#ere')) d.rr.u = v('#ere') === 'u' ? (v('#eru') || d.rr.u || dk(addD(pd(sd), 30))) : '';
}

/* ---------- Zeichnen ---------- */
let RTO;
function render() {
  try { render0(); } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="fatal"><h2 style="margin:0 0 8px">Da ist etwas schiefgelaufen</h2><p class="sm mut">${esc(e && e.message)}</p><button class="btn" onclick="location.reload()">Neu laden</button></div>`;
  }
}
function render0() {
  theme();
  if (!S.onb) { $('#app').innerHTML = obView() + sheet(); return; }
  const y = scrollY, keepQ = document.activeElement && document.activeElement.id === 'q';
  const main = U.v === 'm' ? monthView() : U.v === 'w' ? timeView(mondayOf(U.cur), 7) : U.v === 'd' ? timeView(pd(U.sel), 1) : listView();
  $('#app').innerHTML = header() + main + `<button class="fab2" data-a="spo" aria-label="Termine sagen">${ICO.mic}</button><button class="fab" data-a="new" aria-label="Neuer Termin">${ICO.plus}</button>` + sheet() + toastHtml();
  const hd = $('#hd'); const h = hd ? hd.offsetHeight : HH;
  document.documentElement.style.setProperty('--hh', h + 'px');
  if (U.v === 'm' && Math.abs(h - HH) > 4) { HH = h; const n = $('#sw'); if (n) n.outerHTML = monthView(); }
  HH = h;
  if (keepQ) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  if ((U.v === 'w' || U.v === 'd') && U.scrollT) { const n = new Date(); scrollTo(0, Math.max(0, (dk() === U.sel || U.v === 'w' ? n.getHours() - 1.5 : 7) * HP)); U.scrollT = 0; }
  else if (U.keepY) { scrollTo(0, y); }
  U.keepY = 0;
}
// nur das Blatt neu zeichnen (Hintergrund bleibt)
function shR() {
  const o = document.querySelectorAll('.ov,#sh'); o.forEach(n => n.remove());
  const sc = U._shy || 0;
  if (U.sh) { $('#app').insertAdjacentHTML('beforeend', sheet()); const n = $('#sh'); if (n) { n.style.animation = 'none'; n.previousElementSibling.style.animation = 'none'; n.scrollTop = sc; } }
}
function rerenderKeepSheet() { const n = $('#sh'); U._shy = n ? n.scrollTop : 0; U.keepY = 1; render(); const m = $('#sh'); if (m) { m.style.animation = 'none'; m.previousElementSibling.style.animation = 'none'; m.scrollTop = U._shy; } }
function openSh(o) { U.sh = o; U.err = ''; shR0(); }
function shR0() { document.querySelectorAll('.ov,#sh').forEach(n => n.remove()); if (U.sh) $('#app').insertAdjacentHTML('beforeend', sheet()); }

/* ---------- Toast (Erinnerungen) ---------- */
let TOAST = null, TOT;
function toastHtml() { return TOAST ? `<div class="toast" data-a="toastx"><span class="dot" style="background:${TOAST.col || 'var(--red)'}"></span><div class="tx"><b>${esc(TOAST.t)}</b>${TOAST.s ? `<div class="sm mut">${esc(TOAST.s)}</div>` : ''}</div></div>` : ''; }
function toast(t, s, col, ms = 6000) { TOAST = { t, s, col }; document.querySelectorAll('.toast').forEach(n => n.remove()); $('#app').insertAdjacentHTML('beforeend', toastHtml()); clearTimeout(TOT); TOT = setTimeout(() => { TOAST = null; document.querySelectorAll('.toast').forEach(n => n.remove()); }, ms); }
let FIRED = (() => { try { return JSON.parse(localStorage.getItem('lune-fired') || '{}'); } catch (e) { return {}; } })();
function remTick() {
  if (!S.onb || (typeof PU !== 'undefined' && PU.on && S.set.pRem !== 0)) return; // mit Mitteilungen kommt die Erinnerung vom Handy
  const now = new Date(), list = occ(addD(now, -1), addD(now, 9));
  for (const o of list) {
    const al = o.ev ? o.ev.d.al : o.x === 'lsk' ? 0 : null; if (al == null || al === -1) continue;
    const ft = +o.s - al * 6e4;
    if (ft <= +now && ft > +now - 10 * 6e4 && !FIRED[o.key + al]) {
      FIRED[o.key + al] = Date.now();
      toast(o.t, o.ad ? fmtDL(o.s) : (dk(o.s) === dk() ? 'Heute' : fmtDL(o.s)) + ', ' + tk(o.s) + ' Uhr' + (o.loc ? ' · ' + o.loc : ''), o.col, 12000);
    }
  }
  for (const k in FIRED) if (Date.now() - FIRED[k] > 12 * 864e5) delete FIRED[k];
  localStorage.setItem('lune-fired', JSON.stringify(FIRED));
}

/* ---------- Einführung ---------- */
function obView() {
  if (U.ob === 1) return `<div class="ob"><img class="logo" src="icon-192.png" alt=""><h1>Ein Konto für alles</h1><p>Mit deinem Konto aus armoire oder Lumi siehst du hier dein Training und deine Reisen, und du kannst Kalender mit anderen teilen. Deine Termine sind dann auf all deinen Geräten.</p>${acctCard()}<button class="btn2" data-a="obdone">${CL.uid ? 'Weiter' : 'Ohne Konto weiter'}</button></div>`;
  return `<div class="ob"><img class="logo" src="icon-192.png" alt=""><h1>Willkommen bei Lune</h1><p>Dein Kalender, verbunden mit Lumi und armoire. Mit gemeinsamen Kalendern für euch beide.</p>
    <div class="grp"><div class="row"><input id="onm" placeholder="Dein Vorname" value="${esc(S.name)}" maxlength="30" autocomplete="given-name"></div>
    <div class="row"><span class="lb">Bundesland</span><select id="olnd"><option value="">Bitte wählen</option>${Object.entries(LAND).map(([k, n]) => `<option value="${k}" ${S.set.land === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <p class="hint">Für die Feiertage. Dein Name steht in gemeinsamen Kalendern bei deinen Terminen.</p>
    <button class="btn" data-a="ob1">Weiter</button></div>`;
}

/* ---------- Datenschutz ---------- */
function legalHtml() {
  const L = CFG.legal || {}, imp = L.name ? `${esc(L.name)}<br>${esc(L.strasse || '')}<br>${esc(L.ort || '')}<br>E-Mail: ${esc(L.mail || '')}` : 'Angaben folgen.';
  return `<h3>1. Wer ist verantwortlich?</h3><p>${imp}</p>
  <h3>2. Was speichert Lune?</h3><p>Deine Termine, Kalender und Einstellungen liegen auf deinem Gerät. Ohne Konto verlässt nichts dein Gerät.</p>
  <h3>3. Konto und Abgleich</h3><p>Mit Konto werden Termine, Kalender, dein Name und deine Einstellungen bei Supabase (Rechenzentrum Frankfurt) gespeichert, damit sie auf deinen Geräten gleich sind. Es ist dasselbe Konto wie in armoire und Lumi.</p>
  <h3>4. Gemeinsame Kalender</h3><p>Alle Personen in einem gemeinsamen Kalender sehen dessen Termine, deinen Namen und wer einen Termin eingetragen oder geändert hat. Deine anderen Kalender sehen sie nicht. Einladungscodes gelten 7 Tage.</p>
  <h3>5. Lumi und armoire</h3><p>Lune liest aus deinem eigenen Konto dein geplantes Training und, wenn du es einschaltest, deinen Zyklus aus Lumi sowie Ziel und Datum deiner Reise aus armoire. Diese Angaben werden nur auf deinem Gerät angezeigt und nie in gemeinsame Kalender übernommen.</p>
  <h3>6. Feiertage</h3><p>Feiertage werden auf dem Gerät berechnet, dafür wird nichts gesendet.</p>
  <h3>7. Termine per Sprache</h3><p>Beim Sprechen nutzt Lune die Spracherkennung deines Geräts. Je nach Gerät verarbeiten Apple oder Google dabei die Aufnahme. Lune bekommt nur den erkannten Text und wertet ihn auf dem Gerät aus. Der Text wird nicht gespeichert, nur die Termine, die du einträgst.</p>
  <h3>8. Mitteilungen</h3><p>Wenn du Mitteilungen einschaltest, speichert Lune in deinem Konto eine Geräteadresse und plant die Erinnerungen der nächsten 30 Tage (Titel, Zeit, Ort). Zur fälligen Zeit schickt eine Funktion bei Supabase die Mitteilung verschlüsselt über den Mitteilungsdienst deines Geräts (Apple oder Google). Trägst du etwas in einen gemeinsamen Kalender ein, bekommen die anderen Personen darin eine Mitteilung mit Titel und Zeit, sofern sie das nicht ausgeschaltet haben. Gesendete Mitteilungen werden nach 3 Tagen gelöscht. Ausschalten in den Einstellungen; Abmelden schaltet sie auf dem Gerät ab.</p>
  <h3>9. Schulferien, Orte, Wetter, Fahrzeit</h3><p>Für die Schulferien fragt Lune bei OpenHolidays (openholidaysapi.org) die gewählten Bundesländer ab. Für Wetter und Fahrzeit wird der Ort eines Termins und dein Zuhause bei OpenStreetMap Nominatim bzw. Open-Meteo in Koordinaten umgewandelt, das Wetter bei Open-Meteo und die Fahrzeit bei routing.openstreetmap.de (OSRM) abgefragt. Dabei werden nur Orte bzw. Koordinaten gesendet, keine Titel oder Namen. Den Standort deines Geräts nutzt Lune nur, wenn du den Losfahr-Hinweis mit „Wo ich gerade bin“ einschaltest, und nur, solange Lune geöffnet ist; die Koordinaten (gerundet) bleiben auf dem Gerät und gehen nur an den Routendienst.</p>
  <h3>10. Kommentare und Fotos</h3><p>Kommentare und Fotos an Terminen in gemeinsamen Kalendern werden in deinem Konto bei Supabase gespeichert und sind für alle Personen des Kalenders sichtbar. Fotos werden vorher auf dem Gerät verkleinert. Eigene Kommentare kannst du jederzeit löschen; wird der Kalender gelöscht, verschwinden auch sie.</p>
  <h3>11. Nachrichten</h3><p>Die Nachrichten ruft die Lune-Funktion bei Supabase von den gewählten Quellen (RSS-Feeds, z. B. tagesschau.de) ab und gibt Titel, Kurztext und Link weiter. Dabei wird nichts über dich an die Nachrichtenseiten gesendet. Erst wenn du eine Meldung antippst, öffnet sich die Seite des Anbieters mit dessen eigenen Datenschutzregeln.</p>
  <h3>12. Übernahme aus TimeTree</h3><p>Wenn du „Aus TimeTree übernehmen“ nutzt, gehen deine E-Mail und dein Passwort von TimeTree einmal über die Lune-Funktion bei Supabase an TimeTree (timetreeapp.com). Lune holt damit deine Kalender und Termine und meldet sich danach wieder ab. Das Passwort wird nicht gespeichert und nicht protokolliert. Die Termine landen danach wie selbst eingetragene in deinen Kalendern.</p>
  <h3>13. Kosten am Termin</h3><p>Voraussichtliche Kosten und deine Antwort, ob das Geld ausgegeben wurde, sind nur für dich: Sie stehen in deinen Einstellungen, nicht im Termin, und Personen in gemeinsamen Kalendern sehen sie nicht. Lune gibt sie in deinem eigenen Konto an Livre weiter, damit Livre sie einrechnet.</p>
  <h3>14. Löschen</h3><p>Abmelden lässt die Daten auf dem Gerät. Dein Konto löschst du in armoire unter Konto; dabei werden auch deine Kalender und Termine gelöscht. Termine, die du in gemeinsamen Kalendern anderer eingetragen hast, bleiben dort ohne deinen Namen.</p>
  <p class="xs mut" style="margin-top:18px">Kein Rechtsrat. Stand Dezember 2026.</p>`;
}

/* ---------- Bedienung ---------- */
function shiftView(n) {
  const c = U.cur;
  if (U.v === 'm') U.cur = new Date(c.getFullYear(), c.getMonth() + n, 1);
  else if (U.v === 'w') { U.cur = addD(mondayOf(c), 7 * n); U.sel = dk(U.cur); }
  else if (U.v === 'd') { U.sel = dk(addD(pd(U.sel), n)); U.cur = pd(U.sel); }
  render();
}
function findOcc(key, k) {
  const [id] = key.split('@');
  if (key.startsWith('lumi@') || key.startsWith('arm@') || key.startsWith('fer@')) return dayOcc(k).find(o => o.key === key) || occ(addD(pd(k), -40), addD(pd(k), 40)).find(o => o.key === key);
  return dayOcc(k).find(o => o.key === key) || (S.ev[id] && occ(addD(pd(k), -400), addD(pd(k), 2)).find(o => o.key === key));
}
const touchEv = e => { const t = Date.now(); M.dirty[e.id] = t; if (e.d) e.d.m = t; }; // m = Zeit der Änderung (für Konflikte)
function evSave(e) { costTake(e); S.ev[e.id] = e; touchEv(e); save(); cloudDirty(); }
function evDel(e) { costDrop(e.id); e.del = 1; touchEv(e); if (!CL.uid) delete S.ev[e.id]; save(); cloudDirty(); }
Object.assign(H, {
  view(v) { U.v = v; S.set.view = v; if (v === 'w') U.cur = pd(U.sel); if (v === 'd') U.cur = pd(U.sel); if (v === 'm') U.cur = pd(U.sel); U.scrollT = 1; save(); scrollTo(0, 0); render(); },
  today() { U.sel = dk(); U.cur = new Date(); U.scrollT = 1; scrollTo(0, 0); render(); },
  jump() { openSh({ t: 'jump', y: U.cur.getFullYear() }); },
  jy(v) { U.sh.y += +v; shR0(); },
  jm(v) { U.cur = new Date(U.sh.y, +v, 1); U.sel = dk(U.cur); U.v = 'm'; S.set.view = 'm'; U.sh = null; scrollTo(0, 0); render(); },
  day(k) { U.sel = k; U.keepY = 1; render(); openSh({ t: 'day', k }); },
  dayv(k) { U.sel = k; U.cur = pd(k); if (U.v === 'w') { U.v = 'd'; U.scrollT = 1; } U.keepY = 1; render(); },
  slot(k, el, ev) {
    if (ev.target.closest('.ev')) return;
    const r = el.getBoundingClientRect(), h = Math.max(0, Math.min(23, Math.floor((ev.clientY - r.top) / HP)));
    U.sel = k; U.ed = newDraft(k, h); openSh({ t: 'ed' }); setTimeout(() => $('#et') && $('#et').focus(), 60);
  },
  new(k) { U.ed = newDraft(typeof k === 'string' && /^\d{4}-/.test(k) ? k : U.sel); openSh({ t: 'ed' }); setTimeout(() => $('#et') && $('#et').focus(), 60); },
  open(key, el) { const o = findOcc(key, el.dataset.k); if (o) openSh({ t: 'ev', o }); },
  shx() { if (U.sh && U.sh.t === 'ed' && U.ed && U.ed.vi != null && U.vs) { U.ed = null; openSh({ t: 'voice' }); return; }
    if (U.sh && U.sh.t === 'voice') { if (window.spStop) window.spStop(); U.vs = null; }
    if (U.sh && U.sh.t === 'ed') { U.ed = null; } U.sh = null; U.err = ''; shR0(); if (U.dirtyView) { U.dirtyView = 0; U.keepY = 1; render(); } },
  shback() { U.sh = U.sh.back || null; shR0(); },
  toastx() { TOAST = null; document.querySelectorAll('.toast').forEach(n => n.remove()); },
  edit() { const o = U.sh.o, e = o.ev; const d = clone(e.d); const dur = evEnd(e.d) - pdt(e.d.s);
    // bei Wiederholungen das angetippte Vorkommen zeigen
    if (d.rr && d.rr.f) { const s = o.s, en = new Date(+s + dur); if (d.ad) { d.s = dk(s); d.e = dk(addD(en, -1)); } else { d.s = dk(s) + 'T' + tk(s); d.e = dk(en) + 'T' + tk(en); } }
    U.ed = { id: e.id, cal: e.cal, d, inst: dk(o.s), orig: clone(e.d) }; openSh({ t: 'ed' }); },
  dup() { const e = U.sh.o.ev; U.ed = { id: null, cal: e.cal, d: Object.assign(clone(e.d), { ex: [], ckd: {}, cost: (S.set.cost || {})[e.id] }) }; openSh({ t: 'ed' }); },
  del() { const o = U.sh.o, e = o.ev;
    if (e.d.rr && e.d.rr.f) { openSh({ t: 'scope', mode: 'del', o, back: U.sh }); return; }
    if (!confirm('„' + (e.d.t || 'Termin') + '“ löschen?')) return;
    evDel(e); U.sh = null; U.keepY = 1; render(); },
  scope(v) {
    const s = U.sh;
    if (s.mode === 'del') {
      const e = s.o.ev, k = dk(s.o.s);
      if (v === 'one') { e.d.ex = [...(e.d.ex || []), k]; evSave(e); }
      else if (v === 'next' && k > e.d.s.slice(0, 10)) { e.d.rr.u = dk(addD(pd(k), -1)); evSave(e); }
      else evDel(e);
      U.sh = null; U.keepY = 1; render(); return;
    }
    edCommit(v);
  },
  ead() { edRead(); const d = U.ed.d; d.ad = !d.ad;
    if (d.ad) { d.s = d.s.slice(0, 10); d.e = (d.e || d.s).slice(0, 10); d.al = S.set.alAd; }
    else { d.s = d.s.slice(0, 10) + 'T09:00'; d.e = (d.e || d.s).slice(0, 10) + 'T10:00'; d.al = S.set.al; }
    shKeep(); },
  ewd(v) { edRead(); const rr = U.ed.d.rr; const base = rr.wd && rr.wd.length ? rr.wd : [wdi(pd(U.ed.d.s))]; const i = +v; rr.wd = base.includes(i) ? base.filter(x => x !== i) : [...base, i].sort(); if (!rr.wd.length) rr.wd = [wdi(pd(U.ed.d.s))]; shKeep(); },
  ecal(v) { edRead(); U.ed.cal = v; shKeep(); },
  esave() {
    edRead(); const E = U.ed, d = E.d;
    if (!d.t.trim()) d.t = d.bd ? '' : 'Neuer Termin';
    if (d.bd && !d.t.trim()) { U.err = 'Bitte trag ein, wer Geburtstag hat.'; shKeep(); return; }
    if (d.ck) { d.ck = d.ck.map(x => ({ i: x.i, t: String(x.t || '').trim() })).filter(x => x.t); if (!d.ck.length) delete d.ck; }
    d.t = d.t.trim();
    if (pdt(d.e) < pdt(d.s)) { U.err = 'Das Ende liegt vor dem Beginn.'; shKeep(); return; }
    if (d.rr && d.rr.u && d.rr.u < d.s.slice(0, 10)) { U.err = 'Die Wiederholung endet vor dem ersten Termin.'; shKeep(); return; }
    U.err = '';
    if (E.id && E.orig && E.orig.rr && E.orig.rr.f) { openSh({ t: 'scope', mode: 'save', back: { t: 'ed' } }); return; }
    edCommit('all');
  },
  // Kalenderliste
  cals() { openSh({ t: 'cals' }); },
  cal(id) { openSh({ t: 'cal', id }); },
  chide(id) { if (S.set.hide[id]) delete S.set.hide[id]; else S.set.hide[id] = 1; prefsDirty(); U.dirtyView = 1; keepSh(); },
  xoff(k) { if (k !== 'arm' && k !== 'lumi' && k !== 'lsk') return; S.set[k] = 0; prefsDirty(); U.sh = null; U.dirtyView = 0; render(); toast(k === 'arm' ? 'Reisen ausgeblendet' : k === 'lsk' ? 'Skincare-Updates ausgeblendet' : 'Training ausgeblendet', 'Wieder einschalten unter Einstellungen › Aus deinen Apps.'); },
  sx(k) { S.set[k] = S.set[k] ? 0 : 1; prefsDirty(); U.dirtyView = 1; keepSh(); if ((k === 'lumi' || k === 'lsk' || k === 'cyc' || k === 'arm') && S.set[k]) { EXT.at = 0; extPull(); } if (k === 'ferOn' && S.set[k]) ferGet(); },
  newcal() { const used = Object.values(S.cals).map(c => c.color); const color = CCOL.find(c => !used.includes(c)) || CCOL[5]; const id = rid(); S.cals[id] = { id, name: 'Neuer Kalender', color, kind: 'cal', owner: CL.uid || '', loc: 1 }; M.cdirty[id] = Date.now(); save(); cloudDirty(); openSh({ t: 'cal', id }); setTimeout(() => { const n = $('#cn'); if (n) { n.focus(); n.select(); } }, 80); },
  ccol(v, el) { const c = S.cals[el.dataset.id]; if (!c) return; c.color = v; M.cdirty[c.id] = Date.now(); save(); cloudDirty(); U.dirtyView = 1; keepSh(); },
  cdef(id) { S.set.def = id; prefsDirty(); keepSh(); },
  async invite(id) { const code = await cInvite(id); if (code) { U.sh.code = code; keepSh(); } },
  async share(code) {
    const c = S.cals[U.sh.id], url = location.origin + location.pathname + '?join=' + code;
    const text = `Tritt meinem Kalender „${c ? c.name : ''}“ in Lune bei: ${url} (Code ${code})`;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(text); toast('Kopiert', 'Der Einladungstext ist in der Zwischenablage.'); } catch (e) { prompt('Einladung kopieren:', text); }
  },
  async kick(uid) { if (!confirm('Diese Person aus dem Kalender entfernen?')) return; await cKick(U.sh.id, uid); keepSh(); },
  async cleave(id) { if (!confirm('Kalender verlassen? Du siehst seine Termine dann nicht mehr.')) return; if (await cLeave(id)) { U.sh = { t: 'cals' }; U.dirtyView = 1; keepSh(); } },
  async cdel(id) { const c = S.cals[id]; const n = (S.mem[id] || []).length; if (!confirm(`„${c.name}“ mit allen Terminen löschen?${n > 1 ? ' Er verschwindet auch bei allen anderen Personen.' : ''}`)) return; if (await cDelCal(id)) { U.sh = { t: 'cals' }; U.dirtyView = 1; keepSh(); } },
  joinx() { openSh({ t: 'join' }); },
  async joingo() { const code = ($('#jc').value || '').trim().toUpperCase(); if (!code) return; U.sh.code = code; U.sh.busy = 1; U.sh.err = ''; keepSh(); const r = await cJoin(code); U.sh.busy = 0; if (r.ok) { U.sh = { t: 'cal', id: r.id }; U.dirtyView = 1; localStorage.removeItem('lune-join'); toast('Beigetreten', 'Ihr teilt jetzt diesen Kalender.'); } else U.sh.err = r.err; keepSh(); },
  // Einstellungen
  set() { openSh({ t: 'set' }); },
  stg(v) { S.set[v] = S.set[v] ? 0 : 1; prefsDirty(); U.dirtyView = 1; keepSh(); },
  thm(v) { S.set.theme = v; prefsDirty(); theme(); keepSh(); },
  legal() { openSh({ t: 'legal', back: U.sh }); },
  ics() { icsExport(); },
  ob1() { S.name = ($('#onm').value || '').trim(); S.set.land = $('#olnd').value; U.ob = 1; save(); prefsDirty(); render(); },
  obdone() { S.onb = 1; save(true); prefsDirty(); render(); const j = localStorage.getItem('lune-join'); if (j) openSh({ t: 'join', code: j }); }
});
function keepSh() { if (U.dirtyView) { U.dirtyView = 0; rerenderKeepSheet(); } else { const n = $('#sh'); U._shy = n ? n.scrollTop : 0; shR(); } }
function shKeep() { const n = $('#sh'); U._shy = n ? n.scrollTop : 0; shR(); }
const CH = {
  estart(el) { // Beginn verschoben: Ende mit gleicher Dauer mitziehen
    const d = U.ed.d, dur = pdt(d.e) - pdt(d.s); edRead(); const s = pdt(d.s), e = new Date(+s + Math.max(0, dur));
    if (d.ad) { $('#eed').value = dk(e); d.e = dk(e); } else { $('#eed').value = dk(e); $('#eet').value = tk(e); d.e = dk(e) + 'T' + tk(e); }
  },
  err(el) { edRead(); const v = el.value; U.ed.d.rr = v ? { f: v[0], i: +v.slice(1) || 1, wd: [], u: (U.ed.d.rr || {}).u || '' } : null; shKeep(); },
  ere(el) { edRead(); shKeep(); },
  cname(el) { const c = S.cals[el.dataset.v]; if (!c) return; c.name = el.value.trim() || 'Kalender'; M.cdirty[c.id] = Date.now(); save(); cloudDirty(); },
  name(el) { S.name = el.value.trim(); save(); prefsDirty(); cNameSync(); },
  land(el) { S.set.land = el.value; prefsDirty(); U.dirtyView = 1; keepSh(); },
  def(el) { S.set.def = el.value; prefsDirty(); },
  al(el) { S.set.al = +el.value; prefsDirty(); },
  alAd(el) { S.set.alAd = +el.value; prefsDirty(); }
};
// Speichern mit Geltungsbereich bei Wiederholungen: one | next | all
function edCommit(scope) {
  const E = U.ed, d = clone(E.d), showK = E.d.s.slice(0, 10);
  if (E.vi != null && U.vs) { const it = U.vs.items[E.vi]; if (it) Object.assign(it, { d, cal: E.cal, hand: 1, noDate: 0, noTime: 0 }); U.ed = null; openSh({ t: 'voice' }); return; }
  const ne = (data, cal) => ({ id: rid(), cal, d: data, del: 0 });
  if (!E.id) { evSave(ne(d, E.cal)); }
  else {
    const e = S.ev[E.id]; if (!e) { U.sh = null; render(); return; }
    const series = e.d.rr && e.d.rr.f;
    if (!series || scope === 'all') {
      if (series) { // ganze Serie: Verschiebung des angetippten Vorkommens auf den Serienbeginn übertragen (in Tagen und Uhrzeit, sommerzeitsicher)
        const shift = dayDiff(pd(E.inst), pd(d.s)), span = dayDiff(pd(d.s), pd(d.e));
        const ns = addD(pd(E.orig.s), shift), ne2 = addD(ns, span);
        d.s = d.ad ? dk(ns) : dk(ns) + 'T' + d.s.slice(11, 16); d.e = d.ad ? dk(ne2) : dk(ne2) + 'T' + d.e.slice(11, 16);
        d.ex = E.orig.ex || [];
      }
      e.d = d; e.cal = E.cal; evSave(e);
    } else if (scope === 'one') {
      e.d.ex = [...(e.d.ex || []), E.inst]; evSave(e);
      delete d.rr; d.ex = []; evSave(ne(d, E.cal));
    } else { // diesen und folgende
      if (E.inst <= e.d.s.slice(0, 10)) { e.d = d; e.cal = E.cal; evSave(e); }
      else { e.d.rr = Object.assign({}, e.d.rr, { u: dk(addD(pd(E.inst), -1)) }); evSave(e); d.ex = (d.ex || []).filter(x => x >= E.inst); evSave(ne(d, E.cal)); }
    }
  }
  U.sel = showK; if (U.v !== 'l') U.cur = pd(U.sel);
  U.ed = null; U.sh = null; U.keepY = 1; render();
}

/* ---------- Export ---------- */
function icsExport() {
  const esc2 = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
  const fd = s => s.length <= 10 ? ';VALUE=DATE:' + s.replace(/-/g, '') : ':' + s.replace(/[-:]/g, '') + '00';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lune//DE', 'CALSCALE:GREGORIAN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const e of Object.values(S.ev)) {
    if (e.del || !S.cals[e.cal]) continue; const d = e.d;
    L.push('BEGIN:VEVENT', 'UID:' + e.id + '@lune', 'DTSTAMP:' + stamp, 'SUMMARY:' + esc2(d.t), 'DTSTART' + fd(d.s), 'DTEND' + fd(d.ad ? dk(addD(pd(d.e || d.s), 1)) : (d.e || d.s)));
    if (d.loc) L.push('LOCATION:' + esc2(d.loc));
    if (d.note) L.push('DESCRIPTION:' + esc2(d.note));
    L.push('CATEGORIES:' + esc2(S.cals[e.cal].name));
    if (d.rr && d.rr.f) { const F = { d: 'DAILY', w: 'WEEKLY', m: 'MONTHLY', y: 'YEARLY' }[d.rr.f]; let r = 'RRULE:FREQ=' + F + ';INTERVAL=' + (d.rr.i || 1); if (d.rr.f === 'w' && d.rr.wd && d.rr.wd.length) r += ';BYDAY=' + d.rr.wd.map(w => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][w]).join(','); if (d.rr.u) r += ';UNTIL=' + d.rr.u.replace(/-/g, '') + 'T235959'; L.push(r); for (const x of d.ex || []) L.push('EXDATE' + fd(d.ad ? x : x + 'T' + d.s.slice(11, 16))); }
    if (d.al != null && d.al !== -1) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc2(d.t), 'TRIGGER:' + (d.al < 0 ? 'PT' + (-d.al) + 'M' : '-PT' + d.al + 'M'), 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  const blob = new Blob([L.join('\r\n')], { type: 'text/calendar' }), name = 'lune-' + dk() + '.ics';
  const f = new File([blob], name, { type: 'text/calendar' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const f = H[el.dataset.a]; if (!f) return;
  if (el.dataset.a === 'shx' && el.classList.contains('ov') && U.sh && U.sh.t === 'ed') { // Tippen daneben schließt den Editor nicht aus Versehen
    edRead(); if (U.ed && (U.ed.d.t || '').trim() && !confirm('Änderungen verwerfen?')) return;
  }
  try { const r = f(el.dataset.v, el, ev); if (r && r.catch) r.catch(e => console.error(e)); } catch (e) { console.error(e); }
});
document.addEventListener('change', ev => { const el = ev.target.closest('[data-c]'); if (el && CH[el.dataset.c]) CH[el.dataset.c](el); });
let QT;
document.addEventListener('input', ev => { if (ev.target.id === 'q') { U.q = ev.target.value; clearTimeout(QT); QT = setTimeout(() => { const n = $('.ls'); if (n) n.outerHTML = listView(); }, 150); } });
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter') return;
  const id = ev.target.id;
  if (id === 'et' || id === 'el') { ev.preventDefault(); H.esave(); }
  else if (id === 'jc') { ev.preventDefault(); H.joingo(); }
  else if (id === 'ttp' || id === 'tte') { ev.preventDefault(); H.ttgo(); }
  else if (id === 'cn') ev.target.blur();
  else if (id === 'em' || id === 'pw') { ev.preventDefault(); H[CL.mode === 'new' ? 'signup' : 'login'](); }
});
// Wischen: Monat / Woche / Tag weiterblättern
let TX = null;
document.addEventListener('touchstart', ev => { const t = ev.target.closest('#sw'); TX = t && ev.touches.length === 1 ? [ev.touches[0].clientX, ev.touches[0].clientY, Date.now()] : null; }, { passive: true });
document.addEventListener('touchend', ev => {
  if (!TX || U.sh) return; const t = ev.changedTouches[0], dx = t.clientX - TX[0], dy = t.clientY - TX[1];
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - TX[2] < 700) shiftView(dx < 0 ? 1 : -1);
  TX = null;
}, { passive: true });
addEventListener('resize', () => { if (U.v === 'm' && S.onb) { clearTimeout(RTO); RTO = setTimeout(() => { U.keepY = 1; render(); }, 150); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => theme());
