/* SIGED 7733 — limpieza de la versión anterior de la app.
   La app nueva está en /web/. Este archivo borra la copia vieja
   guardada en los equipos y lleva a la dirección nueva. */
self.addEventListener("install", function () { self.skipWaiting(); });

self.addEventListener("activate", function (ev) {
  ev.waitUntil((async function () {
    var ks = await caches.keys();
    await Promise.all(ks.filter(function (k) { return k.indexOf("siged-offline") === 0; })
      .map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
    var destino = new URL("web/", self.registration.scope).href;
    var cs = await self.clients.matchAll({ type: "window" });
    cs.forEach(function (c) {
      if (c.url.indexOf(destino) !== 0) c.navigate(destino);
    });
  })());
});
