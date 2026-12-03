/* SIGAL web - modulo "Asignaciones": alta/edicion de reservaciones, tabla y disponibilidad */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const TIPOS_SOLICITANTE = ['Profesor', 'Administrativo', 'Alumno', 'Otro'];
  const POR_PAGINA = 12;

  class AsignacionesController extends Controller {
    initialize() {
      this.asignacionEnEdicion = null;
      this.asignaciones = [];
      this.mapaEspacios = {};
      this.mapaProfesores = {};
      this.mapaCarreras = {};
      this.pagina = 0;

      this._cargarCombos();
      this._configurarTabla();
      if (this.pager.paginacion) this.pager.paginacion.onChange((p) => { this.pagina = p; this._renderPagina(); });
      this._configurarToggleOtraCarrera();
      this._conectarBusqueda();
      this._cargarDatos();
      this._actualizarDisponibilidad();

      const guardar = this.el.btnGuardar;
      if (guardar && !guardar.querySelector('.text')) this.text('btnGuardar', '✓  Guardar asignación');
    }

    /* ------------------------------------------------------------ combos */
    _mapa(items) {
      const map = {};
      items.forEach((i) => { map[i.label] = i.value; });
      return map;
    }

    _cargarCombos() {
      this.combo.cmbSolicitante.setItems(TIPOS_SOLICITANTE.map((t) => ({ label: t, value: t })));

      this.mapaProfesores = this._mapa(SIGAL.AsignacionDAO.listarProfesores());
      this.combo.cmbProfesor.setItems(Object.keys(this.mapaProfesores).map((k) => ({ label: k, value: k })));

      this.mapaEspacios = this._mapa(SIGAL.AsignacionDAO.listarEspacios());
      this.combo.cmbEspacio.setItems(Object.keys(this.mapaEspacios).map((k) => ({ label: k, value: k })));

      this.mapaCarreras = this._mapa(SIGAL.AsignacionDAO.listarCarreras());
      this.combo.cmbCarrera.setItems(Object.keys(this.mapaCarreras).map((k) => ({ label: k, value: k })));
    }

    _configurarToggleOtraCarrera() {
      const chk = this.el.chkOtraCarrera;
      if (!chk) return;
      chk.addEventListener('change', () => {
        const marcado = chk.checked;
        this.show('txtOtraCarrera', marcado);
        this.combo.cmbCarrera.setDisabled(marcado);
        if (marcado) this.combo.cmbCarrera.clear(true);
        else this.setValue('txtOtraCarrera', '');
      });

      const chkSin = this.el.chkSinProfesor;
      if (chkSin) chkSin.addEventListener('change', () => {
        this.combo.cmbProfesor.setDisabled(chkSin.checked);
        if (chkSin.checked) this.combo.cmbProfesor.clear(true);
      });
    }

    /* ------------------------------------------------------------ datos / tabla */
    _cargarDatos() {
      this.asignaciones = SIGAL.AsignacionDAO.listarTodas();
      this.pagina = 0;
      this._renderPagina();
    }

    _configurarTabla() {
      this.table.tablaAsignaciones.setColumns({
        colId: (a) => a.id,
        colFecha: (a) => a.fecha,
        colHora: (a) => `${a.horaInicio} - ${a.horaTermino}`,
        colEspacio: (a) => a.espacio,
        colSolicitante: (a) => {
          const tipo = a.tipoSolicitante || 'Otro';
          const cl = { Profesor: 'tag-profesor', Administrativo: 'tag-administrativo', Alumno: 'tag-alumno' }[tipo] || 'tag-otro';
          return { html: `<span class="${cl}">${U.esc(tipo)}</span>` };
        },
        colProfesor: (a) => a.profesor,
        colMateria: (a) => a.materia,
        colGrupo: (a) => a.grupo,
        colActividad: (a) => a.actividad,
        colEstado: (a) => {
          const cl = { Ocupado: 'badge-confirmada', Libre: 'badge-confirmada', Asignado: 'badge-pendiente' }[a.estado] || 'badge-cancelada';
          return { html: `<span class="badge ${cl}">${U.esc(a.estado)}</span>` };
        },
        colAcciones: (a) => this._acciones(a),
      });
      this.table.tablaAsignaciones.setPlaceholderText('No hay asignaciones registradas');
    }

    _acciones(a) {
      const box = document.createElement('div');
      box.className = 'fx-hbox';
      box.style.gap = '4px';
      box.style.justifyContent = 'flex-start';

      const mk = (txt, title, cls, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'table-action-btn' + (cls ? ' ' + cls : '');
        b.textContent = txt;
        b.title = title;
        b.addEventListener('click', fn);
        return b;
      };
      box.appendChild(mk('👁', 'Ver detalle', '', () => this.onVerAsignacion(a)));
      box.appendChild(mk('✎', 'Editar', '', () => this.onEditarAsignacion(a)));
      box.appendChild(mk('🗑', 'Eliminar', 'table-action-btn-danger', () => this.onEliminarAsignacion(a)));
      return box;
    }

    _conectarBusqueda() {
      if (this.el.txtBuscar) this.el.txtBuscar.addEventListener('input', () => { this.pagina = 0; this._renderPagina(); });
    }

    _filtradas() {
      const q = (this.el.txtBuscar ? this.el.txtBuscar.value : '').trim().toLowerCase();
      if (!q) return this.asignaciones;
      return this.asignaciones.filter((a) => [
        a.id, a.fecha, a.espacio, a.nombreSolicitante, a.profesor, a.materia, a.grupo, a.actividad, a.estado, a.tipoSolicitante,
      ].some((v) => String(v || '').toLowerCase().includes(q)));
    }

    _renderPagina() {
      const items = this._filtradas();
      const paginas = Math.max(1, Math.ceil(items.length / POR_PAGINA));
      if (this.pagina >= paginas) this.pagina = paginas - 1;
      const inicio = this.pagina * POR_PAGINA;
      this.table.tablaAsignaciones.setItems(items.slice(inicio, inicio + POR_PAGINA));
      if (this.pager.paginacion) {
        this.pager.paginacion.setPageCount(paginas);
        this.pager.paginacion.setPage(this.pagina, true);
      }
    }

    /* ------------------------------------------------------------ disponibilidad */
    _actualizarDisponibilidad() {
      const espacios = SIGAL.EspacioDAO.listarTodos();
      const contar = (estado) => espacios.filter((e) => e.estado === estado).length;
      this.text('lblDisponibles', String(contar('Disponible')));
      this.text('lblOcupados', String(contar('Ocupado')));
      this.text('lblMantenimiento', String(contar('En mantenimiento')));

      let cancelados = 0;
      try {
        const hoy = U.hoy();
        cancelados = (SIGAL.DB.t('tb_asignacion') || []).filter((a) => a.Fecha === hoy && a.Estado === 'Cancelado').length;
      } catch (e) { cancelados = 0; }
      this.text('lblCancelados', String(cancelados));
    }

    onVerMasDisponibilidad() {
      if (this.menu) this.menu.abrirModulo('fx_disponibilidad');
    }

    /* ------------------------------------------------------------ acciones de fila */
    async onVerAsignacion(a) {
      if (!a) return;
      await UI.info('Detalle de asignación', `${a.id} · ${a.espacio} · ${a.fecha}\n${a.horaInicio} - ${a.horaTermino}\nSolicitante: ${a.nombreSolicitante} (${a.tipoSolicitante})\nEstado: ${a.estado}`);
    }

    onEditarAsignacion(a) {
      if (!a) return;
      this.combo.cmbSolicitante.setValue(a.tipoSolicitante, true);
      this.setValue('txtNombreSolicitante', a.nombreSolicitante);

      const sinProfesor = a.profesor === '—' || !a.idProfesor;
      this.el.chkSinProfesor.checked = sinProfesor;
      this.combo.cmbProfesor.setDisabled(sinProfesor);
      if (sinProfesor) this.combo.cmbProfesor.clear(true);
      else this.combo.cmbProfesor.setValue(a.profesor, true);

      this.combo.cmbEspacio.setValue(a.espacio, true);

      const carreraReconocida = Object.prototype.hasOwnProperty.call(this.mapaCarreras, a.carrera);
      this.el.chkOtraCarrera.checked = !carreraReconocida;
      this.combo.cmbCarrera.setValue(carreraReconocida ? a.carrera : null, true);
      this.combo.cmbCarrera.setDisabled(!carreraReconocida);
      this.setValue('txtOtraCarrera', carreraReconocida ? '' : a.carrera);
      this.show('txtOtraCarrera', !carreraReconocida);

      this.setValue('txtMateria', a.materia);
      this.setValue('txtGrupo', a.grupo);
      this.setValue('txtNumAlumnos', a.numAlumnos);
      this.setValue('dpFecha', a.fechaISO || U.fechaISO(a.fecha));
      this.setValue('txtHoraInicio', a.horaInicio);
      this.setValue('txtHoraTermino', a.horaTermino);
      this.setValue('txtActividad', a.actividad);

      this.asignacionEnEdicion = a;
      this.text('btnGuardar', '✎  Actualizar asignación');
    }

    async onEliminarAsignacion(a) {
      if (!a) return;
      const ok = await UI.confirm('Eliminar asignación', `¿Eliminar la asignación ${a.id}?`, { ok: 'Eliminar' });
      if (!ok) return;
      if (!SIGAL.AsignacionDAO.eliminar(a.idAsignacion)) {
        await UI.error('No se pudo eliminar', `Ocurrió un problema al eliminar la asignación ${a.id} de la base de datos.`);
        return;
      }
      this._cargarDatos();
      this._actualizarDisponibilidad();
    }

    /* ------------------------------------------------------------ guardar */
    async onGuardarAsignacion() {
      const tipo = this.combo.cmbSolicitante.getValue();
      const nombre = this.value('txtNombreSolicitante').trim();
      const espacioLabel = this.combo.cmbEspacio.getValue();
      const materia = this.value('txtMateria').trim();
      const grupo = this.value('txtGrupo').trim();
      const numAlumnos = this.value('txtNumAlumnos').trim();
      const fecha = this.value('dpFecha');
      const horaInicio = this.value('txtHoraInicio').trim();
      const horaTermino = this.value('txtHoraTermino').trim();
      const actividad = this.value('txtActividad').trim();

      if (!tipo || !nombre || !espacioLabel || !materia || !grupo || !numAlumnos || !fecha || !horaInicio || !horaTermino || !actividad) {
        await UI.warn('Campos incompletos', 'Por favor llena todos los campos obligatorios (*) antes de guardar.');
        return;
      }
      if (!/^\d+$/.test(numAlumnos)) {
        await UI.warn('Número de alumnos inválido', 'Escribe solo números en "Número de alumnos".');
        return;
      }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horaInicio) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(horaTermino)) {
        await UI.warn('Horario inválido', 'Escribe las horas en formato HH:MM (por ejemplo 08:00).');
        return;
      }
      if (U.minutos(horaInicio) >= U.minutos(horaTermino)) {
        await UI.warn('Horario inválido', 'La hora de término debe ser posterior a la hora de inicio.');
        return;
      }

      const idEspacio = this.mapaEspacios[espacioLabel];
      if (idEspacio == null) {
        await UI.error('Espacio inválido', 'No se encontró el espacio seleccionado en la base de datos.');
        return;
      }

      const sinProfesor = this.el.chkSinProfesor.checked;
      const idProfesor = sinProfesor ? null : (this.mapaProfesores[this.combo.cmbProfesor.getValue()] || null);

      if (this.el.chkOtraCarrera.checked && !this.value('txtOtraCarrera').trim()) {
        await UI.warn('Falta la carrera', 'Escribe el nombre de la carrera en "Otra carrera".');
        return;
      }
      const idCarrera = this.el.chkOtraCarrera.checked ? null : (this.mapaCarreras[this.combo.cmbCarrera.getValue()] || null);
      const otraCarrera = this.el.chkOtraCarrera.checked ? this.value('txtOtraCarrera').trim() : null;

      const idUsuario = this.menu ? this.menu.getIdUsuarioActual() : 0;
      if (idUsuario <= 0) {
        await UI.error('Sesión no encontrada', 'No se pudo identificar al usuario en sesión. Vuelve a iniciar sesión e inténtalo de nuevo.');
        return;
      }

      const datos = {
        tipoSolicitante: tipo, nombreSolicitante: nombre, espacio: espacioLabel,
        profesor: sinProfesor ? '—' : (this.combo.cmbProfesor.getValue() || '—'),
        carrera: otraCarrera || (this.combo.cmbCarrera.getValue() || '—'),
        materia, grupo, numAlumnos, fecha: U.fechaUI(fecha), horaInicio, horaTermino, actividad, estado: 'Asignado',
      };

      if (SIGAL.AsignacionDAO.hayTraslape(idEspacio, fecha, horaInicio, horaTermino, this.asignacionEnEdicion ? this.asignacionEnEdicion.idAsignacion : null)) {
        await UI.warn('Horario ocupado', 'Ya existe una asignación activa en ese espacio con un horario que se traslapa.');
        return;
      }

      let guardada;
      let mensaje;
      if (this.asignacionEnEdicion) {
        guardada = SIGAL.AsignacionDAO.actualizar(this.asignacionEnEdicion.idAsignacion, datos, idUsuario, idEspacio, idProfesor, idCarrera, otraCarrera);
        mensaje = `La asignación ${this.asignacionEnEdicion.id} se actualizó correctamente.`;
      } else {
        guardada = SIGAL.AsignacionDAO.insertar(datos, idUsuario, idEspacio, idProfesor, idCarrera, otraCarrera);
        mensaje = `La asignación ${datos.id || ''} se registró correctamente.`;
      }

      if (!guardada) {
        await UI.error('No se pudo guardar', 'Ocurrió un problema al guardar la asignación en la base de datos.');
        return;
      }

      this._cargarDatos();
      this.onLimpiar();
      this._actualizarDisponibilidad();
      await UI.success('Asignación guardada', mensaje);
    }

    onLimpiar() {
      this.combo.cmbSolicitante.clear(true);
      this.setValue('txtNombreSolicitante', '');
      this.combo.cmbProfesor.clear(true);
      this.el.chkSinProfesor.checked = false;
      this.combo.cmbProfesor.setDisabled(false);
      this.combo.cmbEspacio.clear(true);
      this.combo.cmbCarrera.clear(true);
      this.el.chkOtraCarrera.checked = false;
      this.setValue('txtOtraCarrera', '');
      this.show('txtOtraCarrera', false);
      this.combo.cmbCarrera.setDisabled(false);
      this.setValue('txtMateria', '');
      this.setValue('txtGrupo', '');
      this.setValue('txtNumAlumnos', '');
      this.setValue('dpFecha', '');
      this.setValue('txtHoraInicio', '');
      this.setValue('txtHoraTermino', '');
      this.setValue('txtActividad', '');
      this.asignacionEnEdicion = null;
      this.text('btnGuardar', '✓  Guardar asignación');
    }
  }

  SIGAL.controllers.AsignacionesController = AsignacionesController;
})();
