// Guard: GAS V8 non ha 'self' — questo file non deve essere eseguito da GAS
if (typeof self === 'undefined') { /* noop in GAS */ } else {

const CACHE = 'turni-sounds-v10';
const OFFLINE_ASSETS = [
  '/turni-sounds-webapp/',
  '/turni-sounds-webapp/index.html',
  '/turni-sounds-webapp/styles.css',
  '/turni-sounds-webapp/app.js',
  '/turni-sounds-webapp/manifest.json',
  '/turni-sounds-webapp/icons/logo.svg',
  '/turni-sounds-webapp/icons/favicon-32.png',
  '/turni-sounds-webapp/icons/icon-192.png',
  '/turni-sounds-webapp/icons/icon-512.png',
  '/turni-sounds-webapp/icons/social-preview.png'
];

// Install: precache shell
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(OFFLINE_ASSETS))
  );
  self.skipWaiting();
});

// Activate: pulisci cache vecchie
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: pass-through per GAS API, cache-first per asset locali
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // GAS API e feed n8n → sempre network (dati live), no cache SW
  if (url.hostname.includes('script.google.com') || url.hostname.includes('googleusercontent.com') || url.hostname.includes('n8n.resetonline.eu')) {
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      });
    })
  );
});

} // end GAS guard
