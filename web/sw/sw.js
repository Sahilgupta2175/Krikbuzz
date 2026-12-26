// Krikbuzz service worker (B2, offline scorecard; B1, wicket alerts). Hand written, no dependency.
// `vite build` (see build.ts) replaces the two markers below with this deploy's files and a version,
// and emits the result as /sw.js. The page also keeps the last scorecard in localStorage (src/lib/offline-snapshot.ts).
// This file only makes the app itself open without a network: pages and static files from this origin.
// Requests to the API and the WebSocket go to another origin and are never touched here.
const VERSION = /*__VERSION__*/ 'dev';
const PRECACHE = /*__PRECACHE__*/ ['/'];
const CACHE = `krikbuzz-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('krikbuzz-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return; // not ours: the browser handles it
  event.respondWith(req.mode === 'navigate' ? page(req, event) : file(req));
});

// Pages: network first so a new deploy shows at once. With no network, or one that needs more than three seconds, the saved
// app shell (the SPA is one page): a phone with one bar of signal would otherwise wait a minute for what it already has.
async function page(req, event) {
  const cache = await caches.open(CACHE);
  const fresh = fromNetwork(req, cache);
  event.waitUntil(fresh.catch(() => undefined)); // it goes on after the saved page is shown, for the next visit
  const saved = new Promise((resolve) => setTimeout(resolve, 3000)).then(() => cache.match('/'));
  try {
    return (await Promise.race([fresh, saved])) ?? (await fresh);
  } catch {
    return (await cache.match('/')) ?? Response.error();
  }
}

async function fromNetwork(req, cache) {
  const res = await fetch(req);
  if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
    // a captive portal's login page is also a 200 text/html: keep the shell only if it is ours
    const copy = res.clone();
    if ((await copy.text()).includes('id="root"')) await cache.put('/', res.clone());
  }
  return res;
}

// Static files (hashed names, so safe to keep): the saved copy first, otherwise fetch and save
async function file(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') await cache.put(req, res.clone());
  return res;
}

// A wicket fell (B1). Every push shows a notification at once: Safari takes the permission away from a site that stays silent.
// It replaces the last one for that match, so they never pile up.
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, icon: '/icon-192.png', tag: url, renotify: true, data: url }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = event.notification.data;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((pages) => {
      const page = pages.find((p) => new URL(p.url).pathname === path);
      return page ? page.focus() : self.clients.openWindow(path);
    }),
  );
});
