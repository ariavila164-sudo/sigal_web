/* SIGAL - shell: menú lateral + barra superior (equivale a MenuController / fx_menu.fxml) */
(function () {
  const S = window.SIGAL, U = S.U, h = U.h;
  const NAV = [
    ['inicio', '🏠', 'Inicio', 'Inicio', ''], ['asignaciones', '📅', 'Asignaciones', 'Asignaciones', 'Gestiona las asignaciones de espacios y horarios'],
    ['espacios', '🏫', 'Registro de Espacios', 'Registro de Espacios', 'Administra los espacios disponibles en el Edificio F'],
    ['profesores', '👨‍🏫', 'Profesores', 'Profesores', 'Consulta y administra el catálogo de profesores'],
    ['horarios', '🕒', 'Horarios', 'Horarios', 'Visualiza y organiza los horarios por espacio'],
    ['consultas', '🔎', 'Consultas', 'Consultas', 'Consulta el historial de reservaciones'],
    ['reportes', '📊', 'Reportes', 'Reportes', 'Genera reportes de ocupación y uso'],
    ['avisos', '🔔', 'Avisos', 'Avisos', 'Publica y revisa avisos e incidencias'],
    ['ajustes', '⚙️', 'Ajustes', 'Ajustes', 'Configura tu perfil, notificaciones y apariencia'],
    ['cuenta', '👤', 'Cuenta', 'Cuenta', 'Administra los datos de tu cuenta'],
    ['acerca', 'ℹ️', 'Acerca de', 'Acerca del Sistema', 'Información sobre el sistema SIGAL']
  ];
  let reloj;

  S.views.shell = {
    render(root, { ruta, vista, alMontar }) {
      const u = S.session.user();
      const info = NAV.find(n => n[0] === ruta) || [ruta, '', ruta, ruta, ''];
      const lblHora = h('b'), lblFecha = h('span.muted'), lblDia = h('span.muted');
      const tick = () => { const d = new Date(); lblHora.textContent = d.toTimeString().slice(0, 5);
        lblFecha.textContent = U.fechaLarga(d); lblDia.textContent = U.diaSemana(d) + ' · '; };
      tick(); clearInterval(reloj); reloj = setInterval(tick, 1000);

      const contenido = h('div.contenido');
      const shell = h('div.shell',
        h('aside.side', h('img.logo', { src: 'assets/logo.png', alt: 'SIGAL' }),
          h('nav.nav', NAV.map(n => h('a' + (n[0] === ruta ? '.activo' : ''), { href: '#/' + n[0] }, h('span.ico', n[1]), h('span.txt', n[2]))),
            h('div', { style: { flex: 1 } }),
            h('button.logout', { onclick: async () => { if (await U.confirmar('Cerrar sesión', '¿Seguro que deseas cerrar sesión?', 'Cerrar sesión')) { S.session.logout(); S.ir('login'); } } },
              h('span.ico', '⏻'), h('span.txt', 'Cerrar sesión')))),
        h('div.main',
          h('header.top',
            h('button.btn', { onclick: () => shell.classList.toggle('colapsado'), title: 'Colapsar menú' }, '☰'),
            h('div.tit', h('h2', ruta === 'inicio' ? '¡Bienvenido(a), ' + u.NombreUsuario + '!' : info[3]),
              h('span.muted', ruta === 'inicio' ? 'Rol: ' + u.Rol : info[4])),
            h('div.reloj', lblHora, h('div', lblDia, lblFecha)),
            h('div.avatar', u.FotoPerfil ? h('img', { src: u.FotoPerfil }) : (u.Nombre || '?').trim()[0])),
          contenido));
      root.append(shell);
      const v = vista; alMontar(v); v.render(contenido, { usuario: u });
      const baseDestroy = v.destroy;
      v.destroy = () => { clearInterval(reloj); if (baseDestroy) baseDestroy.call(v); };
    }
  };
})();
