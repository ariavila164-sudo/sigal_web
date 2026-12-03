/* SIGAL web - capa de datos.
   Reemplaza a MySQL/JDBC (Conexion + DAO) por localStorage, con los datos de los volcados SQL como semilla.
   Cada DAO conserva el nombre y los metodos de la clase Java original. */
(function () {
  'use strict';
  const SIGAL = (window.SIGAL = window.SIGAL || {});
  const KEY = 'sigal.db.v1';
  const U = SIGAL.U;

  /* ---------------------------------------------------------------- almacen */
  const DB = (SIGAL.DB = {
    data: null,
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) { this.data = JSON.parse(raw); return; }
      } catch (e) { /* almacenamiento no disponible */ }
      this.data = JSON.parse(JSON.stringify(window.SIGAL_SEED));
    },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { console.warn('No se pudo guardar', e); } },
    reset() { try { localStorage.removeItem(KEY); } catch (e) {} this.data = JSON.parse(JSON.stringify(window.SIGAL_SEED)); this.save(); },
    t(name) { if (!this.data) this.load(); return this.data[name]; },
    nextId(name, pk) { return this.t(name).reduce((m, r) => Math.max(m, r[pk]), 0) + 1; },
  });
  DB.load();

  const nombreCompleto = (p) => [p.Nombre, p.ApellidoPaterno, p.ApellidoMaterno].filter((x) => x && String(x).trim()).join(' ');
  const blankToNull = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
  const byName = (a, b) => String(a).localeCompare(String(b), 'es', { sensitivity: 'base' });

  /* ---------------------------------------------------------------- UsuarioDAO */
  function mapUsuario(r) {
    return {
      idUsuario: r.ID_Usuario, nombre: r.Nombre, apellidoPaterno: r.ApellidoPaterno, apellidoMaterno: r.ApellidoMaterno,
      nombreUsuario: r.NombreUsuario, correoElectronico: r.CorreoElectronico, rol: r.Rol, estado: r.Estado,
      tema: r.Tema, notificaciones: String(!!r.Notificaciones), fotoPerfil: r.FotoPerfil || null,
    };
  }
  SIGAL.UsuarioDAO = {
    validar(usuario, contrasena) {
      const r = DB.t('tb_usuario').find((u) => u.NombreUsuario === usuario && u.Contrasena === contrasena && u.Estado === 'Activo');
      return r ? mapUsuario(r) : null;
    },
    obtenerPorId(id) { const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); return r ? mapUsuario(r) : null; },
    existeNombreUsuario(nombre, idUsuario) { return DB.t('tb_usuario').some((u) => u.NombreUsuario === nombre && u.ID_Usuario !== idUsuario); },
    existeCorreo(correo, idUsuario) { return DB.t('tb_usuario').some((u) => u.CorreoElectronico.toLowerCase() === String(correo).toLowerCase() && u.ID_Usuario !== (idUsuario || 0)); },
    actualizarDatos(id, nombre, ap, am, nombreUsuario, correo) {
      const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); if (!r) return false;
      Object.assign(r, { Nombre: nombre, ApellidoPaterno: ap, ApellidoMaterno: am, NombreUsuario: nombreUsuario, CorreoElectronico: correo });
      DB.save(); return true;
    },
    validarContrasenaActual(id, pass) { return DB.t('tb_usuario').some((u) => u.ID_Usuario === id && u.Contrasena === pass); },
    actualizarContrasena(id, nueva) { const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); if (!r) return false; r.Contrasena = nueva; DB.save(); return true; },
    actualizarTema(id, tema) { const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); if (!r) return false; r.Tema = tema; DB.save(); return true; },
    actualizarNotificaciones(id, activas) { const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); if (!r) return false; r.Notificaciones = activas ? 1 : 0; DB.save(); return true; },
    /** dataUrl: string "data:image/..." o null */
    actualizarFotoPerfil(id, dataUrl) { const r = DB.t('tb_usuario').find((u) => u.ID_Usuario === id); if (!r) return false; r.FotoPerfil = dataUrl || null; DB.save(); return true; },
    /** Registro de usuario nuevo. Devuelve el usuario o null si el nombre de usuario/correo ya existe */
    registrar({ nombre, apellidoPaterno, apellidoMaterno, nombreUsuario, correo, contrasena, rol }) {
      if (this.existeNombreUsuario(nombreUsuario, 0) || this.existeCorreo(correo, 0)) return null;
      const r = {
        ID_Usuario: DB.nextId('tb_usuario', 'ID_Usuario'), Nombre: nombre, ApellidoPaterno: apellidoPaterno, ApellidoMaterno: apellidoMaterno,
        NombreUsuario: nombreUsuario, CorreoElectronico: correo, Contrasena: contrasena, Rol: rol, Estado: 'Activo', Tema: 'AZUL_ORIGINAL', Notificaciones: 1,
      };
      DB.t('tb_usuario').push(r); DB.save(); return mapUsuario(r);
    },
    listarTodos() { return DB.t('tb_usuario').map(mapUsuario); },
  };

  /* ---------------------------------------------------------------- EspacioDAO */
  const mapEspacio = (r) => ({ idEspacio: r.ID_Espacio, clave: r.ClaveEspacio, nombre: r.NombreEspacio, tipo: r.TipoEspacio, capacidad: r.CapacidadMaxima, estado: r.Estado, descripcion: r.Descripcion || '' });
  SIGAL.EspacioDAO = {
    listarTodos() { return DB.t('tb_espacio').map(mapEspacio).sort((a, b) => byName(a.nombre, b.nombre)); },
    insertar(e) {
      const r = { ID_Espacio: DB.nextId('tb_espacio', 'ID_Espacio'), ClaveEspacio: e.clave, NombreEspacio: e.nombre, TipoEspacio: e.tipo, CapacidadMaxima: e.capacidad, Estado: e.estado, Descripcion: e.descripcion || null };
      DB.t('tb_espacio').push(r); DB.save(); e.idEspacio = r.ID_Espacio; return true;
    },
    actualizar(id, e) {
      const r = DB.t('tb_espacio').find((x) => x.ID_Espacio === id); if (!r) return false;
      Object.assign(r, { ClaveEspacio: e.clave, NombreEspacio: e.nombre, TipoEspacio: e.tipo, CapacidadMaxima: e.capacidad, Estado: e.estado, Descripcion: e.descripcion || null });
      DB.save(); return true;
    },
    existeClave(clave, idAExcluir) { return DB.t('tb_espacio').some((x) => x.ClaveEspacio === clave && (idAExcluir == null || x.ID_Espacio !== idAExcluir)); },
    /** false si el espacio tiene asignaciones o avisos (restriccion de llave foranea) */
    eliminar(id) {
      if (DB.t('tb_asignacion').some((a) => a.ID_Espacio === id) || DB.t('tb_aviso').some((a) => a.ID_Espacio === id)) return false;
      const t = DB.t('tb_espacio'); const i = t.findIndex((x) => x.ID_Espacio === id); if (i < 0) return false;
      t.splice(i, 1); DB.save(); return true;
    },
    contarTotal() { return DB.t('tb_espacio').length; },
    listarDisponiblesAhora() {
      const hoy = U.hoy(), ahora = U.horaAhora();
      return DB.t('tb_espacio').filter((e) => e.Estado === 'Disponible' && !DB.t('tb_asignacion').some((a) =>
        a.ID_Espacio === e.ID_Espacio && a.Fecha === hoy && ACTIVAS.includes(a.Estado) && ahora >= a.HoraInicio && ahora <= a.HoraTermino)).map(mapEspacio).sort((a, b) => byName(a.nombre, b.nombre));
    },
    contarDisponiblesAhora() { return this.listarDisponiblesAhora().length; },
    mapa() { return DB.t('tb_espacio').map(mapEspacio); },
  };

  /* ---------------------------------------------------------------- ProfesorDAO */
  function mapProfesor(p) {
    const u = DB.t('tb_usuario').find((x) => x.ID_Usuario === p.ID_Usuario) || {};
    return {
      idProfesor: p.ID_Profesor, idUsuario: p.ID_Usuario, nombre: p.Nombre, apellidoPaterno: p.ApellidoPaterno, apellidoMaterno: p.ApellidoMaterno || '',
      correoElectronico: p.CorreoElectronico || '', nombreUsuarioVinculado: u.NombreUsuario || '', rolUsuarioVinculado: u.Rol || '',
      nombreCompleto: nombreCompleto(p),
    };
  }
  SIGAL.ProfesorDAO = {
    listarProfesores() { return DB.t('tb_profesor').map(mapProfesor).sort((a, b) => byName(a.nombre + a.apellidoPaterno, b.nombre + b.apellidoPaterno)); },
    cargarTabla() { return this.listarProfesores(); },
    buscarProfesorPorId(id) { const p = DB.t('tb_profesor').find((x) => x.ID_Profesor === id); return p ? mapProfesor(p) : null; },
    buscarPorNombre(texto) {
      const t = String(texto || '').trim().toLowerCase();
      return this.listarProfesores().filter((p) => [p.nombre, p.apellidoPaterno, p.apellidoMaterno, p.correoElectronico].some((v) => String(v || '').toLowerCase().includes(t)));
    },
    filtrarProfesores(idUsuario, rol) {
      return this.listarProfesores().filter((p) => (idUsuario == null || p.idUsuario === idUsuario) && (!rol || p.rolUsuarioVinculado === rol));
    },
    insertarProfesor(p, idUsuario) {
      const r = { ID_Profesor: DB.nextId('tb_profesor', 'ID_Profesor'), Nombre: p.nombre, ApellidoPaterno: p.apellidoPaterno, ApellidoMaterno: blankToNull(p.apellidoMaterno), CorreoElectronico: blankToNull(p.correoElectronico), ID_Usuario: idUsuario };
      DB.t('tb_profesor').push(r); DB.save(); p.idProfesor = r.ID_Profesor; p.idUsuario = idUsuario; return true;
    },
    actualizarProfesor(id, p, idUsuario) {
      const r = DB.t('tb_profesor').find((x) => x.ID_Profesor === id); if (!r) return false;
      Object.assign(r, { Nombre: p.nombre, ApellidoPaterno: p.apellidoPaterno, ApellidoMaterno: blankToNull(p.apellidoMaterno), CorreoElectronico: blankToNull(p.correoElectronico), ID_Usuario: idUsuario });
      DB.save(); return true;
    },
    eliminarProfesor(id) {
      if (DB.t('tb_asignacion').some((a) => a.ID_Profesor === id)) return false;
      const t = DB.t('tb_profesor'); const i = t.findIndex((x) => x.ID_Profesor === id); if (i < 0) return false;
      t.splice(i, 1); DB.save(); return true;
    },
    existeCorreo(correo, idAExcluir) {
      if (!correo || !String(correo).trim()) return false;
      return DB.t('tb_profesor').some((p) => (p.CorreoElectronico || '').toLowerCase() === String(correo).toLowerCase() && (idAExcluir == null || p.ID_Profesor !== idAExcluir));
    },
    /** [{label, value}] ordenado por usuario */
    listarUsuariosParaVincular() {
      return [...DB.t('tb_usuario')].sort((a, b) => byName(a.NombreUsuario, b.NombreUsuario)).map((u) => ({ label: `${u.NombreUsuario} — ${u.Nombre} ${u.ApellidoPaterno} (${u.Rol})`, value: u.ID_Usuario }));
    },
  };

  /* ---------------------------------------------------------------- AvisoDAO */
  function mapAviso(a) {
    const e = a.ID_Espacio != null ? DB.t('tb_espacio').find((x) => x.ID_Espacio === a.ID_Espacio) : null;
    return {
      idAviso: a.ID_Aviso, fecha: U.fechaUI((a.FechaHora || '').substring(0, 10)), espacio: e ? e.NombreEspacio : 'General', tipoAviso: a.TipoAviso,
      descripcion: a.Descripcion, comentarios: a.Comentarios || '', estado: a.Estado, idEspacio: a.ID_Espacio == null ? null : a.ID_Espacio, idUsuario: a.ID_Usuario, _orden: a.FechaHora,
    };
  }
  SIGAL.AvisoDAO = {
    /** [{label,value}] */
    listarEspacios() { return DB.t('tb_espacio').map((e) => ({ label: e.NombreEspacio, value: e.ID_Espacio })).sort((a, b) => byName(a.label, b.label)); },
    insertar(a, idEspacio, idUsuario) {
      const now = new Date();
      const r = { ID_Aviso: DB.nextId('tb_aviso', 'ID_Aviso'), FechaHora: `${U.iso(now)} ${U.horaAhora()}`, TipoAviso: a.tipoAviso, Descripcion: a.descripcion, Estado: 'No leído', Comentarios: blankToNull(a.comentarios), ID_Espacio: idEspacio == null ? null : idEspacio, ID_Usuario: idUsuario };
      DB.t('tb_aviso').push(r); DB.save(); a.idAviso = r.ID_Aviso; return true;
    },
    listarTodos() { return DB.t('tb_aviso').map(mapAviso).sort((a, b) => (b._orden > a._orden ? 1 : b._orden < a._orden ? -1 : b.idAviso - a.idAviso)); },
    contarPorTipo() {
      const c = { 'Información': 0, 'Advertencia': 0, 'Error': 0, 'Éxito': 0 };
      DB.t('tb_aviso').forEach((a) => { c[a.TipoAviso] = (c[a.TipoAviso] || 0) + 1; });
      return c;
    },
    marcarComoLeido(id) { const a = DB.t('tb_aviso').find((x) => x.ID_Aviso === id); if (!a) return false; a.Estado = 'Leído'; DB.save(); return true; },
    marcarVariosComoLeidos(ids) { if (!ids || !ids.length) return true; DB.t('tb_aviso').forEach((a) => { if (ids.includes(a.ID_Aviso)) a.Estado = 'Leído'; }); DB.save(); return true; },
    contarNoLeidos() { return DB.t('tb_aviso').filter((a) => a.Estado === 'No leído').length; },
    listarNoLeidos() { return this.listarTodos().filter((a) => a.estado === 'No leído'); },
    eliminar(id) { const t = DB.t('tb_aviso'); const i = t.findIndex((x) => x.ID_Aviso === id); if (i < 0) return false; t.splice(i, 1); DB.save(); return true; },
  };

  /* ---------------------------------------------------------------- AsignacionDAO */
  // En el volcado hay filas 'Reservado'; el codigo Java inserta 'Asignado'. Ambas se tratan como activas.
  const ACTIVAS = ['Asignado', 'Ocupado', 'Reservado'];
  SIGAL.ESTADOS_ACTIVOS = ACTIVAS;
  const idTxt = (n) => 'ASG-' + String(n).padStart(4, '0');
  function mapAsignacion(a) {
    const esp = DB.t('tb_espacio').find((e) => e.ID_Espacio === a.ID_Espacio) || {};
    const prof = a.ID_Profesor != null ? DB.t('tb_profesor').find((p) => p.ID_Profesor === a.ID_Profesor) : null;
    const car = a.ID_Carrera != null ? DB.t('tb_carrera').find((c) => c.ID_Carrera === a.ID_Carrera) : null;
    let carrera = car ? car.NombreCarrera : (blankToNull(a.OtraCarrera) || '—');
    return {
      idAsignacion: a.ID_Asignacion, id: idTxt(a.ID_Asignacion), fecha: U.fechaUI(a.Fecha), fechaISO: a.Fecha, horaInicio: U.hhmm(a.HoraInicio), horaTermino: U.hhmm(a.HoraTermino),
      espacio: esp.NombreEspacio || '', idEspacio: a.ID_Espacio, tipoSolicitante: a.TipoUsuario, nombreSolicitante: a.NombreSolicitante || '',
      profesor: prof ? nombreCompleto(prof) : '—', idProfesor: a.ID_Profesor == null ? null : a.ID_Profesor, carrera, idCarrera: a.ID_Carrera == null ? null : a.ID_Carrera, otraCarrera: a.OtraCarrera || '',
      materia: a.Materia || '', grupo: a.Grupo || '', numAlumnos: String(a.NumAlumnos == null ? '' : a.NumAlumnos), actividad: a.Actividad || '', estado: a.Estado, idUsuario: a.ID_Usuario,
      justificacionCancelacion: a.JustificacionCancelacion || '',
    };
  }
  const t8 = (hhmm) => (hhmm.length === 5 ? hhmm + ':00' : hhmm);
  SIGAL.AsignacionDAO = {
    listarEspacios() { return DB.t('tb_espacio').map((e) => ({ label: e.NombreEspacio, value: e.ID_Espacio })).sort((a, b) => byName(a.label, b.label)); },
    listarProfesores() { return DB.t('tb_profesor').map((p) => ({ label: nombreCompleto(p), value: p.ID_Profesor })).sort((a, b) => byName(a.label, b.label)); },
    listarCarreras() { return DB.t('tb_carrera').map((c) => ({ label: c.NombreCarrera, value: c.ID_Carrera })).sort((a, b) => byName(a.label, b.label)); },
    /** a: objeto de asignacion (formato UI). fecha "dd/MM/yyyy", horas "HH:mm" */
    insertar(a, idUsuario, idEspacio, idProfesor, idCarrera, otraCarreraTexto) {
      const r = {
        ID_Asignacion: DB.nextId('tb_asignacion', 'ID_Asignacion'), TipoUsuario: a.tipoSolicitante, NombreSolicitante: a.nombreSolicitante, Materia: a.materia, Grupo: a.grupo,
        NumAlumnos: parseInt(a.numAlumnos, 10), Fecha: U.fechaISO(a.fecha), HoraInicio: t8(a.horaInicio), HoraTermino: t8(a.horaTermino), Actividad: a.actividad, Estado: 'Asignado',
        JustificacionCancelacion: null, OtraCarrera: otraCarreraTexto || null, ID_Carrera: idCarrera == null ? null : idCarrera, ID_Profesor: idProfesor == null ? null : idProfesor, ID_Usuario: idUsuario, ID_Espacio: idEspacio,
      };
      DB.t('tb_asignacion').push(r); DB.save(); a.idAsignacion = r.ID_Asignacion; a.id = idTxt(r.ID_Asignacion); return true;
    },
    actualizar(id, a, idUsuario, idEspacio, idProfesor, idCarrera, otraCarreraTexto) {
      const r = DB.t('tb_asignacion').find((x) => x.ID_Asignacion === id); if (!r) return false;
      Object.assign(r, {
        TipoUsuario: a.tipoSolicitante, NombreSolicitante: a.nombreSolicitante, Materia: a.materia, Grupo: a.grupo, NumAlumnos: parseInt(a.numAlumnos, 10), Fecha: U.fechaISO(a.fecha),
        HoraInicio: t8(a.horaInicio), HoraTermino: t8(a.horaTermino), Actividad: a.actividad, OtraCarrera: otraCarreraTexto || null,
        ID_Carrera: idCarrera == null ? null : idCarrera, ID_Profesor: idProfesor == null ? null : idProfesor, ID_Usuario: idUsuario, ID_Espacio: idEspacio,
      });
      DB.save(); return true;
    },
    listarTodas() {
      return DB.t('tb_asignacion').map(mapAsignacion).sort((a, b) => (b.fechaISO + b.horaInicio).localeCompare(a.fechaISO + a.horaInicio));
    },
    contarDeHoy() { const h = U.hoy(); return DB.t('tb_asignacion').filter((a) => a.Fecha === h && a.Estado !== 'Cancelado').length; },
    listarDeHoy() {
      const h = U.hoy();
      return DB.t('tb_asignacion').filter((a) => a.Fecha === h && a.Estado !== 'Cancelado').map(mapAsignacion).sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    },
    /** [{idAsignacion, fecha:'yyyy-MM-dd', horaInicio:'HH:mm', horaTermino, espacio, docente, materia, estado}] */
    listarParaHorario(idEspacio, desde, hasta) {
      return DB.t('tb_asignacion').filter((a) => a.Fecha >= desde && a.Fecha <= hasta && ACTIVAS.includes(a.Estado) && (idEspacio == null || a.ID_Espacio === idEspacio))
        .map((a) => {
          const m = mapAsignacion(a);
          return { idAsignacion: a.ID_Asignacion, fecha: a.Fecha, horaInicio: U.hhmm(a.HoraInicio), horaTermino: U.hhmm(a.HoraTermino), espacio: m.espacio, docente: m.profesor !== '—' ? m.profesor : (a.NombreSolicitante || ''), materia: a.Materia || '', estado: a.Estado };
        }).sort((x, y) => (x.fecha + x.horaInicio).localeCompare(y.fecha + y.horaInicio));
    },
    insertarRapido(idUsuario, idEspacio, fecha, horaInicio, horaTermino, tipoSolicitante, nombreSolicitante, materia) {
      const r = {
        ID_Asignacion: DB.nextId('tb_asignacion', 'ID_Asignacion'), TipoUsuario: tipoSolicitante, NombreSolicitante: nombreSolicitante, Materia: blankToNull(materia), Grupo: null, NumAlumnos: null, Fecha: fecha,
        HoraInicio: t8(horaInicio), HoraTermino: t8(horaTermino), Actividad: null, Estado: 'Asignado', JustificacionCancelacion: null, OtraCarrera: null, ID_Carrera: null, ID_Profesor: null, ID_Usuario: idUsuario, ID_Espacio: idEspacio,
      };
      DB.t('tb_asignacion').push(r); DB.save(); return true;
    },
    cancelar(id, justificacion) { const a = DB.t('tb_asignacion').find((x) => x.ID_Asignacion === id); if (!a) return false; a.Estado = 'Cancelado'; if (justificacion) a.JustificacionCancelacion = justificacion; DB.save(); return true; },
    eliminar(id) { const t = DB.t('tb_asignacion'); const i = t.findIndex((x) => x.ID_Asignacion === id); if (i < 0) return false; t.splice(i, 1); DB.save(); return true; },
    /** true si ya hay una asignacion activa que se traslapa en ese espacio/fecha/hora */
    hayTraslape(idEspacio, fechaISO, ini, fin, idExcluir) {
      return DB.t('tb_asignacion').some((a) => a.ID_Espacio === idEspacio && a.Fecha === fechaISO && ACTIVAS.includes(a.Estado) && a.ID_Asignacion !== idExcluir &&
        U.minutos(ini) < U.minutos(a.HoraTermino) && U.minutos(fin) > U.minutos(a.HoraInicio));
    },
  };

  /* ---------------------------------------------------------------- ConsultaDAO */
  SIGAL.ConsultaDAO = {
    /** filtros: {idProfesor,idCarrera,idEspacio,solicitante,materia,grupo,estado,fechaDesde,fechaHasta} (fechas yyyy-MM-dd) */
    buscar(f) {
      f = f || {};
      const like = (v, q) => String(v || '').toLowerCase().includes(String(q).toLowerCase());
      return DB.t('tb_asignacion').filter((a) =>
        (f.idProfesor == null || a.ID_Profesor === f.idProfesor) && (f.idCarrera == null || a.ID_Carrera === f.idCarrera) && (f.idEspacio == null || a.ID_Espacio === f.idEspacio) &&
        (U.blank(f.solicitante) || like(a.NombreSolicitante, f.solicitante)) && (U.blank(f.materia) || like(a.Materia, f.materia)) && (U.blank(f.grupo) || like(a.Grupo, f.grupo)) &&
        (U.blank(f.estado) || a.Estado === f.estado) && (!f.fechaDesde || a.Fecha >= f.fechaDesde) && (!f.fechaHasta || a.Fecha <= f.fechaHasta))
        .map(mapAsignacion).sort((a, b) => (b.fechaISO + b.horaInicio).localeCompare(a.fechaISO + a.horaInicio))
        .map((m) => ({
          idAsignacion: m.idAsignacion, fecha: m.fecha, fechaISO: m.fechaISO, horario: `${m.horaInicio} - ${m.horaTermino}`, espacio: m.espacio,
          solicitante: m.profesor !== '—' ? m.profesor : m.nombreSolicitante, grupo: m.grupo, estado: m.estado, motivo: m.actividad, carrera: m.carrera, materia: m.materia,
        }));
    },
  };

  /* ---------------------------------------------------------------- ReporteDAO */
  SIGAL.ReporteDAO = {
    HORAS_OPERACION_DIA: 14,
    listarEspacios() { return SIGAL.AsignacionDAO.listarEspacios(); },
    diasHabiles(desde, hasta) {
      let n = 0; let c = U.parseISO(desde); const end = U.parseISO(hasta);
      while (c <= end) { const d = c.getDay(); if (d !== 0 && d !== 6) n++; c.setDate(c.getDate() + 1); }
      return Math.max(n, 1);
    },
    /** desde/hasta 'yyyy-MM-dd'. Devuelve {totalEspacios, espaciosConAsignaciones, promedioAsignacionesPorEspacio, espacioMasAsignado, filas:[{espacio,horasDisponibles,horasOcupadas,porcentajeOcupacion,porcentajeTexto}]} */
    generar(desde, hasta, idEspacioFiltro) {
      const disp = this.diasHabiles(desde, hasta) * this.HORAS_OPERACION_DIA;
      const esp = DB.t('tb_espacio').filter((e) => idEspacioFiltro == null || e.ID_Espacio === idEspacioFiltro).sort((a, b) => byName(a.NombreEspacio, b.NombreEspacio));
      let conAsg = 0, total = 0, masAsignado = '—', max = 0;
      const filas = esp.map((e) => {
        const as = DB.t('tb_asignacion').filter((a) => a.ID_Espacio === e.ID_Espacio && a.Estado !== 'Cancelado' && a.Fecha >= desde && a.Fecha <= hasta);
        const horas = as.reduce((s, a) => s + (U.minutos(a.HoraTermino) - U.minutos(a.HoraInicio)), 0) / 60;
        if (as.length > 0) { conAsg++; total += as.length; }
        if (as.length > max) { max = as.length; masAsignado = e.NombreEspacio; }
        const pct = disp > 0 ? (horas / disp) * 100 : 0;
        return { espacio: e.NombreEspacio, horasDisponibles: disp, horasOcupadas: horas, porcentajeOcupacion: pct, porcentajeTexto: pct.toFixed(1) + '%' };
      });
      return { totalEspacios: esp.length, espaciosConAsignaciones: conAsg, promedioAsignacionesPorEspacio: conAsg === 0 ? 0 : total / conAsg, espacioMasAsignado: masAsignado, filas };
    },
  };
})();
