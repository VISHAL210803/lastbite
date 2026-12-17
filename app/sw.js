const CACHE_NAME = 'lastbite-app-v2';
const CACHE_PREFIX = 'lastbite-app-';
const APP_SCOPE_URL = new URL('./', self.location.href);
const SITE_ROOT_URL = new URL('../', APP_SCOPE_URL.href);
const APP_SHELL_URL = new URL('app/index.html', SITE_ROOT_URL).href;

const PRECACHE_PATHS = [
  'app/',
  'app/index.html',
  'app/manifest.webmanifest',
  'app/icons/icon-192.png',
  'app/icons/icon-512.png',
  'app/icons/icon-maskable-512.png',
  'app/icons/apple-touch-icon.png',
  'css/fonts.css',
  'css/tokens.css',
  'css/app.css',
  'fonts/anton-latin-400-normal.woff2',
  'fonts/poppins-latin-400-normal.woff2',
  'fonts/poppins-latin-500-normal.woff2',
  'fonts/poppins-latin-600-normal.woff2',
  'fonts/poppins-latin-700-normal.woff2',
  'js/app/app.js',
  'js/app/store.js',
  'js/app/screens.js',
  'js/app/format.js',
  'js/listing-media.js',
  'vendor/qrcode.min.js',
  'data/businesses.json',
  'data/listings.json',
  'images/listings/assorted-bread-box.jpg',
  'images/listings/cream-cheese-buns.jpg',
  'images/listings/chicken-pesto-sandwich.jpg',
  'images/listings/slice-of-cake.jpg',
  'images/listings/nasi-lemak-ayam.jpg',
  'images/listings/mee-goreng.jpg',
  'images/listings/pastry-box.jpg',
  'images/listings/student-set-meal.jpg',
  'images/listings/nasi-campur.jpg',
  'images/listings/aglio-olio-pasta.jpg',
  'images/listings/assorted-kuih.jpg',
];

const PRECACHE_URLS = PRECACHE_PATHS.map((assetPath) => new URL(assetPath, SITE_ROOT_URL).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          const response = await fetch(url, { cache: 'reload' });
          if (!response.ok) {
            throw new Error(`Could not cache ${url}: HTTP ${response.status}`);
          }
          await cache.put(url, response);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        return await fetch(request);
      } catch (error) {
        if (
          request.mode === 'navigate' &&
          url.pathname.startsWith(APP_SCOPE_URL.pathname)
        ) {
          const appShell = await caches.match(APP_SHELL_URL);
          if (appShell) return appShell;
        }
        const cached = await caches.match(request);
        if (cached) return cached;
        throw error;
      }
    })(),
  );
});
