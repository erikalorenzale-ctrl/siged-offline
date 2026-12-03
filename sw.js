/* SIGED 7733 Offline — service worker
   Guarda la app en el dispositivo para que abra sin internet.
   Las llamadas a SIGED (POST a script.google.com) nunca se guardan. */

const VERSION = "siged-offline-v2";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./app.js",
  "./config.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", ev => {
  ev.waitUntil(
    caches.open(VERSION).then(c => c.addAll(ARCHIVOS))
  );
});

self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", ev => {
  if (ev.data === "actualizar") self.skipWaiting();
});

self.addEventListener("fetch", ev => {

  const req = ev.request;

  // Sólo archivos propios de la app (GET, mismo origen)
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // Primero lo guardado (abre al instante y sin internet);
  // en segundo plano se actualiza la copia.
  ev.respondWith(
    caches.open(VERSION).then(async cache => {

      const guardado = await cache.match(req, { ignoreSearch: true });

      const deRed = fetch(req)
        .then(r => {
          if (r && r.ok && r.type === "basic") cache.put(req, r.clone());
          return r;
        })
        .catch(() => null);

      if (guardado) return guardado;

      const r = await deRed;
      if (r) return r;

      // Sin internet y sin copia: se muestra la app
      return (await cache.match("./index.html")) || Response.error();
    })
  );
});
