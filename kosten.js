/* Lune – Kosten am Termin ("voraussichtlich 30 €"), Frage nach dem Termin, Weitergabe an Livre.
   Beträge sind privat: S.set.cost {Termin-id: Betrag} und S.set.cpay {"id@Tag": {a, ok}} (synchron über kal_prefs),
   nie in den Termindaten (gemeinsame Kalender). Livre bekommt sie über fixum_records: e/ev:<id> und e/<id>@<Tag>. */

const eurF = a => (Math.round(a * 100) % 100 ? a.toFixed(2).replace('.', ',') : String(Math.round(a))) + ' €';
function parseEur(s) { const m = /(\d{1,3}(?:\.\d{3})+|\d{1,6})(?:[.,](\d{1,2}))?/.exec(String(s || '').replace(/\s/g, '')); if (!m) return null; const a = +(m[1].replace(/\./g, '') + '.' + (m[2] || '0')); return a > 0 && a < 100000 ? Math.round(a * 100) / 100 : null; }
const cMap = () => (S.set.cost = S.set.cost || {}), pMap = () => (S.set.cpay = S.set.cpay || {});
// Kosten eines Vorkommens: geplant (a), Antwort (p = {a, ok}) oder null
function costOf(o) {
  if (!o || !o.ev) return null; const a = cMap()[o.ev.id], p = pMap()[o.key];
  return a > 0 || p ? { a: a || 0, p: p || null } : null;
}
// offen = Termin vorbei, Betrag eingetragen, noch nicht beantwortet (letzte 14 Tage)
function costOpen(now) {
  now = now || new Date(); const ids = Object.keys(cMap()); if (!ids.length) return [];
  return occ(addD(now, -14), now).filter(o => o.ev && cMap()[o.ev.id] > 0 && !pMap()[o.key] && costEnd(o) <= now).reverse();
}
// Ende: mit Uhrzeit das Terminende, ganztägig 19 Uhr am letzten Tag
function costEnd(o) { if (!o.ad) return o.en; const e = new Date(o.en); e.setHours(e.getHours() - 5); return e; }

/* ---------- Formular ---------- */
function costEd(d) {
  let a = d.cost; if (a === undefined && U.ed && U.ed.id) a = cMap()[U.ed.id];
  return `<div class="grp"><div class="row"><div class="lb"><div>Voraussichtliche Kosten</div><div class="xs mut">Nur für dich, erscheint in Livre</div></div><input id="eco" type="text" inputmode="decimal" value="${a > 0 ? String(a).replace('.', ',') : ''}" placeholder="0 €" maxlength="9" autocomplete="off" style="text-align:right;max-width:110px"></div></div>`;
}
function costRead(d) { const n = $('#eco'); if (n) d.cost = parseEur(n.value); }
// beim Speichern: Betrag aus dem Termin nehmen und privat ablegen
function costTake(e) {
  if (!e || !e.d || !('cost' in e.d)) return;
  const a = e.d.cost; delete e.d.cost; const m = cMap(), was = m[e.id] || 0;
  if (a > 0) m[e.id] = a; else delete m[e.id];
  if ((m[e.id] || 0) !== was) { prefsDirty(); lvSoon(); }
}
function costDrop(id) { if (cMap()[id] != null) { delete cMap()[id]; prefsDirty(); lvSoon(); } }

