// Conserva l'app sul dispositivo, cosi' si apre anche senza rete.
// VERSIONE e' l'impronta dei file: dopo ogni modifica lancia "npm run versione", altrimenti chi ha l'app resta alla vecchia.
const VERSIONE = 'solemeteo-6efac7c550';
const NUMERO = '1.2.0';
const FILE = ['./', 'versione.js', 'stile.css', 'app.js', 'meteo.js', 'omino.js', 'globo.js', 'vista-tempio.js', 'sole.js', 'tempio.js',
  'lib/three.module.min.js', 'lib/three.core.min.js', 'lib/OrbitControls.js',
  'vendor/globe.gl.min.js', 'vendor/d3-array.min.js', 'vendor/d3-geo.min.js', 'vendor/topojson-client.min.js',
  'data/paesi.json', 'data/idrografia.json', 'data/etichette.json', 'img/fisica.jpg', 'img/rilievo.png', 'img/luna.jpg',
  'font/marcellus-400.woff2', 'font/figtree-400.woff2', 'font/figtree-600.woff2', 'manifest.webmanifest', 'icone/icona-192.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIONE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' }))))));

// le altre app dello stesso sito hanno le loro cache: si tolgono solo quelle vecchie di questa app
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('solemeteo-') && n !== VERSIONE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

// la versione nuova aspetta il tasto «Aggiorna»; la pagina chiede il numero e poi da' il via
self.addEventListener('message', e => {
  if (e.data === 'numero') e.ports[0]?.postMessage(NUMERO);
  if (e.data === 'aggiorna') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const chiave = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSIONE).then(c => c.match(chiave, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
