/* Lune – Konto, Abgleich, gemeinsame Kalender, Daten aus Lumi und armoire, Start */
'use strict';
const CL = { st: 'off', uid: '', email: '', busy: 0, again: 0, err: '', msg: '', mode: 'in', step: '', last: 0 };
let sb = null;
const saveM = () => kvSet('sync', M).catch(() => {});

/* ---------- Konto-Karte ---------- */
function acctCard() {
  if (CL.st === 'off') return `<div class="grp" id="acct"><div class="row"><span class="lb sm mut">Konten sind noch nicht eingerichtet. Lune läuft nur auf diesem Gerät.</span></div></div>`;
  const m = (CL.err ? `<div class="err">${esc(CL.err)}</div>` : '') + (CL.msg ? `<div class="ok">${esc(CL.msg)}</div>` : '');
  if (CL.st === 'in' && CL.step === 'newpw') return `<div id="acct"><div class="xs mut" style="margin:6px 4px;font-weight:600">NEUES PASSWORT</div><div class="grp"><div class="row"><input type="password" id="pw1" placeholder="Neues Passwort (mind. 8 Zeichen)" autocomplete="new-password"></div></div>${m}<button class="btn" data-a="newpw">Speichern</button></div>`;
  if (CL.st === 'in') {
    const when = CL.last ? 'Abgeglichen um ' + new Date(CL.last).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
    return `<div id="acct"><div class="xs mut" style="margin:6px 4px;font-weight:600;letter-spacing:.3px">KONTO</div><div class="grp"><div class="row"><span class="lb">${esc(CL.email)}<div class="xs mut">${CL.busy ? 'Wird abgeglichen …' : navigator.onLine ? esc(when) : 'Offline. Änderungen werden später übertragen.'}</div></span><button class="lk" style="color:var(--red)" data-a="syncnow">Abgleichen</button></div></div>${CL.err ? `<div class="err">${esc(CL.err)}</div>` : ''}<button class="btn2" data-a="logout">Abmelden</button></div>`;
  }
  const nw = CL.mode === 'new';
  return `<div id="acct"><div class="seg"><button class="${nw ? '' : 'on'}" data-a="amode" data-v="in">Anmelden</button><button class="${nw ? 'on' : ''}" data-a="amode" data-v="new">Neues Konto</button></div>
   <p class="sm mut" style="margin:0 4px 10px">${nw ? 'Trag deine E-Mail ein und denk dir ein Passwort aus (mindestens 8 Zeichen). Danach kommt eine Mail mit einem Link zum Bestätigen.' : 'Du hast ein Konto aus armoire oder Lumi? Dann melde dich mit denselben Daten an.'}</p>
   <div class="grp"><div class="row"><input type="email" id="em" placeholder="E-Mail" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(CL.email)}"></div>
   <div class="row"><input type="password" id="pw" placeholder="${nw ? 'Neues Passwort (mind. 8 Zeichen)' : 'Passwort'}" autocomplete="${nw ? 'new-password' : 'current-password'}"></div></div>${m}
   <button class="btn" data-a="${nw ? 'signup' : 'login'}" ${CL.busy ? 'disabled' : ''}>${nw ? 'Konto anlegen' : 'Anmelden'}</button>
   ${nw ? '' : '<button class="btn2" data-a="forgot">Passwort vergessen</button>'}</div>`;
}
function acctR() { const n = $('#acct'); if (n) n.outerHTML = acctCard(); }
const AUTHERR = m => /invalid login/i.test(m) ? 'E-Mail oder Passwort stimmt nicht.' : /not confirmed/i.test(m) ? 'Bitte bestätige zuerst deine E-Mail: Tippe auf den Link in der Mail (auch im Spam-Ordner nachsehen). Danach hier anmelden.' : /already registered/i.test(m) ? 'Für diese E-Mail gibt es schon ein Konto (vielleicht aus armoire oder Lumi). Bitte anmelden.' : /password should be at least|weak/i.test(m) ? 'Das Passwort ist zu kurz oder zu einfach. Nimm mindestens 8 Zeichen.' : /rate limit|too many/i.test(m) ? 'Zu viele Versuche. Bitte kurz warten.' : /fetch|network/i.test(m) ? 'Keine Verbindung. Bitte prüfe das Internet.' : 'Das hat nicht geklappt: ' + m;
function creds() { CL.email = ($('#em')?.value || '').trim(); return [CL.email, $('#pw')?.value || '']; }
Object.assign(H, {
  amode(v) { CL.mode = v; CL.err = ''; CL.msg = ''; CL.email = ($('#em')?.value || CL.email || '').trim(); acctR(); },
  async login() {
    if (!sb) return; const [email, password] = creds();
    if (!email || !password) { CL.err = 'Bitte E-Mail und Passwort eintragen.'; CL.msg = ''; acctR(); return; }
    CL.busy = 1; CL.err = ''; CL.msg = ''; acctR();
    let error; try { ({ error } = await sb.auth.signInWithPassword({ email, password })); } catch (e) { error = e; }
    CL.busy = 0; if (error) CL.err = AUTHERR(error.message || '') + (/invalid login/i.test(error.message) ? ' Noch kein Konto? Tippe oben auf „Neues Konto“.' : ''); acctR();
  },
  async signup() {
    if (!sb) return; const [email, password] = creds();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { CL.err = 'Bitte gib eine gültige E-Mail-Adresse ein.'; CL.msg = ''; acctR(); return; }
    if (password.length < 8) { CL.err = 'Bitte wähle ein Passwort mit mindestens 8 Zeichen.'; CL.msg = ''; acctR(); return; }
    CL.busy = 1; CL.err = ''; CL.msg = ''; acctR();
    let data = {}, error; try { ({ data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })); } catch (e) { error = e; }
    CL.busy = 0;
    if (error) { CL.err = AUTHERR(error.message || ''); if (/already registered/i.test(error.message)) CL.mode = 'in'; }
    else if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) { CL.mode = 'in'; CL.err = 'Für diese E-Mail gibt es schon ein Konto (vielleicht aus armoire oder Lumi). Melde dich mit deinem Passwort an oder tippe auf „Passwort vergessen“.'; }
    else if (!data.session) { CL.mode = 'in'; CL.msg = 'Fast geschafft: Bitte bestätige deine E-Mail über den Link in der Mail und melde dich dann hier an. Keine Mail da? Schau im Spam-Ordner nach.'; }
    acctR();
  },
  async forgot() {
    const [email] = creds();
    if (!email) { CL.err = 'Bitte zuerst deine E-Mail eintragen.'; CL.msg = ''; acctR(); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    CL.err = error ? AUTHERR(error.message) : ''; CL.msg = error ? '' : 'Wir haben dir eine Mail zum Zurücksetzen geschickt.'; acctR();
  },
  async newpw() {
    const pw = $('#pw1')?.value || '';
    if (pw.length < 8) { CL.err = 'Bitte mindestens 8 Zeichen.'; acctR(); return; }
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) { CL.err = AUTHERR(error.message); CL.msg = ''; } else { CL.step = ''; CL.err = ''; CL.msg = 'Passwort geändert.'; }
    acctR();
  },
  async logout() {
    if (!confirm('Abmelden? Deine Termine bleiben auf diesem Gerät.')) return;
    await puDrop();
    await sb.auth.signOut(); EXT = {}; localStorage.removeItem('lune-ext'); CL.st = 'out'; CL.uid = ''; CL.msg = ''; U.dirtyView = 1; keepSh();
  },
  syncnow() { cSync(); }
});