/* ---------- Anzeige ---------- */
function costView(o) {
  const c = costOf(o); if (!c) return '';
  const end = costEnd(o), past = end <= new Date(), p = c.p, k = esc(o.key);
  let h = `<div class="kv"><span class="k">Kosten</span>`;
  if (p) h += p.ok ? `${eurF(p.a)} ausgegeben` : 'Nicht ausgegeben';
  else h += `${eurF(c.a)} <span class="mut">${past ? '' : 'voraussichtlich'}</span>`;
  h += '</div>';
  if (past && !p) h += `<div class="cq"><b>${eurF(c.a)} ausgegeben?</b><div class="cqb"><button class="chip on" data-a="cyes" data-v="${k}">Ja</button><button class="chip" data-a="cno" data-v="${k}">Nein</button><button class="chip" data-a="coth" data-v="${k}">Anderer Betrag</button></div></div>`;
  else if (p) h += `<div class="cq"><button class="lk sm" data-a="cundo" data-v="${k}">Antwort ändern</button></div>`;
  if (U.cOth === o.key) h += `<div class="cq"><div class="cqb"><input id="cav" type="text" inputmode="decimal" placeholder="Betrag in €" maxlength="9" value="${String(c.a || '').replace('.', ',')}"><button class="chip on" data-a="cset" data-v="${k}">Speichern</button></div></div>`;
  return `<div class="grp">${h}</div>`;
}
// Leiste unter dem Kopf: offene Fragen nach vergangenen Terminen
function costBar() {
  if (!S.onb) return ''; const l = costOpen(); if (!l.length) return '';
  const o = l[0], a = cMap()[o.ev.id], dd = dayDiff(o.s, new Date()), when = dd === 0 ? 'heute' : dd === 1 ? 'gestern' : 'am ' + fmtDL(o.s);
  return `<div class="cbar"><div class="tx tap" data-a="copen" data-v="${esc(o.key)}"><b>${esc(o.t)}</b> ${when}: ${eurF(a)} ausgegeben?${l.length > 1 ? `<span class="mut"> (noch ${l.length - 1} weitere)</span>` : ''}</div><button class="chip on" data-a="cyes" data-v="${esc(o.key)}">Ja</button><button class="chip" data-a="cno" data-v="${esc(o.key)}">Nein</button></div>`;
}
function costFind(key) { const [id, day] = String(key).split('@'); const e = S.ev[id]; if (!e || !day) return null; return occ(pd(day), addD(pd(day), 1)).find(o => o.key === key) || null; }
function costAnswer(key, ok, a) {
  const [id] = String(key).split('@'); const plan = cMap()[id] || 0;
  pMap()[key] = { a: ok ? (a > 0 ? a : plan) : 0, ok: ok ? 1 : 0 }; U.cOth = null;
  prefsDirty(); lvSoon(); puPlan && puPlan();
  if (U.sh && U.sh.t === 'ev') keepSh(); else { U.keepY = 1; render(); }
  toast(ok ? eurF(pMap()[key].a) + ' ausgegeben' : 'Nicht ausgegeben', 'Livre rechnet damit.', 'var(--ok, #2f9e5b)', 2500);
}
Object.assign(H, {
  cyes(k) { costAnswer(k, 1); },
  cno(k) { costAnswer(k, 0); },
  coth(k) { U.cOth = k; if (U.sh && U.sh.t === 'ev') keepSh(); else H.copen(k); setTimeout(() => { const n = $('#cav'); if (n) { n.focus(); n.select(); } }, 60); },
  cset(k) { const a = parseEur(($('#cav') || {}).value); if (!a) { toast('Bitte einen Betrag eintragen', '', null, 2500); return; } costAnswer(k, 1, a); },
  cundo(k) { delete pMap()[k]; prefsDirty(); lvSoon(); puPlan && puPlan(); keepSh(); },
  copen(k) { const o = costFind(k); if (o) openSh({ t: 'ev', o }); }
});

/* ---------- Mitteilung nach dem Termin ---------- */
function costPlan(now) {
  const out = []; if (!Object.keys(cMap()).length) return out;
  for (const o of occ(addD(now, -1), addD(now, 31))) {
    if (!o.ev || !(cMap()[o.ev.id] > 0) || pMap()[o.key]) continue;
    const at = costEnd(o); if (at <= now) continue;
    out.push({ k: 'co|' + o.key, at: at.toISOString(), t: `${o.t}: ${eurF(cMap()[o.ev.id])} ausgegeben?`, b: 'Tippe hier und antworte mit Ja oder Nein. Livre rechnet dann damit.', u: '?d=' + dk(o.s) });
    if (out.length >= 100) break;
  }
  return out;
}

