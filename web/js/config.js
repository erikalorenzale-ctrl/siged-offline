/* =============================================================
   SIGED® App · configuración
   API_URL: URL /exec de la implementación del proyecto principal
   SIGED (el que tiene AppGateway.gs). También se puede cargar
   desde la app en "Configuración" (queda guardada en el equipo).
============================================================= */
self.SIGED_APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyPlNT5egdrU0bfRorc_EWGPo3yPiS_IQjoOIdRcB-uLIckOzzYcJIaqZmupl5tgbpiHQ/exec",
  VERSION: "1.2.0",
  ESCUELA: "Escuela Provincial N° 7733",
  LOCALIDAD: "Puerto Madryn, Chubut"
};

/* Módulos de la app: quién los ve y qué archivo abren.
   Los permisos reales los controla el servidor (AppGateway.gs). */
self.SIGED_APP_MODULOS = [
  { id: "asistenciaDocente", titulo: "Asistencia", sub: "Asistencia de estudiantes por clase", icono: "asistencia",
    archivo: "asistencia-docente.html", roles: ["docente"], init: "initAsistenciaEstudiantes", grupo: "Docente" },
  { id: "libroTemas", titulo: "Libro de Temas", sub: "Registro diario de clases", icono: "libro",
    archivo: "libro-temas.html", roles: ["docente"], grupo: "Docente" },
  { id: "hojaRuta", titulo: "Hoja de ruta", sub: "Saberes y valoraciones", icono: "ruta",
    archivo: "hoja-ruta.html", roles: ["docente"], init: "initHojaRuta", grupo: "Docente" },
  { id: "calificaciones", titulo: "Calificaciones", sub: "Planilla por curso y asignatura", icono: "notas",
    archivo: "calificaciones.html", roles: ["docente"], init: "initCalificaciones", grupo: "Docente" },

  { id: "parteDiario", titulo: "Asistencia diaria", sub: "Parte diario de preceptoría", icono: "asistencia",
    archivo: "asistencia-diaria.html", roles: ["preceptoria", "tutoria", "estudiantes"], grupo: "Estudiantes" },
  { id: "fichaEstudiante", titulo: "Ficha del estudiante", sub: "Datos, documentación y contactos", icono: "ficha",
    archivo: "ficha-estudiante.html", roles: ["preceptoria", "estudiantes"], grupo: "Estudiantes" },
  { id: "fichaTutoria", titulo: "Ficha del estudiante", sub: "Trayectoria y seguimiento (tutoría)", icono: "ficha",
    archivo: "ficha-tutoria.html", roles: ["tutoria"], grupo: "Estudiantes" },
  { id: "entrevista", titulo: "Ficha de entrevista", sub: "Entrevista de ingreso", icono: "entrevista",
    archivo: "entrevista.html", roles: ["tutoria"], grupo: "Estudiantes" },
  { id: "matricula", titulo: "Matrícula", sub: "Alta y actualización de estudiantes", icono: "matricula",
    archivo: "matricula.html", roles: ["estudiantes"], grupo: "Departamento de alumnos" },
  { id: "previas", titulo: "Previas", sub: "Carga de notas de asignaturas previas", icono: "previas",
    archivo: "previas.html", roles: ["estudiantes"], grupo: "Departamento de alumnos" },
  { id: "registros", titulo: "Registros", sub: "Registro del estudiante", icono: "registro",
    archivo: "registros.html", roles: ["estudiantes"], grupo: "Departamento de alumnos" },

  { id: "observaciones", titulo: "Observaciones áulicas", sub: "Observación de clases", icono: "observacion",
    archivo: "observaciones.html", roles: ["vicedireccion"], grupo: "Equipo directivo" },
  { id: "agendaDirector", titulo: "Agenda semanal", sub: "Agenda del director/a", icono: "agenda",
    archivo: "agenda-director.html", roles: ["direccion"], grupo: "Equipo directivo" },
  { id: "agendaVicedirector", titulo: "Agenda semanal", sub: "Agenda del vicedirector/a", icono: "agenda",
    archivo: "agenda-vicedirector.html", roles: ["vicedireccion"], grupo: "Equipo directivo" },
  { id: "firmaLibroTemas", titulo: "Firma del Libro de Temas", sub: "Revisión y firma de clases registradas", icono: "firma",
    archivo: "firma-libro-temas.html", roles: ["direccion", "vicedireccion"], grupo: "Equipo directivo" },

  { id: "licencias", titulo: "Licencias", sub: "Licencias del personal", icono: "licencia",
    archivo: "licencias.html", roles: ["secretaria", "administracion"], grupo: "Personal" },
  { id: "registroPersonal", titulo: "Registro de personal", sub: "Alta de agentes y horarios", icono: "personal",
    archivo: "registro-personal.html", roles: ["secretaria", "administracion"], grupo: "Personal" },
  { id: "fichapersonal", titulo: "Ficha personal", sub: "Ficha del docente: datos, horarios y licencias", icono: "ficha",
    archivo: "ficha-personal.html", roles: ["secretaria", "administracion"], grupo: "Personal" }
];
