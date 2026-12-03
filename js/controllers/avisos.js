/* SIGAL web - modulo "Avisos": filtros, resumen, alta, leidos y eliminacion */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const TIPOS = ['Información', 'Advertencia', 'Error', 'Éxito'];
  const ESTADOS = ['No leído', 'Leído'];
  const TIPO_BADGE = {
    'Información': 'tipo-informacion',
    Advertencia: 'tipo-advertencia',
    Error: 'tipo-error',
    'Éxito': 'tipo-exito',
  };

  class AvisosController extends Controller {
    initialize() {
      this.mapaEspacios = {};
      this.avisos = [];
      this._cargarCatalogos();
      this._configurarTabla();
      this._conectarFiltros();
      this._cargarDatos();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ catalogos */
    _cargarCatalogos() {
      SIGAL.AvisoDAO.listarEspacios().forEach((e) => { this.mapaEspacios[e.label] = e.value; });
      const espacios = Object.keys(this.mapaEspacios).map((k) => ({ label: k, value: k }));

      this.combo.cmbFiltroEspacio.setItems([{ label: 'Todos', value: '' }].concat(espacios));
      this.combo.cmbFiltroEspacio.setValue('', true);
      this.combo.cmbFiltroTipo.setItems([{ label: 'Todos', value: '' }].concat(TIPOS.map((t) => ({ label: t, value: t }))));
      this.combo.cmbFiltroTipo.setValue('', true);
      this.combo.cmbFiltroEstado.setItems([{ label: 'Todos', value: '' }].concat(ESTADOS.map((e) => ({ label: e, value: e }))));
      this.combo.cmbFiltroEstado.setValue('', true);
    }

    _conectarFiltros() {
      this.combo.cmbFiltroEspacio.onChange(() => this._aplicarFiltros());
      this.combo.cmbFiltroTipo.onChange(() => this._aplicarFiltros());
      this.combo.cmbFiltroEstado.onChange(() => this._aplicarFiltros());
      [this.el.dpDesde, this.el.dpHasta].forEach((d) => d && d.addEventListener('change', () => this._aplicarFiltros()));
    }

    /* ------------------------------------------------------------ tabla */
    _configurarTabla() {
      this.table.tblAvisos.setColumns({
        colFecha: (a) => a.fecha,
        colEspacio: (a) => a.espacio,
        colTipo: (a) => ({ html: `<span class="tipo-badge ${TIPO_BADGE[a.tipoAviso] || ''}">${U.esc(a.tipoAviso)}</span>` }),
        colDescripcion: (a) => a.descripcion,
        colComentarios: (a) => a.comentarios || '—',
        colEstado: (a) => ({ html: `<span class="estado-badge ${a.estado === 'No leído' ? 'estado-no-leido' : 'estado-leido'}">${U.esc(a.estado)}</span>` }),
        colAcciones: (a) => this._acciones(a),
      });
      this.table.tblAvisos.setPlaceholderText('No hay avisos registrados');
    }

    _acciones(a) {
      const box = document.createElement('div');
      box.className = 'fx-hbox';
      box.style.gap = '8px';
      box.style.justifyContent = 'center';

      const leido = document.createElement('button');
      leido.type = 'button';
      leido.className = 'accion-leido-btn';
      leido.textContent = '✓';
      leido.title = 'Marcar como leído';
      leido.disabled = a.estado === 'Leído';
      leido.addEventListener('click', () => this._marcarUno(a));

      const borrar = document.createElement('button');
      borrar.type = 'button';
      borrar.className = 'accion-eliminar-btn';
      borrar.textContent = '🗑';
      borrar.title = 'Eliminar';
      borrar.addEventListener('click', () => this._eliminar(a));

      box.appendChild(leido); box.appendChild(borrar);
      return box;
    }

    /* ------------------------------------------------------------ datos / filtros */
    _cargarDatos() {
      this.avisos = SIGAL.AvisoDAO.listarTodos();
      this._actualizarResumen();
    }

    _filtrados() {
      const espacio = this.combo.cmbFiltroEspacio.getValue();
      const tipo = this.combo.cmbFiltroTipo.getValue();
      const estado = this.combo.cmbFiltroEstado.getValue();
      const desde = this.value('dpDesde');
      const hasta = this.value('dpHasta');

      return this.avisos.filter((a) => {
        const okEspacio = !espacio || espacio === a.espacio;
        const okTipo = !tipo || tipo === a.tipoAviso;
        const okEstado = !estado || estado === a.estado;
        const iso = U.fechaISO(a.fecha);
        const okDesde = !desde || iso >= desde;
        const okHasta = !hasta || iso <= hasta;
        return okEspacio && okTipo && okEstado && okDesde && okHasta;
      });
    }

    _aplicarFiltros() {
      const filtrados = this._filtrados();
      this.table.tblAvisos.setItems(filtrados);
      this.text('lblContador', String(filtrados.length));
    }

    _actualizarResumen() {
      const c = SIGAL.AvisoDAO.contarPorTipo();
      this.text('lblInformacion', String(c['Información'] || 0));
      this.text('lblAdvertencia', String(c['Advertencia'] || 0));
      this.text('lblError', String(c['Error'] || 0));
      this.text('lblExito', String(c['Éxito'] || 0));
    }

    onBuscar() { this._aplicarFiltros(); }

    onLimpiarFiltros() {
      this.combo.cmbFiltroEspacio.setValue('', true);
      this.combo.cmbFiltroTipo.setValue('', true);
      this.combo.cmbFiltroEstado.setValue('', true);
      this.setValue('dpDesde', '');
      this.setValue('dpHasta', '');
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ nuevo aviso */
    onNuevoAviso() {
      const content = document.createElement('div');
      content.style.display = 'flex';
      content.style.flexDirection = 'column';
      content.style.gap = '12px';
      content.style.padding = '6px 26px 4px';

      const campo = (etiqueta, control) => {
        const wrap = document.createElement('label');
        wrap.style.display = 'flex';
        wrap.style.flexDirection = 'column';
        wrap.style.gap = '5px';
        wrap.style.fontSize = '11px';
        wrap.style.fontWeight = '700';
        wrap.style.color = '#9db4d1';
        wrap.textContent = etiqueta;
        wrap.appendChild(control);
        content.appendChild(wrap);
        return control;
      };

      const selTipo = document.createElement('select');
      TIPOS.forEach((t) => { const o = document.createElement('option'); o.value = t; o.textContent = t; selTipo.appendChild(o); });
      selTipo.value = '';

      const selEspacio = document.createElement('select');
      const general = document.createElement('option');
      general.value = ''; general.textContent = 'General (ningún espacio en particular)';
      selEspacio.appendChild(general);
      Object.keys(this.mapaEspacios).sort((a, b) => a.localeCompare(b, 'es')).forEach((n) => {
        const o = document.createElement('option'); o.value = n; o.textContent = n; selEspacio.appendChild(o);
      });

      const txtDescripcion = document.createElement('textarea');
      txtDescripcion.rows = 3;
      txtDescripcion.placeholder = 'Describe el aviso o la incidencia...';

      const txtComentarios = document.createElement('textarea');
      txtComentarios.rows = 2;
      txtComentarios.placeholder = 'Comentarios adicionales (opcional)...';

      campo('Tipo de aviso *', selTipo);
      campo('Espacio relacionado', selEspacio);
      campo('Descripción *', txtDescripcion);
      campo('Comentarios', txtComentarios);

      return UI.dialog({
        type: 'information',
        title: 'Nuevo aviso',
        content,
        buttons: [
          { label: 'Cancelar', value: null, cancel: true },
          {
            label: 'Guardar',
            default: true,
            value: () => ({
              tipoAviso: selTipo.value,
              espacio: selEspacio.value,
              descripcion: txtDescripcion.value.trim(),
              comentarios: txtComentarios.value.trim(),
            }),
            validate: () => {
              if (!selTipo.value || !txtDescripcion.value.trim()) {
                UI.warn('Campos incompletos', 'Selecciona el tipo de aviso y escribe una descripción antes de guardar.');
                return false;
              }
              return true;
            },
          },
        ],
      }).then((datos) => {
        if (!datos || !datos.tipoAviso) return;
        const idUsuario = this.menu ? this.menu.getIdUsuarioActual() : 1;
        if (idUsuario <= 0) { UI.warn('Sesión no disponible', 'No se pudo identificar al usuario en sesión. Vuelve a iniciar sesión e intenta de nuevo.'); return; }
        const idEspacio = datos.espacio ? this.mapaEspacios[datos.espacio] : null;
        if (!SIGAL.AvisoDAO.insertar(datos, idEspacio, idUsuario)) {
          UI.error('No se pudo guardar', 'Ocurrió un error al registrar el aviso en la base de datos. Intenta de nuevo.');
          return;
        }
        this._cargarDatos();
        this._aplicarFiltros();
      });
    }

    /* ------------------------------------------------------------ leidos */
    async onMarcarLeidos() {
      const ids = this._filtrados().filter((a) => a.estado === 'No leído').map((a) => a.idAviso);
      if (!ids.length) {
        await UI.info('Sin pendientes', 'No hay avisos sin leer entre los que se están mostrando.');
        return;
      }
      if (!SIGAL.AvisoDAO.marcarVariosComoLeidos(ids)) {
        await UI.error('No se pudo actualizar', 'Ocurrió un error al marcar los avisos como leídos.');
        return;
      }
      this._cargarDatos();
      this._aplicarFiltros();
    }

    async _marcarUno(a) {
      if (!SIGAL.AvisoDAO.marcarComoLeido(a.idAviso)) {
        await UI.error('No se pudo actualizar', 'Ocurrió un error al marcar el aviso como leído.');
        return;
      }
      a.estado = 'Leído';
      this._actualizarResumen();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ eliminar */
    async _eliminar(a) {
      const ok = await UI.confirm('Eliminar aviso', '¿Eliminar este aviso?\n\nEsta acción no se puede deshacer.', { ok: 'Eliminar' });
      if (!ok) return;
      if (!SIGAL.AvisoDAO.eliminar(a.idAviso)) {
        await UI.error('No se pudo eliminar', 'Ocurrió un error al eliminar el aviso de la base de datos.');
        return;
      }
      this._cargarDatos();
      this._aplicarFiltros();
    }
  }

  SIGAL.controllers.AvisosController = AvisosController;
})();
