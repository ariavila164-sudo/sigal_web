/* SIGAL web - modulo "Reportes": rango de fechas, resumen, tabla, grafica y exportaciones */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, UI, U } = SIGAL;

  class ReportesController extends Controller {
    initialize() {
      this.mapaEspacios = {};
      this.resultadoActual = null;
      this.rangoTextoActual = '';
      const hoy = new Date();

      this.combo.cmbPeriodo.setItems(['Mensual', 'Semanal', 'Anual'].map((p) => ({ label: p, value: p })));
      this.combo.cmbPeriodo.setValue('Mensual', true);

      this.combo.cmbMes.setItems(U.MESES.map((m) => ({ label: m, value: m })));
      this.combo.cmbMes.setValue(U.MESES[hoy.getMonth()], true);

      const anio = hoy.getFullYear();
      const anios = [anio - 1, anio, anio + 1].map(String);
      this.combo.cmbAnio.setItems(anios.map((a) => ({ label: a, value: a })));
      this.combo.cmbAnio.setValue(String(anio), true);

      this.combo.cmbPeriodo.onChange(() => {
        const mensual = this.combo.cmbPeriodo.getValue() === 'Mensual';
        this.combo.cmbMes.setDisabled(!mensual);
      });

      this._mapa = {};
      SIGAL.ReporteDAO.listarEspacios().forEach((e) => { this._mapa[e.label] = e.value; });
      this.mapaEspacios = this._mapa;
      this.combo.cmbEspacio.setItems([{ label: 'Todos', value: '' }].concat(Object.keys(this.mapaEspacios).map((k) => ({ label: k, value: k }))));
      this.combo.cmbEspacio.setValue('', true);

      this._configurarTabla();
      this._generarReporte(null);
    }

    _configurarTabla() {
      this.table.tablaReporte.setColumns({
        colEspacio: (r) => r.espacio,
        colHorasDisponibles: (r) => this._num(r.horasDisponibles),
        colHorasOcupadas: (r) => this._num(r.horasOcupadas),
        colPorcentaje: (r) => r.porcentajeTexto,
      });
      this.table.tablaReporte.setPlaceholderText('Sin datos para el periodo seleccionado');
    }

    _num(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }

    /* ------------------------------------------------------------ rango */
    _calcularRango() {
      const periodo = this.combo.cmbPeriodo.getValue();
      const anio = parseInt(this.combo.cmbAnio.getValue(), 10);
      const hoy = new Date();

      if (periodo === 'Semanal') {
        const desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6);
        return [U.iso(desde), U.iso(hoy)];
      }
      if (periodo === 'Anual') {
        return [U.iso(new Date(anio, 0, 1)), U.iso(new Date(anio, 11, 31))];
      }
      const mes = U.MESES.indexOf(this.combo.cmbMes.getValue());
      const m = mes < 0 ? hoy.getMonth() : mes;
      return [U.iso(new Date(anio, m, 1)), U.iso(new Date(anio, m + 1, 0))];
    }

    /* ------------------------------------------------------------ generar */
    onGenerarReporte() {
      const espacio = this.combo.cmbEspacio.getValue();
      this._generarReporte(espacio ? this.mapaEspacios[espacio] : null);
    }

    _generarReporte(idEspacio) {
      const [desde, hasta] = this._calcularRango();
      const resultado = SIGAL.ReporteDAO.generar(desde, hasta, idEspacio);
      this.resultadoActual = resultado;

      this.text('lblTotalEspacios', String(resultado.totalEspacios));
      this.text('lblEspaciosConAsignaciones', String(resultado.espaciosConAsignaciones));
      this.text('lblPromedioAsignaciones', resultado.promedioAsignacionesPorEspacio.toFixed(1));
      this.text('lblEspacioMasAsignado', resultado.espacioMasAsignado);

      this.table.tablaReporte.setItems(resultado.filas);
      this._actualizarGrafica(resultado);

      this.rangoTextoActual = `Del ${U.fechaUI(desde)} al ${U.fechaUI(hasta)}`;
      this.text('lblRangoPeriodo', this.rangoTextoActual);
    }

    _actualizarGrafica(resultado) {
      const categorias = resultado.filas.map((f) => f.espacio);
      const series = [
        { name: 'Horas ocupadas', values: resultado.filas.map((f) => f.horasOcupadas) },
        { name: 'Horas disponibles restantes', values: resultado.filas.map((f) => Math.max(f.horasDisponibles - f.horasOcupadas, 0)) },
      ];
      if (this.chart.graficaOcupacion) this.chart.graficaOcupacion.render(categorias, series);
    }

    /* ------------------------------------------------------------ exportar */
    _tablaHTML() {
      const filas = (this.resultadoActual ? this.resultadoActual.filas : []).map((f) => (
        `<tr><td>${U.esc(f.espacio)}</td><td>${this._num(f.horasDisponibles)}</td><td>${this._num(f.horasOcupadas)}</td><td>${U.esc(f.porcentajeTexto)}</td></tr>`
      )).join('');
      return `<table border="1" cellspacing="0" cellpadding="6">
        <thead><tr><th>Espacio</th><th>Horas disponibles</th><th>Horas ocupadas</th><th>Porcentaje de ocupación</th></tr></thead>
        <tbody>${filas}</tbody></table>`;
    }

    _htmlDocumento(titulo) {
      return `<!doctype html><html><head><meta charset="utf-8"><title>${U.esc(titulo)}</title>
        <style>body{font-family:Segoe UI,Arial,sans-serif;color:#1b1f2e;padding:24px}
        h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;font-weight:600;margin:0 0 18px;color:#555}
        table{width:100%;border-collapse:collapse;font-size:12px}th{background:#eef1f8;text-align:left}
        td,th{border:1px solid #c9d2e4;padding:6px 8px}</style></head>
        <body><h1>SIGAL · Reporte de ocupación</h1><h2>${U.esc(this.rangoTextoActual)}</h2>${this._tablaHTML()}</body></html>`;
    }

    async _validarExportacion() {
      if (!this.resultadoActual || !this.resultadoActual.filas.length) {
        await UI.warn('Nada que exportar', 'Primero genera un reporte con datos antes de exportarlo.');
        return false;
      }
      return true;
    }

    async onExportarPDF() {
      if (!(await this._validarExportacion())) return;
      const w = window.open('', '_blank');
      if (!w) { await UI.error('No se pudo exportar', 'El navegador bloqueó la ventana emergente. Permite las ventanas emergentes e inténtalo de nuevo.'); return; }
      w.document.write(this._htmlDocumento('Reporte SIGAL'));
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 300);
    }

    async onExportarExcel() {
      if (!(await this._validarExportacion())) return;
      const html = this._htmlDocumento('Reporte SIGAL');
      U.download('reporte_sigal.xls', html, 'application/vnd.ms-excel');
      await UI.success('Reporte exportado', 'El reporte se descargó como reporte_sigal.xls.');
    }

    async onExportarWord() {
      if (!(await this._validarExportacion())) return;
      const html = this._htmlDocumento('Reporte SIGAL');
      U.download('reporte_sigal.doc', html, 'application/msword');
      await UI.success('Reporte exportado', 'El reporte se descargó como reporte_sigal.doc.');
    }
  }

  SIGAL.controllers.ReportesController = ReportesController;
})();
