/* =============================================================
   SIGED® App · núcleo compartido (app + módulos)
   - Sesión guardada en el equipo
   - Llamadas al servidor (AppGateway.gs)
   - Modo sin conexión: lecturas desde cache, cambios a la cola
   - Sincronización de la cola
============================================================= */
(function (global) {
  "use strict";

  var CFG = global.SIGED_APP_CONFIG || {};
  var LS_SESION = "sigedApp.sesion";
  var LS_API = "sigedApp.apiUrl";
  var TIMEOUT_MS = 45000;

  /* ---------- clasificación de funciones ---------- */
  // Necesitan conexión sí o sí (PDF, links, envío de mails, fotos)
  var RE_SOLO_ONLINE = /(pdf|exportar|generar|link|descargar|imprimir|mail|correo|foto|subirArchivo)/i;
  // Cambian datos: sin conexión se guardan en la cola
  var RE_ESCRITURA = /(guardar|actualizar|modificar|eliminar|borrar|crear|create|save|registrar|editar|insert|update|delete|marcar|subir|alta|baja|enviar|firmar|cerrar|confirmar|promocion|procesar|sincronizar|set[A-Z]|agregar|quitar)/i;

  function tipoFuncion(fn) {
    fn = String(fn || "");
    if (RE_SOLO_ONLINE.test(fn)) return "online";
    if (RE_ESCRITURA.test(fn)) return "escritura";
    return "lectura";
  }

  /* ---------- utilidades ---------- */
  function apiUrl() {
    var u = "";
    try { u = localStorage.getItem(LS_API) || ""; } catch (e) {}
    return String(u || CFG.API_URL || "").trim();
  }
  function setApiUrl(u) {
    try { localStorage.setItem(LS_API, String(u || "").trim()); } catch (e) {}
  }

  function sesion() {
    try { return JSON.parse(localStorage.getItem(LS_SESION) || "null"); } catch (e) { return null; }
  }
  function setSesion(s) {
    try {
      if (s) localStorage.setItem(LS_SESION, JSON.stringify(s));
      else localStorage.removeItem(LS_SESION);
    } catch (e) {}
  }
  function token() { var s = sesion(); return (s && s.token) || ""; }

  // Copia profunda apta para JSON (formularios -> objeto simple)
  function limpiarArgs(args) {
    return JSON.parse(JSON.stringify(Array.prototype.map.call(args || [], function (a) {
      if (typeof HTMLFormElement !== "undefined" && a instanceof HTMLFormElement) {
        var o = {};
        Array.prototype.forEach.call(a.elements, function (el) {
          if (!el.name || el.disabled) return;
          if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
          if (el.type === "file") return;
          if (o[el.name] !== undefined) {
            if (!Array.isArray(o[el.name])) o[el.name] = [o[el.name]];
            o[el.name].push(el.value);
          } else o[el.name] = el.value;
        });
        return o;
      }
      return a === undefined ? null : a;
    })));
  }

  // Reemplaza el token viejo por el actual dentro de los argumentos
  function cambiarToken(valor, viejo, nuevo) {
    if (!viejo || viejo === nuevo) return valor;
    if (typeof valor === "string") return valor === viejo ? nuevo : valor;
    if (Array.isArray(valor)) return valor.map(function (v) { return cambiarToken(v, viejo, nuevo); });
    if (valor && typeof valor === "object") {
      var o = {};
      Object.keys(valor).forEach(function (k) { o[k] = cambiarToken(valor[k], viejo, nuevo); });
      return o;
    }
    return valor;
  }

  // Clave estable para guardar respuestas (sin el token)
  function estable(v, tk) {
    if (typeof v === "string") return JSON.stringify(tk && v === tk ? "" : v);
    if (Array.isArray(v)) return "[" + v.map(function (x) { return estable(x, tk); }).join(",") + "]";
    if (v && typeof v === "object") {
      return "{" + Object.keys(v).sort().filter(function (k) { return k !== "token"; })
        .map(function (k) { return JSON.stringify(k) + ":" + estable(v[k], tk); }).join(",") + "}";
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  function claveCache(modulo, fn, args) {
    var s = sesion() || {};
    return (s.usuario || "anon") + "|" + modulo + "|" + fn + "|" + estable(args, s.token);
  }
  function claveUltimo(modulo, fn) {
    var s = sesion() || {};
    return (s.usuario || "anon") + "|" + modulo + "|" + fn + "|*";
  }

  function uid() {
    try { return crypto.randomUUID(); } catch (e) { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
  }

  /* ---------- red ---------- */
  function ErrorRed(msg) { var e = new Error(msg || "Sin conexión"); e.esRed = true; return e; }

  function post(cuerpo) {
    var url = apiUrl();
    if (!url) return Promise.reject(new Error("Falta configurar la dirección del servidor (Configuración)."));
    if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.reject(ErrorRed());

    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);

    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(cuerpo),
      redirect: "follow",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw ErrorRed("El servidor respondió " + r.status);
      return r.text();
    }, function () {
      clearTimeout(t);
      throw ErrorRed();
    }).then(function (txt) {
      try { return JSON.parse(txt); }
      catch (e) { throw new Error("Respuesta inválida del servidor. Revisá que la implementación permita el acceso a «Cualquier usuario»."); }
    });
  }

  /* ---------- avisos a la app ---------- */
  function avisar(tipo, datos) {
    try {
      var m = { sigedApp: true, tipo: tipo, datos: datos || null };
      if (global.top && global.top !== global) global.top.postMessage(m, "*");
      if (global.dispatchEvent && typeof CustomEvent !== "undefined")
        global.dispatchEvent(new CustomEvent("siged-app", { detail: m }));
    } catch (e) {}
  }

  /* ---------- llamada principal ---------- */
  function respuestaPendiente(fn) {
    var msg = "Guardado en este dispositivo. Se enviará automáticamente cuando haya conexión.";
    return {
      ok: true, success: true, offline: true, pendiente: true,
      msg: msg, message: msg, mensaje: msg,
      data: { claseNro: "(pendiente)", pendiente: true },
      resumen: {}, action: "pendiente", rowNumber: null
    };
  }

  function llamar(modulo, fn, argsCrudos) {
    var args = limpiarArgs(argsCrudos);
    var tipo = tipoFuncion(fn);
    var s = sesion();

    if (!s || !s.token) return Promise.reject(new Error("Sesión no iniciada. Volvé a ingresar."));

    var enLinea = function () {
      return post({ accion: "llamar", token: s.token, modulo: modulo, fn: fn, args: args })
        .then(function (r) {
          if (r && r.ok) {
            if (tipo === "lectura") {
              SIGEDDB.cachePut(claveCache(modulo, fn, args), r.resultado).catch(function () {});
              SIGEDDB.cachePut(claveUltimo(modulo, fn), r.resultado).catch(function () {});
            }
            avisar("enlinea");
            return { resultado: r.resultado, offline: false };
          }
          if (r && r.codigo === "SESION") { avisar("sesion"); }
          var e = new Error((r && r.msg) || "Error del servidor");
          e.codigo = r && r.codigo;
          throw e;
        });
    };

    var sinConexion = function () {
      avisar("offline");
      if (tipo === "online") {
        return Promise.reject(new Error("Esta acción necesita conexión a internet."));
      }
      if (tipo === "escritura") {
        var item = {
          id: uid(), ts: Date.now(), usuario: s.usuario, token: s.token,
          modulo: modulo, fn: fn, args: args, estado: "pendiente", error: ""
        };
        return SIGEDDB.colaAgregar(item).then(function () {
          avisar("cola");
          return { resultado: respuestaPendiente(fn), offline: true };
        });
      }
      return SIGEDDB.cacheGet(claveCache(modulo, fn, args)).then(function (c) {
        if (c) return { resultado: c.valor, offline: true };
        return SIGEDDB.cacheGet(claveUltimo(modulo, fn)).then(function (u) {
          if (u) return { resultado: u.valor, offline: true };
          throw new Error("Sin conexión: estos datos todavía no se descargaron en este dispositivo. Abrí esta pantalla una vez con conexión.");
        });
      });
    };

    return enLinea().catch(function (e) {
      // Sin red o con la sesión vencida: se trabaja con lo guardado y los
      // cambios quedan en la cola hasta volver a ingresar.
      if (e && (e.esRed || e.codigo === "SESION")) return sinConexion();
      throw e;
    });
  }

  /* ---------- sincronización de la cola ---------- */
  var sincronizando = false;

  function sincronizar() {
    if (sincronizando) return Promise.resolve({ enviados: 0, errores: 0, pendientes: 0 });
    var s = sesion();
    if (!s || !s.token || !apiUrl()) return Promise.resolve({ enviados: 0, errores: 0, pendientes: 0 });
    sincronizando = true;
    var res = { enviados: 0, errores: 0, pendientes: 0, sesion: false };

    return SIGEDDB.colaListar().then(function (lista) {
      lista = lista.filter(function (x) { return x.usuario === s.usuario && x.estado === "pendiente"; });
      var i = 0;
      function sig() {
        if (i >= lista.length) return Promise.resolve();
        var it = lista[i++];
        var args = cambiarToken(it.args, it.token, s.token);
        return post({ accion: "llamar", token: s.token, modulo: it.modulo, fn: it.fn, args: args })
          .then(function (r) {
            if (r && r.ok) {
              var rr = r.resultado;
              if (rr && typeof rr === "object" && (rr.ok === false || rr.success === false)) {
                it.estado = "error";
                it.error = rr.msg || rr.message || rr.error || "El servidor rechazó el cambio.";
                res.errores++;
                return SIGEDDB.colaActualizar(it).then(sig);
              }
              res.enviados++;
              return SIGEDDB.colaBorrar(it.id).then(sig);
            }
            if (r && r.codigo === "SESION") { res.sesion = true; throw ErrorRed("sesion"); }
            it.estado = "error";
            it.error = (r && r.msg) || "Error del servidor";
            res.errores++;
            return SIGEDDB.colaActualizar(it).then(sig);
          });
      }
      return sig();
    }).catch(function () { /* corte de red o sesión: se reintenta después */ })
      .then(function () { return SIGEDDB.colaListar(); })
      .then(function (l) {
        res.pendientes = l.filter(function (x) { return x.usuario === s.usuario && x.estado === "pendiente"; }).length;
        sincronizando = false;
        if (res.sesion) avisar("sesion");
        avisar("cola");
        return res;
      }, function () { sincronizando = false; return res; });
  }

  global.SIGEDCore = {
    apiUrl: apiUrl, setApiUrl: setApiUrl,
    sesion: sesion, setSesion: setSesion, token: token,
    post: post, llamar: llamar, sincronizar: sincronizar,
    tipoFuncion: tipoFuncion, avisar: avisar
  };
})(self);
