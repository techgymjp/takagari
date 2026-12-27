// 一度遊べば、電波がなくても遊べるようにする。つながる時は必ず新しいものを使う。
const CACHE = 'takagari-1';
const FILES = ['./', 'css/style.css', 'vendor/three.min.js', 'manifest.webmanifest', 'icon.svg', 'img/icon-192.png', ...['main', 'config', 'i18n', 'audio', 'music', 'kit', 'falcon', 'world', 'river', 'music-worker', 'prey', 'fx', 'photo', 'ads', 'ads-config', 'build-info'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('takagari-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
