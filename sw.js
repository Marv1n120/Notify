/* Lune Service Worker: App offline nutzbar, Mitteilungen, Zahl am App-Symbol. Bei jeder Veröffentlichung VERSION hochzählen. */
const VERSION = 'lune-v15';
const FILES = ['./', 'index.html', 'core.js', 'ui.js', 'voice.js', 'extra.js', 'cloud.js', 'push.js', 'kosten.js', 'haushalt.js', 'config.js', 'manifest.json', 'vendor/supabase.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'lune-badge').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Seite, Skripte und Zugangsdaten: erst Netz (damit Updates ankommen), offline aus dem Speicher
  if (e.request.mode === 'navigate' || /\.(js|html)$/.test(u.pathname) && !u.pathname.includes('/vendor/')) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
// Zahl am App-Symbol: zählt Mitteilungen, bis Lune geöffnet wird
const BADGE = 'lune-badge', BKEY = 'n';
async function badge(add) {
  const c = await caches.open(BADGE), r = await c.match(BKEY);
  const n = add ? (r ? +(await r.text()) || 0 : 0) + 1 : 0;
  await c.put(BKEY, new Response(String(n)));
  // Nur setzen; Löschen macht die Seite (clearAppBadge im Worker lässt Chrome abstürzen)
  try { if (n && self.navigator.setAppBadge) await self.navigator.setAppBadge(n); } catch (e) {}
}
self.addEventListener('push', e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (err) { m = { t: 'Lune', b: e.data ? e.data.text() : '' }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.t || 'Lune', { body: m.b || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'lune-' + (m.id || Date.now()), data: { u: m.u || '' } }),
    badge(1)
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.u) || '', d = (/d=(\d{4}-\d\d-\d\d)/.exec(u) || [])[1], n = /[?&]n=/.test(u);
  e.waitUntil((async () => {
    await badge(0);
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = all.find(x => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus(); if (d || n) c.postMessage({ lune: 'go', d, n }); return; }
    await self.clients.openWindow(self.registration.scope + (u || ''));
  })());
});
self.addEventListener('message', e => { if (e.data && e.data.lune === 'badge0') e.waitUntil(badge(0)); });
