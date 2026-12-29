// Liefert Lune per Playwright-route (kein echter Server) plus Supabase-Attrappe mit vereinfachten Zugriffsregeln wie in setup.sql.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png', svg: 'image/svg+xml' };
const DB = { users: {}, t: 0, offline: 0, noKal: 0, T: { kal_cals: [], kal_members: [], kal_events: [], kal_invites: [], kal_prefs: [], kal_comments: [], lumi_records: [], records: [], fixum_records: [] } };
function tick() { DB.t = Math.max(DB.t + 1, Date.now()); return new Date(DB.t).toISOString(); }
const isMem = (uid, cal) => DB.T.kal_members.some(m => m.cal_id === cal && m.user_id === uid);
const ERR = m => ({ data: null, error: { message: m } });
function canSee(t, r, uid) {
  if (t === 'kal_cals') return r.owner === uid || isMem(uid, r.id);
  if (t === 'kal_members' || t === 'kal_events' || t === 'kal_comments') return isMem(uid, r.cal_id);
  if (t === 'kal_prefs' || t === 'lumi_records' || t === 'records' || t === 'fixum_records') return r.user_id === uid;
  return false;
}
function db(b) {
  const T = DB.T[b.t], uid = b.uid;
  if (!uid) return ERR('JWT');
  if (!T || (DB.noKal && b.t.startsWith('kal_'))) return ERR('relation "public.' + b.t + '" does not exist');
  const match = r => Object.entries(b.eq).every(([c, v]) => r[c] === v) && (!b.gt || r[b.gt[0]] > b.gt[1]);
  const pub = r => { const o = Object.assign({}, r); if (b.t !== 'kal_cals' && b.t !== 'kal_members' && b.t !== 'kal_events' && b.t !== 'kal_comments') delete o.user_id; if (b.t === 'kal_members' && DB.noColor) delete o.color; return o; };
  if (b.op === 'select' && b.t === 'kal_members' && DB.noColor && /color/.test(b.cols || '')) return ERR('column kal_members.color does not exist');
  if (b.op === 'insert' && b.t === 'kal_comments') {
    const out = []; for (const row of b.rows) { if (!isMem(uid, row.cal_id) || !DB.T.kal_events.some(e => e.id === row.ev_id && e.cal_id === row.cal_id)) return ERR('new row violates row-level security policy'); const m = DB.T.kal_members.find(x => x.cal_id === row.cal_id && x.user_id === uid); const x = { id: 'c' + (++DB.t), ev_id: row.ev_id, cal_id: row.cal_id, body: row.body || '', img: row.img || null, user_id: uid, name: m ? m.name : '', created_at: tick() }; T.push(x); out.push(x); }
    return { data: out, error: null };
  }
  if (b.op === 'delete' && b.t === 'kal_comments') { DB.T.kal_comments = T.filter(r => !(match(r) && r.user_id === uid)); return { data: null, error: null }; }
  if (b.op === 'select') return { data: T.filter(r => canSee(b.t, r, uid) && match(r)).sort((x, y) => (x.updated_at || x.created_at || '') < (y.updated_at || y.created_at || '') ? -1 : 1).slice(b.a, b.b + 1).map(pub), error: null };
  if (b.op === 'upsert') {
    const out = [];
    for (const row of b.rows) {
      if (b.t === 'kal_cals') {
        let x = T.find(r => r.id === row.id);
        if (x) { if (!isMem(uid, x.id)) return ERR('new row violates row-level security policy'); Object.assign(x, { name: row.name, color: row.color, updated_at: tick() }); }
        else { x = Object.assign({}, row, { owner: uid, updated_at: tick() }); T.push(x); const p = DB.T.kal_prefs.find(r => r.user_id === uid); DB.T.kal_members.push({ cal_id: x.id, user_id: uid, role: 'owner', name: (p && p.data && p.data.name) || '' }); }
        out.push(x);
      } else if (b.t === 'kal_events') {
        let x = T.find(r => r.id === row.id);
        if (x && !isMem(uid, x.cal_id)) return ERR('new row violates row-level security policy (USING expression)');
        if (!isMem(uid, row.cal_id)) return ERR('new row violates row-level security policy');
        if (!x) T.push(x = { id: row.id, created_by: uid });
        Object.assign(x, { cal_id: row.cal_id, data: row.data, deleted: !!row.deleted, updated_by: uid, updated_at: tick() }); out.push(x);
      } else if (b.t === 'fixum_records') {
        if (DB.noFixum) return ERR('relation "public.fixum_records" does not exist');
        let x = T.find(r => r.user_id === uid && r.k === row.k); if (!x) T.push(x = { user_id: uid, k: row.k }); Object.assign(x, { data: row.data, deleted: !!row.deleted, updated_at: tick() }); out.push(x);
      } else if (b.t === 'kal_prefs') {
        let x = T.find(r => r.user_id === uid); if (!x) T.push(x = { user_id: uid }); Object.assign(x, { data: row.data, updated_at: tick() }); out.push(x);
      }
    }
    return { data: out.map(pub), error: null };
  }
  if (b.op === 'update' && b.t === 'kal_members') { T.filter(r => r.user_id === uid && match(r)).forEach(r => Object.assign(r, b.v)); return { data: null, error: null }; }
  if (b.op === 'delete' && b.t === 'kal_members') {
    DB.T.kal_members = T.filter(r => !(match(r) && ((r.user_id === uid && r.role !== 'owner') || (r.user_id !== uid && DB.T.kal_cals.some(c => c.id === r.cal_id && c.owner === uid)))));
    return { data: null, error: null };
  }
  if (b.op === 'delete' && b.t === 'kal_cals') {
    const gone = T.filter(r => match(r) && r.owner === uid).map(r => r.id);
    DB.T.kal_cals = T.filter(r => !gone.includes(r.id)); for (const k of ['kal_members', 'kal_events', 'kal_invites']) DB.T[k] = DB.T[k].filter(r => !gone.includes(r.cal_id));
    return { data: null, error: null };
  }
  return ERR('unsupported ' + b.op + ' ' + b.t);
}
function rpc(b) {
  const uid = b.uid, a = b.args || {};
  if (DB.noKal) return ERR('Could not find the function public.' + b.name + ' in the schema cache');
  if (b.name === 'kal_invite') { if (!uid || !isMem(uid, a.p_cal)) return ERR('nomember'); const c = 'C' + Math.random().toString(36).slice(2, 7).toUpperCase(); DB.T.kal_invites.push({ code: c, cal_id: a.p_cal, exp: Date.now() + 7 * 864e5, uses: 0 }); return { data: c, error: null }; }
  if (b.name === 'kal_join') {
    if (!uid) return ERR('login'); const r = DB.T.kal_invites.find(x => x.code === String(a.p_code).trim().toUpperCase()); if (!r) return ERR('nocode'); if (r.exp < Date.now() || r.uses >= 10) return ERR('expired');
    if (!isMem(uid, r.cal_id)) DB.T.kal_members.push({ cal_id: r.cal_id, user_id: uid, role: 'member', name: a.p_name || '' }); r.uses++; return { data: r.cal_id, error: null };
  }
  // Mitteilungen (supabase/push.sql, vereinfacht)
  if (b.name === 'kal_vapid_pub') return { data: DB.vapid || null, error: null };
  if (!uid && /^kal_(push|alerts|notify)/.test(b.name)) return ERR('login');
  if (b.name === 'kal_push_sub') { DB.push = (DB.push || []).filter(x => x.endpoint !== a.p_endpoint); DB.push.push({ endpoint: a.p_endpoint, user_id: uid, p256dh: a.p_p256dh, auth: a.p_auth }); return { data: null, error: null }; }
  if (b.name === 'kal_push_unsub') { DB.push = (DB.push || []).filter(x => !(x.endpoint === a.p_endpoint && x.user_id === uid)); return { data: null, error: null }; }
  if (b.name === 'kal_alerts_put') { DB.alerts = (DB.alerts || []).filter(x => !(x.user_id === uid && x.kind === 'rem')); for (const x of a.p_items) DB.alerts.push(Object.assign({ user_id: uid, kind: 'rem' }, x)); DB.puts = (DB.puts || 0) + 1; return { data: a.p_items.length, error: null }; }
  if (b.name === 'kal_push_test') { (DB.alerts = DB.alerts || []).push({ user_id: uid, kind: 'test' }); return { data: null, error: null }; }
  if (b.name === 'kal_notify') {
    if (!isMem(uid, a.p_cal)) return ERR('nomember'); let n = 0;
    for (const m of DB.T.kal_members.filter(m => m.cal_id === a.p_cal && m.user_id !== uid)) { const pr = DB.T.kal_prefs.find(r => r.user_id === m.user_id); if (pr && pr.data && pr.data.set && pr.data.set.pnew === 0) continue; (DB.alerts = DB.alerts || []).push({ user_id: m.user_id, kind: 'new', t: a.p_title, b: a.p_body, u: a.p_url }); n++; }
    return { data: n, error: null };
  }
  return ERR('Could not find the function');
}
async function serve(ctx, opts = {}) {
  await ctx.addInitScript(() => { window.__noSW = 1; });
  await ctx.route('http://mock.test/**', async r => {
    const p = new URL(r.request().url()).pathname.slice(1), b = JSON.parse(r.request().postData() || '{}');
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (DB.offline) return r.abort();
    if (p === 'signup') { if (DB.users[b.email]) return j({ error: { message: 'User already registered' } }); DB.users[b.email] = { pw: b.password, id: 'u-' + Object.keys(DB.users).length }; return j({}); }
    if (p === 'login') { const u = DB.users[b.email]; if (!u || u.pw !== b.password) return j({ error: { message: 'Invalid login credentials' } }); return j({ session: { user: { id: u.id, email: b.email } } }); }
    if (p === 'pw') return j({ error: null });
    if (p.startsWith('functions/v1/timetree')) { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' }); if (!DB.tt) return r.fulfill({ status: 404, body: '' }); const h = r.request().headers(); DB.ttAuth = h.authorization || ''; return j(await DB.tt(JSON.parse(r.request().postData() || '{}'))); }
    if (p.startsWith('functions/v1/push')) { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '' }); DB.newsCalls = (DB.newsCalls || 0) + 1; if (DB.noNews) return r.fulfill({ status: 404, body: '' }); return j(EXT_FIX.news(new URL(r.request().url()).searchParams.get('news'))); }
    if (p === 'db') return j(db(b));
    if (p === 'rpc') return j(rpc(b));
    j({});
  });
  // Dienste im Netz (Ferien, Orte, Wetter, Route) mit festen Antworten
  await ctx.route(u => !/^http:\/\/(lune|mock)\.test\//.test(String(u)) && /^https?:/.test(String(u)), r => {
    const u = new URL(r.request().url()); DB.ext = DB.ext || []; DB.ext.push(u.host + u.pathname);
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (DB.offline || DB.noExt) return r.abort();
    const f = EXT_FIX[u.host]; if (f) return j(f(u)); return r.abort();
  });
  await ctx.route('http://lune.test/**', r => {
    const p = new URL(r.request().url()).pathname.replace(/^\/+/, '') || 'index.html';
    if (p === 'config.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: opts.mock === false ? 'window.LUNE_CONFIG={};' : 'window.LUNE_CONFIG={supabaseUrl:"http://mock.test",supabaseKey:"x",apps:{lumi:"https://example.org/lumi/",armoire:"https://example.org/arm/"},legal:{name:"Test"}};' });
    if (p === 'vendor/supabase.js' && opts.mock !== false) return r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'mock-supabase.js')) });
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[p.split('.').pop()] || 'application/octet-stream' });
  });
}
// Feste Antworten für Dienste im Netz (überschreibbar in Tests)
const EXT_FIX = {
  'openholidaysapi.org': u => { const l = (u.searchParams.get('subdivisionCode') || '').slice(3), y = +u.searchParams.get('validFrom').slice(0, 4);
    const F = { NI: [['Weihnachtsferien', (y - 1) + '-12-22', y + '-01-05'], ['Osterferien', y + '-03-23', y + '-04-07'], ['Sommerferien', y + '-07-02', y + '-08-12'], ['Weihnachtsferien', y + '-12-23', (y + 1) + '-01-06']], NW: [['Osterferien', y + '-03-30', y + '-04-11'], ['Sommerferien', y + '-07-20', y + '-09-01']] };
    return (F[l] || []).map(([n, s, e]) => ({ id: n + s, startDate: s, endDate: e, type: 'School', name: [{ language: 'DE', text: n }], nationwide: false, subdivisions: [{ code: 'DE-' + l }] })); },
  'nominatim.openstreetmap.org': u => { const q = (u.searchParams.get('q') || '').toLowerCase(); const P = { lingen: [52.523, 7.317, 'Lingen (Ems)'], 'meppen': [52.694, 7.291, 'Meppen'], 'hamburg': [53.551, 9.993, 'Hamburg'] }; const k = Object.keys(P).find(x => q.includes(x)); return k ? [{ lat: String(P[k][0]), lon: String(P[k][1]), name: P[k][2], display_name: P[k][2] + ', Niedersachsen' }] : []; },
  'geocoding-api.open-meteo.com': () => ({ results: [] }),
  'api.open-meteo.com': u => { const st = new Date(); st.setHours(0, 0, 0, 0); const time = [], t = [], c = [], p = [], dt = [], dc = [], mx = [], mn = [], pm = [];
    const k = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    for (let i = 0; i < 16; i++) { const d = new Date(st); d.setDate(d.getDate() + i); dt.push(k(d)); dc.push(i % 2 ? 61 : 3); mx.push(8); mn.push(2); pm.push(i % 2 ? 80 : 10); for (let h = 0; h < 24; h++) { time.push(k(d) + 'T' + String(h).padStart(2, '0') + ':00'); t.push(5); c.push(i % 2 ? 61 : 3); p.push(i % 2 ? 70 : 5); } }
    return { hourly: { time, temperature_2m: t, weather_code: c, precipitation_probability: p }, daily: { time: dt, weather_code: dc, temperature_2m_max: mx, temperature_2m_min: mn, precipitation_probability_max: pm } }; },
  'routing.openstreetmap.de': () => ({ code: 'Ok', routes: [{ duration: 1800, distance: 25000 }] }),
  news: keys => { const o = {}; for (const k of String(keys || '').split(/[.,]/)) o[k] = [1, 2, 3, 4, 5, 6, 7].map(i => ({ t: k.toUpperCase() + ' Meldung ' + i, d: 'Kurz zusammengefasst ' + i + '.', l: 'https://example.org/' + k + '/' + i, ts: Date.now() - i * 36e5 })); return o; }
};
module.exports = { serve, DB, EXT_FIX, URL: 'http://lune.test/' };
