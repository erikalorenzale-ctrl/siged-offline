/* =============================================================
   SIGED® App · almacenamiento local (IndexedDB)
   - cache:  respuestas del servidor para trabajar sin conexión
   - cola:   cambios hechos sin conexión, pendientes de envío
   Compartido por la app y por cada módulo (mismo origen).
============================================================= */
(function (global) {
  "use strict";

  var DB_NOMBRE = "siged-app";
  var DB_VERSION = 1;
  var _db = null;

  function abrir() {
    if (_db) return Promise.resolve(_db);
    return new Promise(function (ok, mal) {
      var req = indexedDB.open(DB_NOMBRE, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache", { keyPath: "clave" });
        if (!db.objectStoreNames.contains("cola")) {
          var c = db.createObjectStore("cola", { keyPath: "id" });
          c.createIndex("usuario", "usuario", { unique: false });
        }
      };
      req.onsuccess = function () { _db = req.result; ok(_db); };
      req.onerror = function () { mal(req.error); };
    });
  }

  function tx(store, modo, fn) {
    return abrir().then(function (db) {
      return new Promise(function (ok, mal) {
        var t = db.transaction(store, modo);
        var s = t.objectStore(store);
        var r = fn(s);
        t.oncomplete = function () { ok(r && "result" in r ? r.result : r); };
        t.onerror = function () { mal(t.error); };
        t.onabort = function () { mal(t.error); };
      });
    });
  }

  var SIGEDDB = {
    cacheGet: function (clave) {
      return tx("cache", "readonly", function (s) { return s.get(clave); });
    },
    cachePut: function (clave, valor) {
      return tx("cache", "readwrite", function (s) { return s.put({ clave: clave, valor: valor, ts: Date.now() }); });
    },
    colaAgregar: function (item) {
      return tx("cola", "readwrite", function (s) { return s.put(item); });
    },
    colaActualizar: function (item) {
      return tx("cola", "readwrite", function (s) { return s.put(item); });
    },
    colaBorrar: function (id) {
      return tx("cola", "readwrite", function (s) { return s.delete(id); });
    },
    colaListar: function () {
      return tx("cola", "readonly", function (s) { return s.getAll(); }).then(function (l) {
        return (l || []).sort(function (a, b) { return a.ts - b.ts; });
      });
    },
    cacheLimpiarUsuario: function (usuario) {
      var pref = String(usuario || "") + "|";
      return abrir().then(function (db) {
        return new Promise(function (ok) {
          var t = db.transaction("cache", "readwrite");
          var s = t.objectStore("cache");
          var cur = s.openCursor();
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c) return;
            if (String(c.key).indexOf(pref) === 0) c.delete();
            c.continue();
          };
          t.oncomplete = function () { ok(); };
        });
      });
    }
  };

  global.SIGEDDB = SIGEDDB;
})(self);
