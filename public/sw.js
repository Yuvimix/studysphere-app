const CACHE_NAME = 'studysphere-shell-v2';
const OFFLINE_ASSETS_CACHE = 'studysphere-assets-v2';
const SHELL = ['/', '/privacy', '/terms', '/manifest.json', '/icon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL).catch(() => {})));
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE_NAME, OFFLINE_ASSETS_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (msg.type === 'CACHE_ASSET' && typeof msg.url === 'string' && msg.url.startsWith('https://')) {
    event.waitUntil(
      caches.open(OFFLINE_ASSETS_CACHE).then(async (cache) => {
        try {
          const res = await fetch(msg.url, { mode: 'cors' });
          if (res.ok) await cache.put(msg.url, res);
        } catch {
          // Cross-origin servers without CORS headers cannot be cached silently
        }
      }),
    );
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Check explicit offline cache for external HTTPS assets first on failure
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(event.request).catch(() => caches.open(OFFLINE_ASSETS_CACHE).then((c) => c.match(event.request))),
    );
    return;
  }

  // Never cache Supabase auth/API requests
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match('/'))),
  );
});
