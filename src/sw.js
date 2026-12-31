// Ana ekrana eklenen oyun internetsiz de açılsın. Sayfa önce ağdan, model paketi önce bellekten gelir.
// Paket değişince build.mjs PACK sürümünü yeniler, eski paket silinir.
const PACK = 'PACK_VERSION', C = 'tohumkafa-' + PACK;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(['./', 'app/icon-180.png', 'app/manifest.webmanifest']))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('tohumkafa-') && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const net = async () => { const r = await fetch(e.request); if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(e.request, k)).catch(() => {})); } return r; };
  if (u.pathname.endsWith('/pack.bin')) e.respondWith(caches.match(e.request).then((r) => r || net()));
  else if (e.request.mode === 'navigate') e.respondWith(net().catch(() => caches.match('./', { cacheName: C })));
  else e.respondWith(net().catch(() => caches.match(e.request, { cacheName: C })));
});
