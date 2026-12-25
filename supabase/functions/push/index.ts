// @ts-nocheck
// Lune: Mitteilungen senden (Web-Push nach RFC 8291/8292, ohne Zusatzpakete).
// Wird jede Minute von pg_cron aufgerufen (supabase/push.sql). Holt fällige Mitteilungen über kal_push_take
// und schickt sie verschlüsselt an die Geräte. Beim ersten Lauf legt sie die VAPID-Schlüssel selbst an.
// Darf ohne Anmeldung aufgerufen werden ("Verify JWT" aus): sie verschickt nur, was ohnehin fällig ist.
const SUBJ = 'https://marv1n120.github.io/notify/';
const env = (k) => (globalThis.Deno ? Deno.env.get(k) : undefined) || '';
function svcKey() {
  const k = env('SUPABASE_SERVICE_ROLE_KEY'); if (k) return k;
  try { const o = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); return o.default || Object.values(o)[0] || ''; } catch (e) { return ''; }
}
const te = new TextEncoder();
const b64e = (u) => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64d = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
async function rpc(name, args = {}) {
  const key = svcKey();
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, { method: 'POST', headers: Object.assign({ apikey: key, 'Content-Type': 'application/json' }, key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), body: JSON.stringify(args) });
  const t = await r.text(); if (!r.ok) throw new Error(name + ': ' + r.status + ' ' + t.slice(0, 300));
  return t ? JSON.parse(t) : null;
}
// VAPID-Schlüssel (einmal erzeugt, in kal_vapid gespeichert)
async function vapid() {
  let v = await rpc('kal_vapid_get');
  if (!v) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64e(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
    v = await rpc('kal_vapid_set', { p_pub: pub, p_priv: await crypto.subtle.exportKey('jwk', kp.privateKey) });
  }
  return { pub: v.pub, key: await crypto.subtle.importKey('jwk', v.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}
const JWTS = {};
async function jwt(v, aud) {
  const now = Math.floor(Date.now() / 1000), c = JWTS[aud]; if (c && c.exp - now > 3600) return c.t;
  const exp = now + 12 * 3600, h = b64e(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), p = b64e(te.encode(JSON.stringify({ aud, exp, sub: SUBJ })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, te.encode(h + '.' + p)));
  JWTS[aud] = { t: h + '.' + p + '.' + b64e(sig), exp }; return JWTS[aud].t;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// Inhalt verschlüsseln (aes128gcm)
async function encrypt(text, p256dh, auth) {
  const ua = b64d(p256dh), sec = b64d(auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(sec, shared, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
async function send(v, row) {
  const aud = new URL(row.endpoint).origin;
  const body = await encrypt(JSON.stringify({ t: row.title, b: row.body, u: row.url, k: row.kind, id: row.alert }), row.p256dh, row.auth);
  const r = await fetch(row.endpoint, { method: 'POST', headers: { TTL: '7200', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: 'vapid t=' + (await jwt(v, aud)) + ', k=' + v.pub }, body });
  return r.status;
}
async function run() {
  const v = await vapid();
  const rows = (await rpc('kal_push_take')) || [];
  const ok = [], gone = [], fail = [];
  for (let i = 0; i < rows.length; i += 20) {
    await Promise.all(rows.slice(i, i + 20).map(async (row) => {
      try { const s = await send(v, row); if (s >= 200 && s < 300) ok.push(row.endpoint); else if (s === 404 || s === 410) gone.push(row.endpoint); else fail.push(s); }
      catch (e) { fail.push(String(e && e.message || e).slice(0, 80)); }
    }));
  }
  if (ok.length || gone.length) await rpc('kal_push_done', { p_ok: [...new Set(ok)], p_gone: [...new Set(gone)] });
  return { sent: ok.length, gone: gone.length, fail };
}
async function handle(req) {
  try { return new Response(JSON.stringify(await run()), { headers: { 'Content-Type': 'application/json' } }); }
  catch (e) { console.error(e); return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 500, headers: { 'Content-Type': 'application/json' } }); }
}
if (globalThis.Deno && Deno.serve) Deno.serve(handle);
globalThis.__lunePush = { handle, encrypt, jwt, vapid, b64e, b64d };
