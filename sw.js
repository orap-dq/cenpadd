// =============================================================
//  sw.js — Service worker del CENPADD
//  Es el "ayudante de guardia": guarda una copia de la app en el
//  celular para que abra aunque no haya internet.
// =============================================================

// Cada vez que cambies cualquier archivo de la app, sube este número
// (v1 → v2 → v3...). Así los celulares saben que hay versión nueva.
const VERSION = 'cenpadd-v6';

// Archivos que se guardan en el celular
const ARCHIVOS = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './icono-192.png',
  './icono-512.png',
  './icono-maskable-512.png'
];

// 1) Instalación: se descarga y guarda la copia
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS))
  );
  self.skipWaiting(); // activar la versión nueva sin esperar
});

// 2) Activación: se borran las copias de versiones anteriores
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

// 3) Cada vez que la app pide un archivo:
//    se entrega AL INSTANTE la copia guardada en el teléfono (así abre aunque la señal
//    sea lenta o no haya) y, por detrás, se descarga la versión nueva para la próxima vez.
//    Solo si el archivo nunca se ha guardado se espera a internet.
self.addEventListener('fetch', (evento) => {
  // Solo archivos de la propia app. Las peticiones a CENPADD Central (POST a Google)
  // pasan directo, sin guardarse.
  if (evento.request.method !== 'GET') return;
  if (new URL(evento.request.url).origin !== self.location.origin) return;
  evento.respondWith(
    caches.open(VERSION).then(async (cache) => {
      // ignoreSearch: "index.html?algo" usa la misma copia
      const guardada = await cache.match(evento.request, { ignoreSearch: true }) ||
        (evento.request.mode === 'navigate' ? await cache.match('./index.html') : undefined);
      const deInternet = fetch(evento.request)
        .then((respuesta) => {
          if (respuesta && respuesta.ok) cache.put(evento.request, respuesta.clone());
          return respuesta;
        })
        .catch(() => undefined);
      if (guardada) {
        evento.waitUntil(deInternet);   // la actualización sigue aunque ya se entregó la copia
        return guardada;
      }
      return (await deInternet) || new Response('Sin conexión', { status: 503, statusText: 'Sin conexión' });
    })
  );
});
