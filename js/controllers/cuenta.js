/* SIGAL web - modulo "Mi cuenta": datos personales, contrasena y foto de perfil */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const EMAIL = /^[\w.+-]+@[\w-]+\.[\w.-]+$/;
  const MAX_FOTO_BYTES = 3 * 1024 * 1024;

  class CuentaController extends Controller {
    initialize() {
      this.usuarioActual = null;
      this._cargarDatosUsuario();
    }

    /* ------------------------------------------------------------ carga */
    _idUsuario() { return this.menu ? this.menu.getIdUsuarioActual() : 0; }

    _cargarDatosUsuario() {
      if (!this.menu) return;
      const id = this._idUsuario();
      if (id <= 0) return;

      const u = SIGAL.UsuarioDAO.obtenerPorId(id);
      if (!u) { UI.error('No se pudo cargar tu cuenta', 'No se encontraron los datos de tu usuario en la base de datos.'); return; }
      this.usuarioActual = u;

      this.setValue('txtNombre', u.nombre || '');
      this.setValue('txtApellidoPaterno', u.apellidoPaterno || '');
      this.setValue('txtApellidoMaterno', u.apellidoMaterno || '');
      this.setValue('txtNombreUsuario', u.nombreUsuario || '');
      this.setValue('txtCorreo', u.correoElectronico || '');

      const nombreCompleto = `${u.nombre || ''} ${u.apellidoPaterno || ''}`.trim();
      this.text('lblCuentaNombreCompleto', nombreCompleto || u.nombreUsuario || '');
      this.text('lblCuentaIniciales', this._iniciales(u.nombre, u.apellidoPaterno));
      this.text('lblCuentaCorreo', u.correoElectronico || '');
      this.text('lblCuentaRolBadge', u.rol || '');
      SIGAL.AvatarUtil.aplicar(this.el.imgAvatarCuenta, this.el.lblCuentaIniciales, u.fotoPerfil);
    }

    _iniciales(nombre, apellido) {
      const a = nombre && String(nombre).trim() ? String(nombre).trim().charAt(0) : '';
      const b = apellido && String(apellido).trim() ? String(apellido).trim().charAt(0) : '';
      const ini = (a + b).toUpperCase();
      return ini || '?';
    }

    /* ------------------------------------------------------------ datos personales */
    async onGuardarDatos() {
      if (!this.usuarioActual) return;
      const nombre = this.value('txtNombre').trim();
      const ap = this.value('txtApellidoPaterno').trim();
      const am = this.value('txtApellidoMaterno').trim();
      const nombreUsuario = this.value('txtNombreUsuario').trim();
      const correo = this.value('txtCorreo').trim();

      if (!nombre || !ap || !nombreUsuario || !correo) {
        await UI.warn('Campos incompletos', 'Llena todos los campos obligatorios (*) antes de guardar.');
        return;
      }
      if (!EMAIL.test(correo)) {
        await UI.warn('Correo inválido', 'Escribe un correo electrónico válido.');
        return;
      }
      if (SIGAL.UsuarioDAO.existeNombreUsuario(nombreUsuario, this.usuarioActual.idUsuario)) {
        await UI.warn('Nombre de usuario en uso', 'Ya existe otra cuenta con ese nombre de usuario. Elige otro.');
        return;
      }

      const ok = await UI.confirm('Confirmar cambios', '¿Seguro que quieres guardar estos cambios en tu cuenta?', { ok: 'Guardar' });
      if (!ok) return;

      const actualizado = SIGAL.UsuarioDAO.actualizarDatos(
        this.usuarioActual.idUsuario, nombre, ap, am, nombreUsuario, correo,
      );
      if (!actualizado) {
        await UI.error('No se pudo guardar', 'Ocurrió un problema al actualizar tus datos en la base de datos.');
        return;
      }

      this.usuarioActual.nombre = nombre;
      this.usuarioActual.apellidoPaterno = ap;
      this.usuarioActual.apellidoMaterno = am;
      this.usuarioActual.nombreUsuario = nombreUsuario;
      this.usuarioActual.correoElectronico = correo;

      if (this.menu) this.menu.actualizarNombreUsuarioEnSesion(nombre);
      this._cargarDatosUsuario();
      await UI.success('Datos actualizados', 'Tu información se guardó correctamente.');
    }

    onCancelarDatos() { this._cargarDatosUsuario(); }

    /* ------------------------------------------------------------ contrasena */
    async onCambiarContrasena() {
      if (!this.usuarioActual) return;
      const actual = this.value('txtContrasenaActual');
      const nueva = this.value('txtContrasenaNueva');
      const confirmar = this.value('txtConfirmarContrasena');

      if (!actual.trim() || !nueva.trim() || !confirmar.trim()) {
        await UI.warn('Campos incompletos', 'Llena tu contraseña actual, la nueva y su confirmación.');
        return;
      }
      if (nueva.length < 6) {
        await UI.warn('Contraseña muy corta', 'La nueva contraseña debe tener al menos 6 caracteres.');
        return;
      }
      if (nueva !== confirmar) {
        await UI.warn('Las contraseñas no coinciden', 'La nueva contraseña y su confirmación deben ser iguales.');
        return;
      }
      if (!SIGAL.UsuarioDAO.validarContrasenaActual(this.usuarioActual.idUsuario, actual)) {
        await UI.error('Contraseña incorrecta', 'La contraseña actual que escribiste no es correcta.');
        return;
      }
      if (!SIGAL.UsuarioDAO.actualizarContrasena(this.usuarioActual.idUsuario, nueva)) {
        await UI.error('No se pudo cambiar', 'Ocurrió un problema al actualizar tu contraseña en la base de datos.');
        return;
      }

      this.setValue('txtContrasenaActual', '');
      this.setValue('txtContrasenaNueva', '');
      this.setValue('txtConfirmarContrasena', '');
      await UI.success('Contraseña actualizada', 'Tu contraseña se cambió correctamente.');
    }

    /* ------------------------------------------------------------ foto */
    async onCambiarFoto() {
      if (!this.usuarioActual) return;
      const archivo = await U.pickFile('.jpg,.jpeg,.png,image/jpeg,image/png');
      if (!archivo) return;
      if (archivo.size > MAX_FOTO_BYTES) {
        await UI.warn('Imagen muy pesada', 'Elige una imagen de máximo 3 MB.');
        return;
      }
      if (!/^image\/(jpeg|png)$/.test(archivo.type)) {
        await UI.warn('Formato no válido', 'Elige una imagen JPG o PNG.');
        return;
      }
      try {
        const dataUrl = await U.readDataURL(archivo);
        this._guardarFoto(dataUrl);
      } catch (e) {
        await UI.error('No se pudo leer la imagen', 'Ocurrió un problema al abrir el archivo que elegiste.');
      }
    }

    onQuitarFoto() {
      if (!this.usuarioActual || !this.usuarioActual.fotoPerfil) return;
      this._guardarFoto(null);
    }

    async _guardarFoto(dataUrl) {
      const guardado = SIGAL.UsuarioDAO.actualizarFotoPerfil(this.usuarioActual.idUsuario, dataUrl);
      if (!guardado) {
        await UI.error('No se pudo guardar la foto', 'Ocurrió un problema al guardar tu foto de perfil en la base de datos.');
        return;
      }
      this.usuarioActual.fotoPerfil = dataUrl;
      SIGAL.AvatarUtil.aplicar(this.el.imgAvatarCuenta, this.el.lblCuentaIniciales, dataUrl);
      if (this.menu) this.menu.setFotoPerfilSesion(dataUrl);
      await UI.success(
        dataUrl == null ? 'Foto eliminada' : 'Foto actualizada',
        dataUrl == null ? 'Tu foto de perfil se quitó correctamente.' : 'Tu foto de perfil se actualizó correctamente.',
      );
    }
  }

  SIGAL.controllers.CuentaController = CuentaController;
})();
