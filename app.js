/* ================================================================
   SIGED 7733 Offline
   Asistencia y Libro de Temas sin conexión.
   Lo cargado queda en el dispositivo y se envía a SIGED
   cuando hay internet.
================================================================ */
(function(){
"use strict";

/* ----------------------------------------------------------------
   ALMACENAMIENTO LOCAL
---------------------------------------------------------------- */

const K = {
  cfg:      "sigedoff.cfg",
  sesion:   "sigedoff.sesion",
  datos:    "sigedoff.datos",
  cola:     "sigedoff.cola",
  borrador: "sigedoff.borrador."
};

function leer(k, def){
  try{
    const v = localStorage.getItem(k);
    return v == null ? def : JSON.parse(v);
  }catch(e){
    return def;
  }
}

function guardar(k, v){
  try{
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  }catch(e){
    toast("No hay espacio para guardar en este dispositivo.", "err");
    return false;
  }
}

function borrar(k){
  try{ localStorage.removeItem(k); }catch(e){}
}

const sesion = () => leer(K.sesion, null);
const datos  = () => {
  const d = leer(K.datos, null);
  const s = sesion();
  return (d && s && d.usuario === s.usuario) ? d : null;
};
const cola   = () => leer(K.cola, []);

function apiUrl(){
  const c = leer(K.cfg, {});
  return String(c.apiUrl || (window.SIGED_OFFLINE_CONFIG || {}).apiUrl || "").trim();
}

/* ----------------------------------------------------------------
   UTILIDADES
---------------------------------------------------------------- */

const $ = id => document.getElementById(id);

function esc(v){
  return String(v == null ? "" : v)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function hoyISO(){
  const d = new Date();
  return d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0");
}

function horaActual(){
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function fechaAR(iso){
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[3] + "/" + m[2] + "/" + m[1] : String(iso || "");
}

function fechaHoraAR(iso){
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("es-AR") + " " +
    d.toLocaleTimeString("es-AR", { hour:"2-digit", minute:"2-digit" });
}

function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function unicos(lista){
  return [...new Set(lista)];
}

function ordenar(lista){
  return lista.sort((a, b) => a.localeCompare(b, "es", { numeric:true }));
}

let toastT = null;

function toast(msg, tipo){
  const el = $("toast");
  el.className = tipo || "";
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.style.display = "none"; }, tipo === "err" ? 6000 : 3500);
}

function cargando(on, txt){
  $("cargandoTxt").textContent = txt || "Cargando…";
  $("cargando").style.display = on ? "flex" : "none";
}

const enLinea = () => navigator.onLine !== false;

/* ----------------------------------------------------------------
   CONEXIÓN CON SIGED
   POST de texto plano: Apps Script lo acepta sin
   "preflight" CORS y responde JSON.
---------------------------------------------------------------- */

async function llamar(accion, payload, segundos){

  const url = apiUrl();
  if (!url) throw new Error("Falta configurar la dirección de SIGED.");

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), (segundos || 45) * 1000);

  let resp;

  try{
    resp = await fetch(url, {
      method:   "POST",
      body:     JSON.stringify(Object.assign({ accion }, payload || {})),
      redirect: "follow",
      signal:   ctrl.signal
    });
  }catch(e){
    const err = new Error(
      e.name === "AbortError"
        ? "SIGED tardó demasiado en responder."
        : "Sin conexión con SIGED."
    );
    err.red = true;
    throw err;
  }finally{
    clearTimeout(t);
  }

  let json;

  try{
    json = await resp.json();
  }catch(e){
    const err = new Error(
      "SIGED no respondió como se esperaba. Revisá que la dirección termine en /exec " +
      "y que el archivo ApiOffline.gs esté publicado en una versión nueva."
    );
    err.red = true;
    throw err;
  }

  if (json && !json.ok && /sesi[oó]n (expirada|inv[aá]lida)/i.test(json.msg || "")){
    const s = sesion();
    if (s){ s.token = ""; guardar(K.sesion, s); }
    const err = new Error("La sesión venció. Ingresá de nuevo para enviar.");
    err.sesion = true;
    throw err;
  }

  return json;
}

/* ----------------------------------------------------------------
   DATOS DE CURSOS
---------------------------------------------------------------- */

async function actualizarDatos(silencioso){

  const s = sesion();
  if (!s || !s.token){
    if (!silencioso) irA("login", "Ingresá para descargar tus cursos.");
    return false;
  }

  if (!enLinea()){
    if (!silencioso) toast("Necesitás internet para actualizar los cursos.", "err");
    return false;
  }

  if (!silencioso) cargando(true, "Descargando cursos y estudiantes…");

  try{

    const r = await llamar("datos", { token:s.token }, 90);

    if (!r.ok) throw new Error(r.msg || "No se pudieron descargar los datos.");

    guardar(K.datos, Object.assign({ usuario:s.usuario }, r.data));

    if (!silencioso){
      const n = Object.keys(r.data.estudiantes || {}).length;
      toast("Listo: " + n + " curso(s) disponibles sin conexión.", "ok");
    }

    return true;

  }catch(e){

    if (e.sesion){ irA("login", e.message); return false; }
    if (!silencioso) toast(e.message, "err");
    return false;

  }finally{

    if (!silencioso) cargando(false);
    render();

  }
}

/* ----------------------------------------------------------------
   COLA DE ENVÍO
---------------------------------------------------------------- */

