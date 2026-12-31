/* Lune – Haushalt: wiederkehrende Aufgaben ("alle 3 Tage Handtücher wechseln") im eigenen Kalender "Haushalt".
   Je Rhythmus ein ganztägiger Serientermin (d.hh = 1) mit den Aufgaben als Checkliste (d.ck), abgehakt je Vorkommen.
   Monate und Jahre werden in Wochen gerechnet, damit alles auf den Putztag fällt. */

const HHCOL = '#30A46C';
// Startliste: [Einheit, Anzahl, Versatz in Wochen (damit nicht alles auf den ersten Putztag fällt), Aufgaben]
const HHLIST = [
  ['d', 3, 0, ['Geschirrtücher wechseln', 'Spüllappen wechseln', 'Handtücher wechseln']],
  ['w', 1, 0, ['Bad putzen', 'Staubsaugen und wischen', 'Spülschwamm tauschen']],
  ['w', 2, 1, ['Bettwäsche wechseln', 'Staub wischen', 'Badematte waschen']],
  ['m', 1, 2, ['60-Grad-Wäsche (Handtücher, Bettwäsche)', 'Kühlschrank ausputzen', 'Wasserkocher und Duschkopf entkalken', 'Sporttasche und Trinkflasche reinigen']],
  ['m', 3, 4, ['Zahnbürstenaufsatz wechseln', 'Kissen und Bettdecke waschen']],
  ['m', 12, 8, ['Rauchmelder testen']]
];
const hhWk = m => Math.round(m * 52 / 12); // Monate → Wochen
const hhRR = (u, n) => u === 'd' ? { f: 'd', i: n, wd: [], u: '' } : { f: 'w', i: u === 'm' ? hhWk(n) : n, wd: [hhDay()], u: '' };
const hhDay = () => S.set.hday >= 0 && S.set.hday <= 6 ? S.set.hday : 5; // Putztag, Standard Samstag
function hhText(rr) {
  if (rr.f === 'd') return rr.i > 1 ? 'Alle ' + rr.i + ' Tage' : 'Jeden Tag';
  if (rr.f !== 'w') return rrText(rr);
  if (rr.i === 1) return 'Jede Woche';
  if (rr.i === 52) return 'Jedes Jahr';
  for (let m = 1; m < 12; m++) if (hhWk(m) === rr.i) return m === 1 ? 'Jeden Monat' : 'Alle ' + m + ' Monate';
  return 'Alle ' + rr.i + ' Wochen';
}
function hhCal() {
  const c = S.cals[S.set.hcal]; if (c) return c;
  return Object.values(S.cals).find(x => x.kind !== 'own' && /^haushalt$/i.test(String(x.name).trim())) || null;
}
function hhCalMake() {
  let c = hhCal();
  if (!c) { const id = rid(); c = S.cals[id] = { id, name: 'Haushalt', color: HHCOL, kind: 'cal', owner: CL.uid || '', loc: 1 }; M.cdirty[id] = Date.now(); }
  if (S.set.hcal !== c.id) { S.set.hcal = c.id; prefsDirty(); }
  return c;
}
const hhLen = rr => rr.f === 'd' ? rr.i : rr.f === 'w' ? rr.i * 7 : rr.f === 'm' ? rr.i * 30 : rr.i * 365;
// laufende Haushalts-Serien, häufigste zuerst
function hhEvs() {
  const t = dk();
  return Object.values(S.ev).filter(e => e.d.hh && !e.del && S.cals[e.cal] && e.d.rr && e.d.rr.f && !(e.d.rr.u && e.d.rr.u < t)).sort((a, b) => hhLen(a.d.rr) - hhLen(b.d.rr));
}
const hhTitle = ck => { const l = (ck || []).filter(x => x.t); return l.length ? l[0].t + (l.length > 1 ? ' + ' + (l.length - 1) : '') : 'Haushalt'; };
const hhDone = e => !!(e.d.hh && (e.d.ck || []).length);
function hhNext(e) { const t = pd(dk()); for (const n of [40, 420]) { const l = occOf(e, t, addD(t, n)).filter(s => dk(s) !== dk() || ckOpen(e, dk(s)).length); if (l.length) return l[0]; } return null; }
function hhStart(u, off) {
  let s = addD(pd(dk()), 1); if (u === 'd') return s;
  while (wdi(s) !== hhDay()) s = addD(s, 1);
  return addD(s, 7 * (off || 0));
}
// Aufgabe eintragen: gibt es den Rhythmus schon, kommt sie dort dazu. Liefert 1 = neu, 0 = gab es schon
function hhAdd(t, u, n, off) {
  t = String(t || '').trim(); if (!t) return 0;
  const same = x => x.t.trim().toLowerCase() === t.toLowerCase(), rr = hhRR(u, n), c = hhCalMake();
  if (hhEvs().some(e => !e.d.hhd && e.d.rr.f === rr.f && (e.d.rr.i || 1) === rr.i && (e.d.ck || []).some(same))) return 0;
  const e = hhEvs().find(x => !x.d.hhd && x.d.rr.f === rr.f && (x.d.rr.i || 1) === rr.i), it = { i: rid().slice(-8), t }; // Ende der id: der Anfang ist ohne randomUUID nur die Uhrzeit
  if (e) { const auto = e.d.t === hhTitle(e.d.ck); e.d.ck = [...(e.d.ck || []), it]; if (auto) e.d.t = hhTitle(e.d.ck); evSave(e); return 1; }
  const s = dk(hhStart(u, off));
  evSave({ id: rid(), cal: c.id, del: 0, d: { t: hhTitle([it]), ad: true, s, e: s, loc: '', note: '', rr, al: S.set.alAd, ck: [it], hh: 1 } });
  return 1;
}

