// Funktion "push" ohne Netz: Verschlüsselung (mit http_ece geprüft), VAPID-Signatur, Ablauf. Vorher: npm i http_ece@1 (z. B. im Ordner e2e).
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), ece = require('http_ece');
const src = fs.readFileSync('/home/user/notify/supabase/functions/push/index.ts', 'utf8');
let served = null; const store = { vapid: null }, calls = [], pushes = [];
const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
const b64 = b => Buffer.from(b).toString('base64url');
let rows = [];
async function fakeFetch(url, o) {
  calls.push(url);
  if (url.startsWith('https://proj.test/rest/v1/rpc/')) {
    const name = url.split('/').pop(), args = JSON.parse(o.body || '{}');
    if (o.headers.apikey !== 'eyJsvc' || o.headers.Authorization !== 'Bearer eyJsvc') return new Response('nope', { status: 401 });
    if (name === 'kal_vapid_get') return new Response(store.vapid ? JSON.stringify(store.vapid) : 'null');
    if (name === 'kal_vapid_set') { store.vapid = store.vapid || { pub: args.p_pub, priv: args.p_priv }; return new Response(JSON.stringify(store.vapid)); }
    if (name === 'kal_push_take') { const r = rows; rows = []; return new Response(JSON.stringify(r)); }
    if (name === 'kal_push_done') { store.done = args; return new Response(''); }
  }
  pushes.push({ url, o });
  return new Response('', { status: url.includes('gone') ? 410 : 201 });
}
const ctx = { console, crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob, URL, Response, JSON, Promise, Math, Date, Uint8Array, Object, String, Set,
  fetch: fakeFetch, Deno: { env: { get: k => ({ SUPABASE_URL: 'https://proj.test', SUPABASE_SERVICE_ROLE_KEY: 'eyJsvc' })[k] }, serve: h => { served = h; } } };
ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FEHL ') + m); if (!c) fails++; };
(async () => {
  ok(typeof served === 'function', 'Deno.serve registriert');
  rows = [
    { alert: 1, user_id: 'a', title: 'Kino Lingen mit Lisa', body: 'Heute, 20:00 Uhr · Lingen', url: '?d=2027-02-11', kind: 'rem', endpoint: 'https://web.push.apple.com/abc', p256dh: b64(ua.getPublicKey()), auth: b64(auth) },
    { alert: 2, user_id: 'a', title: 'Ümläute ß', body: 'x', url: '', kind: 'new', endpoint: 'https://fcm.googleapis.com/gone1', p256dh: b64(ua.getPublicKey()), auth: b64(auth) }];
  const res = await (await served(new Request('https://f/'))).json();
  ok(res.sent === 1 && res.gone === 1 && !res.fail.length, 'gesendet/verschwunden ' + JSON.stringify(res));
  ok(store.vapid && store.vapid.pub && b64(Buffer.from(store.vapid.pub, 'base64url')).length > 80, 'VAPID-Schlüssel angelegt');
  ok(JSON.stringify(store.done) === JSON.stringify({ p_ok: ['https://web.push.apple.com/abc'], p_gone: ['https://fcm.googleapis.com/gone1'] }), 'Ergebnis gemeldet');
  const p = pushes[0], body = Buffer.from(await new Response(p.o.body).arrayBuffer());
  const dec = ece.decrypt(body, { version: 'aes128gcm', privateKey: ua, authSecret: auth });
  const msg = JSON.parse(dec.toString('utf8'));
  ok(msg.t === 'Kino Lingen mit Lisa' && msg.u === '?d=2027-02-11' && msg.id === 1, 'Inhalt entschlüsselt: ' + dec.toString());
  const dec2 = JSON.parse(ece.decrypt(Buffer.from(await new Response(pushes[1].o.body).arrayBuffer()), { version: 'aes128gcm', privateKey: ua, authSecret: auth }).toString());
  ok(dec2.t === 'Ümläute ß', 'Umlaute');
  ok(p.o.headers['Content-Encoding'] === 'aes128gcm' && p.o.headers.TTL, 'Kopfzeilen');
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(p.o.headers.Authorization); ok(!!m && m[2] === store.vapid.pub, 'VAPID-Kopf');
  const [h, pl, sig] = m[1].split('.'), claims = JSON.parse(Buffer.from(pl, 'base64url'));
  ok(claims.aud === 'https://web.push.apple.com' && claims.sub.startsWith('https://') && claims.exp > Date.now() / 1000 + 3600 && claims.exp < Date.now() / 1000 + 86400, 'JWT-Angaben ' + JSON.stringify(claims));
  const pk = await crypto.webcrypto.subtle.importKey('raw', Buffer.from(store.vapid.pub, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  ok(await crypto.webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pk, Buffer.from(sig, 'base64url'), Buffer.from(h + '.' + pl)), 'JWT-Signatur gültig');
  // zweiter Lauf: gleicher Schlüssel, nichts fällig
  const pub1 = store.vapid.pub; const r2 = await (await served(new Request('https://f/'))).json();
  ok(r2.sent === 0 && store.vapid.pub === pub1, 'zweiter Lauf ohne neue Schlüssel');
  // Fehler der Datenbank → 500
  ctx.Deno.env.get = k => ({ SUPABASE_URL: 'https://proj.test', SUPABASE_SERVICE_ROLE_KEY: 'eyJfalsch' })[k];
  const r3 = await served(new Request('https://f/')); ok(r3.status === 500, 'falscher Schlüssel → 500');
  // neue Secret-Keys (sb_secret_…) ohne Authorization
  ctx.Deno.env.get = k => ({ SUPABASE_URL: 'https://proj.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' })[k];
  let hd = null; ctx.fetch = async (u, o) => { hd = o.headers; return new Response('null'); };
  await served(new Request('https://f/')).catch(() => {}); ok(hd && hd.apikey === 'sb_secret_x' && !hd.Authorization, 'neuer Secret-Key');
  console.log(fails ? fails + ' Fehler' : 'alles ok');
})();
