// Cache do app para abrir offline. Dados são sincronizados pelo store.js.
const V = 'ftai-v1';
const FILES = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/style.css', 'js/app.js', 'js/supa.js', 'js/store.js', 'js/domain.js', 'js/ui.js',
  'js/timer.js', 'js/games.js', 'js/views-train.js', 'js/views-main.js', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return; // nunca cacheia a API
  // rede primeiro para o app (atualiza sozinho); fontes direto do cache
  const net = () => fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; });
  e.respondWith(font ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