/* ---------- Einstellungen und Name ---------- */
function prefsDirty() { save(); M.pdirty = Date.now(); saveM(); cloudDirty(); }
const prefsData = () => ({ name: S.name, set: S.set });
async function cNameSync() { if (!sb || !CL.uid) return; try { await sb.from('kal_members').update({ name: S.name }).eq('user_id', CL.uid); } catch (e) {} for (const l of Object.values(S.mem)) for (const m of l) if (m.user_id === CL.uid) m.name = S.name; }

/* ---------- Abgleich ---------- */
let dirtyT;
function cloudDirty() { saveM(); if (!CL.uid) return; clearTimeout(dirtyT); dirtyT = setTimeout(cSync, 1200); }
async function pageAll(q, size = 500) { const out = []; for (let p = 0; ; p++) { const { data, error } = await q().range(p * size, p * size + size - 1); if (error) throw error; out.push(...data); if (data.length < size) return out; } }
function takeEv(r) {
  const loc = S.ev[r.id], dm = M.dirty[r.id];
  if (dm && dm > ((r.data && r.data.m) || Date.parse(r.updated_at))) return false; // eigene Änderung ist neuer
  if (r.deleted || !r.data || !r.data.s) { if (loc) { delete S.ev[r.id]; delete M.dirty[r.id]; return true; } return false; }
  const n = { id: r.id, cal: r.cal_id, d: r.data, del: 0, ua: r.updated_at, cb: r.created_by, ub: r.updated_by };
  const ch = !loc || JSON.stringify(loc.d) !== JSON.stringify(n.d) || loc.cal !== n.cal || loc.cb !== n.cb || loc.ub !== n.ub;
  S.ev[r.id] = n; delete M.dirty[r.id]; return ch;
}
async function cSync() {
  if (!sb || !CL.uid) return;
  if (CL.busy) { CL.again = 1; return; }
  if (!navigator.onLine) { acctR(); return; }
  CL.busy = 1; CL.err = ''; acctR();
  let changed = false; const uid = CL.uid;
  try {
    // 1. Einstellungen: beim ersten Abgleich gewinnt die Cloud, sonst die neuere Änderung
    const { data: pr, error: pe } = await sb.from('kal_prefs').select('data,updated_at').limit(1);
    if (pe) throw pe;
    const rp = pr && pr[0];
    if (rp && rp.data && (!M.cur || !M.pdirty || M.pdirty < Date.parse(rp.updated_at))) {
      const loc = JSON.stringify(prefsData());
      if (rp.data.set) S.set = Object.assign(clone(DEF.set), rp.data.set);
      if (rp.data.name != null && (rp.data.name || !S.name)) S.name = rp.data.name;
      if (JSON.stringify(prefsData()) !== loc) changed = true;
      M.pdirty = 0;
    } else if (!rp && !M.pdirty) M.pdirty = Date.now();
    // 2. Kalender und Personen (klein, immer ganz)
    const cals = await pageAll(() => sb.from('kal_cals').select('id,owner,name,color,kind,updated_at').order('id'));
    let mems;
    try { mems = await pageAll(() => sb.from('kal_members').select(MCOL ? 'cal_id,user_id,name,role,color' : 'cal_id,user_id,name,role').order('cal_id')); }
    catch (e) { if (!MCOL || !/color/i.test(e.message || '')) throw e; MCOL = 0; mems = await pageAll(() => sb.from('kal_members').select('cal_id,user_id,name,role').order('cal_id')); }
    const remote = {}; for (const c of cals) remote[c.id] = c;
    // lokaler persönlicher Kalender (vor der Anmeldung angelegt) in den vorhandenen persönlichen Kalender des Kontos übernehmen
    const rOwn = cals.find(c => c.kind === 'own' && c.owner === uid);
    for (const c of Object.values(S.cals)) {
      if (!c.loc || remote[c.id]) continue;
      if (c.kind === 'own' && rOwn) {
        for (const e of Object.values(S.ev)) if (e.cal === c.id) { e.cal = rOwn.id; M.dirty[e.id] = Date.now(); }
        if (S.set.def === c.id) S.set.def = rOwn.id;
        delete S.cals[c.id]; delete M.cdirty[c.id]; changed = true;
      } else M.cdirty[c.id] = M.cdirty[c.id] || Date.now();
    }
    const next = {};
    for (const c of cals) {
      const l = S.cals[c.id];
      next[c.id] = l && M.cdirty[c.id] && M.cdirty[c.id] > Date.parse(c.updated_at) ? Object.assign(l, { owner: c.owner, kind: c.kind, loc: 0 }) : { id: c.id, name: c.name, color: c.color, kind: c.kind, owner: c.owner };
      if (!l || l.name !== next[c.id].name || l.color !== next[c.id].color) changed = true;
      if (!(l && M.cdirty[c.id] && M.cdirty[c.id] > Date.parse(c.updated_at))) delete M.cdirty[c.id];
    }
    for (const c of Object.values(S.cals)) if (c.loc && !remote[c.id] && S.cals[c.id]) next[c.id] = c; // noch nicht hochgeladen
    for (const id of Object.keys(S.cals)) if (!next[id]) { changed = true; delete S.set.hide[id]; delete M.known[id]; }
    S.cals = next;
    const mem = {}; for (const m of mems) (mem[m.cal_id] = mem[m.cal_id] || []).push({ user_id: m.user_id, name: m.name, role: m.role, color: m.color || '' });
    if (MCOL && mems.some(m => m.user_id === uid && (m.color || '') !== (S.set.pcol || ''))) { try { await sb.from('kal_members').update({ color: S.set.pcol || '' }).eq('user_id', uid); for (const m of mems) if (m.user_id === uid) { m.color = S.set.pcol || ''; } for (const l of Object.values(mem)) for (const m of l) if (m.user_id === uid) m.color = S.set.pcol || ''; } catch (e) {} }
    if (JSON.stringify(mem) !== JSON.stringify(S.mem)) changed = true;
    S.mem = mem;
    // Termine aus Kalendern, die es nicht mehr gibt (gelöscht, verlassen, entfernt)
    for (const e of Object.values(S.ev)) if (!S.cals[e.cal]) { delete S.ev[e.id]; delete M.dirty[e.id]; changed = true; }
    // 3. geänderte Kalender hochladen (neue zuerst, damit Termine darin erlaubt sind)
    const cup = Object.keys(M.cdirty).filter(id => S.cals[id]).map(id => { const c = S.cals[id]; return { id, name: c.name, color: c.color, kind: c.kind }; });
    if (cup.length) {
      const { data, error } = await sb.from('kal_cals').upsert(cup, { onConflict: 'id' }).select('id,owner,updated_at');
      if (error) throw error;
      changed = true;
      for (const r of data) { const c = S.cals[r.id]; if (c) { c.owner = r.owner; c.loc = 0; } delete M.cdirty[r.id]; if (!(S.mem[r.id] || []).length) S.mem[r.id] = [{ user_id: uid, name: S.name, role: 'owner', color: S.set.pcol || '' }]; M.known[r.id] = 1; }
    }
    // 4. Termine holen: neue Kalender ganz, sonst seit dem letzten Abgleich
    const newIds = Object.keys(S.cals).filter(id => !M.known[id] && !S.cals[id].loc);
    for (const id of newIds) {
      const rows = await pageAll(() => sb.from('kal_events').select('id,cal_id,data,deleted,created_by,updated_by,updated_at').eq('cal_id', id).order('updated_at'));
      for (const r of rows) if (takeEv(r)) changed = true;
      M.known[id] = 1;
    }
    let maxT = M.cur || '';
    if (M.cur) {
      const from = new Date(Date.parse(M.cur) - 60000).toISOString();
      const rows = await pageAll(() => sb.from('kal_events').select('id,cal_id,data,deleted,created_by,updated_by,updated_at').gt('updated_at', from).order('updated_at'));
      for (const r of rows) { if (takeEv(r)) changed = true; if (r.updated_at > maxT) maxT = r.updated_at; }
    } else maxT = new Date(Date.now() - 5000).toISOString();
    // 5. eigene Änderungen hochladen
    const ids = Object.keys(M.dirty);
    const fresh = {}; // neu in einem gemeinsamen Kalender → später Mitteilung an die anderen
    for (const id of ids) { const e = S.ev[id]; if (e && !e.ua && !e.del && (S.mem[e.cal] || []).length > 1) fresh[id] = e; }
    const freshOk = [];
    const rows = ids.map(id => S.ev[id]).filter(e => e && S.cals[e.cal] && !S.cals[e.cal].loc).map(e => ({ id: e.id, cal_id: e.cal, data: e.del ? null : e.d, deleted: !!e.del }));
    for (const id of ids) if (!S.ev[id]) delete M.dirty[id];
    for (let i = 0; i < rows.length; i += 200) {
      const part = rows.slice(i, i + 200);
      let res = await sb.from('kal_events').upsert(part, { onConflict: 'id' }).select('id,created_by,updated_by,updated_at');
      let ok = res.data || [];
      if (res.error) { // einzeln versuchen: ein Termin in einem Kalender ohne Zugriff soll den Rest nicht blockieren
        ok = [];
        for (const row of part) { const r1 = await sb.from('kal_events').upsert([row], { onConflict: 'id' }).select('id,created_by,updated_by,updated_at'); if (r1.error) { if (/row-level|permission|violates/i.test(r1.error.message || '')) { delete M.dirty[row.id]; delete S.ev[row.id]; changed = true; } else throw r1.error; } else ok.push(...r1.data); }
      }
      for (const r of ok) {
        const e = S.ev[r.id]; delete M.dirty[r.id]; if (fresh[r.id] && e && !e.del) freshOk.push(clone(e));
        if (e && e.del) delete S.ev[r.id]; else if (e) Object.assign(e, { ua: r.updated_at, cb: r.created_by, ub: r.updated_by });
        if (r.updated_at > maxT) maxT = r.updated_at;
      }
    }
    // 6. Einstellungen hochladen
    if (M.pdirty) {
      const { error } = await sb.from('kal_prefs').upsert([{ data: prefsData() }], { onConflict: 'user_id' });
      if (error) throw error;
      M.pdirty = 0;
    }
    M.cur = maxT || new Date().toISOString(); M.uid = uid;
    fixS(); // persönlicher Kalender vorhanden, Standardkalender gültig
    await saveM(); save();
    CL.last = Date.now();
    extPull(); lvSync();
    if (freshOk.length) puNew(freshOk);
    puPlan(); if (!PU.key) puInit();
  } catch (e) {
    console.warn(e);
    CL.err = /kal_|does not exist|schema cache/i.test(e && e.message || '') ? 'Der Abgleich ist noch nicht eingerichtet (SETUP.md, Teil B). Deine Termine bleiben auf diesem Gerät.' : 'Abgleich fehlgeschlagen. Deine Termine bleiben auf dem Gerät und werden später abgeglichen.';
  }
  CL.busy = 0;
  if (changed) { save(); U.dirtyView = 1; if (U.sh && U.sh.t !== 'ed') keepSh(); else if (!U.sh) { U.keepY = 1; render(); } else U.dirtyView = 0; } else acctR();
  if (CL.again) { CL.again = 0; setTimeout(cSync, 300); }
}

