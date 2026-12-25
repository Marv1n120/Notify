/* Lune Service Worker: App offline nutzbar. Bei jeder Veröffentlichung VERSION hochzählen. */
const VERSION = 'lune-v3';
const FILES = ['./', 'index.html', 'core.js', 'ui.js', 'voice.js', 'cloud.js', 'config.js', 'manifest.json', 'vendor/supabase.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Seite, Skripte und Zugangsdaten: erst Netz (damit Updates ankommen), offline aus dem Speicher
  if (e.request.mode === 'navigate' || /\.(js|html)$/.test(u.pathname) && !u.pathname.includes('/vendor/')) {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  } else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
