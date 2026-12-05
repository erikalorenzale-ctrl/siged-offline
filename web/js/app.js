/* =============================================================
   SIGED® App · aplicación principal
============================================================= */
(function () {
  "use strict";

  var C = SIGEDCore;
  var MODULOS = self.SIGED_APP_MODULOS || [];
  var $ = function (id) { return document.getElementById(id); };
  var moduloActual = null;
  var instalar = null;

  /* ---------------- íconos ---------------- */
  var P = {
    asistencia: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    libro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M8 7h8M8 11h6"/>',
    ruta: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16"/>',
    notas: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    ficha: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2.5"/><path d="M5.5 16.5c.8-1.6 2-2.5 3.5-2.5s2.7.9 3.5 2.5M15 9h3M15 13h3"/>',
    entrevista: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
    matricula: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    previas: '<path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/>',
    registro: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    observacion: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    licencia: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/>',
    agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M7 14h4M7 18h7"/>',
    firma: '<path d="M3 21c3-1 4-4 6-4s1 3 4 3 3-2 5-2"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4z"/>',
    personal: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    nube: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><path d="m9 14 3-3 3 3M12 11v8"/>',
    "nube-off": '<path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3M1 1l22 22"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    volver: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    sync: '<path d="M21 2v6h-6M3 22v-6h6"/><path d="M21 13a9 9 0 0 1-15.36 6.36L3 16M3 11a9 9 0 0 1 15.36-6.36L21 8"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    descarga: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    ojo: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    ojoNo: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>'
  };
  function svg(n) {
    return '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || P.info) + "</svg>";
  }
  function pintarIconos(raiz) {
    (raiz || document).querySelectorAll("[data-ico]").forEach(function (el) { el.outerHTML = svg(el.getAttribute("data-ico")); });
  }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------- utilidades de interfaz ---------------- */
  var tToast = null;
  function toast(msg, tipo) {
    var t = $("toast");
    t.className = "toast " + (tipo || "");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(tToast);
    tToast = setTimeout(function () { t.hidden = true; }, 4200);
  }

  function modal(titulo, html, botones) {
    $("mdTitulo").textContent = titulo;
    $("mdCuerpo").innerHTML = html;
    var pie = $("mdPie");
    pie.innerHTML = "";
    (botones || []).forEach(function (b) {
      var el = document.createElement("button");
      el.className = "btn " + (b.clase || "btn-sec");
      el.textContent = b.texto;
      el.onclick = b.accion || cerrarModal;
      pie.appendChild(el);
    });
    $("modal").hidden = false;
  }
  function cerrarModal() { $("modal").hidden = true; }

  function mostrar(vista) {
    ["vLogin", "vInicio", "vModulo"].forEach(function (v) { $(v).hidden = v !== vista; });
    document.body.classList.toggle("en-modulo", vista === "vModulo");
    $("menuFlot").hidden = true;
  }

  function normRol(r) {
    return String(r || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\./g, "").trim();
  }

  /* ---------------- estado de conexión ---------------- */
  var enLinea = navigator.onLine;
  function pintarEstado() {
    ["estadoRed", "estadoRed2"].forEach(function (id) {
      var el = $(id);
      el.classList.toggle("off", !enLinea);
      el.querySelector("b").textContent = enLinea ? "En línea" : "Sin conexión";
      el.title = enLinea ? "Conectado al servidor" : "Sin conexión: los cambios se guardan en el equipo";
    });
    $("avisoOffline").hidden = enLinea;
  }
  function setEnLinea(v) {
    var antes = enLinea;
    enLinea = v;
    pintarEstado();
    if (v && !antes) sincronizar(true);
  }

  /* ---------------- cola ---------------- */
  function contarCola() {
    var s = C.sesion();
    if (!s) return Promise.resolve(0);
    return SIGEDDB.colaListar().then(function (l) {
      var mios = l.filter(function (x) { return x.usuario === s.usuario; });
      var n = mios.length;
      var num = $("numCola");
      num.textContent = n;
      num.hidden = !n;
      var porMod = {};
      mios.forEach(function (x) { porMod[x.modulo] = (porMod[x.modulo] || 0) + 1; });
      document.querySelectorAll(".card[data-mod]").forEach(function (c) {
        var p = c.querySelector(".pend");
        var k = porMod[c.getAttribute("data-mod")] || 0;
        if (k) {
          if (!p) { p = document.createElement("span"); p.className = "pend"; c.appendChild(p); }
          p.textContent = k + (k === 1 ? " pendiente" : " pendientes");
        } else if (p) p.remove();
      });
      return n;
    });
  }

  var nombreMod = function (id) {
    var m = MODULOS.find(function (x) { return x.id === id; });
    return m ? m.titulo : id;
  };

  function verCola() {
    var s = C.sesion();
    SIGEDDB.colaListar().then(function (l) {
      l = l.filter(function (x) { return x.usuario === s.usuario; });
      var html = l.length ? "" : '<div class="vacio">No hay cambios pendientes. Todo está enviado.</div>';
      l.forEach(function (x) {
        var f = new Date(x.ts).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        html += '<div class="cola-item' + (x.estado === "error" ? " error" : "") + '" data-id="' + esc(x.id) + '">' +
          "<b>" + esc(nombreMod(x.modulo)) + "</b>" +
          "<small>" + esc(x.fn) + " · cargado el " + esc(f) + "</small>" +
          (x.estado === "error" ? '<div class="err">No se pudo enviar: ' + esc(x.error) + "</div>" : "<small>Pendiente de envío</small>") +
          '<div class="acc">' +
          (x.estado === "error" ? '<button class="btn btn-sec btn-chico" data-acc="reintentar">Reintentar</button>' : "") +
          '<button class="btn btn-rojo btn-chico" data-acc="descartar">Descartar</button></div></div>';
      });
      modal("Cambios pendientes de envío", html, [
        { texto: "Cerrar" },
        { texto: "Enviar ahora", clase: "btn-prim", accion: function () { cerrarModal(); sincronizar(false); } }
      ]);
      $("mdCuerpo").onclick = function (ev) {
        var b = ev.target.closest("button[data-acc]");
        if (!b) return;
        var id = b.closest(".cola-item").getAttribute("data-id");
        var it = l.find(function (x) { return x.id === id; });
        if (!it) return;
        if (b.getAttribute("data-acc") === "descartar") {
          if (!confirm("¿Descartar este cambio? No se va a enviar al servidor y no se puede recuperar.")) return;
          SIGEDDB.colaBorrar(id).then(function () { contarCola(); verCola(); });
        } else {
          it.estado = "pendiente"; it.error = "";
          SIGEDDB.colaActualizar(it).then(function () { cerrarModal(); sincronizar(false); });
        }
      };
    });
  }

  var tSync = null;
  function sincronizar(silencioso) {
    if (!C.sesion()) return Promise.resolve();
    return C.sincronizar().then(function (r) {
      contarCola();
      if (r.sesion) { pedirReingreso(); return; }
      if (!silencioso || r.enviados || r.errores) {
        if (r.enviados && !r.errores) toast(r.enviados === 1 ? "Se envió 1 cambio pendiente." : "Se enviaron " + r.enviados + " cambios pendientes.", "ok");
        else if (r.errores) toast(r.errores + (r.errores === 1 ? " cambio no se pudo enviar." : " cambios no se pudieron enviar.") + " Revisalos en «Cambios pendientes».", "err");
        else if (!silencioso) toast(r.pendientes ? "Sin conexión: quedan " + r.pendientes + " cambios por enviar." : "Todo está sincronizado.", r.pendientes ? "" : "ok");
      }
    });
  }

  /* ---------------- menú de módulos ---------------- */
  function modulosPermitidos(s) {
    if (Array.isArray(s.modulos) && s.modulos.length) {
      return MODULOS.filter(function (m) { return s.modulos.indexOf(m.id) >= 0; });
    }
    var roles = [s.rol].concat(s.roles || []).map(normRol);
    var admin = roles.indexOf("administrador") >= 0;
    return MODULOS.filter(function (m) {
      return admin || m.roles.some(function (r) { return roles.indexOf(r) >= 0; });
    });
  }

  function pintarInicio() {
    var s = C.sesion();
    var rol = String(s.rol || "");
    $("cabUsuario").textContent = s.usuario + (rol ? " · " + rol.charAt(0).toUpperCase() + rol.slice(1) : "");
    var mods = modulosPermitidos(s);
    var grupos = {};
    var orden = [];
    mods.forEach(function (m) {
      if (!grupos[m.grupo]) { grupos[m.grupo] = []; orden.push(m.grupo); }
      grupos[m.grupo].push(m);
    });
    var html = "";
    if (!mods.length) html = '<div class="vacio">Tu usuario no tiene módulos habilitados en la app.</div>';
    orden.forEach(function (g) {
      html += '<div class="grupo"><h2>' + esc(g) + '</h2><div class="tarjetas">';
      grupos[g].forEach(function (m) {
        html += '<button class="card" data-mod="' + esc(m.id) + '">' +
          '<span class="ico">' + svg(m.icono) + "</span>" +
          "<span><b>" + esc(m.titulo) + "</b><small>" + esc(m.sub) + "</small></span></button>";
      });
      html += "</div></div>";
    });
    $("grupos").innerHTML = html;
    $("grupos").onclick = function (ev) {
      var c = ev.target.closest(".card[data-mod]");
      if (c) abrirModulo(c.getAttribute("data-mod"));
    };
    mostrar("vInicio");
    pintarEstado();
    contarCola();
  }

  function abrirModulo(id) {
    var m = MODULOS.find(function (x) { return x.id === id; });
    if (!m) return;
    moduloActual = m;
    $("modTitulo").textContent = m.titulo;
    $("modSub").textContent = m.sub;
    $("modFrame").src = "modulos/" + m.archivo + "?v=" + encodeURIComponent(self.SIGED_APP_CONFIG.VERSION);
    mostrar("vModulo");
    pintarEstado();
    try { history.pushState({ m: id }, "", "#" + id); } catch (e) {}
  }

  function volverInicio() {
    moduloActual = null;
    $("modFrame").src = "about:blank";
    pintarInicio();
    try { if (location.hash) history.replaceState(null, "", location.pathname); } catch (e) {}
  }

  window.addEventListener("popstate", function () {
    if (moduloActual) volverInicio();
  });

  /* ---------------- ingreso ---------------- */
  function pintarLogin(mensaje) {
    var s = C.sesion();
    var ultimo = null;
    try { ultimo = JSON.parse(localStorage.getItem("sigedApp.ultimo") || "null"); } catch (e) {}
    if (ultimo && ultimo.usuario && !$("lgUsuario").value) $("lgUsuario").value = ultimo.usuario;
    var off = $("lgOffline");
    if (ultimo && ultimo.token) {
      off.hidden = false;
      off.textContent = "Seguir sin conexión como " + ultimo.usuario;
    } else off.hidden = true;
    var av = $("loginAviso");
    if (mensaje) { av.textContent = mensaje; av.hidden = false; } else av.hidden = true;
    $("loginMsg").textContent = "";
    $("loginMsg").className = "msg";
    mostrar("vLogin");
    if (!s) setTimeout(function () { ($("lgUsuario").value ? $("lgClave") : $("lgUsuario")).focus(); }, 50);
  }

  function ingresar(ev) {
    ev.preventDefault();
    var u = $("lgUsuario").value.trim(), c = $("lgClave").value;
    var msg = $("loginMsg");
    if (!u || !c) { msg.className = "msg err"; msg.textContent = "Completá usuario y contraseña."; return; }
    if (!C.apiUrl()) { configurar(true); return; }
    var b = $("lgEntrar");
    b.disabled = true; b.textContent = "Ingresando…";
    msg.className = "msg"; msg.textContent = "";
    C.post({ accion: "login", usuario: u, clave: c }).then(function (r) {
      b.disabled = false; b.textContent = "Ingresar";
      if (!r || !r.ok) { msg.className = "msg err"; msg.textContent = (r && r.msg) || "No se pudo ingresar."; return; }
      if (r.forzarCambio) {
        msg.className = "msg err";
        msg.textContent = "Tenés que cambiar la contraseña. Ingresá primero a la plataforma web de SIGED, cambiala y después volvé a la app.";
        return;
      }
      var s = { token: r.token, usuario: r.usuario, rol: r.rol, roles: r.roles || [], modulos: r.modulos || [], ts: Date.now() };
      C.setSesion(s);
      try { localStorage.setItem("sigedApp.ultimo", JSON.stringify(s)); } catch (e) {}
      $("lgClave").value = "";
      setEnLinea(true);
      pintarInicio();
      sincronizar(true);
    }, function (e) {
      b.disabled = false; b.textContent = "Ingresar";
      msg.className = "msg err";
      msg.textContent = e && e.esRed
        ? "No hay conexión con el servidor. Para ingresar por primera vez necesitás internet."
        : (e && e.message) || "No se pudo ingresar.";
    });
  }

  function seguirSinConexion() {
    var u = null;
    try { u = JSON.parse(localStorage.getItem("sigedApp.ultimo") || "null"); } catch (e) {}
    if (!u) return;
    C.setSesion(u);
    pintarInicio();
    toast("Trabajando con los datos guardados en este equipo.");
  }

  var pidiendo = false;
  function pedirReingreso() {
    if (pidiendo) return;
    pidiendo = true;
    var s = C.sesion() || {};
    modal("Tu sesión venció",
      '<p style="margin-top:0">Por seguridad, la sesión dura unas horas. Ingresá tu contraseña para seguir y enviar los cambios pendientes. Lo que cargaste no se pierde.</p>' +
      "<label>Usuario</label><input id=\"rlUsuario\" value=\"" + esc(s.usuario || "") + "\" readonly>" +
      '<label for="rlClave">Contraseña</label><input id="rlClave" type="password" autocomplete="current-password">' +
      '<div id="rlMsg" class="msg"></div>',
      [{ texto: "Más tarde", accion: function () { pidiendo = false; cerrarModal(); } },
       { texto: "Ingresar", clase: "btn-prim", accion: reingresar }]);
    setTimeout(function () { var c = $("rlClave"); if (c) { c.focus(); c.onkeydown = function (e) { if (e.key === "Enter") reingresar(); }; } }, 50);
  }
  function reingresar() {
    var s = C.sesion() || {};
    var clave = $("rlClave").value;
    if (!clave) return;
    C.post({ accion: "login", usuario: s.usuario, clave: clave }).then(function (r) {
      if (!r || !r.ok) { $("rlMsg").className = "msg err"; $("rlMsg").textContent = (r && r.msg) || "No se pudo ingresar."; return; }
      var n = { token: r.token, usuario: r.usuario, rol: r.rol, roles: r.roles || [], modulos: r.modulos || [], ts: Date.now() };
      C.setSesion(n);
      try { localStorage.setItem("sigedApp.ultimo", JSON.stringify(n)); } catch (e) {}
      pidiendo = false;
      cerrarModal();
      toast("Sesión renovada.", "ok");
      if (moduloActual) abrirModulo(moduloActual.id); else pintarInicio();
      sincronizar(false);
    }, function () {
      $("rlMsg").className = "msg err"; $("rlMsg").textContent = "Sin conexión. Probá de nuevo cuando vuelva internet.";
    });
  }

  function cerrarSesion() {
    var s = C.sesion();
    SIGEDDB.colaListar().then(function (l) {
      var n = l.filter(function (x) { return s && x.usuario === s.usuario; }).length;
      if (n && !confirm("Tenés " + n + " cambios sin enviar. Quedan guardados en este equipo y se envían la próxima vez que ingreses. ¿Cerrar sesión igual?")) return;
      if (s && s.token && enLinea) C.post({ accion: "salir", token: s.token }).catch(function () {});
      C.setSesion(null);
      try {
        var u = JSON.parse(localStorage.getItem("sigedApp.ultimo") || "null");
        if (u) { delete u.token; localStorage.setItem("sigedApp.ultimo", JSON.stringify(u)); }
      } catch (e) {}
      moduloActual = null;
      $("modFrame").src = "about:blank";
      pintarLogin();
    });
  }

  /* ---------------- configuración ---------------- */
  function configurar(desdeLogin) {
    modal("Configuración",
      "<label for=\"cfUrl\">Dirección del servidor SIGED (URL /exec)</label>" +
      '<input id="cfUrl" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="' + esc(C.apiUrl()) + '">' +
      '<p style="color:var(--txt2);font-size:13px">La da quien administra SIGED. Se guarda en este equipo.</p>' +
      '<div id="cfMsg" class="msg"></div>' +
      '<p style="color:var(--txt2);font-size:12.5px;margin-bottom:0">Versión ' + esc(self.SIGED_APP_CONFIG.VERSION) + "</p>",
      [{ texto: "Cancelar" },
       { texto: "Probar conexión", accion: function () {
          C.setApiUrl($("cfUrl").value);
          $("cfMsg").className = "msg"; $("cfMsg").textContent = "Probando…";
          C.post({ accion: "ping" }).then(function (r) {
            $("cfMsg").className = "msg " + (r && r.ok ? "ok" : "err");
            $("cfMsg").textContent = r && r.ok ? "Conexión correcta con " + (r.sistema || "SIGED") + "." : (r && r.msg) || "El servidor no respondió como se esperaba.";
          }, function (e) { $("cfMsg").className = "msg err"; $("cfMsg").textContent = (e && e.message) || "No se pudo conectar."; });
        } },
       { texto: "Guardar", clase: "btn-prim", accion: function () { C.setApiUrl($("cfUrl").value); cerrarModal(); toast("Configuración guardada.", "ok"); } }]);
    if (desdeLogin) {
      $("cfMsg").className = "msg err";
      $("cfMsg").textContent = "Antes de ingresar, cargá la dirección del servidor.";
    }
  }

  /* ---------------- instalación ---------------- */
  var esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var instalada = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  function pintarInstalar() {
    var puede = !instalada && (instalar || esIOS);
    $("lgInstalar").hidden = !puede;
    $("mnInstalar").hidden = !puede;
    var visto = false;
    try { visto = localStorage.getItem("sigedApp.avisoInstalar") === "1"; } catch (e) {}
    $("avisoInstalar").hidden = !puede || visto;
  }
  function instalarApp() {
    try { localStorage.setItem("sigedApp.avisoInstalar", "1"); } catch (e) {}
    if (instalar) {
      instalar.prompt();
      instalar.userChoice.finally(function () { instalar = null; pintarInstalar(); });
      return;
    }
    modal("Instalar SIGED en este equipo",
      esIOS
        ? '<ol class="pasos"><li>Abrí esta página en <b>Safari</b>.</li><li>Tocá el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elegí <b>Agregar a pantalla de inicio</b> y después <b>Agregar</b>.</li></ol>'
        : '<ol class="pasos"><li>Abrí esta página en <b>Chrome</b> o <b>Edge</b>.</li><li>En la barra de direcciones tocá el ícono <b>Instalar</b> (o el menú ⋮ → <b>Instalar SIGED</b> / <b>Agregar a pantalla principal</b>).</li></ol>',
      [{ texto: "Entendido", clase: "btn-prim" }]);
    pintarInstalar();
  }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); instalar = e; pintarInstalar(); });
  window.addEventListener("appinstalled", function () { instalada = true; instalar = null; pintarInstalar(); toast("SIGED quedó instalado en este equipo.", "ok"); });

  /* ---------------- mensajes de los módulos ---------------- */
  window.addEventListener("message", function (ev) {
    var m = ev.data;
    if (!m || !m.sigedApp) return;
    if (m.tipo === "cola") contarCola();
    else if (m.tipo === "offline") setEnLinea(false);
    else if (m.tipo === "enlinea") setEnLinea(true);
    else if (m.tipo === "sesion") pedirReingreso();
    else if (m.tipo === "cerrarModulo") volverInicio();
  });

  /* ---------------- arranque ---------------- */
  function verificarSesion() {
    var s = C.sesion();
    if (!s || !navigator.onLine || !C.apiUrl()) return;
    C.post({ accion: "sesion", token: s.token }).then(function (r) {
      setEnLinea(true);
      if (r && r.ok) {
        if (Array.isArray(r.modulos)) {
          s.modulos = r.modulos; C.setSesion(s);
          if (!moduloActual) pintarInicio();
        }
        sincronizar(true);
      } else pedirReingreso();
    }, function (e) { if (e && e.esRed) setEnLinea(false); });
  }

  function iniciar() {
    // Enlace preconfigurado: index.html?api=URL_DEL_SERVIDOR
    try {
      var api = new URLSearchParams(location.search).get("api");
      if (api && /^https:\/\/script\.google\.com\//.test(api)) {
        C.setApiUrl(api);
        history.replaceState(null, "", location.pathname);
      }
    } catch (e) {}
    pintarIconos();
    $("lgOjo").innerHTML = svg("ojo");
    $("lgOjo").onclick = function () {
      var i = $("lgClave"), ver = i.type === "password";
      i.type = ver ? "text" : "password";
      this.innerHTML = svg(ver ? "ojoNo" : "ojo");
    };
    try {
      var t = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      $("hoy").textContent = t.charAt(0).toUpperCase() + t.slice(1);
    } catch (e) {}

    $("formLogin").addEventListener("submit", ingresar);
    $("lgOffline").onclick = seguirSinConexion;
    $("lgConfig").onclick = function () { configurar(false); };
    $("lgInstalar").onclick = instalarApp;
    $("btnInstalarInicio").onclick = instalarApp;
    $("btnVolver").onclick = volverInicio;
    $("btnCola").onclick = verCola;
    $("mdCerrar").onclick = function () { pidiendo = false; cerrarModal(); };
    $("btnMenu").onclick = function (e) { e.stopPropagation(); $("menuFlot").hidden = !$("menuFlot").hidden; };
    document.addEventListener("click", function (e) { if (!e.target.closest("#menuFlot")) $("menuFlot").hidden = true; });
    $("menuFlot").onclick = function (e) {
      var b = e.target.closest("button[data-acc]");
      if (!b) return;
      $("menuFlot").hidden = true;
      var a = b.getAttribute("data-acc");
      if (a === "sync") sincronizar(false);
      else if (a === "cola") verCola();
      else if (a === "config") configurar(false);
      else if (a === "instalar") instalarApp();
      else if (a === "salir") cerrarSesion();
    };

    window.addEventListener("online", function () { setEnLinea(true); verificarSesion(); });
    window.addEventListener("offline", function () { setEnLinea(false); });
    clearInterval(tSync);
    tSync = setInterval(function () { if (navigator.onLine) sincronizar(true); }, 120000);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function (e) { console.warn("SW", e); });
    }

    pintarInstalar();
    if (C.sesion()) {
      pintarInicio();
      var h = (location.hash || "").slice(1);
      if (h && MODULOS.some(function (m) { return m.id === h; })) abrirModulo(h);
      verificarSesion();
    } else {
      pintarLogin();
    }
  }

  iniciar();
})();
