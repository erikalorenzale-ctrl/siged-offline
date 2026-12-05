/* =============================================================
   SIGED® App · Service Worker
   - La app y los módulos quedan guardados en el equipo
   - Fuentes e imágenes externas se guardan al usarse
   - Las llamadas al servidor (POST) nunca se guardan acá:
     de eso se encarga la app (cola de cambios).
============================================================= */
var VERSION = "1.2.0";
var CACHE_APP = "siged-app-" + VERSION;
var CACHE_EXT = "siged-ext-v1";
var ARCHIVOS = [
  "./",
  "./css/app.css",
  "./img/apple-touch-icon.png",
  "./img/escudo-256.png",
  "./img/escudo.png",
  "./img/favicon.png",
  "./img/icon-192.png",
  "./img/icon-512.png",
  "./img/icon-maskable-512.png",
  "./img/siged-logo.png",
  "./index.html",
  "./js/app.js",
  "./js/config.js",
  "./js/core.js",
  "./js/db.js",
  "./js/shim.js",
  "./manifest.webmanifest",
  "./modulos/agenda-director.html",
  "./modulos/agenda-vicedirector.html",
  "./modulos/asistencia-diaria.html",
  "./modulos/asistencia-docente.html",
  "./modulos/calificaciones.html",
  "./modulos/entrevista.html",
  "./modulos/ficha-estudiante.html",
  "./modulos/ficha-personal.html",
  "./modulos/ficha-tutoria.html",
  "./modulos/firma-libro-temas.html",
  "./modulos/hoja-ruta.html",
  "./modulos/libro-temas.html",
  "./modulos/licencias.html",
  "./modulos/matricula.html",
  "./modulos/observaciones.html",
  "./modulos/previas.html",
  "./modulos/registro-personal.html",
  "./modulos/registros.html"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_APP).then(function (c) { return c.addAll(ARCHIVOS); })
      .then(function () {
        // Escudo de la escuela: queda guardado para verse sin conexión
        return caches.open(CACHE_EXT).then(function (c) {
          return c.add(new Request("https://i.imgur.com/7tt92bX.png", { mode: "no-cors" })).catch(function () {});
        });
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("siged-app-") === 0 && k !== CACHE_APP; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function esExterno(url) {
  return /fonts\.googleapis\.com|fonts\.gstatic\.com|i\.imgur\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname);
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  // Archivos de la app: primero el equipo (rápido y sin conexión), se actualiza en segundo plano
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.open(CACHE_APP).then(function (c) {
        return c.match(req, { ignoreSearch: true }).then(function (r) {
          var red = fetch(req).then(function (resp) {
            if (resp && resp.ok) c.put(req, resp.clone());
            return resp;
          }).catch(function () { return r; });
          return r || red;
        });
      })
    );
    return;
  }

  // Fuentes, escudo y librerías externas: se guardan la primera vez que se usan
  if (esExterno(url)) {
    e.respondWith(
      caches.open(CACHE_EXT).then(function (c) {
        return c.match(req).then(function (r) {
          var red = fetch(req).then(function (resp) {
            if (resp && (resp.ok || resp.type === "opaque")) c.put(req, resp.clone());
            return resp;
          }).catch(function () { return r; });
          return r || red;
        });
      })
    );
  }
});