/* ---------- Gemeinsame Kalender ---------- */
const CERR = m => /nocode/.test(m) ? 'Diesen Code gibt es nicht. Bitte prüfe ihn noch einmal.' : /expired/.test(m) ? 'Der Code ist abgelaufen. Bitte lass dir einen neuen schicken.' : /login|JWT/i.test(m) ? 'Bitte melde dich zuerst an.' : /fetch|network/i.test(m) ? 'Keine Verbindung. Bitte prüfe das Internet.' : /function|schema/i.test(m) ? 'Gemeinsame Kalender sind noch nicht eingerichtet (SETUP.md, Teil B).' : 'Das hat nicht geklappt: ' + m;
async function cInvite(id) {
  if (!sb || !CL.uid) return null;
  if (M.cdirty[id]) await cSync();
  const { data, error } = await sb.rpc('kal_invite', { p_cal: id });
  if (error) { toast('Einladen ging nicht', CERR(error.message || '')); return null; }
  return data;
}
async function cJoin(code) {
  if (!sb || !CL.uid) return { err: 'Bitte melde dich zuerst an.' };
  try {
    const { data, error } = await sb.rpc('kal_join', { p_code: code, p_name: S.name || '' });
    if (error) return { err: CERR(error.message || '') };
    await cSync();
    return S.cals[data] ? { ok: 1, id: data } : { err: 'Beigetreten, aber der Kalender kam noch nicht an. Bitte gleich nochmal abgleichen.' };
  } catch (e) { return { err: CERR(e.message || '') }; }
}
async function cLeave(id) {
  const { error } = await sb.from('kal_members').delete().eq('cal_id', id).eq('user_id', CL.uid);
  if (error) { toast('Verlassen ging nicht', CERR(error.message || '')); return false; }
  dropCal(id); return true;
}
async function cKick(id, uid) {
  const { error } = await sb.from('kal_members').delete().eq('cal_id', id).eq('user_id', uid);
  if (error) { toast('Entfernen ging nicht', CERR(error.message || '')); return; }
  S.mem[id] = (S.mem[id] || []).filter(m => m.user_id !== uid); save();
}
async function cDelCal(id) {
  const c = S.cals[id];
  if (c && !c.loc && sb && CL.uid) { const { error } = await sb.from('kal_cals').delete().eq('id', id); if (error) { toast('Löschen ging nicht', CERR(error.message || '')); return false; } }
  else if (c && !c.loc) { toast('Bitte anmelden', 'Dieser Kalender liegt in deinem Konto. Zum Löschen bitte anmelden.'); return false; }
  dropCal(id); return true;
}
function dropCal(id) {
  for (const e of Object.values(S.ev)) if (e.cal === id) { delete S.ev[e.id]; delete M.dirty[e.id]; }
  delete S.cals[id]; delete S.mem[id]; delete M.cdirty[id]; delete M.known[id]; delete S.set.hide[id];
  if (S.set.def === id) S.set.def = ownCal().id;
  save(); saveM();
}

