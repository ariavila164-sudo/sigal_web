/* SIGAL web - modulo "Ajustes": perfil, notificaciones y apariencia */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  class AjustesController extends Controller {
    initialize() {
      this._cargarPerfil();
    }

    _usuario() {
      if (!this.menu) return null;
      return SIGAL.UsuarioDAO.obtenerPorId(this.menu.getIdUsuarioActual());
    }

    _cargarPerfil() {
      if (this.menu) {
        this.text('lblUsuario', this.menu.getUsuarioActual());
        this.text('lblRol', this.menu.getRolActual());
        this.text('lblCorreo', this.menu.getCorreoActual());
        this.text('lblUltimoAcceso', this.menu.getHoraAccesoTexto());
      }

      const usuario = this._usuario();
      const activas = usuario ? String(usuario.notificaciones) === 'true' : true;
      ['toggleMantenimiento', 'toggleRecordatorios', 'toggleReportes'].forEach((id) => {
        const b = this.el[id];
        if (b) b.classList.toggle('selected', activas);
      });
      this._pintarEstado('toggleMantenimiento', 'lblEstadoMantenimiento');
      this._pintarEstado('toggleRecordatorios', 'lblEstadoRecordatorios');
      this._pintarEstado('toggleReportes', 'lblEstadoReportes');

      SIGAL.AvatarUtil.aplicar(this.el.imgAvatarAjustes, this.el.lblAvatarIcono, usuario ? usuario.fotoPerfil : null);
      this._marcarTema();
    }

    _pintarEstado(toggleId, labelId) {
      const b = this.el[toggleId];
      const l = this.el[labelId];
      if (!b || !l) return;
      const activo = b.classList.contains('selected');
      this.text(l, activo ? 'Activado' : 'Desactivado');
      l.classList.toggle('notif-status', activo);
      l.classList.toggle('notif-status-off', !activo);
    }

    _alternar(toggleId, labelId) {
      const b = this.el[toggleId];
      if (!b) return;
      b.classList.toggle('selected');
      this._pintarEstado(toggleId, labelId);
    }

    onToggleMantenimiento() { this._alternar('toggleMantenimiento', 'lblEstadoMantenimiento'); }
    onToggleRecordatorios() { this._alternar('toggleRecordatorios', 'lblEstadoRecordatorios'); }
    onToggleReportes() { this._alternar('toggleReportes', 'lblEstadoReportes'); }

    /* ---------------------------------------------------------- temas */
    _marcarTema() {
      const actual = SIGAL.ThemeManager.getTema();
      const tarjetas = {
        AZUL_ORIGINAL: this.el.cardTemaAzul,
        OSCURO: this.el.cardTemaOscuro,
        CLARO: this.el.cardTemaClaro,
      };
      Object.keys(tarjetas).forEach((k) => {
        const t = tarjetas[k];
        if (!t) return;
        t.classList.toggle('theme-card-selected', k === actual);
        t.classList.toggle('theme-card', k !== actual);
      });
    }

    _aplicarTema(tema) {
      SIGAL.ThemeManager.setTema(tema);
      SIGAL.ThemeManager.apply();
      this._marcarTema();
    }

    seleccionarTemaAzul() { this._aplicarTema('AZUL_ORIGINAL'); }
    seleccionarTemaOscuro() { this._aplicarTema('OSCURO'); }
    seleccionarTemaClaro() { this._aplicarTema('CLARO'); }

    /* ---------------------------------------------------------- guardar */
    async guardarCambios() {
      if (this.menu) {
        const id = this.menu.getIdUsuarioActual();
        const temaOk = SIGAL.UsuarioDAO.actualizarTema(id, SIGAL.ThemeManager.getTema());
        const activas = ['toggleMantenimiento', 'toggleRecordatorios', 'toggleReportes']
          .some((idToggle) => this.el[idToggle] && this.el[idToggle].classList.contains('selected'));
        const notifOk = SIGAL.UsuarioDAO.actualizarNotificaciones(id, activas);
        if (!temaOk || !notifOk) {
          await UI.error('No se pudo guardar todo', 'Algunas preferencias no se pudieron guardar. Intenta de nuevo.');
          return;
        }
      }
      await UI.success('Cambios guardados', 'Tus preferencias se guardaron correctamente.');
    }
  }

  SIGAL.controllers.AjustesController = AjustesController;
})();
