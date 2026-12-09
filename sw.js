const CACHE_NAME = 'ftth-poles-radar-pwa-v14';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './cloud.js',
  './styles.css',
  './mobile.css',
  './fonts.css',
  './fonts/cairo-arabic-wght-normal.woff2',
  './fonts/cairo-latin-wght-normal.woff2',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url || '';
  if (!url.startsWith(self.location.origin)) return;
  if (url.includes('githubusercontent.com') || url.includes('api.github.com') || url.includes('live_sync.json')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then(response => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});