/* ---------- Training (Lumi) und Reise (armoire), höchstens alle 10 Minuten ---------- */
async function extPull() {
  if (!sb || !CL.uid || Date.now() - (EXT.at || 0) < 600000) return;
  const prev = JSON.stringify([EXT.lumi, EXT.trip]); const nx = { at: Date.now(), lumi: EXT.lumi || null, trip: EXT.trip || null };
  try { const { data, error } = await sb.from('lumi_records').select('data').eq('k', 'share').eq('deleted', false).limit(1); if (!error) { const d = data && data[0] && data[0].data; nx.lumi = d && d.days && typeof d.days === 'object' ? { days: d.days, sk: Array.isArray(d.sk) ? d.sk.slice(0, 10).map(o => ({ at: String(o.at || ''), t: String(o.t || '') })) : [] } : null; } } catch (e) {}
  try { const { data, error } = await sb.from('records').select('data').eq('kind', 'k').eq('id', 'trip').eq('deleted', false).limit(1); if (!error) { const t = data && data[0] && data[0].data; nx.trip = t && t.from && t.to ? { dest: String(t.dest || '').slice(0, 60), from: t.from, to: t.to } : null; } } catch (e) {}
  EXT = nx; localStorage.setItem('lune-ext', JSON.stringify(EXT));
  if (JSON.stringify([EXT.lumi, EXT.trip]) !== prev && !U.sh) { U.keepY = 1; render(); }
}

