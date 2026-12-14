/* ==========================================================
   Service Worker: Ibrahim Adnan Engineering Portfolio
   Provides offline capability, instant repeated load, and
   stale-while-revalidate asset caching for PWA performance.
   ========================================================= */

const CACHE_NAME = 'ibrahim-adnan-v42';
const MAX_CACHE_ITEMS = 50;
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/profile.png',
  '/mak-and-sons.png',
  '/iqra-academy.png',
  '/CodeWingz_Internship_Certificate.jpg',
  '/BigBrains-Certificate-BB-F6ADD430C125.jpg',
  '/InShot_20260903_195145647.jpg',
  '/Grow Online - Practical Digital Marketing.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Allow client to command immediate takeover via message protocol
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Automated cache eviction policy to prevent unbounded mobile storage growth
async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      await Promise.all(keys.slice(0, keys.length - maxItems).map((key) => cache.delete(key)));
    }
  } catch (e) {}
}

function isCacheableResponse(response) {
  if (!response) return false;
  if (response.type === 'opaque') return true;
  if (response.status !== 200) return false;
  const cacheControl = response.headers.get('cache-control') || '';
  return !cacheControl.includes('no-store');
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // HTML navigation: Network-first strategy with cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (isCacheableResponse(networkResponse)) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, clone);
              trimCache(CACHE_NAME, MAX_CACHE_ITEMS);
            });
          }
          return networkResponse;
        })
        .catch(() => caches.match(request).then((res) => res || caches.match('/index.html')))
    );
    return;
  }

  // Same-origin static assets: Stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (isCacheableResponse(networkResponse)) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, clone);
                trimCache(CACHE_NAME, MAX_CACHE_ITEMS);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // Third-party fonts, stylesheets and CDNs: Cache-first with stale-while-revalidate update (supports opaque responses)
  if (url.origin.includes('fonts.googleapis.com') ||
      url.origin.includes('fonts.gstatic.com') ||
      url.origin.includes('cdnjs.cloudflare.com') ||
      url.origin.includes('cdn.tailwindcss.com')) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (isCacheableResponse(networkResponse)) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, clone);
                trimCache(CACHE_NAME, MAX_CACHE_ITEMS);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
  }
});
