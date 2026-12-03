/* SIGAL web - modulo "Consultas": busqueda filtrada del historial de asignaciones */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  const TIPOS_ESPACIO = ['Laboratorio de cómputo', 'Laboratorio especializado', 'Aula común', 'Sala de usos múltiples'];
  // "Reservado" aparece en los datos iniciales; el resto lo inserta la aplicación.
  const ESTADOS = ['Libre', 'Ocupado', 'Asignado', 'Reservado', 'Cancelado'];

  class ConsultaController extends Controller {
    initialize() {
      this.mapaProfesores = {};
      this.mapaCarreras = {};
      this.mapaEspacios = {};
      this._configurarTabla();
      this._cargarCatalogos();
      this.buscar();
    }

    _mapa(items) {
      const map = {};
      items.forEach((i) => { map[i.label] = i.value; });
      return map;
    }

    _cargarCatalogos() {
      this.mapaProfesores = this._mapa(SIGAL.AsignacionDAO.listarProfesores());
      this.mapaCarreras = this._mapa(SIGAL.AsignacionDAO.listarCarreras());
      this.mapaEspacios = this._mapa(SIGAL.AsignacionDAO.listarEspacios());

      const items = (map) => Object.keys(map).map((k) => ({ label: k, value: k }));
      this.combo.cmbProfesor.setItems(items(this.mapaProfesores));
      this.combo.cmbCarrera.setItems(items(this.mapaCarreras));
      this.combo.cmbEspacio.setItems(items(this.mapaEspacios));
      this.combo.cmbTipoEspacio.setItems(TIPOS_ESPACIO.map((t) => ({ label: t, value: t })));
      this.combo.cmbEstado.setItems(ESTADOS.map((e) => ({ label: e, value: e })));
    }

    _configurarTabla() {
      this.table.tblResultados.setColumns({
        colHorario: (r) => r.horario,
        colEspacio: (r) => r.espacio,
        colSolicitante: (r) => r.solicitante,
        colGrupo: (r) => r.grupo,
        colEstado: (r) => r.estado,
        colMotivo: (r) => r.motivo,
        colCarrera: (r) => r.carrera,
        colMateria: (r) => r.materia,
      });
      this.table.tblResultados.setPlaceholderText('No se encontraron resultados');
    }

    buscar() {
      const filtros = {
        idProfesor: this.mapaProfesores[this.combo.cmbProfesor.getValue()] || null,
        idCarrera: this.mapaCarreras[this.combo.cmbCarrera.getValue()] || null,
        idEspacio: this.mapaEspacios[this.combo.cmbEspacio.getValue()] || null,
        solicitante: this.value('txtSolicitante').trim(),
        materia: this.value('txtMateria').trim(),
        grupo: this.value('txtGrupo').trim(),
        estado: this.combo.cmbEstado.getValue() || '',
        fechaDesde: this.value('dtDesde') || null,
        fechaHasta: this.value('dtHasta') || null,
      };

      const resultados = SIGAL.ConsultaDAO.buscar(filtros);
      this.resultados = resultados;
      this.table.tblResultados.setItems(resultados);
      this.text('lblCantidadResultados', String(resultados.length));
    }

    onBuscar() { this.buscar(); }

    onLimpiarFiltros() {
      this.combo.cmbProfesor.clear(true);
      this.combo.cmbCarrera.clear(true);
      this.combo.cmbEspacio.clear(true);
      this.combo.cmbTipoEspacio.clear(true);
      this.combo.cmbEstado.clear(true);
      this.setValue('txtSolicitante', '');
      this.setValue('txtMateria', '');
      this.setValue('txtGrupo', '');
      this.setValue('dtDesde', '');
      this.setValue('dtHasta', '');
      this.buscar();
    }

    async onExportar() {
      const filas = this.resultados || [];
      if (!filas.length) {
        await UI.warn('Nada que exportar', 'No hay resultados con los filtros actuales.');
        return;
      }
      const celda = (v) => {
        const s = String(v == null ? '' : v);
        return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lineas = [['Horario', 'Espacio', 'Solicitante', 'Grupo', 'Estado', 'Motivo', 'Carrera', 'Materia']];
      filas.forEach((r) => lineas.push([r.horario, r.espacio, r.solicitante, r.grupo, r.estado, r.motivo, r.carrera, r.materia]));
      const contenido = `\uFEFF${lineas.map((l) => l.map(celda).join(',')).join('\r\n')}`;
      U.download('consultas_sigal.csv', contenido, 'text/csv;charset=utf-8');
      await UI.success('Resultados exportados', 'Se descargó el archivo consultas_sigal.csv.');
    }
  }

  SIGAL.controllers.ConsultaController = ConsultaController;
})();
