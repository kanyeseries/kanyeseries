const CACHE_PREFIX = 'kanye-series-';
const CACHE_VERSION = 'v9';
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const PAGE_CACHE = `${CACHE_PREFIX}pages-${CACHE_VERSION}`;
const IMAGE_CACHE = `${CACHE_PREFIX}images-${CACHE_VERSION}`;

const APP_SHELL = [
  './', './index.html', './products.html', './product.html', './cart.html',
  './wishlist.html', './profile.html', './orders.html', './checkout.html',
  './special-orders.html', './policy.html', './login.html', './signup.html',
  './forgot-password.html', './offline.html', './admin-login.html',
  './admin-index.html', './admin-products.html', './admin-add-product.html',
  './admin-edit-product.html', './admin-orders.html', './admin-order-details.html',
  './admin-special-orders.html', './admin-categories.html', './admin-sales.html',
  './admin-profile.html',
  './manifest.json', './js/pwa.js', './js/offline-store.js',
  './images/kanye-series-logo.svg', './images/kanye-series-favicon.svg',
  './images/kanye-series-icon-180.png', './images/kanye-series-icon-192.png',
  './images/kanye-series-icon-512.png'
];

const THIRD_PARTY_SHELL = [
  'https://cdn.tailwindcss.com',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/bootstrap-icons.min.css',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11',
  'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css',
  'https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js',
  'https://unpkg.com/aos@2.3.4/dist/aos.css',
  'https://unpkg.com/aos@2.3.4/dist/aos.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'
];

const FIREBASE_SDK_SHELL = [
  'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/12.16.0/firebase-database.js',
  'https://www.gstatic.com/firebasejs/12.16.0/firebase-analytics.js'
];

const PRIVATE_PATHS = [
  '/cart.html', '/checkout.html', '/orders.html', '/profile.html',
  '/wishlist.html', '/admin-'
];

const isPrivatePath = pathname => PRIVATE_PATHS.some(path => pathname.endsWith(path) || pathname.includes(path));
const isFirebaseSdkAsset = url =>
  url.hostname === 'www.gstatic.com' &&
  url.pathname.startsWith('/firebasejs/12.16.0/') &&
  url.pathname.endsWith('.js');
const isFirebaseRequest = url =>
  /firebaseio\.com|firebasedatabase\.app|firebaseapp\.com|firebasestorage\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|firebaseinstallations\.googleapis\.com/i.test(url.hostname + url.pathname) ||
  (url.hostname === 'www.gstatic.com' && url.pathname.includes('/firebasejs/'));
const isPaymentRequest = url => /pesapal|payment-gateway/i.test(url.hostname);
const isCdnAsset = (url, request) =>
  ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'unpkg.com',
    'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname) &&
  ['script', 'style', 'font'].includes(request.destination);

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.all(APP_SHELL.map(async path => {
        try {
          await cache.add(path);
        } catch (error) {
          console.warn(`[PWA] Could not precache ${path}:`, error);
        }
      }));

      await Promise.all(THIRD_PARTY_SHELL.map(url => cacheExternalAsset(cache, url, 'no-cors')));
      await Promise.all(FIREBASE_SDK_SHELL.map(url => cacheExternalAsset(cache, url, 'cors')));
    })()
  );
});

async function cacheExternalAsset(cache, url, mode) {
  try {
    const request = new Request(url, { mode, credentials: 'omit' });
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      await cache.put(request, response.clone());
    }
  } catch (error) {
    console.warn(`[PWA] Could not precache external asset ${url}:`, error);
  }
}

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith(CACHE_PREFIX) && ![STATIC_CACHE, PAGE_CACHE, IMAGE_CACHE].includes(key)).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok && !isPrivatePath(new URL(request.url).pathname)) {
      await (await caches.open(PAGE_CACHE)).put(request, response.clone());
    }
    return response;
  } catch (error) {
    const fallbackUrl = new URL(request.url);
    fallbackUrl.search = '';
    return caches.match(request).then(cached => cached || caches.match(fallbackUrl.href) || caches.match('./offline.html'));
  }
}

async function cacheFirstImage(request) {
  if (isSensitiveImageRequest(request)) {
    try {
      return await fetch(request);
    } catch (error) {
      return Response.error();
    }
  }

  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      const cache = await caches.open(IMAGE_CACHE);
      const keys = await cache.keys();
      if (keys.length >= 150) await cache.delete(keys[0]);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    return Response.error();
  }
}

function isSensitiveImageRequest(request) {
  if (!request.referrer) return true;
  try {
    const referrer = new URL(request.referrer);
    return referrer.origin !== self.location.origin || referrer.pathname.includes('/admin-');
  } catch (error) {
    return true;
  }
}

async function cacheFirstStaticAsset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') {
      await (await caches.open(STATIC_CACHE)).put(request, response.clone());
    }
    return response;
  } catch (error) {
    return Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (isFirebaseSdkAsset(url)) {
    event.respondWith(cacheFirstStaticAsset(request));
    return;
  }
  if (isFirebaseRequest(url) || isPaymentRequest(url)) return;
  if (request.destination === 'image' || /\.(?:png|jpe?g|gif|webp|avif|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirstImage(request));
    return;
  }
  if (url.origin !== self.location.origin) {
    if (isCdnAsset(url, request)) {
      event.respondWith(cacheFirstStaticAsset(request));
    }
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }
  if (/\.(?:css|js|woff2?|ttf|eot|svg)$/i.test(url.pathname)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (!response.ok) return response;
      return caches.open(STATIC_CACHE).then(cache => { cache.put(request, response.clone()); return response; });
    })));
  }
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
