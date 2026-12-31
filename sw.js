// Fait marcher l'appli sans réseau.
// Change ce numéro à chaque modification d'un fichier de l'appli : c'est ce qui
// déclenche la mise à jour sur le téléphone. (Inutile pour js/program.js.)
const VERSION = '6';
const APP = `fitlight-app-${VERSION}`;
const PHOTOS = 'fitlight-photos';
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/logic.js', 'js/program.js', 'js/db.js', 'js/photos.js', 'js/body-map.js', 'js/drawings.js'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('fitlight-app-') && k !== APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'cdn.jsdelivr.net') return e.respondWith(photo(e.request.url));
  if (url.origin !== location.origin) return;
  e.respondWith(app(e, url));
});

async function app(e, url) {
  const c = await caches.open(APP);
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const hit = await c.match(key, { ignoreSearch: true });
  if (url.pathname.endsWith('/js/program.js')) {
    // Le programme se met à jour tout seul : la nouvelle version sert à l'ouverture suivante.
    e.waitUntil(fetch(url.href, { cache: 'no-cache' }).then(r => r.ok && c.put(key, r)).catch(() => {}));
  }
  return hit || fetch(e.request);
}

async function photo(url) {
  const c = await caches.open(PHOTOS);
  const hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) await c.put(url, r.clone()).catch(() => {});
  return r;
}
