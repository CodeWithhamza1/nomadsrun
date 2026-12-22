/* Nomad's Run: makes the game installable and playable offline.
   The game page is always asked for from the network first, so a new index.html on GitHub reaches players on their next start;
   the saved copy is used when there is no connection or it is too slow. Raise VERSION only if this file's own logic changes. */
const VERSION = 'nomadsrun-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon.ico'];
const WAIT = 6000;

self.addEventListener('install', e => {
  /* one missing icon must not stop the game from being saved */
  e.waitUntil(caches.open(VERSION).then(async c => { await c.add(new Request('./', { cache: 'reload' })); await Promise.allSettled(FILES.slice(1).map(f => c.add(f))); }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* other games may share this github.io address: only touch our own caches */
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('nomadsrun-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (r.mode === 'navigate') { e.respondWith(page(e)); return; }
  const name = u.pathname.split('/').pop(); if (!FILES.includes(name)) return;
  e.respondWith(caches.open(VERSION).then(async c => { const hit = await c.match(name), net = fetch(r).then(q => { if (q.ok) c.put(name, q.clone()); return q; }); if (hit) { e.waitUntil(net.catch(() => { })); return hit; } return net; }));
});
async function page(e) {
  const c = await caches.open(VERSION), net = fetch(e.request.url, { cache: 'no-cache' }).then(async q => { if (q.ok) await c.put('./', q.clone()); return q; }); e.waitUntil(net.catch(() => { }));
  const saved = await c.match('./'); if (!saved) return net;
  try { const q = await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), WAIT))]); return q.ok ? q : saved; } catch (err) { return saved; }
}
