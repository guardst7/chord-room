const RELEASE = 'CHORDROOM_RELEASE';
const CACHE_NAME = 'chordroom-shell-' + RELEASE;
const APP_FILES = [
  './index.html',
  ...['style.css', 'app.js', 'engine.js', 'worker.js', 'capture.js', 'fret-map.js', 'capo.js', 'circle-of-fifths.js', 'guitar-shapes.js'].map(file => `./${file}?v=${RELEASE}`),
  './icon.svg',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map(file => new Request(new URL(file, self.registration.scope), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('chordroom-shell-') && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL('./index.html', scope).pathname)) {
      try {
        const response = await fetch(request, {cache: 'reload'});
        if (response.ok) return response;
      } catch {
        // The complete installed release is available when the network is down.
      }
      return (await cache.match(new URL('./index.html', scope))) ?? Response.error();
    }
    return (await cache.match(request)) ?? fetch(request);
  })());
});
