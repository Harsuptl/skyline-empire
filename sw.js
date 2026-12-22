/* Skyline Empire service worker.
   Network-first for the game's own files (so players get updates), with the cache as an offline fallback.
   Bump CACHE whenever the file list changes. */
const CACHE = 'skyline-empire-v6';
const FILES = ['./', 'index.html', 'manifest.json', 'css/style.css', 'css/pages.css',
  'js/config.js', 'js/data.js', 'js/game.js', 'js/city.js', 'js/underground.js', 'js/elevator.js', 'js/interiors.js', 'js/art.js', 'js/cityart.js', 'js/ugart.js', 'js/view.js', 'js/ui.js', 'js/analytics.js', 'js/main.js',
  'about.html', 'how-to-play.html', 'privacy.html', 'contact.html',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-192.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // analytics etc. go straight to the network
  const fallback = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
  const net = fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  // on a very slow or dead connection, fall back to the cache after 4 seconds
  const slow = new Promise(resolve => setTimeout(() => resolve(null), 4000));
  e.respondWith(Promise.race([net.catch(() => null), slow]).then(res => res || fallback()));
});
