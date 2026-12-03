/* SIGAL web - modulo "Registro de Espacios": alta, edicion, filtros y baja */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const TIPOS = ['Laboratorio de cómputo', 'Laboratorio especializado', 'Aula común', 'Sala de usos múltiples'];
  const ESTADOS = ['Disponible', 'Ocupado', 'En mantenimiento', 'Fuera de servicio'];
  const BADGES = {
    Disponible: 'estado-disponible',
    Ocupado: 'estado-ocupado',
    'En mantenimiento': 'estado-mantenimiento',
    'Fuera de servicio': 'estado-fuera',
  };

  class EspaciosController extends Controller {
    initialize() {
      this.espacioEnEdicion = null;
      this.espacios = SIGAL.EspacioDAO.listarTodos();
      this._configurarCombos();
      this._configurarTabla();
      this._conectarFiltros();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ combos */
    _configurarCombos() {
      this.combo.cmbTipo.setItems(TIPOS.map((t) => ({ label: t, value: t })));
      this.combo.cmbEstado.setItems(ESTADOS.map((e) => ({ label: e, value: e })));

      this.combo.cmbFiltroTipo.setItems([{ label: 'Todos los tipos', value: '' }].concat(TIPOS.map((t) => ({ label: t, value: t }))));
      this.combo.cmbFiltroTipo.setValue('', true);
      this.combo.cmbFiltroEstado.setItems([{ label: 'Todos los estados', value: '' }].concat(ESTADOS.map((e) => ({ label: e, value: e }))));
      this.combo.cmbFiltroEstado.setValue('', true);
    }

    _conectarFiltros() {
      this.el.txtBuscar.addEventListener('input', () => this._aplicarFiltros());
      this.combo.cmbFiltroTipo.onChange(() => this._aplicarFiltros());
      this.combo.cmbFiltroEstado.onChange(() => this._aplicarFiltros());
    }

    /* ------------------------------------------------------------ tabla */
    _configurarTabla() {
      this.table.tblEspacios.setColumns({
        colClave: (e) => e.clave,
        colNombre: (e) => e.nombre,
        colTipo: (e) => e.tipo,
        colCapacidad: (e) => e.capacidad,
        colEstado: (e) => this._badge(e.estado),
        colAcciones: (e) => this._acciones(e),
      });
      this.table.tblEspacios.setPlaceholderText('No hay espacios registrados');
    }

    _badge(estado) {
      const cl = BADGES[estado] || '';
      return { html: `<span class="estado-badge ${cl}">${U.esc(estado)}</span>` };
    }

    _acciones(e) {
      const box = document.createElement('div');
      box.className = 'fx-hbox';
      box.style.gap = '8px';
      box.style.justifyContent = 'center';

      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'accion-editar-btn';
      editar.textContent = '✎';
      editar.title = 'Editar';
      editar.addEventListener('click', () => this._cargarEnFormulario(e));

      const borrar = document.createElement('button');
      borrar.type = 'button';
      borrar.className = 'accion-eliminar-btn';
      borrar.textContent = '🗑';
      borrar.title = 'Eliminar';
      borrar.addEventListener('click', () => this._eliminar(e));

      box.appendChild(editar); box.appendChild(borrar);
      return box;
    }

    /* ------------------------------------------------------------ filtros */
    _aplicarFiltros() {
      const texto = (this.el.txtBuscar.value || '').trim().toLowerCase();
      const tipo = this.combo.cmbFiltroTipo.getValue();
      const estado = this.combo.cmbFiltroEstado.getValue();

      const filtrados = this.espacios.filter((e) => {
        const okTexto = !texto
          || String(e.clave).toLowerCase().includes(texto)
          || String(e.nombre).toLowerCase().includes(texto);
        const okTipo = !tipo || tipo === e.tipo;
        const okEstado = !estado || estado === e.estado;
        return okTexto && okTipo && okEstado;
      });

      this.table.tblEspacios.setItems(filtrados);
      this.text('lblResultados', `Mostrando ${filtrados.length} de ${this.espacios.length} espacios`);
    }

    /* ------------------------------------------------------------ formulario */
    _limpiarFormulario() {
      this.espacioEnEdicion = null;
      this.setValue('txtClave', '');
      this.setValue('txtNombre', '');
      this.combo.cmbTipo.clear(true);
      this.setValue('txtCapacidad', '');
      this.combo.cmbEstado.clear(true);
      this.setValue('txtDescripcion', '');
      this.text('btnGuardar', '💾  Guardar');
    }

    _cargarEnFormulario(e) {
      this.espacioEnEdicion = e;
      this.setValue('txtClave', e.clave);
      this.setValue('txtNombre', e.nombre);
      this.combo.cmbTipo.setValue(e.tipo, true);
      this.setValue('txtCapacidad', e.capacidad);
      this.combo.cmbEstado.setValue(e.estado, true);
      this.setValue('txtDescripcion', e.descripcion || '');
      this.text('btnGuardar', '💾  Guardar cambios');
    }

    onNuevoEspacio() {
      this._limpiarFormulario();
      if (this.el.txtClave) this.el.txtClave.focus();
    }

    onLimpiar() { this._limpiarFormulario(); }
    onCancelar() { this._limpiarFormulario(); }

    async onGuardar() {
      const clave = this.value('txtClave').trim();
      const nombre = this.value('txtNombre').trim();
      const tipo = this.combo.cmbTipo.getValue();
      const capacidadTxt = this.value('txtCapacidad').trim();
      const estado = this.combo.cmbEstado.getValue();
      const descripcion = this.value('txtDescripcion').trim();

      if (!clave || !nombre || !tipo || !capacidadTxt || !estado) {
        await UI.warn('Campos incompletos', 'Por favor complete todos los campos obligatorios (*) antes de guardar.');
        return;
      }

      const capacidad = parseInt(capacidadTxt, 10);
      if (!/^\d+$/.test(capacidadTxt) || isNaN(capacidad) || capacidad <= 0) {
        await UI.warn('Capacidad inválida', 'La capacidad máxima debe ser un número entero mayor a 0.');
        return;
      }

      const idEnEdicion = this.espacioEnEdicion ? this.espacioEnEdicion.idEspacio : null;
      if (SIGAL.EspacioDAO.existeClave(clave, idEnEdicion)) {
        await UI.warn('Clave duplicada', `Ya existe un espacio registrado con la clave "${clave}". La clave debe ser única.`);
        return;
      }

      const datos = { clave, nombre, tipo, capacidad, estado, descripcion };
      if (!this.espacioEnEdicion) {
        if (!SIGAL.EspacioDAO.insertar(datos)) {
          await UI.error('No se pudo guardar', 'Ocurrió un error al registrar el espacio en la base de datos. Intenta de nuevo.');
          return;
        }
      } else {
        if (!SIGAL.EspacioDAO.actualizar(this.espacioEnEdicion.idEspacio, datos)) {
          await UI.error('No se pudo actualizar', 'Ocurrió un error al actualizar el espacio en la base de datos. Intenta de nuevo.');
          return;
        }
      }

      this.espacios = SIGAL.EspacioDAO.listarTodos();
      this._limpiarFormulario();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ eliminar */
    async _eliminar(e) {
      const ok = await UI.confirm('Eliminar espacio', `¿Eliminar "${e.nombre}"?\n\nEsta acción no se puede deshacer. No se puede eliminar un espacio que tenga asignaciones registradas.`, { ok: 'Eliminar' });
      if (!ok) return;

      if (!SIGAL.EspacioDAO.eliminar(e.idEspacio)) {
        await UI.warn('No se pudo eliminar', 'Este espacio tiene asignaciones (u otros registros) relacionados, así que no se puede eliminar mientras existan.');
        return;
      }
      this.espacios = SIGAL.EspacioDAO.listarTodos();
      if (this.espacioEnEdicion === e) this._limpiarFormulario();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ refrescar */
    onRefrescar() {
      this.setValue('txtBuscar', '');
      this.combo.cmbFiltroTipo.setValue('', true);
      this.combo.cmbFiltroEstado.setValue('', true);
      this.espacios = SIGAL.EspacioDAO.listarTodos();
      this._aplicarFiltros();
    }
  }

  SIGAL.controllers.EspaciosController = EspaciosController;
})();
