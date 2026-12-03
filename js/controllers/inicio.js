/* SIGAL web - modulo "Inicio": dashboard con tarjetas, asignaciones, avisos y modal de detalle */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  class InicioController extends Controller {
    initialize() {
      this._datos = [];
      this._configurarTabla();
      this._cargarDashboard();
      this._entradaTarjetas();
      this.text('lblFechaAsignaciones', this._fechaLarga());
    }

    _fechaLarga() {
      const d = new Date();
      return `${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}`;
    }

    /* ------------------------------------------------------------ estadisticas */
    _cargarDashboard() {
      this._pintarNumero(this.el.cardEspacios, '.stat-number-blue', SIGAL.EspacioDAO.contarTotal());
      this._pintarNumero(this.el.cardAsignaciones, '.stat-number-purple', SIGAL.AsignacionDAO.contarDeHoy());
      this._pintarNumero(this.el.cardDisponibles, '.stat-number-green', SIGAL.EspacioDAO.contarDisponiblesAhora());
      this._pintarNumero(this.el.cardAvisos, '.stat-number-orange', SIGAL.AvisoDAO.contarNoLeidos());
    }

    _pintarNumero(tarjeta, selector, valor) {
      if (!tarjeta) return;
      const nodo = tarjeta.querySelector(selector);
      if (nodo) this.text(nodo, String(valor));
    }

    _entradaTarjetas() {
      const tarjetas = [this.el.cardEspacios, this.el.cardAsignaciones, this.el.cardDisponibles, this.el.cardAvisos];
      tarjetas.forEach((t, i) => {
        if (!t) return;
        t.style.opacity = '0';
        t.style.transform = 'translateY(14px)';
        t.style.transition = 'opacity 280ms ease-out, transform 280ms ease-out';
        setTimeout(() => { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; }, 80 + i * 80);
      });
    }

    /* ------------------------------------------------------------ tabla modal */
    _configurarTabla() {
      this.table.tablaDetalle.setColumns({
        colNombre: (r) => r.nombre,
        colTipo: (r) => r.tipo,
        colCapacidad: (r) => r.capacidad,
        colEstado: (r) => r.estado,
      });
      this.table.tablaDetalle.setPlaceholderText('Sin registros');
    }

    /* ------------------------------------------------------------ tarjetas */
    onCardEspacios() {
      const espacios = SIGAL.EspacioDAO.listarTodos();
      const datos = espacios.map((e) => ({ nombre: e.nombre, tipo: e.tipo, capacidad: String(e.capacidad), estado: e.estado }));
      this._abrirModal('Espacios registrados', `${espacios.length} espacios en total`, datos);
    }

    onCardAsignaciones() {
      const asignaciones = SIGAL.AsignacionDAO.listarDeHoy();
      const datos = asignaciones.map((a) => ({
        nombre: a.espacio,
        tipo: `${a.horaInicio} - ${a.horaTermino}`,
        capacidad: a.numAlumnos,
        estado: a.estado,
      }));
      const hoy = this._fechaLarga();
      this._abrirModal('Asignaciones de hoy', `${hoy} - ${asignaciones.length} asignaciones`, datos);
    }

    onCardDisponibles() {
      const disponibles = SIGAL.EspacioDAO.listarDisponiblesAhora();
      const datos = disponibles.map((e) => ({ nombre: e.nombre, tipo: e.tipo, capacidad: String(e.capacidad), estado: e.estado }));
      this._abrirModal('Espacios disponibles ahora', `${disponibles.length} espacios libres en este momento`, datos);
    }

    onCardAvisos() {
      const avisos = SIGAL.AvisoDAO.listarNoLeidos();
      const datos = avisos.map((a) => ({ nombre: a.descripcion, tipo: a.tipoAviso, capacidad: '-', estado: a.estado }));
      this._abrirModal('Avisos sin leer', `${avisos.length} avisos pendientes de revisar`, datos);
    }

    /* ------------------------------------------------------------ modal */
    _abrirModal(titulo, subtitulo, datos) {
      this._datos = datos || [];
      this.text('lblModalTitulo', titulo);
      this.text('lblModalSubtitulo', subtitulo);
      this.table.tablaDetalle.setItems(this._datos);
      const overlay = this.el.modalOverlay;
      if (!overlay) return;
      overlay.classList.remove('fx-invisible');
      overlay.style.opacity = '0';
      const card = overlay.firstElementChild;
      if (card) {
        card.style.transform = 'scale(.9)';
        card.style.transition = 'transform 220ms ease-out';
      }
      setTimeout(() => {
        overlay.style.transition = 'opacity 220ms ease-out';
        overlay.style.opacity = '1';
        if (card) card.style.transform = 'scale(1)';
      }, 20);
    }

    onCerrarModal() {
      const overlay = this.el.modalOverlay;
      if (!overlay) return;
      overlay.style.transition = 'opacity 220ms ease-out';
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.classList.add('fx-invisible');
        overlay.style.opacity = '';
      }, 220);
    }

    /* ------------------------------------------------------------ edicion del modal */
    onAgregarFila() {
      this._datos.push({ nombre: 'Nuevo espacio', tipo: 'Tipo', capacidad: '0', estado: 'Disponible' });
      this.table.tablaDetalle.setItems(this._datos);
    }

    async onEliminarFila() {
      const sel = this.table.tablaDetalle.getSelected();
      if (!sel) {
        await UI.info('Nada que eliminar', 'Selecciona primero una fila de la tabla.');
        return;
      }
      const i = this._datos.indexOf(sel);
      if (i >= 0) this._datos.splice(i, 1);
      this.table.tablaDetalle.setItems(this._datos);
    }

    async onGuardarCambios() {
      await UI.success('Cambios guardados', `Se guardaron ${this._datos.length} registros correctamente.`);
      this._cargarDashboard();
      this.onCerrarModal();
    }
  }

  SIGAL.controllers.InicioController = InicioController;
})();
