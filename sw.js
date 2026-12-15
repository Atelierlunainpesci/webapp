// V3.2 service worker con aggiornamento sicuro.
// Bump cacheVersion on every published change. Strategy: network-first
// for navigations and first-party assets (HTML/JS/CSS/manifest), so a
// publish cannot leave an installed PWA with mixed old HTML + new JS
// (the likely cause of dead taps after the V3 publish). Cache is only
// an offline fallback; old caches are deleted on activate.
const cacheVersion = 'luna-v8-2026-12-15-v3-2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => event.waitUntil((async () => {
  if (self.registration.navigationPreload) {
    try { await self.registration.navigationPreload.enable(); } catch (e) { /* optional */ }
  }
  const cacheNames = await caches.keys();
  await Promise.all(
    cacheNames
      .filter(cacheName => cacheName !== cacheVersion)
      .map(cacheName => caches.delete(cacheName)),
  );
  await clients.claim();
})()));

const fetchWithTimeout = (request, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { cache: 'no-store', signal: controller.signal })
    .finally(() => clearTimeout(timer));
};

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Drive/fonts: network only

  const isNavigation = request.mode === 'navigate';
  event.respondWith((async () => {
    try {
      // Navigation preload response first when available.
      const preload = isNavigation ? await event.preloadResponse : null;
      const response = preload || await fetchWithTimeout(request, isNavigation ? 8000 : 10000);
      if (response && response.ok) {
        const cache = await caches.open(cacheVersion);
        // Store navigations without query so offline fallback matches.
        const cacheKey = isNavigation ? url.pathname : request;
        cache.put(cacheKey, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request, { ignoreSearch: true }) ||
        (isNavigation ? await caches.match('./index.html', { ignoreSearch: true }) : null);
      if (cached) return cached;
      throw error;
    }
  })());
});
