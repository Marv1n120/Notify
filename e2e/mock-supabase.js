// Supabase-Attrappe für Tests: Daten liegen im Testprozess (fetch an http://mock.test/...)
(function () {
  const call = (p, b) => fetch('http://mock.test/' + p, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
  window.supabase = { createClient(url, key, opt) {
    const SK = (opt && opt.auth && opt.auth.storageKey) || 'sb';
    let sess = JSON.parse(localStorage.getItem(SK) || 'null'); const cbs = [];
    const emit = (ev, s) => { sess = s; s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); cbs.forEach(f => f(ev, s)); };
    const uid = () => sess && sess.user.id;
    const auth = {
      async getSession() { return { data: { session: sess } }; },
      onAuthStateChange(f) { cbs.push(f); setTimeout(() => f('INITIAL_SESSION', sess), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithPassword(c) { const r = await call('login', c); if (r.error) return { error: r.error }; emit('SIGNED_IN', r.session); return { data: r, error: null }; },
      async signUp(c) { const r = await call('signup', c); return r.error ? { data: {}, error: r.error } : { data: { session: null, user: { identities: [{}] } }, error: null }; },
      async signOut() { emit('SIGNED_OUT', null); return {}; },
      async resetPasswordForEmail(e) { window.__reset = e; return { error: null }; },
      async updateUser(u) { return call('pw', { uid: uid(), pw: u.password }); }
    };
    function from(t) {
      const mk = (op, extra) => { const st = Object.assign({ t, op, eq: {}, gt: null, a: 0, b: 1e9 }, extra); const o = {
        select(c) { st.ret = 1; if (c) st.cols = c; return o; }, eq(c, v) { st.eq[c] = v; return o; }, gt(c, v) { st.gt = [c, v]; return o; }, order() { return o; },
        range(a, b) { st.a = a; st.b = b; return o; }, limit(n) { st.b = n - 1; return o; },
        then(res, rej) { return call('db', Object.assign({ uid: uid() }, st)).then(res, rej); } }; return o; };
      return { select(c) { return mk('select', { cols: c }); }, insert(rows) { return mk('insert', { rows }); }, upsert(rows, opt) { return mk('upsert', { rows, on: opt && opt.onConflict }); }, update(v) { return mk('update', { v }); }, delete() { return mk('delete'); } };
    }
    const rpc = (name, args) => call('rpc', { uid: uid(), name, args });
    return { auth, from, rpc };
  } };
})();
