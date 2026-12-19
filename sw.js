// Sube el número de CACHE cada vez que cambies la app.
// El prefijo es distinto al de la primera app, para que no se borren la caché entre sí.
const CACHE = 'rutinas-v42';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'cuenta.js', 'conexion.js', 'nube.js', 'tema.js', 'marca.js', 'movimiento.js', 'hojas.js', 'musculos.js', 'enfoque.js', 'cardio.js', 'videos.js', 'logros.js', 'historia.js', 'clientes.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks =>
  Promise.all(ks.filter(k => k.startsWith('rutinas-') && k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const fuente = u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('/@fontsource');   // letras de la app
  if (u.origin !== location.origin && !fuente) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => {
    if (fuente && r.ok) c.put(e.request, r.clone());
    return r;
  })));
});
