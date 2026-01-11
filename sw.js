const CACHE_NAME = 'curator-codex-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap',
  'https://esm.sh/react@^19.2.3',
  'https://esm.sh/react-dom@^19.2.3',
  'https://esm.sh/react-markdown@^10.1.0',
  'https://esm.sh/remark-gfm@^4.0.1',
  'https://esm.sh/@google/genai@^1.35.0'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Navigation requests: Network first, then cache (to ensure fresh app shell)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .catch(() => {
          return caches.match('/index.html') || caches.match('/');
        })
    );
    return;
  }

  // API requests (Gemini) should NOT be cached by SW generally, 
  // but if we want strictly offline behavior we just let them fail naturally 
  // or handle them in the UI.
  // For static assets: Stale-while-revalidate strategy
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        // Cache external assets (fonts, cdn) dynamically
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
             // We generally don't cache opaque responses from CDNs in the same bucket lightly 
             // without checks, but for this demo, we rely on the install pre-cache for main criticals.
        }
        return networkResponse;
      });
      return cachedResponse || fetchPromise;
    })
  );
});