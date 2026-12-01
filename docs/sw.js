// Guard: GAS V8 non ha 'self' — questo file non deve essere eseguito da GAS
if (typeof self === 'undefined') { /* noop in GAS */ } else {

const CACHE = 'turni-sounds-v3';
const OFFLINE_ASSETS = [
  '/turni-sounds-webapp/',
  '/turni-sounds-webapp/index.html',
  '/turni-sounds-webapp/manifest.json',
  '/turni-sounds-webapp/icons/icon-192.png',
  '/turni-sounds-webapp/icons/icon-512.png'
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

// Fetch: network-first per le GAS API, cache-first per gli asset locali
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // GAS API → sempre network (dati live), no cache SW (usa localStorage del client)
  if (url.hostname.includes('script.google.com') || url.hostname.includes('googleusercontent.com')) {
    return; // lascia passare senza intercettare
  }

  // Asset locali → cache-first con fallback network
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
