const scope = self.registration.scope;
const cacheName = 'webapp:' + scope + ':manual';
const files = [
  './',
  './index.html',
  './offline.html',
  './style.css',
  './version.js',
  './versions.js',
  './locales.js',
  './config.js',
  './engine.js',
  './lite-ai.js',
  './vendor/gnubg-nn.js',
  './vendor/gnubg-weights.bin',
  './ai.js',
  './classics.js',
  './qr.js',
  './pvp.js',
  './app.js',
  './site.js',
  './download.js',
  './LICENSE',
  './manifest.webmanifest',
  './icons/app-180.png',
  './icons/app-192.png',
  './icons/app-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('webapp:' + scope + ':') && k !== cacheName).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(cacheName).then(cache =>
      cache.match(event.request).then(hit => hit || fetch(event.request))
    )
  );
});

async function parseRelease(res) {
  const txt = await res.text();
  const m = txt.match(/const RELEASE = 'v(\d+)';/);
  return m ? Number(m[1]) : null;
}

self.addEventListener('message', event => {
  if (event.data !== 'check-and-update') return;
  const port = event.ports && event.ports[0];
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      const cachedRes = await cache.match('./version.js');
      const localVer = cachedRes ? await parseRelease(cachedRes) : null;
      const netRes = await fetch('./version.js', { cache: 'no-store' });
      const remoteVer = await parseRelease(netRes);
      if (remoteVer && remoteVer !== localVer) {
        await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })));
      }
      if (port) port.postMessage(remoteVer);
    } catch {
      if (port) port.postMessage(null);
    }
  })());
});
