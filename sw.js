const CACHE_NAME = 'web-games-v3';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './shared/base.css',
  './shared/hub.css',
  './shared/storage.js',
  './shared/pwa.js',
  './games/water-sort/',
  './games/water-sort/index.html',
  './games/water-sort/style.css',
  './games/water-sort/js/animate.js',
  './games/water-sort/js/generator.js',
  './games/water-sort/js/levels.js',
  './games/water-sort/js/main.js',
  './games/water-sort/js/model.js',
  './games/water-sort/js/render.js',
  './games/water-sort/js/rng.js',
  './games/water-sort/js/solver.js',
  './games/sudoku/',
  './games/sudoku/index.html',
  './games/sudoku/style.css',
  './games/sudoku/js/generator.js',
  './games/sudoku/js/levels.js',
  './games/sudoku/js/main.js',
  './games/sudoku/js/model.js',
  './games/sudoku/js/render.js',
  './games/sudoku/js/rng.js',
  './games/sudoku/js/solver.js',
  './games/spelling-bee/',
  './games/spelling-bee/index.html',
  './games/spelling-bee/style.css',
  './games/spelling-bee/js/generator.js',
  './games/spelling-bee/js/levels.js',
  './games/spelling-bee/js/main.js',
  './games/spelling-bee/js/model.js',
  './games/spelling-bee/js/render.js',
  './games/spelling-bee/js/rng.js',
  './games/spelling-bee/js/wordlist.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }

      const networkResponse = await networkFetch;
      if (networkResponse) return networkResponse;

      if (request.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }

      return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    })
  );
});
