/* =============================================================
   SIGED® App · reemplazo de google.script.* para los módulos
   Cada módulo de la plataforma funciona igual que en la web:
   sus llamadas google.script.run.xxx() pasan por la app, que
   decide si van al servidor o se resuelven sin conexión.
============================================================= */
(function (global) {
  "use strict";

  var MODULO = "";

  function runner(estado) {
    estado = estado || {};
    return new Proxy({}, {
      get: function (_, nombre) {
        if (nombre === "withSuccessHandler")
          return function (f) { return runner(Object.assign({}, estado, { ok: f })); };
        if (nombre === "withFailureHandler")
          return function (f) { return runner(Object.assign({}, estado, { mal: f })); };
        if (nombre === "withUserObject")
          return function (u) { return runner(Object.assign({}, estado, { usr: u, hayUsr: true })); };
        if (typeof nombre !== "string" || nombre === "then") return undefined;

        return function () {
          var args = arguments;
          SIGEDCore.llamar(MODULO, nombre, args).then(function (r) {
            if (typeof estado.ok === "function") {
              try { estado.ok(r.resultado, estado.usr); } catch (e) { console.error(e); }
            }
            if (r.offline && SIGEDCore.tipoFuncion(nombre) === "escritura") mostrarAvisoOffline();
          }, function (err) {
            var e = err instanceof Error ? err : new Error(String(err));
            if (typeof estado.mal === "function") {
              try { estado.mal(e, estado.usr); } catch (x) { console.error(x); }
            } else {
              console.error("[SIGED App]", nombre, e);
              mostrarAviso(e.message, true);
            }
          });
        };
      }
    });
  }

  /* ---------- aviso flotante dentro del módulo ---------- */
  var tAviso = null;
  function mostrarAviso(texto, esError) {
    try {
      var el = document.getElementById("sigedAppAviso");
      if (!el) {
        el = document.createElement("div");
        el.id = "sigedAppAviso";
        document.body.appendChild(el);
      }
      el.className = esError ? "err" : "";
      el.textContent = texto;
      el.style.display = "block";
      clearTimeout(tAviso);
      tAviso = setTimeout(function () { el.style.display = "none"; }, 5000);
    } catch (e) {}
  }
  function mostrarAvisoOffline() {
    mostrarAviso("Sin conexión: el cambio quedó guardado en este dispositivo y se enviará automáticamente.", false);
  }

  /* ---------- google.script.* ---------- */
  var s = SIGEDCore.sesion() || {};
  global.SIGED = global.SIGED || {};
  global.SIGED.TOKEN = s.token || "";
  global.SIGED.USUARIO = s.usuario || "";
  global.SIGED.ROL = s.rol || "";
  global.SIGED_TOKEN = s.token || "";
  global.SIGED_LT = { TOKEN: s.token || "" };
  global.SIGED_HR = undefined;

  global.google = global.google || {};
  global.google.script = {
    run: runner(),
    host: {
      close: function () { SIGEDCore.avisar("cerrarModulo"); },
      setHeight: function () {}, setWidth: function () {},
      editor: { focus: function () {} },
      origin: location.origin
    },
    url: {
      getLocation: function (cb) {
        var p = {};
        new URLSearchParams(location.search).forEach(function (v, k) { p[k] = v; });
        cb({ parameter: p, parameters: {}, hash: "" });
      }
    },
    history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} }
  };

  /* ---------- arranque del módulo ---------- */
  global.SIGEDApp = {
    modulo: function (id) { MODULO = id; },
    arrancar: function (fnInit) {
      var go = function () {
        try {
          if (fnInit && typeof global[fnInit] === "function") {
            if (fnInit === "initHojaRuta") return; // la hoja de ruta arranca sola
            global[fnInit](SIGEDCore.token());
          }
        } catch (e) { console.error(e); }
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(go, 0); });
      else setTimeout(go, 0);
    },
    aviso: mostrarAviso
  };

  /* ---------- estilos propios de la app dentro del módulo ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".inst-strip,.inst-footer{display:none!important}" +
    /* el título ya está en la barra de la app */
    ".siged-cab,body>header:has(>img+div>h1){display:none!important}" +
    "#sigedAppAviso{display:none;position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;" +
    "max-width:min(560px,calc(100vw - 24px));background:#15374b;color:#fff;padding:12px 16px;border-radius:10px;" +
    "font:600 14px/1.35 'Lato',Arial,sans-serif;box-shadow:0 10px 26px rgba(16,40,58,.3);border-left:5px solid #c8a24a}" +
    "#sigedAppAviso.err{background:#b3261e;border-left-color:#fff}";
  (document.head || document.documentElement).appendChild(css);
})(self);
