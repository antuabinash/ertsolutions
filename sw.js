const CACHE_NAME = 'ert-odisha-v10'; // Curriculum Subjects & Chapters Update

const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './subjects.html',
  './chapters.html',
  './content.html',
  './viewer.html',
  './teacher-panel.html',
  './admin-panel.html',
  './contributors.html',
  './firebase-engine.js',
  './curriculum-data.js',
  './manifest.json',
  './logo.png',
  './bg-image.jpg'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS_TO_CACHE)));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(key => {
      if (key !== CACHE_NAME) return caches.delete(key);
    })))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  
  // Ignore Firebase database & auth requests so they never get trapped in the offline cache
  if (event.request.url.includes('firestore.googleapis.com') || 
      event.request.url.includes('identitytoolkit') || 
      event.request.url.includes('securetoken') ||
      event.request.url.includes('firebase')) {
    return; 
  }

  const isMyWebsiteFile = event.request.url.startsWith(self.location.origin);

  event.respondWith(
    fetch(event.request, isMyWebsiteFile ? { cache: 'no-cache' } : {})
      .then(networkResponse => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request, { ignoreSearch: true });
      })
  );
});
