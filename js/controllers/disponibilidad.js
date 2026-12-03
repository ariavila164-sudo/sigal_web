/* SIGAL web - modulo "Disponibilidad": resumen y tabla completa del estado de los espacios */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller, U } = SIGAL;

  const DEMO = [
    { nombre: 'Lab. Cómputo 1', tipo: 'Laboratorio de cómputo', capacidad: '35', estado: 'Ocupado', ocupacion: 'Programación II · 5° A', proximoHorario: 'Libre a partir de las 09:30', encargado: 'María González' },
    { nombre: 'Lab. Cómputo 2', tipo: 'Laboratorio de cómputo', capacidad: '35', estado: 'Disponible', ocupacion: '—', proximoHorario: 'Todo el día libre', encargado: 'María González' },
    { nombre: 'Lab. WAN', tipo: 'Laboratorio de redes', capacidad: '30', estado: 'Ocupado', ocupacion: 'Redes de Computadoras · 6° B', proximoHorario: 'Libre a partir de las 11:30', encargado: 'Juan Pérez' },
    { nombre: 'Sala Audiovisual', tipo: 'Sala multimedia', capacidad: '40', estado: 'Ocupado', ocupacion: 'Capacitación administrativa', proximoHorario: 'Libre a partir de las 13:30', encargado: 'Administración' },
    { nombre: 'Lab. Fotografía', tipo: 'Laboratorio especializado', capacidad: '20', estado: 'Ocupado', ocupacion: 'Fotografía Digital · 3° A', proximoHorario: 'Libre a partir de las 16:30', encargado: 'Carla López' },
    { nombre: 'Lab. Soporte', tipo: 'Laboratorio de mantenimiento', capacidad: '15', estado: 'Mantenimiento', ocupacion: 'Fuera de servicio', proximoHorario: 'Vuelve el 02/08/2026', encargado: 'Roberto Sánchez' },
    { nombre: 'Lab. Electrónica', tipo: 'Laboratorio de mecatrónica', capacidad: '25', estado: 'Mantenimiento', ocupacion: 'Revisión de equipo', proximoHorario: 'Vuelve el 01/08/2026', encargado: 'Roberto Sánchez' },
    { nombre: 'Aula 101', tipo: 'Aula teórica', capacidad: '45', estado: 'Disponible', ocupacion: '—', proximoHorario: 'Todo el día libre', encargado: '—' },
    { nombre: 'Aula 102', tipo: 'Aula teórica', capacidad: '45', estado: 'Cancelado', ocupacion: 'Asignación cancelada hoy', proximoHorario: 'Disponible desde ahora', encargado: '—' },
    { nombre: 'Sala de Juntas', tipo: 'Sala administrativa', capacidad: '12', estado: 'Disponible', ocupacion: '—', proximoHorario: 'Todo el día libre', encargado: 'Administración' },
  ];

  const BADGES = {
    Disponible: 'badge-disponible',
    Ocupado: 'badge-ocupado',
    Mantenimiento: 'badge-mantenimiento',
    Cancelado: 'badge-cancelado',
  };

  class DisponibilidadController extends Controller {
    initialize() {
      this.espacios = DEMO.slice();
      this._configurarTabla();
      this._actualizarResumen();
      this.table.tablaEspacios.setItems(this.espacios);
      if (this.el.txtBuscar) this.el.txtBuscar.addEventListener('input', () => this._filtrar(this.el.txtBuscar.value));
    }

    _configurarTabla() {
      this.table.tablaEspacios.setColumns({
        colNombre: (e) => e.nombre,
        colTipo: (e) => e.tipo,
        colCapacidad: (e) => e.capacidad,
        colEstado: (e) => ({ html: `<span class="badge ${BADGES[e.estado] || 'badge-cancelado'}">${U.esc(e.estado)}</span>` }),
        colOcupacion: (e) => e.ocupacion,
        colProximoHorario: (e) => e.proximoHorario,
        colEncargado: (e) => e.encargado,
      });
      this.table.tablaEspacios.setPlaceholderText('No se encontraron espacios');
    }

    _actualizarResumen() {
      const contar = (estado) => this.espacios.filter((e) => e.estado === estado).length;
      this.text('lblDisponibles', String(contar('Disponible')));
      this.text('lblOcupados', String(contar('Ocupado')));
      this.text('lblMantenimiento', String(contar('Mantenimiento')));
      this.text('lblCancelados', String(contar('Cancelado')));
    }

    _filtrar(texto) {
      const t = (texto || '').trim().toLowerCase();
      if (!t) { this.table.tablaEspacios.setItems(this.espacios); return; }
      const filtrados = this.espacios.filter((e) => [e.nombre, e.tipo, e.estado, e.encargado]
        .some((v) => String(v || '').toLowerCase().includes(t)));
      this.table.tablaEspacios.setItems(filtrados);
    }

    onVolver() { if (this.menu) this.menu.abrirModulo('fx_asignaciones'); }
  }

  SIGAL.controllers.DisponibilidadController = DisponibilidadController;
})();