function guardarEnCola(tipo, clave, datosItem, idEditar){

  const s = sesion();
  const lista = cola();
  const ahora = new Date().toISOString();

  // Se reemplaza el mismo registro todavía no enviado
  let item = idEditar
    ? lista.find(x => x.id === idEditar)
    : lista.find(x => x.tipo === tipo && x.clave === clave && x.usuario === s.usuario && x.estado !== "enviado");

  if (item){
    item.clave = clave;
    item.datos = datosItem;
    item.estado = "pendiente";
    item.msg = "";
    item.actualizado = ahora;
  }else{
    item = {
      id: uid(), tipo, clave, usuario:s.usuario,
      datos: datosItem, estado:"pendiente", msg:"",
      creado: ahora, actualizado: ahora
    };
    lista.push(item);
  }

  if (!guardar(K.cola, lista)) return null;

  actualizarIndicadores();
  return item;
}

function contarCola(){
  const s = sesion();
  const mios = cola().filter(x => s && x.usuario === s.usuario);
  return {
    pendientes: mios.filter(x => x.estado === "pendiente").length,
    errores:    mios.filter(x => x.estado === "error").length,
    enviados:   mios.filter(x => x.estado === "enviado").length,
    otros:      cola().filter(x => !s || x.usuario !== s.usuario).filter(x => x.estado !== "enviado").length
  };
}

function limpiarEnviadosViejos(){
  const limite = Date.now() - 30 * 24 * 3600 * 1000;
  const lista = cola().filter(x =>
    x.estado !== "enviado" || new Date(x.enviado || x.actualizado).getTime() > limite
  );
  guardar(K.cola, lista);
}

let SINCRONIZANDO = false;

async function sincronizar(opciones){

  opciones = opciones || {};

  if (SINCRONIZANDO) return;

  const s = sesion();
  if (!s) return;

  const lista = cola();
  const aEnviar = lista.filter(x =>
    x.usuario === s.usuario &&
    (x.estado === "pendiente" || (opciones.conErrores && x.estado === "error"))
  );

  if (!aEnviar.length){
    if (!opciones.silencioso) toast("No hay nada pendiente de envío.");
    return;
  }

  if (!enLinea()){
    if (!opciones.silencioso) toast("Sin internet. Se enviará automáticamente al conectarse.", "err");
    return;
  }

  if (!s.token){
    if (!opciones.silencioso) irA("login", "Para enviar lo cargado, ingresá de nuevo.");
    return;
  }

  SINCRONIZANDO = true;
  actualizarIndicadores();
  if (!opciones.silencioso) cargando(true, "Enviando a SIGED… (0/" + aEnviar.length + ")");

  let ok = 0, errores = 0, cortado = "";

  try{

    for (let i = 0; i < aEnviar.length; i += 10){

      const lote = aEnviar.slice(i, i + 10);

      const r = await llamar("sync", {
        token: s.token,
        items: lote.map(x => ({ id:x.id, tipo:x.tipo, datos:x.datos }))
      }, 300);

      if (!r.ok) throw new Error(r.msg || "SIGED no pudo recibir los datos.");

      const actual = cola();

      (r.resultados || []).forEach(res => {
        const it = actual.find(x => x.id === res.id);
        if (!it) return;
        if (res.estado === "ok" || res.estado === "duplicado"){
          it.estado = "enviado";
          it.enviado = new Date().toISOString();
          it.msg = res.estado === "duplicado"
            ? "Ya estaba registrado en SIGED."
            : (res.claseNro ? "Registrado como clase N° " + res.claseNro + "." : (res.msg || "Enviado."));
          ok++;
        }else{
          it.estado = "error";
          it.msg = res.msg || "No se pudo guardar.";
          errores++;
        }
      });

      guardar(K.cola, actual);

      if (!opciones.silencioso){
        $("cargandoTxt").textContent =
          "Enviando a SIGED… (" + Math.min(i + 10, aEnviar.length) + "/" + aEnviar.length + ")";
      }
    }

  }catch(e){

    cortado = e.message;
    if (e.sesion && !opciones.silencioso) irA("login", e.message);

  }finally{

    SINCRONIZANDO = false;
    cargando(false);
    limpiarEnviadosViejos();
    actualizarIndicadores();

    if (!opciones.silencioso || ok || errores){
      let msg = [];
      if (ok) msg.push("✔ Enviados: " + ok);
      if (errores) msg.push("⚠ Con error: " + errores + " (ver Pendientes)");
      if (cortado) msg.push(cortado + "\nLo que falta queda guardado y se reintenta luego.");
      if (msg.length) toast(msg.join("\n"), errores || cortado ? "err" : "ok");
    }

    render();
  }
}

/* ----------------------------------------------------------------
   NAVEGACIÓN (#/pantalla) — el botón atrás del celular funciona
---------------------------------------------------------------- */

let MENSAJE_LOGIN = "";

function irA(ruta, mensaje){
  if (ruta === "login") MENSAJE_LOGIN = mensaje || "";
  if (location.hash === "#/" + ruta) render();
  else location.hash = "#/" + ruta;
}

