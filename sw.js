const V = 'cifra-v2';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'cifra.js', 'pdf.js', 'cloud.js', 'firebase-config.js',
  'manifest.webmanifest', 'vendor/jspdf.umd.min.js', 'vendor/Inconsolata-Regular.ttf', 'vendor/Inconsolata-Bold.ttf',
  'icons/logo.png', 'icons/favicon.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (sempre a versão nova quando online), cache como reserva offline.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
