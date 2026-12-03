/* SIGAL web - modulo "Profesores": alta, edicion, filtros y baja */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const ROLES = ['Administrador', 'Usuario'];

  class ProfesoresController extends Controller {
    initialize() {
      this.profesorEnEdicion = null;
      this.mapaUsuarios = {};
      this.profesores = [];
      this._cargarUsuarios();
      this._configurarCombos();
      this._configurarTabla();
      this._conectarFiltros();
      this._cargarDatos();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ usuarios */
    _cargarUsuarios() {
      const lista = SIGAL.ProfesorDAO.listarUsuariosParaVincular();
      this.mapaUsuarios = {};
      const items = lista.map((u) => { this.mapaUsuarios[u.label] = u.value; return { label: u.label, value: u.label }; });
      this.combo.cmbUsuario.setItems(items);
      this.el.cmbUsuario._itemsUsuarios = items;
    }

    _configurarCombos() {
      const itemsUsuario = this.el.cmbUsuario._itemsUsuarios || [];
      this.combo.cmbFiltroUsuario.setItems([{ label: 'Todos los usuarios', value: '' }].concat(itemsUsuario));
      this.combo.cmbFiltroUsuario.setValue('', true);
      this.combo.cmbFiltroRol.setItems([{ label: 'Todos los roles', value: '' }].concat(ROLES.map((r) => ({ label: r, value: r }))));
      this.combo.cmbFiltroRol.setValue('', true);
    }

    /* ------------------------------------------------------------ tabla */
    _configurarTabla() {
      this.table.tblProfesores.setColumns({
        colNo: (p, i) => String(i + 1),
        colNombre: (p) => p.nombreCompleto,
        colCorreo: (p) => p.correoElectronico || '—',
        colUsuario: (p) => p.nombreUsuarioVinculado || '—',
        colRol: (p) => this._badge(p.rolUsuarioVinculado),
        colAcciones: (p) => this._acciones(p),
      });
      this.table.tblProfesores.setPlaceholderText('No hay profesores registrados');
    }

    _badge(rol) {
      if (!rol) return '';
      const cl = rol === 'Administrador' ? 'estado-administrador' : 'estado-usuario';
      return { html: `<span class="estado-badge ${cl}">${U.esc(rol)}</span>` };
    }

    _acciones(p) {
      const box = document.createElement('div');
      box.className = 'fx-hbox';
      box.style.gap = '8px';
      box.style.justifyContent = 'center';

      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'accion-editar-btn';
      editar.textContent = '✎';
      editar.title = 'Editar';
      editar.addEventListener('click', () => this._cargarEnFormulario(p));

      const borrar = document.createElement('button');
      borrar.type = 'button';
      borrar.className = 'accion-eliminar-btn';
      borrar.textContent = '🗑';
      borrar.title = 'Eliminar';
      borrar.addEventListener('click', () => this._eliminar(p));

      box.appendChild(editar); box.appendChild(borrar);
      return box;
    }

    /* ------------------------------------------------------------ datos */
    _cargarDatos() {
      this.profesores = SIGAL.ProfesorDAO.cargarTabla();
    }

    _conectarFiltros() {
      this.el.txtBuscar.addEventListener('input', () => this._aplicarFiltros());
      this.combo.cmbFiltroUsuario.onChange(() => this._aplicarFiltros());
      this.combo.cmbFiltroRol.onChange(() => this._aplicarFiltros());
    }

    _aplicarFiltros() {
      const texto = (this.el.txtBuscar.value || '').trim().toLowerCase();
      const usuario = this.combo.cmbFiltroUsuario.getValue();
      const rol = this.combo.cmbFiltroRol.getValue();

      const filtrados = this.profesores.filter((p) => {
        const okTexto = !texto
          || String(p.nombreCompleto).toLowerCase().includes(texto)
          || String(p.correoElectronico || '').toLowerCase().includes(texto);
        const okUsuario = !usuario || usuario === p.nombreUsuarioVinculado;
        const okRol = !rol || rol === p.rolUsuarioVinculado;
        return okTexto && okUsuario && okRol;
      });

      this.table.tblProfesores.setItems(filtrados);
      this.text('lblResultados', `Mostrando ${filtrados.length} de ${this.profesores.length} profesores`);
    }

    /* ------------------------------------------------------------ formulario */
    _limpiarFormulario() {
      this.profesorEnEdicion = null;
      this.setValue('txtNombre', '');
      this.setValue('txtApellidoPaterno', '');
      this.setValue('txtApellidoMaterno', '');
      this.setValue('txtCorreo', '');
      this.combo.cmbUsuario.clear(true);
      this.text('btnGuardar', '💾  Guardar');
    }

    _cargarEnFormulario(p) {
      this.profesorEnEdicion = p;
      this.setValue('txtNombre', p.nombre);
      this.setValue('txtApellidoPaterno', p.apellidoPaterno);
      this.setValue('txtApellidoMaterno', p.apellidoMaterno || '');
      this.setValue('txtCorreo', p.correoElectronico || '');
      const etiqueta = Object.keys(this.mapaUsuarios).find((k) => this.mapaUsuarios[k] === p.idUsuario) || null;
      this.combo.cmbUsuario.setValue(etiqueta, true);
      this.text('btnGuardar', '💾  Guardar cambios');
    }

    onNuevoProfesor() {
      this._limpiarFormulario();
      if (this.el.txtNombre) this.el.txtNombre.focus();
    }

    onLimpiar() { this._limpiarFormulario(); }
    onCancelar() { this._limpiarFormulario(); }

    async onGuardar() {
      const nombre = this.value('txtNombre').trim();
      const ap = this.value('txtApellidoPaterno').trim();
      const am = this.value('txtApellidoMaterno').trim();
      const correo = this.value('txtCorreo').trim();
      const usuarioSeleccionado = this.combo.cmbUsuario.getValue();

      if (!nombre || !ap || !usuarioSeleccionado) {
        await UI.warn('Campos incompletos', 'Por favor complete el nombre, el apellido paterno y el usuario vinculado antes de guardar.');
        return;
      }
      if (correo && !EMAIL.test(correo)) {
        await UI.warn('Correo inválido', 'Ingrese un correo electrónico con un formato válido, por ejemplo usuario@utng.edu.mx.');
        return;
      }

      const idUsuario = this.mapaUsuarios[usuarioSeleccionado];
      if (idUsuario == null) {
        await UI.error('Usuario no válido', 'El usuario seleccionado ya no está disponible. Actualiza la lista e inténtalo de nuevo.');
        return;
      }

      const idEnEdicion = this.profesorEnEdicion ? this.profesorEnEdicion.idProfesor : null;
      if (correo && SIGAL.ProfesorDAO.existeCorreo(correo, idEnEdicion)) {
        await UI.warn('Correo duplicado', `Ya existe un profesor registrado con el correo "${correo}". Debe ser único.`);
        return;
      }

      const datos = { nombre, apellidoPaterno: ap, apellidoMaterno: am, correoElectronico: correo };
      if (!this.profesorEnEdicion) {
        if (!SIGAL.ProfesorDAO.insertarProfesor(datos, idUsuario)) {
          await UI.error('No se pudo guardar', 'Ocurrió un error al registrar el profesor en la base de datos. Intenta de nuevo.');
          return;
        }
      } else if (!SIGAL.ProfesorDAO.actualizarProfesor(this.profesorEnEdicion.idProfesor, datos, idUsuario)) {
        await UI.error('No se pudo actualizar', 'Ocurrió un error al actualizar el profesor en la base de datos. Intenta de nuevo.');
        return;
      }

      this._cargarDatos();
      this._limpiarFormulario();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ eliminar */
    async _eliminar(p) {
      const ok = await UI.confirm('Eliminar profesor', `¿Eliminar a "${p.nombreCompleto}"?\n\nEsta acción no se puede deshacer. No se puede eliminar un profesor que tenga asignaciones registradas.`, { ok: 'Eliminar' });
      if (!ok) return;

      if (!SIGAL.ProfesorDAO.eliminarProfesor(p.idProfesor)) {
        await UI.warn('No se pudo eliminar', 'Este profesor tiene asignaciones (u otros registros) relacionados, así que no se puede eliminar mientras existan.');
        return;
      }
      this._cargarDatos();
      if (this.profesorEnEdicion === p) this._limpiarFormulario();
      this._aplicarFiltros();
    }

    /* ------------------------------------------------------------ refrescar */
    onRefrescar() {
      this.setValue('txtBuscar', '');
      this._cargarUsuarios();
      this._configurarCombos();
      this.combo.cmbFiltroUsuario.setValue('', true);
      this.combo.cmbFiltroRol.setValue('', true);
      this._cargarDatos();
      this._aplicarFiltros();
    }
  }

  SIGAL.controllers.ProfesoresController = ProfesoresController;
})();