/* ---------- Anmeldung ---------- */
async function onSession(sess) {
  const uid = sess?.user?.id || '';
  if (!uid) { CL.st = 'out'; CL.uid = ''; acctR(); return; }
  CL.email = sess.user.email || ''; CL.st = 'in';
  if (CL.uid === uid) { acctR(); return; }
  if (M.uid && M.uid !== uid) {
    const has = Object.values(S.ev).length;
    if (has && !confirm('Auf diesem Gerät sind Termine eines anderen Kontos. Sollen sie durch die Termine dieses Kontos ersetzt werden?')) { await sb.auth.signOut(); return; }
    const keep = { onb: S.onb, set: S.set, name: S.name };
    S = clone(DEF); Object.assign(S, keep); S.set.hide = {}; M = clone(MDEF); EXT = {}; localStorage.removeItem('lune-ext'); fixS(); await kvSet('state', S); await saveM();
  }
  CL.uid = uid;
  // Kalender, die vor der Anmeldung angelegt wurden, gehören jetzt diesem Konto
  for (const c of Object.values(S.cals)) if (c.loc) { c.owner = uid; M.cdirty[c.id] = M.cdirty[c.id] || Date.now(); }
  for (const e of Object.values(S.ev)) if (!e.ua) M.dirty[e.id] = M.dirty[e.id] || Date.now();
  if (!S.onb) render(); else acctR();
  await cSync();
  if (S.name) cNameSync();
  const j = localStorage.getItem('lune-join');
  if (j && S.onb) { U.sh = { t: 'join', code: j }; keepSh(); }
}
async function cloudInit() {
  if (!CFG.supabaseUrl || !CFG.supabaseKey || !window.supabase) return;
  try {
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lune-auth' } });
    CL.st = 'out'; if (!S.onb) render();
    sb.auth.onAuthStateChange((ev, sess) => {
      if (ev === 'PASSWORD_RECOVERY') { CL.step = 'newpw'; if (S.onb) { U.sh = { t: 'set' }; } render(); }
      setTimeout(() => onSession(sess), 0);
    });
    const { data } = await sb.auth.getSession();
    await onSession(data.session);
  } catch (e) { console.warn(e); CL.st = 'off'; }
}
addEventListener('online', () => CL.uid && cSync());
const flush = () => { clearTimeout(saveT); kvSet('state', S).catch(() => {}); };
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { flush(); return; }
  if (CL.uid) cSync();
  if (window.__swr) window.__swr.update().catch(() => {});
  if (S.onb && !U.sh) { U.keepY = 1; render(); }
  remTick();
});

