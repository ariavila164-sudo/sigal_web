/* SIGAL web - modulo "Acerca del sistema" */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller } = SIGAL;

  class AcercaController extends Controller {
    initialize() {
      // La pantalla es informativa: el contenido vive en la vista.
      // Solo aseguramos que el tema activo se refleje al montarla.
      if (SIGAL.ThemeManager) SIGAL.ThemeManager.apply();
    }
  }

  SIGAL.controllers.AcercaController = AcercaController;
})();