function rutaActual(){
  return (location.hash || "#/inicio").replace(/^#\//, "") || "inicio";
}

window.addEventListener("hashchange", render);

$("btnAtras").onclick = () => {
  if (history.length > 1) history.back();
  else irA("inicio");
};

function encabezado(titulo, conAtras){
  $("titulo").textContent = titulo;
  $("btnAtras").classList.toggle("ver", !!conAtras);
}

function pie(html){
  $("pieDentro").innerHTML = html || "";
  $("pie").classList.toggle("ver", !!html);
}

function render(){

  const ruta = rutaActual();
  const s = sesion();

  if (!apiUrl() && ruta !== "config") return vistaConfig();
  if (ruta === "config") return vistaConfig();

  if (!s || !s.usuario) return vistaLogin();
  if (ruta === "login") return vistaLogin();

  if (ruta === "asistencia") return vistaAsistencia(null);
  if (ruta === "libro") return vistaLibro(null);
  if (ruta === "pendientes") return vistaPendientes();

  if (ruta.indexOf("editar/") === 0){
    const it = cola().find(x => x.id === ruta.slice(7));
    if (it && it.tipo === "asistencia") return vistaAsistencia(it);
    if (it && it.tipo === "libroTemas") return vistaLibro(it);
  }

  return vistaInicio();
}

/* ----------------------------------------------------------------
   PANTALLA: CONFIGURACIÓN
---------------------------------------------------------------- */

function vistaConfig(){

  encabezado("Configuración", !!apiUrl());
  pie("");

  $("app").innerHTML = `
    <div class="card">
      <img class="logo" src="icons/icon-192.png" alt="">
      <h2 class="centro">Conectar con SIGED</h2>
      <p class="muted centro" style="margin-bottom:14px">
        Pegá la dirección de SIGED (la que termina en <b>/exec</b>).
        Se hace una sola vez en cada dispositivo.
      </p>
      <div class="campo">
        <label for="cfgUrl">Dirección de SIGED</label>
        <input id="cfgUrl" type="url" inputmode="url" autocomplete="off"
          placeholder="https://script.google.com/macros/s/…/exec" value="${esc(apiUrl())}">
      </div>
      <button class="btn btn-pri btn-ancho" id="cfgProbar" type="button">Probar y guardar</button>
      <p class="muted chico" style="margin-top:12px">
        Si no la tenés, pedila a quien administra SIGED.
      </p>
    </div>`;

  $("cfgProbar").onclick = async () => {

    const url = $("cfgUrl").value.trim();

    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec\/?$/.test(url)){
      toast("La dirección debe empezar con https://script.google.com/ y terminar en /exec", "err");
      return;
    }

    const anterior = leer(K.cfg, {});
    guardar(K.cfg, Object.assign({}, anterior, { apiUrl:url }));

    if (!enLinea()){
      toast("Guardada. No se pudo probar porque no hay internet.");
      irA("inicio");
      return;
    }

    cargando(true, "Probando conexión…");

    try{
      const r = await llamar("ping", {}, 30);
      if (!r || !r.ok) throw new Error((r && r.msg) || "SIGED no respondió.");
      toast("Conexión correcta con SIGED.", "ok");
      irA(sesion() ? "inicio" : "login");
    }catch(e){
      guardar(K.cfg, anterior);
      toast(e.message, "err");
    }finally{
      cargando(false);
    }
  };
}

/* ----------------------------------------------------------------
   PANTALLA: INGRESO
---------------------------------------------------------------- */

function vistaLogin(){

  const s = sesion();
  const msg = MENSAJE_LOGIN;
  MENSAJE_LOGIN = "";

  encabezado("Ingresar", !!(s && s.usuario));
  pie("");

  $("app").innerHTML = `
    <div class="card">
      <img class="logo" src="icons/icon-192.png" alt="">
      <h2 class="centro">SIGED 7733</h2>
      <p class="muted centro" style="margin-bottom:14px">
        Asistencia y Libro de Temas sin conexión
      </p>
      ${msg ? `<div class="aviso warn">${esc(msg)}</div>` : ""}
      ${!enLinea() ? `<div class="aviso err">Para ingresar necesitás internet.
        ${s && s.usuario ? "Podés seguir trabajando sin conexión y enviar más tarde." : ""}</div>` : ""}
      <div class="campo">
        <label for="lgUsuario">Usuario o correo</label>
        <input id="lgUsuario" type="text" autocomplete="username" autocapitalize="none"
          autocorrect="off" spellcheck="false" enterkeyhint="next" value="${esc(s ? s.usuario : "")}">
      </div>
      <div class="campo">
        <label for="lgClave">Contraseña</label>
        <input id="lgClave" type="password" autocomplete="current-password" enterkeyhint="go">
      </div>
      <button class="btn btn-pri btn-ancho" id="lgEntrar" type="button">Ingresar</button>
      ${s && s.usuario ? `<button class="btn btn-sec btn-ancho" style="margin-top:10px" type="button"
          onclick="location.hash='#/inicio'">Seguir sin conexión</button>` : ""}
      <p class="muted chico centro" style="margin-top:14px">
        La contraseña no se guarda en el dispositivo.
      </p>
    </div>`;

  $("lgUsuario").onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); $("lgClave").focus(); } };
  $("lgClave").onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); entrar(); } };
  $("lgEntrar").onclick = entrar;

  async function entrar(){

    const usuario = $("lgUsuario").value.trim();
    const clave = $("lgClave").value;

    if (!usuario || !clave){ toast("Completá usuario y contraseña.", "err"); return; }
    if (!enLinea()){ toast("Sin internet no se puede ingresar.", "err"); return; }

    cargando(true, "Ingresando…");

    try{

      const r = await llamar("login", { usuario, clave }, 45);

      if (!r.ok) throw new Error(r.msg || "No se pudo ingresar.");

      const antes = sesion();

      guardar(K.sesion, {
        usuario: r.usuario,
        rol:     r.rol,
        roles:   r.roles || [],
        token:   r.token,
        desde:   new Date().toISOString()
      });

      if (!antes || antes.usuario !== r.usuario || !datos()){
        cargando(true, "Descargando cursos y estudiantes…");
        await actualizarDatos(true);
      }

      cargando(false);
      toast("Bienvenido/a, " + r.usuario + ".", "ok");
      location.hash = "#/inicio";

      // envía lo que haya quedado pendiente
      sincronizar({ silencioso:true });

    }catch(e){
      toast(e.message, "err");
    }finally{
      cargando(false);
    }
  }
}