/* ---------- Start ---------- */
(async function start() {
  const rd = async k => { for (let i = 0; ; i++) { try { return await kvGet(k); } catch (e) { if (i >= 2) throw e; await new Promise(z => setTimeout(z, 300)); } } };
  let bad = 0;
  try { const s = await rd('state'); if (s) S = s; } catch (e) { bad = 1; }
  try { const m = await rd('sync'); if (m) M = Object.assign(clone(MDEF), m); } catch (e) { bad = 1; }
  if (bad) { $('#app').innerHTML = `<div class="fatal"><h2 style="margin:0 0 8px">Kurz neu öffnen</h2><p class="mut">Lune konnte deine Daten gerade nicht vom Gerät lesen. Es ist nichts verloren. Schließe Lune ganz und öffne es neu.</p><button class="btn" onclick="location.reload()">Neu laden</button></div>`; return; }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
  fixS();
  U.v = S.set.view || 'm'; U.scrollT = 1;
  // Einladungslink ?join=CODE
  const q = new URLSearchParams(location.search), j = (q.get('join') || '').trim().toUpperCase(), dq = q.get('d') || '';
  if (j) localStorage.setItem('lune-join', j);
  if (/^\d{4}-\d\d-\d\d$/.test(dq)) { U.sel = dq; U.cur = pd(dq); } // aus einer Mitteilung
  if (j || dq) history.replaceState(null, '', location.pathname);
  if (q.get('n')) setTimeout(() => { if (S.onb) H.news(); }, 300);
  render();
  if (S.onb && localStorage.getItem('lune-join')) openSh({ t: 'join', code: localStorage.getItem('lune-join') });
  cloudInit();
  setInterval(remTick, 30000); setTimeout(remTick, 1500);
  setInterval(() => { if (CL.uid && document.visibilityState === 'visible') cSync(); }, 120000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !window.__noSW) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(r => { window.__swr = r; }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) $('#upd').style.display = 'block'; });
  }
})();
