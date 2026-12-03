/* SIGAL web - modulo "Horarios": cuadricula semanal/diaria de ocupacion y asignacion rapida */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const HORAS_MATUTINO = ['8:00-8:50', '9:00-9:50', '10:00-10:50', '11:00-11:50', '11:50-12:20', '12:20-13:10', '13:15-14:05', '14:10-15:00', '15:10-16:00'];
  const HORAS_VESPERTINO = ['16:00-16:50', '17:00-17:50', '17:50-18:20', '18:20-19:10', '19:10-20:00', '20:05-20:55', '21:00-22:00'];
  const TODAS_LAS_HORAS = HORAS_MATUTINO.concat(HORAS_VESPERTINO);
  const TIPOS_SOLICITANTE = ['Profesor', 'Administrativo', 'Alumno', 'Otro'];

  const minutos = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

  class HorarioController extends Controller {
    initialize() {
      this.todosLosEspacios = SIGAL.EspacioDAO.listarTodos();
      this.mapaEspacios = {};
      this.todosLosEspacios.forEach((e) => { this.mapaEspacios[e.nombre] = e.idEspacio; });
      this.celdas = {};
      this.celdaAsignacion = {};

      this._cargarTipos();
      this._configurarEspacios('');

      this.setValue('dpFecha', U.hoy());

      this.combo.cmbTipoEspacio.onChange(() => this._configurarEspacios(this.combo.cmbTipoEspacio.getValue()));

      [this.el.tglDiaria, this.el.tglSemanal, this.el.tglMensual].forEach((b) => {
        if (b) b.addEventListener('click', () => this._renderizar());
      });
      if (this.el.dpFecha) this.el.dpFecha.addEventListener('change', () => this._renderizar());

      this._renderizar();
    }

    /* ------------------------------------------------------------ combos */
    _cargarTipos() {
      const tipos = [...new Set(this.todosLosEspacios.map((e) => e.tipo))].sort((a, b) => a.localeCompare(b, 'es'));
      this.combo.cmbTipoEspacio.setItems([{ label: 'Todos los tipos', value: '' }].concat(tipos.map((t) => ({ label: t, value: t }))));
      this.combo.cmbTipoEspacio.setValue('', true);
    }

    _configurarEspacios(tipo) {
      const nombres = this.todosLosEspacios
        .filter((e) => !tipo || e.tipo === tipo)
        .map((e) => e.nombre)
        .sort((a, b) => a.localeCompare(b, 'es'));
      this.combo.cmbEspacio.setItems([{ label: 'Todos los espacios', value: '' }].concat(nombres.map((n) => ({ label: n, value: n }))));
      this.combo.cmbEspacio.setValue('', true);
    }

    _vista() {
      if (this.el.tglDiaria && this.el.tglDiaria.classList.contains('selected')) return 'diaria';
      if (this.el.tglMensual && this.el.tglMensual.classList.contains('selected')) return 'mensual';
      return 'semanal';
    }

    /* ------------------------------------------------------------ fechas */
    _fechaBase() {
      const iso = this.value('dpFecha');
      return iso ? U.parseISO(iso) : new Date();
    }

    _lunesDeLaSemana() {
      const base = this._fechaBase();
      const idx = (base.getDay() + 6) % 7; // Lunes = 0
      const lunes = new Date(base.getFullYear(), base.getMonth(), base.getDate() - idx);
      return lunes;
    }

    _fechaParaDia(diaNombre) {
      const idx = DIAS.indexOf(diaNombre);
      const lunes = this._lunesDeLaSemana();
      return new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + Math.max(idx, 0));
    }

    _nombreDiaDeISO(iso) {
      const d = U.parseISO(iso);
      const idx = (d.getDay() + 6) % 7;
      return idx >= 0 && idx < DIAS.length ? DIAS[idx] : null;
    }

    _diasVisibles() {
      if (this._vista() === 'diaria') {
        const base = this._fechaBase();
        const idx = (base.getDay() + 6) % 7;
        return idx >= 0 && idx < DIAS.length ? [DIAS[idx]] : [];
      }
      return DIAS.slice();
    }

    _seSolapan(slot, ini, fin) {
      const [a, b] = slot.split('-');
      return minutos(a) < minutos(fin) && minutos(b) > minutos(ini);
    }

    /* ------------------------------------------------------------ datos */
    _mostrarEspacioEnDetalle() { return !this.combo.cmbEspacio.getValue(); }

    _cargarAsignaciones(diasVisibles) {
      if (!diasVisibles.length) return;
      const desde = U.iso(this._fechaParaDia(diasVisibles[0]));
      const hasta = U.iso(this._fechaParaDia(diasVisibles[diasVisibles.length - 1]));
      const espacio = this.combo.cmbEspacio.getValue();
      const idEspacio = espacio ? this.mapaEspacios[espacio] : null;
      const mostrarEspacio = this._mostrarEspacioEnDetalle();

      const asignaciones = SIGAL.AsignacionDAO.listarParaHorario(idEspacio, desde, hasta);
      asignaciones.forEach((a) => {
        const dia = this._nombreDiaDeISO(a.fecha);
        if (!dia || !diasVisibles.includes(dia)) return;

        TODAS_LAS_HORAS.forEach((hora) => {
          if (!this._seSolapan(hora, a.horaInicio, a.horaTermino)) return;
          let detalle = '';
          if (mostrarEspacio) detalle += a.espacio;
          const quien = a.docente || '';
          const materia = a.materia || '';
          const personaMateria = !quien ? materia : (!materia ? quien : `${quien} - ${materia}`);
          if (personaMateria) detalle += (detalle ? ': ' : '') + personaMateria;

          const clave = `${dia}|${hora}`;
          this.celdas[clave] = { estado: a.estado === 'Ocupado' ? 'Ocupado' : 'Asignado', detalle };
          this.celdaAsignacion[clave] = a;
        });
      });
    }

    /* ------------------------------------------------------------ render */
    _renderizar() {
      const cont = this.el.contenedorGrid;
      if (!cont) return;
      cont.innerHTML = '';
      this.celdas = {};
      this.celdaAsignacion = {};

      if (this._vista() === 'mensual') {
        cont.appendChild(this._aviso('🗓', 'Vista mensual', 'La vista mensual no está disponible en este preview. Usa "Diaria" o "Semanal".'));
        return;
      }

      const dias = this._diasVisibles();
      if (!dias.length) {
        cont.appendChild(this._aviso('', '', 'No hay horario configurado para el domingo.'));
        return;
      }

      this._cargarAsignaciones(dias);
      this._renderGrid(dias);
    }

    _aviso(icono, titulo, texto) {
      const box = document.createElement('div');
      box.className = 'fx-vbox';
      box.style.alignItems = 'center';
      box.style.justifyContent = 'center';
      box.style.gap = '8px';
      box.style.padding = '60px';
      if (icono) {
        const i = document.createElement('div');
        i.className = 'label empty-icon';
        i.innerHTML = `<span class="text">${icono}</span>`;
        box.appendChild(i);
      }
      if (titulo) {
        const t = document.createElement('div');
        t.className = 'label empty-title';
        t.innerHTML = `<span class="text">${U.esc(titulo)}</span>`;
        box.appendChild(t);
      }
      if (texto) {
        const t = document.createElement('div');
        t.className = 'label empty-text fx-wrap';
        t.innerHTML = `<span class="text">${U.esc(texto)}</span>`;
        box.appendChild(t);
      }
      return box;
    }

    _label(texto, cls) {
      const l = document.createElement('div');
      l.className = `label ${cls}`;
      l.innerHTML = `<span class="text">${U.esc(texto)}</span>`;
      return l;
    }

    _renderGrid(dias) {
      const grid = document.createElement('div');
      grid.className = 'horario-grid fx-grid';
      grid.style.gridTemplateColumns = `110px repeat(${dias.length}, minmax(0, 1fr))`;

      grid.appendChild(this._label('Hr.', 'grid-header-cell'));
      dias.forEach((d) => grid.appendChild(this._label(d, 'grid-header-cell')));

      HORAS_MATUTINO.forEach((hora) => {
        grid.appendChild(this._label(hora, 'grid-hora-cell'));
        dias.forEach((dia) => grid.appendChild(this._celdaEstado(dia, hora)));
      });

      const divisor = this._label('Horario vespertino', 'divisor-vespertino');
      divisor.style.gridColumn = `1 / -1`;
      grid.appendChild(divisor);

      HORAS_VESPERTINO.forEach((hora) => {
        grid.appendChild(this._label(hora, 'grid-hora-cell'));
        dias.forEach((dia) => grid.appendChild(this._celdaEstado(dia, hora)));
      });

      this.el.contenedorGrid.appendChild(grid);
    }

    _celdaEstado(dia, hora) {
      const celda = this.celdas[`${dia}|${hora}`] || { estado: 'Libre', detalle: '' };
      const caja = document.createElement('div');
      caja.className = 'fx-vbox grid-cell cell-' + celda.estado.toLowerCase().replace('ó', 'o').replace('í', 'i');
      caja.style.alignItems = 'center';
      caja.style.justifyContent = 'center';
      caja.style.padding = '10px 6px';
      caja.style.cursor = 'pointer';

      caja.appendChild(this._label(celda.estado, 'cell-estado-text'));
      if (celda.detalle) {
        const d = this._label(celda.detalle, 'cell-detalle-text fx-wrap');
        caja.appendChild(d);
      }
      caja.addEventListener('click', () => this._clickCelda(dia, hora));
      return caja;
    }

    /* ------------------------------------------------------------ interaccion */
    async _clickCelda(dia, hora) {
      const celda = this.celdas[`${dia}|${hora}`] || { estado: 'Libre', detalle: '' };
      if (celda.estado === 'Libre') {
        const datos = await this._dialogoAsignacion(dia, hora, false);
        if (datos) {
          if (this._registrar(datos)) this._renderizar();
        }
        return;
      }

      const ok = await UI.confirm('Liberar espacio', `Esta celda está ${celda.estado.toLowerCase()} (${celda.detalle}).\n¿Deseas liberarla?`, { ok: 'Liberar' });
      if (!ok) return;
      const asignacion = this.celdaAsignacion[`${dia}|${hora}`];
      if (!asignacion) { this._renderizar(); return; }
      if (SIGAL.AsignacionDAO.cancelar(asignacion.idAsignacion)) this._renderizar();
      else await UI.warn('No se pudo liberar', 'Ocurrió un problema al cancelar la asignación en la base de datos.');
    }

    async onNuevaAsignacion() {
      const datos = await this._dialogoAsignacion(null, null, true);
      if (!datos) return;
      const { dia, hora } = datos;

      if (this.combo.cmbEspacio.getValue()) {
        const existente = this.celdas[`${dia}|${hora}`];
        if (existente && existente.estado !== 'Libre') {
          await UI.warn('Horario ocupado', `El espacio ya está ${existente.estado.toLowerCase()} el ${dia} en el horario ${hora}. Elige otro horario.`);
          return;
        }
      }

      if (this._registrar(datos)) {
        if (this.el.tglSemanal) {
          [this.el.tglDiaria, this.el.tglSemanal, this.el.tglMensual].forEach((b) => b && b.classList.toggle('selected', b === this.el.tglSemanal));
        }
        this._renderizar();
      }
    }

    _registrar(datos) {
      const idEspacio = this.mapaEspacios[datos.espacio];
      if (idEspacio == null) { UI.warn('Espacio inválido', 'No se encontró el espacio seleccionado en la base de datos.'); return false; }
      const idUsuario = this.menu ? this.menu.getIdUsuarioActual() : 0;
      if (idUsuario <= 0) { UI.warn('Sesión no encontrada', 'No se pudo identificar al usuario en sesión. Vuelve a iniciar sesión e inténtalo de nuevo.'); return false; }

      const fecha = U.iso(this._fechaParaDia(datos.dia));
      const [ini, fin] = datos.hora.split('-');
      const guardada = SIGAL.AsignacionDAO.insertarRapido(idUsuario, idEspacio, fecha, ini, fin, datos.tipo, datos.docente, datos.materia);
      if (!guardada) UI.warn('No se pudo guardar', 'Ocurrió un problema al guardar la asignación en la base de datos.');
      return guardada;
    }

    /* ------------------------------------------------------------ dialogo */
    _dialogoAsignacion(diaFijo, horaFijo, permitirElegirDiaHora) {
      const content = document.createElement('div');
      content.style.display = 'flex';
      content.style.flexDirection = 'column';
      content.style.gap = '10px';
      content.style.padding = '6px 26px 4px';

      const field = (label, control) => {
        const wrap = document.createElement('label');
        wrap.style.display = 'flex';
        wrap.style.flexDirection = 'column';
        wrap.style.gap = '5px';
        wrap.style.fontSize = '11px';
        wrap.style.fontWeight = '700';
        wrap.style.color = '#9db4d1';
        wrap.textContent = label;
        wrap.appendChild(control);
        content.appendChild(wrap);
        return control;
      };
      const select = (opciones, valor) => {
        const s = document.createElement('select');
        opciones.forEach((o) => {
          const opt = document.createElement('option');
          opt.value = o.value == null ? o : o;
          opt.textContent = o.label == null ? o : o.label;
          s.appendChild(opt);
        });
        if (valor != null) s.value = valor;
        return s;
      };
      const input = (placeholder) => {
        const i = document.createElement('input');
        i.type = 'text';
        i.placeholder = placeholder;
        return i;
      };

      let selDia = null, selHora = null;
      if (permitirElegirDiaHora) {
        selDia = field('Día', select(DIAS, DIAS[0]));
        selHora = field('Horario', select(TODAS_LAS_HORAS, TODAS_LAS_HORAS[0]));
      }

      const espacioActual = this.combo.cmbEspacio.getValue();
      const nombresEspacios = Object.keys(this.mapaEspacios).sort((a, b) => a.localeCompare(b, 'es'));
      const selEspacio = field('Espacio', select(nombresEspacios, espacioActual || nombresEspacios[0]));
      if (espacioActual) selEspacio.disabled = true;

      const selTipo = field('Tipo de solicitante', select(TIPOS_SOLICITANTE, 'Profesor'));
      const txtDocente = field('Docente / Solicitante', input('Ej. Ing. Juan Pérez'));
      const txtMateria = field('Materia (opcional)', input('Ej. Programación II'));

      const enlace = document.createElement('button');
      enlace.type = 'button';
      enlace.className = 'button dialog-link';
      enlace.style.cssText = 'background:none;border:0;color:#4fc3ff;text-align:left;padding:6px 0;cursor:pointer;font-size:11.5px;';
      enlace.textContent = '¿Necesitas más datos? Ir a Nueva asignación →';
      enlace.addEventListener('click', () => {
        const scrim = content.closest('.modal-scrim');
        if (scrim) scrim.remove();
        if (this.menu) this.menu.abrirModulo('fx_asignaciones');
      });
      content.appendChild(enlace);

      return UI.dialog({
        type: 'confirmation',
        title: permitirElegirDiaHora ? 'Nueva asignación' : `Asignar ${diaFijo} · ${horaFijo}`,
        content,
        styleClass: 'dialog-asignacion',
        buttons: [
          { label: 'Cancelar', value: null, cancel: true },
          {
            label: 'Asignar',
            value: () => ({
              dia: permitirElegirDiaHora ? selDia.value : diaFijo,
              hora: permitirElegirDiaHora ? selHora.value : horaFijo,
              espacio: selEspacio.value,
              tipo: selTipo.value,
              docente: txtDocente.value.trim(),
              materia: txtMateria.value.trim(),
            }),
            default: true,
            validate: () => {
              if (!selEspacio.value) { UI.warn('Falta el espacio', 'Selecciona el espacio que quieres asignar.'); return false; }
              if (!txtDocente.value.trim()) { UI.warn('Datos incompletos', 'Captura el nombre del docente o solicitante para asignar el espacio.'); return false; }
              return true;
            },
          },
        ],
      }).then((v) => (v && v.espacio ? v : null));
    }

    /* ------------------------------------------------------------ filtros */
    onBuscar() { this._renderizar(); }

    onLimpiar() {
      this.combo.cmbTipoEspacio.setValue('', true);
      this._configurarEspacios('');
      this.setValue('dpFecha', U.hoy());
      if (this.el.tglSemanal) {
        [this.el.tglDiaria, this.el.tglSemanal, this.el.tglMensual].forEach((b) => b && b.classList.toggle('selected', b === this.el.tglSemanal));
      }
      this._renderizar();
    }
  }

  SIGAL.controllers.HorarioController = HorarioController;
})();
