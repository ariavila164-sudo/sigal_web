/* SIGAL - Base de datos en el navegador (reemplaza MySQL/JDBC).
   Tablas y columnas iguales a db_sigal; datos iniciales tomados de los dumps SQL. */
(function () {
  const KEY = 'sigal.db.v1';
  const PK = { usuario: 'ID_Usuario', profesor: 'ID_Profesor', espacio: 'ID_Espacio',
               carrera: 'ID_Carrera', asignacion: 'ID_Asignacion', aviso: 'ID_Aviso' };

  function seed() {
    const esp = (id, c, n, t, cap, d) => ({ ID_Espacio: id, ClaveEspacio: c, NombreEspacio: n, TipoEspacio: t,
      CapacidadMaxima: cap, Estado: 'Disponible', Descripcion: d });
    const espacios = [];
    for (let i = 1; i <= 12; i++) espacios.push(esp(i, 'ATI-' + String(i).padStart(2, '0'), 'Aula TI - ' + i, 'Aula común', 30, 'Planta alta'));
    const rom = ['I', 'II', 'III', 'IV'];
    rom.forEach((r, i) => espacios.push(esp(13 + i, 'LAB-0' + (i + 1), 'LAB TI - ' + r, 'Lab. de cómputo', 24, 'Laboratorio de cómputo general - Planta alta')));
    espacios.push(
      esp(17, 'SUM-01', 'Sala de Juntas y de Capacitación', 'Sala múltiple', 35, 'Planta alta'),
      esp(18, 'ESP-01', 'Taller de Soporte, Corte y Modelado', 'Especializado', 20, 'Planta alta'),
      esp(19, 'SUM-02', 'Sala Audiovisual', 'Sala múltiple', 40, 'Planta baja'),
      esp(20, 'ESP-02', 'Laboratorio de Seguridad', 'Especializado', 24, 'Planta baja'),
      esp(21, 'ESP-03', 'Laboratorio WAN', 'Especializado', 24, 'Planta baja'),
      esp(22, 'ESP-04', 'Taller de Dibujo y Pintura', 'Especializado', 30, 'Planta baja'),
      esp(23, 'ESP-05', 'Laboratorio de Fotografía', 'Especializado', 20, 'Planta baja'),
      esp(24, 'SUM-03', 'Sala de Reuniones', 'Sala múltiple', 20, 'Planta alta'));
    return {
      usuario: [
        { ID_Usuario: 1, Nombre: 'Mar', ApellidoPaterno: 'Rodríguez', ApellidoMaterno: 'Bárcenas', NombreUsuario: 'mar_admin',
          CorreoElectronico: 'mariagrod29@icloud.com', Contrasena: '12345', Rol: 'Superusuario', Estado: 'Activo',
          Tema: 'AZUL_ORIGINAL', Notificaciones: 1, FotoPerfil: null },
        { ID_Usuario: 2, Nombre: 'Rodri', ApellidoPaterno: 'Mendez', ApellidoMaterno: 'Lopez', NombreUsuario: 'rodro_usuario',
          CorreoElectronico: 'rodro@icloud.com', Contrasena: '12345', Rol: 'Usuario', Estado: 'Activo',
          Tema: 'OSCURO', Notificaciones: 1, FotoPerfil: null }
      ],
      profesor: [],
      carrera: [],
      espacio: espacios,
      asignacion: [
        { ID_Asignacion: 2, TipoUsuario: 'Profesor', NombreSolicitante: 'mar', Materia: 'poo', Grupo: 'GTID235', NumAlumnos: 18,
          Fecha: '2026-08-06', HoraInicio: '10:00:00', HoraTermino: '11:50:00', Actividad: 'Practica', Estado: 'Reservado',
          JustificacionCancelacion: null, OtraCarrera: 'Desarrlollo', ID_Carrera: null, ID_Profesor: null, ID_Usuario: 1, ID_Espacio: 3 },
        { ID_Asignacion: 3, TipoUsuario: 'Profesor', NombreSolicitante: 'maria', Materia: 'poo', Grupo: 'GTID235', NumAlumnos: 16,
          Fecha: '2026-08-12', HoraInicio: '09:00:00', HoraTermino: '10:50:00', Actividad: 'practica 3', Estado: 'Reservado',
          JustificacionCancelacion: null, OtraCarrera: 'desarrollo', ID_Carrera: null, ID_Profesor: null, ID_Usuario: 1, ID_Espacio: 4 }
      ],
      aviso: [],
      _next: { usuario: 3, profesor: 1, carrera: 1, espacio: 25, asignacion: 4, aviso: 1 }
    };
  }

  let data;
  function load() {
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
    if (!data || !data._next) data = seed();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('No se pudo guardar', e); } }
  load();

  function table(name) {
    const pk = PK[name];
    if (!pk) throw new Error('Tabla desconocida: ' + name);
    return {
      pk,
      all() { return data[name].map(r => ({ ...r })); },
      find(id) { const r = data[name].find(x => x[pk] === Number(id)); return r ? { ...r } : null; },
      where(fn) { return data[name].filter(fn).map(r => ({ ...r })); },
      count(fn) { return fn ? data[name].filter(fn).length : data[name].length; },
      insert(row) {
        const r = { ...row, [pk]: data._next[name]++ };
        data[name].push(r); save(); return { ...r };
      },
      update(id, patch) {
        const r = data[name].find(x => x[pk] === Number(id));
        if (!r) return null;
        Object.assign(r, patch); save(); return { ...r };
      },
      remove(id) {
        const n = data[name].length;
        data[name] = data[name].filter(x => x[pk] !== Number(id));
        save(); return data[name].length < n;
      }
    };
  }

  window.SIGAL = window.SIGAL || {};
  window.SIGAL.db = {
    table, save,
    reset() { data = seed(); save(); },
    exportJSON() { return JSON.stringify(data, null, 2); },
    importJSON(txt) { const d = JSON.parse(txt); if (!d._next) throw new Error('Archivo inválido'); data = d; save(); }
  };
})();
