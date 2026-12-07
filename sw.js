/* Service worker : garde l'appli en cache pour qu'elle s'ouvre sans réseau.
   - La page (index.html…) : on essaie le réseau d'abord, pour avoir la dernière version ;
     si le réseau ne répond pas en 3 s, on sert la copie en cache.
   - Firebase et la police (fichiers versionnés, qui ne changent jamais) : le cache d'abord.
   - Les échanges avec Firestore et la connexion Google ne passent pas par ici :
     Firebase gère lui-même le hors-ligne pour les données.
   Changer VERSION efface les anciens caches au prochain lancement. */
const VERSION = 'calis-v1';
const FB = 'https://www.gstatic.com/firebasejs/13.4.0/';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const LIBS = [FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    await Promise.all(LIBS.map(u => c.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

const isLib = url => url.startsWith('https://www.gstatic.com/firebasejs/') ||
  url.startsWith('https://fonts.googleapis.com/') || url.startsWith('https://fonts.gstatic.com/');

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  if (isLib(url)) { e.respondWith(cacheFirst(req)); return; }
  if (new URL(url).origin === location.origin) e.respondWith(networkFirst(req));
});

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(VERSION)).put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const c = await caches.open(VERSION);
  const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; });
  net.catch(() => {}); // évite un avertissement si le réseau échoue après qu'on a servi le cache
  const timeout = new Promise(r => setTimeout(r, 3000));
  try {
    const res = await Promise.race([net, timeout]);
    if (res) return res;
  } catch (err) {}
  const hit = await c.match(req, { ignoreSearch: true }) ||
    (req.mode === 'navigate' ? await c.match('./') : undefined);
  return hit || net;
}
