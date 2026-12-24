// Spark service worker: caches the app so it works offline.
// Bump CACHE when you change any file so phones pick up the new version.
const CACHE = 'spark-v18';
const FILES = [
    './',
    './index.html',
    './style.css',
    './questions.js',
    './scenes.js',
    './share-image.js',
    './script.js',
    './manifest.json',
    './art/sun.webp',
    './art/tree.webp',
    './art/moon.webp',
    './art/house.webp',
    './art/road.webp',
    './art/pines.webp',
    './art/planet.webp',
    './art/balloon.webp',
    './art/signpost.webp',
    './art/bench.webp',
    './art/bench-glow.webp',
    './art/cloud-1.webp',
    './art/cloud-2.webp',
    './art/star.webp',
    './art/paper.webp',
    './art/paper-fiber.webp',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

// Network first, fall back to cache, so updates show up when online.
// Only the app's own files and its fonts are cached. Visit counting and
// feedback go straight to the network and are never stored.
const CACHE_HOSTS = [self.location.host, 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;
    if (!CACHE_HOSTS.includes(new URL(e.request.url).host)) return;
    e.respondWith(
        fetch(e.request)
            .then((res) => {
                const copy = res.clone();
                caches.open(CACHE).then((c) => c.put(e.request, copy));
                return res;
            })
            .catch(() => caches.match(e.request))
    );
});