/* ---------- Weitergabe an Livre (fixum_records, nur eigenes Konto) ---------- */
let LVT = 0, LVB = 0;
function lvSoon() { clearTimeout(LVT); LVT = setTimeout(lvSync, 1500); }
async function lvSync() {
  if (!sb || !CL.uid || !navigator.onLine || LVB) return; LVB = 1;
  try {
    const want = {}, old = dk(addD(new Date(), -120));
    for (const [id, a] of Object.entries(cMap())) { const e = S.ev[id]; if (!e || e.del) { delete cMap()[id]; continue; } want['e/ev:' + id.slice(0, 70)] = { a, lu: 1 }; }
    for (const [k, p] of Object.entries(pMap())) { if (k.split('@')[1] < old) { delete pMap()[k]; continue; } want['e/' + k.slice(0, 81)] = { a: p.a, lu: 1, ok: p.ok }; }
    let st = {}; try { st = JSON.parse(localStorage.getItem('lune-lv') || '{}'); } catch (e) {}
    if (st.uid !== CL.uid) st = { uid: CL.uid, h: {} };
    const rows = [];
    for (const [k, v] of Object.entries(want)) { const h = JSON.stringify(v); if (st.h[k] !== h) rows.push({ k, data: v, deleted: false, h }); }
    for (const k of Object.keys(st.h)) if (!want[k]) rows.push({ k, data: null, deleted: true, h: null });
    for (let i = 0; i < rows.length; i += 50) {
      const part = rows.slice(i, i + 50);
      const { error } = await sb.from('fixum_records').upsert(part.map(({ k, data, deleted }) => ({ k, data, deleted })), { onConflict: 'user_id,k' });
      if (error) { if (!/fixum_records|schema cache|does not exist/i.test(error.message || '')) console.warn(error); break; }
      for (const r of part) { if (r.h) st.h[r.k] = r.h; else delete st.h[r.k]; }
    }
    localStorage.setItem('lune-lv', JSON.stringify(st));
  } catch (e) { console.warn(e); }
  LVB = 0;
}

/* ---------- Sprache: "kostet 30 Euro", "voraussichtlich 25 €", "für 40 Euro" ---------- */
const CWN = { ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 }, CZN = { zehn: 10, elf: 11, zwölf: 12, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100 };
function cWord(w) { w = w.toLowerCase(); if (CZN[w]) return CZN[w]; if (CWN[w]) return CWN[w]; const m = /^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)$/.exec(w); return m ? CWN[m[1]] + CZN[m[2]] : null; }
function spCost(seg) {
  const re = /(?:,\s*)?(?:\b(?:und\s+)?(?:(?:das|es|die|der)\s+)?(?:(?:eintritts?karten?|karten?|tickets?|eintritt|spaß)\s+)?(?:kostet|kosten|koste)\s+(?:(?:dann|wohl|so|voraussichtlich|ungefähr|etwa|ca\.?|rund|um\s+die|bestimmt|maximal|höchstens)\s+)*|\b(?:voraussichtliche?n?\s+)?kosten(?:punkt)?(?:\s+von)?\s*:?\s*(?:(?:voraussichtlich|ungefähr|etwa|ca\.?|rund)\s+)*|\bvoraussichtlich\s+|\b(?:für|ca\.?|etwa|ungefähr|rund)\s+)?(?:(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?)(?:,-+|,–)?\s*(?:€|euro\b|eur\b)|\b([a-zäöüß]+)\s+(?:€|euro\b))(?:\s+(?:kosten|ausgeben))?/i;
  const m = re.exec(seg); if (!m) return { s: seg, a: null };
  const a = m[1] ? parseEur(m[1]) : cWord(m[2]); if (!(a > 0)) return { s: seg, a: null };
  return { s: (seg.slice(0, m.index) + ' ' + seg.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(), a };
}