/* ----------------------------------------------------------------
   PANTALLA: INICIO
---------------------------------------------------------------- */

let PROMPT_INSTALAR = null;

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  PROMPT_INSTALAR = e;
  if (rutaActual() === "inicio") render();
});

window.addEventListener("appinstalled", () => {
  PROMPT_INSTALAR = null;
  toast("App instalada.", "ok");
});

function esIOS(){
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function instalada(){
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function vistaInicio(){

  const s = sesion();
  const d = datos();
  const c = contarCola();

  encabezado("SIGED 7733", false);
  pie("");

  const tarjetaInstalar = instalada() ? "" :
    PROMPT_INSTALAR
      ? `<div class="card"><h2>📲 Instalar en este dispositivo</h2>
           <p class="muted" style="margin-bottom:10px">Queda como una app más y abre sin internet.</p>
           <button class="btn btn-pri btn-ancho" id="btnInstalar" type="button">Instalar app</button></div>`
      : esIOS()
        ? `<div class="aviso info">📲 <b>Para instalar en iPhone/iPad:</b> abrí esta página en Safari,
             tocá <b>Compartir</b> (□↑) y elegí <b>Agregar a inicio</b>.</div>`
        : "";

  $("app").innerHTML = `
    <div class="card">
      <div class="saludo">Hola, ${esc(s.usuario)}</div>
      <div class="muted">${esc((s.roles && s.roles.length ? s.roles : [s.rol]).filter(Boolean).join(" · "))}</div>
    </div>

    ${!d ? `<div class="aviso warn">
        Todavía no hay cursos descargados en este dispositivo.
        ${enLinea() ? "Tocá <b>Actualizar cursos</b>." : "Conectate a internet para descargarlos."}
      </div>` : ""}

    ${c.otros ? `<div class="aviso info">Hay ${c.otros} registro(s) de otro usuario en este dispositivo.
      Se enviarán cuando esa persona ingrese.</div>` : ""}

    <div class="menu">
      <button class="opcion" type="button" onclick="location.hash='#/asistencia'" ${d ? "" : "disabled"}>
        <span class="ico">✅</span>
        <span><b>Tomar asistencia</b><span>Presentes, ausentes, tardanzas y retiros</span></span>
      </button>
      <button class="opcion" type="button" onclick="location.hash='#/libro'" ${d ? "" : "disabled"}>
        <span class="ico">📘</span>
        <span><b>Libro de Temas</b><span>Registrar la clase del día</span></span>
      </button>
      <button class="opcion" type="button" onclick="location.hash='#/pendientes'">
        <span class="ico">📤</span>
        <span><b>Pendientes de envío
          ${c.pendientes ? `<span class="pill warn">${c.pendientes}</span>` : ""}
          ${c.errores ? `<span class="pill">${c.errores}</span>` : ""}</b>
          <span>Lo cargado sin conexión</span></span>
      </button>
    </div>

    <div class="card">
      <h2>🔄 Sincronización</h2>
      <p class="muted" style="margin-bottom:4px">
        ${c.pendientes ? `<b>${c.pendientes}</b> registro(s) esperando para enviarse.` : "No hay registros pendientes."}
        ${c.errores ? ` <b style="color:var(--err)">${c.errores} con error.</b>` : ""}
      </p>
      <p class="muted chico" style="margin-bottom:12px">
        Cursos descargados: ${d ? esc(fechaHoraAR(d.actualizado)) : "nunca"}
        ${s.token ? "" : " · <b>Ingresá de nuevo para enviar.</b>"}
      </p>
      <div class="fila">
        <button class="btn btn-ok" type="button" id="btnSync">Enviar ahora</button>
        <button class="btn btn-sec" type="button" id="btnDatos">Actualizar cursos</button>
      </div>
    </div>

    ${tarjetaInstalar}

    <div class="card">
      <div class="fila">
        <a class="btn btn-sec" href="${esc(apiUrl())}" target="_blank" rel="noopener">Abrir SIGED completo</a>
        <button class="btn btn-sec" type="button" onclick="location.hash='#/config'">Dirección de SIGED</button>
        <button class="btn btn-peligro" type="button" id="btnSalir">Salir</button>
      </div>
    </div>`;

  $("btnSync").onclick = () => {
    if (!s.token) irA("login", "Para enviar lo cargado, ingresá de nuevo.");
    else sincronizar({ conErrores:true });
  };

  $("btnDatos").onclick = () => actualizarDatos(false);

  $("btnSalir").onclick = () => {
    const n = contarCola();
    const pend = n.pendientes + n.errores;
    if (!confirm(pend
      ? "Tenés " + pend + " registro(s) sin enviar. Quedan guardados en este dispositivo y se enviarán cuando vuelvas a ingresar.\n\n¿Salir?"
      : "¿Cerrar la sesión en este dispositivo?")) return;
    borrar(K.sesion);
    irA("login");
  };

  const bi = $("btnInstalar");
  if (bi) bi.onclick = async () => {
    if (!PROMPT_INSTALAR) return;
    PROMPT_INSTALAR.prompt();
    try{ await PROMPT_INSTALAR.userChoice; }catch(e){}
    PROMPT_INSTALAR = null;
    render();
  };
}

/* ----------------------------------------------------------------
   SELECTORES CURSO / ASIGNATURA
---------------------------------------------------------------- */

function opcionesHtml(lista, valor, vacio){
  return `<option value="">${esc(vacio)}</option>` +
    lista.map(v => `<option value="${esc(v)}" ${v === valor ? "selected" : ""}>${esc(v)}</option>`).join("");
}

function conectarCursoAsignatura(asignaciones, curso, asignatura, alCambiar){

  const selC = $("fCurso");
  const selA = $("fAsig");

  const cursos = ordenar(unicos(asignaciones.map(a => a.curso)));

  const llenarAsig = (valor) => {
    const c = selC.value;
    const lista = ordenar(unicos(asignaciones.filter(a => a.curso === c).map(a => a.asignatura)));
    if (valor && lista.indexOf(valor) < 0) lista.push(valor);
    selA.innerHTML = opcionesHtml(lista, valor, c ? "Elegí la asignatura" : "Primero elegí el curso");
    if (!valor && lista.length === 1) selA.value = lista[0];
  };

  if (curso && cursos.indexOf(curso) < 0) cursos.push(curso);
  selC.innerHTML = opcionesHtml(cursos, curso, "Elegí el curso");
  if (!curso && cursos.length === 1) selC.value = cursos[0];

  llenarAsig(asignatura);

  selC.onchange = () => { llenarAsig(""); alCambiar(); };
  selA.onchange = alCambiar;
}

/* ----------------------------------------------------------------
   PANTALLA: ASISTENCIA
---------------------------------------------------------------- */

const ESTADOS = [
  ["P", "Presente"],
  ["A", "Ausente"],
  ["J", "Ausente justificado"],
  ["T", "Tardanza"],
  ["R", "Retiro"]
];

function vistaAsistencia(item){

  const d = datos();
  if (!d){ irA("inicio"); return; }

  const editando = item ? item.datos : null;
  const borrador = !item ? leer(K.borrador + "asistencia", null) : null;
  const base = editando || borrador || {};

  // marcas: legajo → { estado, horaRetiro, obs }
  let marcas = {};
  (base.estudiantes || []).forEach(e => {
    marcas[e.legajo] = { estado:e.estado, horaRetiro:e.horaRetiro || "", obs:e.obs || "" };
  });

  encabezado(item ? "Editar asistencia" : "Asistencia", true);

  $("app").innerHTML = `
    ${borrador && !item ? `<div class="aviso info">Se recuperó la asistencia que estabas cargando.
      <button class="link" type="button" id="descartar">Descartar</button></div>` : ""}

    ${item && item.estado === "error" ? `<div class="aviso err">${esc(item.msg)}</div>` : ""}

    <div class="card">
      <div class="campo">
        <label for="fCurso">Curso</label>
        <select id="fCurso"></select>
      </div>
      <div class="campo">
        <label for="fAsig">Asignatura</label>
        <select id="fAsig"></select>
      </div>
      <div class="campo" style="margin-bottom:0">
        <label for="fFecha">Fecha</label>
        <input id="fFecha" type="date" max="${hoyISO()}" value="${esc(base.fecha || hoyISO())}">
      </div>
    </div>

    <div id="aviso2"></div>
    <div class="card" id="lista"><p class="muted">Elegí curso y asignatura.</p></div>`;

  if ($("descartar")) $("descartar").onclick = () => {
    borrar(K.borrador + "asistencia");
    render();
  };

  conectarCursoAsignatura(d.asignaciones || [], base.curso || "", base.asignatura || "", () => {
    if (!item) cargarExistente();
    dibujarLista();
    guardarBorrador();
  });

  $("fFecha").onchange = () => {
    if (!item) cargarExistente();
    dibujarLista();
    guardarBorrador();
  };

  /* Si ya hay una asistencia de ese día sin enviar, se abre para editarla */
  function cargarExistente(){
    const clave = claveAsistencia();
    const s = sesion();
    const prev = cola().find(x => x.tipo === "asistencia" && x.clave === clave && x.usuario === s.usuario);
    $("aviso2").innerHTML = "";
    if (prev && prev.estado !== "enviado"){
      marcas = {};
      prev.datos.estudiantes.forEach(e => {
        marcas[e.legajo] = { estado:e.estado, horaRetiro:e.horaRetiro || "", obs:e.obs || "" };
      });
      $("aviso2").innerHTML = `<div class="aviso info">Ya cargaste esta asistencia (sin enviar). Podés corregirla.</div>`;
    }else if (prev){
      $("aviso2").innerHTML = `<div class="aviso warn">Esta asistencia ya se envió a SIGED.
        Si la guardás de nuevo, se actualiza.</div>`;
    }
  }

  function claveAsistencia(){
    return [$("fFecha").value, $("fCurso").value, $("fAsig").value].join("|");
  }

  function alumnos(){
    return (d.estudiantes && d.estudiantes[$("fCurso").value]) || [];
  }

  function resumenHtml(){
    const n = { P:0, A:0, J:0, T:0, R:0 };
    alumnos().forEach(a => { const m = marcas[a.legajo]; if (m && n[m.estado] !== undefined) n[m.estado]++; });
    return ESTADOS.map(([e, t]) => `<span title="${t}">${e}: ${n[e]}</span>`).join("");
  }

  function dibujarLista(){

    const lista = $("lista");
    const curso = $("fCurso").value;
    const asig = $("fAsig").value;

    if (!curso || !asig){
      lista.innerHTML = `<p class="muted">Elegí curso y asignatura.</p>`;
      pie("");
      return;
    }

    const al = alumnos();

    if (!al.length){
      lista.innerHTML = `<p class="muted">No hay estudiantes descargados para ${esc(curso)}.
        Actualizá los cursos desde el inicio cuando tengas internet.</p>`;
      pie("");
      return;
    }

    // Por defecto: presente
    al.forEach(a => { if (!marcas[a.legajo]) marcas[a.legajo] = { estado:"P", horaRetiro:"", obs:"" }; });

    lista.innerHTML = `
      <div class="fila" style="justify-content:space-between;margin-bottom:4px">
        <h2 style="margin:0;flex:0 1 auto">${al.length} estudiantes</h2>
        <button class="btn btn-sec btn-chico" style="flex:0 0 auto" type="button" id="todosP">Todos presentes</button>
      </div>
      <div class="leyenda">P presente · A ausente · J justificado · T tardanza · R retiro</div>
      <div class="resumen" id="resumen">${resumenHtml()}</div>
      ${al.map((a, i) => {
        const m = marcas[a.legajo];
        const verExtra = m.estado === "R" || m.obs;
        return `
        <div class="alumno" data-leg="${esc(a.legajo)}">
          <div class="nom"><span>${i + 1}. ${esc(a.nombre || "(sin nombre)")}</span><small>${esc(a.legajo)}</small></div>
          <div class="estados">
            ${ESTADOS.map(([e, t]) =>
              `<button type="button" data-e="${e}" title="${t}" aria-label="${t}"
                 class="${m.estado === e ? "sel" : ""}">${e}</button>`).join("")}
          </div>
          <button class="link" type="button" data-obs ${verExtra ? 'style="display:none"' : ""}>+ Observación</button>
          <div class="extra ${verExtra ? "" : "oculto"}">
            <label style="margin:0" ${m.estado === "R" ? "" : 'hidden'}>Hora retiro</label>
            <input type="time" value="${esc(m.horaRetiro)}" data-hora ${m.estado === "R" ? "" : "hidden"}>
            <label style="margin:0">Obs.</label>
            <input type="text" maxlength="300" value="${esc(m.obs)}" data-o placeholder="Observación (opcional)">
          </div>
        </div>`;
      }).join("")}`;

    $("todosP").onclick = () => {
      al.forEach(a => { marcas[a.legajo].estado = "P"; marcas[a.legajo].horaRetiro = ""; });
      dibujarLista();
      guardarBorrador();
    };

    lista.querySelectorAll(".alumno").forEach(div => {

      const leg = div.getAttribute("data-leg");
      const extra = div.querySelector(".extra");

      div.querySelectorAll(".estados button").forEach(b => {
        b.onclick = () => {
          const e = b.getAttribute("data-e");
          marcas[leg].estado = e;
          if (e === "R" && !marcas[leg].horaRetiro) marcas[leg].horaRetiro = horaActual();
          if (e !== "R") marcas[leg].horaRetiro = "";
          div.querySelectorAll(".estados button").forEach(x => x.classList.toggle("sel", x === b));
          const verHora = e === "R";
          extra.querySelector("[data-hora]").hidden = !verHora;
          extra.querySelector("[data-hora]").value = marcas[leg].horaRetiro;
          extra.querySelector("label").hidden = !verHora;
          if (verHora || marcas[leg].obs){
            extra.classList.remove("oculto");
            div.querySelector("[data-obs]").style.display = "none";
          }
          $("resumen").innerHTML = resumenHtml();
          guardarBorrador();
        };
      });

      div.querySelector("[data-obs]").onclick = ev => {
        ev.target.style.display = "none";
        extra.classList.remove("oculto");
        extra.querySelector("[data-o]").focus();
      };

      extra.querySelector("[data-hora]").oninput = ev => { marcas[leg].horaRetiro = ev.target.value; guardarBorrador(); };
      extra.querySelector("[data-o]").oninput = ev => { marcas[leg].obs = ev.target.value; guardarBorrador(); };
    });

    pie(`<button class="btn btn-ok" type="button" id="btnGuardarAs">💾 Guardar asistencia</button>`);
    $("btnGuardarAs").onclick = guardarAsistencia;
  }

  function armar(){
    const curso = $("fCurso").value;
    return {
      fecha:      $("fFecha").value,
      ciclo:      String($("fFecha").value || hoyISO()).slice(0, 4),
      curso:      curso,
      asignatura: $("fAsig").value,
      modo:       "guardar",
      estudiantes: alumnos().map(a => ({
        legajo:     a.legajo,
        estudiante: a.nombre,
        estado:     (marcas[a.legajo] || {}).estado || "P",
        horaRetiro: (marcas[a.legajo] || {}).estado === "R" ? ((marcas[a.legajo] || {}).horaRetiro || "") : "",
        obs:        ((marcas[a.legajo] || {}).obs || "").trim()
      }))
    };
  }

  function guardarBorrador(){
    if (item) return;
    guardar(K.borrador + "asistencia", armar());
  }

  function guardarAsistencia(){

    const p = armar();

    if (!p.fecha){ toast("Elegí la fecha.", "err"); return; }
    if (p.fecha > hoyISO()){ toast("La fecha no puede ser posterior a hoy.", "err"); return; }
    if (!p.curso || !p.asignatura){ toast("Elegí curso y asignatura.", "err"); return; }
    if (!p.estudiantes.length){ toast("No hay estudiantes en este curso.", "err"); return; }

    const sinHora = p.estudiantes.filter(e => e.estado === "R" && !e.horaRetiro);
    if (sinHora.length){ toast("Falta la hora de retiro de " + sinHora[0].estudiante + ".", "err"); return; }

    const it = guardarEnCola("asistencia", claveAsistencia(), p, item ? item.id : null);
    if (!it) return;

    borrar(K.borrador + "asistencia");

    toast(enLinea()
      ? "Asistencia guardada. Enviando a SIGED…"
      : "Asistencia guardada en el dispositivo.\nSe enviará cuando haya internet.", "ok");

    location.replace("#/inicio");
    sincronizar({ silencioso:true });
  }

  if (!item && base.curso) cargarExistente();
  dibujarLista();
}

/* ----------------------------------------------------------------
   PANTALLA: LIBRO DE TEMAS
---------------------------------------------------------------- */

function vistaLibro(item){

  const d = datos();
  if (!d){ irA("inicio"); return; }

  const borrador = !item ? leer(K.borrador + "libro", null) : null;
  const base = (item && item.datos) || borrador || {};
  const caracteres = d.caracteres || ["Teórica","Práctica","Teórico-Práctica","Evaluación"];

  encabezado(item ? "Editar clase" : "Libro de Temas", true);

  $("app").innerHTML = `
    ${borrador && !item ? `<div class="aviso info">Se recuperó la clase que estabas cargando.
      <button class="link" type="button" id="descartar">Descartar</button></div>` : ""}

    ${item && item.estado === "error" ? `<div class="aviso err">${esc(item.msg)}</div>` : ""}

    <div class="card">
      <div class="grid2">
        <div class="campo">
          <label for="fCurso">Curso</label>
          <select id="fCurso"></select>
        </div>
        <div class="campo">
          <label for="fAsig">Asignatura</label>
          <select id="fAsig"></select>
        </div>
        <div class="campo">
          <label for="fFecha">Fecha</label>
          <input id="fFecha" type="date" max="${hoyISO()}" value="${esc(base.fecha || hoyISO())}">
        </div>
        <div class="campo">
          <label for="fCar">Carácter de la clase</label>
          <select id="fCar">${caracteres.map(c =>
            `<option ${c === (base.caracter || caracteres[0]) ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        </div>
      </div>
      <div class="campo">
        <label for="fUnidad">Unidad N°</label>
        <input id="fUnidad" type="text" maxlength="100" value="${esc(base.unidad || "")}">
      </div>
      <div class="campo">
        <label for="fCont">Contenidos (expresados como saberes)</label>
        <textarea id="fCont" maxlength="3000">${esc(base.contenidos || "")}</textarea>
        <div class="contador" data-de="fCont"></div>
      </div>
      <div class="campo">
        <label for="fAct">Actividades que se desarrollan</label>
        <textarea id="fAct" maxlength="3000">${esc(base.actividades || "")}</textarea>
        <div class="contador" data-de="fAct"></div>
      </div>
      <div class="campo" style="margin-bottom:0">
        <label for="fObs">Observaciones</label>
        <textarea id="fObs" maxlength="3000">${esc(base.obs || "")}</textarea>
        <div class="contador" data-de="fObs"></div>
      </div>
      <p class="muted chico" style="margin-top:10px">El N° de clase lo asigna SIGED al enviarse.</p>
    </div>`;

  if ($("descartar")) $("descartar").onclick = () => {
    borrar(K.borrador + "libro");
    render();
  };

  conectarCursoAsignatura(d.asignacionesLT || d.asignaciones || [], base.curso || "", base.asignatura || "", guardarBorrador);

  const contadores = () => document.querySelectorAll(".contador").forEach(c => {
    c.textContent = $(c.getAttribute("data-de")).value.length + " / 3000";
  });

  ["fFecha","fCar","fUnidad","fCont","fAct","fObs"].forEach(id => {
    $(id).addEventListener("input", () => { contadores(); guardarBorrador(); });
    $(id).addEventListener("change", guardarBorrador);
  });

  contadores();

  pie(`<button class="btn btn-ok" type="button" id="btnGuardarLt">💾 Guardar clase</button>`);
  $("btnGuardarLt").onclick = guardarClase;

  function armar(){
    return {
      fecha:       $("fFecha").value,
      ciclo:       String($("fFecha").value || hoyISO()).slice(0, 4),
      curso:       $("fCurso").value,
      asignatura:  $("fAsig").value,
      unidad:      $("fUnidad").value.trim(),
      caracter:    $("fCar").value,
      contenidos:  $("fCont").value.trim(),
      actividades: $("fAct").value.trim(),
      obs:         $("fObs").value.trim()
    };
  }

  function guardarBorrador(){
    if (item) return;
    guardar(K.borrador + "libro", armar());
  }

  function guardarClase(){

    const p = armar();

    const error =
      !p.fecha      ? "Elegí la fecha." :
      p.fecha > hoyISO() ? "La fecha no puede ser posterior a hoy." :
      !p.curso      ? "Elegí el curso." :
      !p.asignatura ? "Elegí la asignatura." :
      !p.contenidos ? "Ingresá los contenidos." : "";

    if (error){ toast(error, "err"); return; }

    const clave = [p.fecha, p.curso, p.asignatura].join("|");
    const s = sesion();

    if (!item){
      const otra = cola().find(x => x.tipo === "libroTemas" && x.clave === clave && x.usuario === s.usuario);
      if (otra && otra.estado === "enviado"){
        toast("Esa clase ya se envió a SIGED. Para corregirla usá SIGED completo.", "err");
        return;
      }
      if (otra && !confirm("Ya hay una clase sin enviar de ese día, curso y asignatura. ¿Reemplazarla?")) return;
    }

    const it = guardarEnCola("libroTemas", clave, p, item ? item.id : null);
    if (!it) return;

    borrar(K.borrador + "libro");

    toast(enLinea()
      ? "Clase guardada. Enviando a SIGED…"
      : "Clase guardada en el dispositivo.\nSe enviará cuando haya internet.", "ok");

    location.replace("#/inicio");
    sincronizar({ silencioso:true });
  }
}

/* ----------------------------------------------------------------
   PANTALLA: PENDIENTES
---------------------------------------------------------------- */

function vistaPendientes(){

  const s = sesion();
  const lista = cola()
    .filter(x => x.usuario === s.usuario)
    .sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado)));

  const grupo = (titulo, items, acciones) => !items.length ? "" : `
    <div class="sec-tit">${titulo} (${items.length})</div>
    ${items.map(x => `
      <div class="item" data-id="${esc(x.id)}">
        <div class="tit">${x.tipo === "asistencia" ? "✅ Asistencia" : "📘 Libro de Temas"} ·
          ${esc(x.datos.curso)} · ${esc(x.datos.asignatura)}</div>
        <div class="det">Clase del ${esc(fechaAR(x.datos.fecha))} · cargado ${esc(fechaHoraAR(x.actualizado))}
          ${x.tipo === "asistencia" ? " · " + x.datos.estudiantes.length + " estudiantes" : ""}</div>
        ${x.msg ? `<div class="msg ${x.estado === "error" ? "err" : "ok"}">${esc(x.msg)}</div>` : ""}
        <div class="acc">${acciones}</div>
      </div>`).join("")}`;

  const pend = lista.filter(x => x.estado === "pendiente");
  const err  = lista.filter(x => x.estado === "error");
  const env  = lista.filter(x => x.estado === "enviado");

  encabezado("Pendientes de envío", true);

  $("app").innerHTML = (!lista.length
      ? `<div class="card centro muted">No hay registros cargados en este dispositivo.</div>`
      : "") +
    grupo("⚠ Con error", err,
      `<button class="btn btn-sec btn-chico" data-acc="editar" type="button">Corregir</button>
       <button class="btn btn-sec btn-chico" data-acc="reintentar" type="button">Reintentar</button>
       <button class="btn btn-peligro btn-chico" data-acc="eliminar" type="button">Eliminar</button>`) +
    grupo("⏳ Esperando envío", pend,
      `<button class="btn btn-sec btn-chico" data-acc="editar" type="button">Editar</button>
       <button class="btn btn-peligro btn-chico" data-acc="eliminar" type="button">Eliminar</button>`) +
    grupo("✔ Enviados (últimos 30 días)", env, "");

  pie((pend.length || err.length)
    ? `<button class="btn btn-ok" type="button" id="btnEnviar">📤 Enviar ahora (${pend.length + err.length})</button>`
    : "");

  if ($("btnEnviar")) $("btnEnviar").onclick = () => {
    if (!sesion().token) irA("login", "Para enviar lo cargado, ingresá de nuevo.");
    else sincronizar({ conErrores:true });
  };

  $("app").querySelectorAll("[data-acc]").forEach(b => {
    b.onclick = () => {
      const id = b.closest(".item").getAttribute("data-id");
      const acc = b.getAttribute("data-acc");
      const todos = cola();
      const it = todos.find(x => x.id === id);
      if (!it) return;

      if (acc === "editar"){
        location.hash = "#/editar/" + id;
      }else if (acc === "reintentar"){
        it.estado = "pendiente"; it.msg = "";
        guardar(K.cola, todos);
        sincronizar({});
      }else if (acc === "eliminar"){
        if (!confirm("¿Eliminar este registro? No se enviará a SIGED.")) return;
        guardar(K.cola, todos.filter(x => x.id !== id));
        actualizarIndicadores();
        render();
      }
    };
  });
}

/* ----------------------------------------------------------------
   ESTADO DE CONEXIÓN Y ENVÍO AUTOMÁTICO
---------------------------------------------------------------- */

function actualizarIndicadores(){
  const el = $("estadoRed");
  const c = sesion() ? contarCola() : { pendientes:0 };
  if (SINCRONIZANDO){
    el.className = "estado-red";
    el.textContent = "Enviando…";
  }else if (enLinea()){
    el.className = "estado-red";
    el.textContent = c.pendientes ? "En línea · " + c.pendientes + " por enviar" : "En línea";
  }else{
    el.className = "estado-red off";
    el.textContent = c.pendientes ? "Sin conexión · " + c.pendientes : "Sin conexión";
  }
}

function envioAutomatico(){
  const s = sesion();
  if (s && s.token && enLinea() && contarCola().pendientes) sincronizar({ silencioso:true });
}

window.addEventListener("online", () => {
  actualizarIndicadores();
  toast("Volvió la conexión.");
  envioAutomatico();
  if (["inicio", "login"].indexOf(rutaActual()) >= 0) render();
});

window.addEventListener("offline", () => {
  actualizarIndicadores();
  toast("Sin conexión. Podés seguir cargando: se guarda en el dispositivo.");
  if (["inicio", "login"].indexOf(rutaActual()) >= 0) render();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") envioAutomatico();
});

setInterval(envioAutomatico, 3 * 60 * 1000);

/* ----------------------------------------------------------------
   INSTALACIÓN Y ACTUALIZACIONES (service worker)
---------------------------------------------------------------- */

if ("serviceWorker" in navigator && location.protocol !== "file:"){

  navigator.serviceWorker.register("sw.js").then(reg => {

    reg.addEventListener("updatefound", () => {
      const nuevo = reg.installing;
      if (!nuevo) return;
      nuevo.addEventListener("statechange", () => {
        if (nuevo.state === "installed" && navigator.serviceWorker.controller){
          toast("Hay una versión nueva. Se aplica al volver a abrir la app.");
          nuevo.postMessage("actualizar");
        }
      });
    });

  }).catch(e => console.warn("Service worker:", e));
}

// Pedir que el navegador no borre los datos guardados
try{
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
}catch(e){}

/* ----------------------------------------------------------------
   INICIO
---------------------------------------------------------------- */

limpiarEnviadosViejos();
actualizarIndicadores();
render();
setTimeout(envioAutomatico, 1500);

})();