/* ---------- Blatt ---------- */
const HHU = [['d', 'Tage', 'Tag'], ['w', 'Wochen', 'Woche'], ['m', 'Monate', 'Monat']];
SH.haus = () => {
  const f = U.hh = U.hh || { t: '', n: 1, u: 'w' }, evs = hhEvs(), c = hhCal(), col = c ? c.color : HHCOL;
  const cap = t => `<div class="xs mut" style="margin:6px 4px 6px;font-weight:600;letter-spacing:.3px">${t}</div>`;
  const form = `<div class="grp"><div class="row"><input id="hht" value="${esc(f.t)}" placeholder="Neue Aufgabe, z. B. Fenster putzen" maxlength="80" autocomplete="off" enterkeyhint="done"></div>
    <div class="row"><span class="lb">Alle</span><select id="hhn" data-c="hhn" aria-label="Anzahl">${Array.from({ length: f.u === 'm' ? 12 : 30 }, (_, i) => `<option value="${i + 1}" ${f.n === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select><select id="hhu" data-c="hhu" aria-label="Einheit">${HHU.map(([k, p, s]) => `<option value="${k}" ${f.u === k ? 'selected' : ''}>${f.n === 1 ? s : p}</option>`).join('')}</select></div></div>
    ${U.err ? `<div class="err">${esc(U.err)}</div>` : ''}<button class="btn" data-a="hhadd">Eintragen</button>`;
  const grp = e => {
    const nx = hhNext(e);
    return `<div class="grp"><div class="row"><span class="dot" style="background:${col}"></span><div class="lb"><div style="font-weight:600">${esc(hhText(e.d.rr))}</div><div class="xs mut">${nx ? 'Nächstes Mal: ' + (dk(nx) === dk() ? 'heute' : esc(fmtDL(nx))) : ''}</div></div></div>
      ${(e.d.ck || []).filter(x => x.t).map(x => `<div class="row"><span class="lb">${esc(x.t)}</span><button class="ib" data-a="hhdel" data-v="${esc(e.id + '|' + x.i)}" aria-label="${esc(x.t)} entfernen" style="color:var(--mut);font-size:20px">×</button></div>`).join('')}</div>`;
  };
  const start = `<div class="grp">${HHLIST.map(([u, n, , l]) => `<div class="row"><div class="lb"><div style="font-weight:600">${hhText(hhRR(u, n))}</div><div class="sm mut">${esc(l.join(', '))}</div></div></div>`).join('')}</div><button class="btn" data-a="hhall">Liste in den Kalender eintragen</button><p class="hint" style="margin:0 4px 14px">Du kannst danach jede Aufgabe entfernen und eigene dazunehmen.</p>`;
  return ['sh full', shHead('Haushalt', `<button class="lk" data-a="cals">Zurück</button>`, closeL()) +
    (evs.length ? '' : cap('DEINE LISTE') + start) + cap('NEUE AUFGABE') + form +
    cap('EIGENE LISTE EINFÜGEN') + `<div class="grp"><div class="row"><textarea id="hhl" rows="5" placeholder="Alle 3 Tage: Geschirrtücher, Spüllappen&#10;Jede Woche: Bad putzen, staubsaugen&#10;Jeden Monat: Kühlschrank">${esc(f.l || '')}</textarea></div></div>${f.le ? `<div class="err">${esc(f.le)}</div>` : ''}<div class="vbt"><button class="btn2" data-a="hhlp">Einfügen</button><button class="btn" data-a="hhlok" style="flex:1">Erkennen und eintragen</button></div><p class="hint">Eine Zeile je Abstand, die Sachen mit Komma getrennt. Gleiche Abstände kommen in einen Termin zum Abhaken.</p>` +
    cap('PUTZTAG') + `<div class="grp"><div class="wdc">${WD2.map((w, i) => `<button class="${hhDay() === i ? 'on' : ''}" data-a="hhday" data-v="${i}" aria-label="${WD[i]}">${w}</button>`).join('')}</div></div><p class="hint">An diesem Tag steht alles, was jede Woche oder seltener dran ist.</p>` +
    (evs.length ? cap('IM KALENDER') + evs.map(grp).join('') + `<p class="hint" style="margin:0 4px 14px">Abhaken kannst du am Termin selbst. Ein Monat zählt hier 4 bis 5 Wochen, damit es immer auf deinen Putztag fällt.</p>` : '')];
};
// Zeile im Blatt „Kalender“
function hhRow() {
  const n = hhEvs().reduce((s, e) => s + (e.d.ck || []).length, 0);
  return `<div class="grp"><div class="row tap" data-a="haus"><span class="dot" style="background:${(hhCal() || { color: HHCOL }).color}"></span><div class="lb"><div>Haushaltsaufgaben</div><div class="xs mut">${n ? n + (n === 1 ? ' Aufgabe' : ' Aufgaben') + ', automatisch im Kalender' : 'Putzen, waschen, wechseln: automatisch eintragen'}</div></div><span class="chev"></span></div></div>`;
}
function hhRead() { if ($('#hht')) U.hh.t = $('#hht').value; if ($('#hhl')) U.hh.l = $('#hhl').value; }
function hhDraw() { U.dirtyView = 1; keepSh(); }
Object.assign(H, {
  haus() { U.hh = null; openSh({ t: 'haus' }); },
  hhall() { hhRead(); for (const [u, n, off, l] of HHLIST) for (const t of l) hhAdd(t, u, n, off); hhDraw(); toast('Haushalt eingetragen', 'Alles steht jetzt im Kalender „' + hhCal().name + '“.', hhCal().color, 3500); },
  hhadd() {
    hhRead(); const f = U.hh; U.err = '';
    if (!f.t.trim()) U.err = 'Bitte schreib auf, was zu tun ist.';
    else if (!hhAdd(f.t, f.u, f.n)) U.err = 'Diese Aufgabe steht schon in diesem Abstand drin.';
    else { const t = f.t.trim(); f.t = ''; hhDraw(); toast(t, hhText(hhRR(f.u, f.n)) + ', steht im Kalender.', hhCal().color, 3000); return; }
    keepSh();
  },
  hhdel(v) {
    hhRead(); const [id, i] = v.split('|'), e = S.ev[id]; if (!e) return; const x = (e.d.ck || []).find(y => y.i === i); if (!x) return;
    if (!confirm('„' + x.t + '“ aus dem Haushalt entfernen?')) return;
    const auto = e.d.t === hhTitle(e.d.ck); e.d.ck = e.d.ck.filter(y => y.i !== i);
    if (!e.d.ck.some(y => y.t)) evDel(e); else { if (auto) e.d.t = hhTitle(e.d.ck); evSave(e); }
    hhDraw();
  },
  // Putztag wechseln: Serien ab Woche verschieben, Haken und ausgelassene Tage wandern mit
  hhday(v) { hhRead(); if (+v === hhDay()) return; hhSetDay(+v); hhDraw(); },
  hhlp() { hhRead(); const fo = () => { const x = $('#hhl'); if (x) x.focus(); }; if (!navigator.clipboard || !navigator.clipboard.readText) return fo(); navigator.clipboard.readText().then(t => { if (!t) return fo(); U.hh.l = ((U.hh.l || '') + '\n' + t).trim(); hhDraw(); }).catch(fo); },
  hhlok() {
    hhRead(); U.err = ''; U.hh.le = ''; const r = hhFromText(U.hh.l || '');
    if (!r.lines) { U.hh.le = 'Ich habe keine Zeile wie „Alle 3 Tage: Handtücher, Spüllappen“ erkannt.'; keepSh(); return; }
    U.hh.l = ''; hhDraw(); toast(r.added + (r.added === 1 ? ' Aufgabe' : ' Aufgaben') + ' eingetragen', r.skip ? r.skip + ' standen schon drin.' : 'Alles steht jetzt im Kalender „' + hhCal().name + '“.', hhCal().color, 3500);
  }
});
// Putztag wechseln: Serien ab Woche verschieben, Haken und ausgelassene Tage wandern mit
function hhSetDay(nd) {
  if (nd === hhDay()) return;
  for (const e of hhEvs()) {
    const d = e.d; if (d.rr.f !== 'w' || d.hhd) continue; // fester Wochentag ("montags: …") bleibt
      let by = nd - wdi(pd(d.s)); if (d.s > dk() && dk(addD(pd(d.s), by)) <= dk()) by += 7;
      const mv = k => dk(addD(pd(k), by));
      d.s = mv(d.s); d.e = mv(d.e); d.rr = Object.assign({}, d.rr, { wd: [nd] }); if (d.ex) d.ex = d.ex.map(mv);
      if (d.ckd) d.ckd = Object.fromEntries(Object.entries(d.ckd).map(([k, l]) => [mv(k), l]));
      evSave(e);
  }
  S.set.hday = nd; prefsDirty();
}
// Liste wie "Alle 3 Tage: Geschirrtücher, Spüllappen" (eine Zeile je Abstand) in den Haushalt
const hhUnit = rr => rr.f === 'd' ? ['d', rr.i || 1] : rr.f === 'w' ? ['w', rr.i || 1] : rr.f === 'm' ? ['m', Math.min(12, rr.i || 1)] : ['m', 12];
// eine erkannte Listenzeile eintragen: mit festem Wochentag eigener Termin (d.hhd), sonst am Putztag über hhAdd
function hhList(it) {
  let added = 0, skip = 0;
  if (it.wdx == null) { const [u, n] = hhUnit(it.d.rr); for (const s of it.lst) hhAdd(s, u, n) ? added++ : skip++; return { added, skip }; }
  const c = hhCalMake(), rr = it.d.rr, same = e => e.d.hhd && e.d.rr.f === 'w' && (e.d.rr.i || 1) === (rr.i || 1) && (e.d.rr.wd || [])[0] === it.wdx;
  let e = hhEvs().find(same);
  const add = it.lst.filter(t => !(e && (e.d.ck || []).some(x => x.t.trim().toLowerCase() === t.toLowerCase())));
  skip = it.lst.length - add.length; added = add.length; if (!added) return { added, skip };
  const items = add.map(t => ({ i: rid().slice(-8), t }));
  if (e) { const auto = e.d.t === hhTitle(e.d.ck); e.d.ck = [...(e.d.ck || []), ...items]; if (auto) e.d.t = hhTitle(e.d.ck); evSave(e); }
  else { let x = addD(pd(dk()), 1); while (wdi(x) !== it.wdx) x = addD(x, 1); const s = dk(x); evSave({ id: rid(), cal: c.id, del: 0, d: { t: hhTitle(items), ad: true, s, e: s, loc: '', note: '', rr: { f: 'w', i: rr.i || 1, wd: [it.wdx], u: '' }, al: S.set.alAd, ck: items, hh: 1, hhd: 1 } }); }
  return { added, skip };
}
function hhFromText(t) {
  let lines = 0, added = 0, skip = 0;
  for (const l of String(t || '').split(/\n/)) { const x = l.trim() && spListLine(l, { now: new Date(), set: S.set, cals: S.cals, mem: S.mem, def: S.set.def }); if (!x) continue; lines++; const r = hhList(x); added += r.added; skip += r.skip; }
  return { lines, added, skip };
}
Object.assign(CH, {
  hhn(el) { hhRead(); U.hh.n = +el.value; keepSh(); },
  hhu(el) { hhRead(); U.hh.u = el.value; if (el.value === 'm') U.hh.n = Math.min(12, U.hh.n); keepSh(); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'hht') { ev.preventDefault(); H.hhadd(); } });
