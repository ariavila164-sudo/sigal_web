/* SIGAL - router por hash. Las pantallas se registran con SIGAL.views[nombre] = { render(contenedor, ctx), destroy?() }
   Rutas públicas: #/login  #/registro  #/bienvenida.  El resto va dentro del shell (menú lateral) y exige sesión. */
(function () {
  const S = window.SIGAL, U = S.U;
  S.views = S.views || {};
  const PUBLICAS = ['login', 'registro', 'bienvenida'];
  let actual = null;

  S.ir = ruta => { if (location.hash === '#/' + ruta) S.router.render(); else location.hash = '#/' + ruta; };

  S.router = {
    render() {
      const ruta = (location.hash.replace(/^#\//, '') || 'login').split('?')[0];
      const root = U.$('#app');
      if (actual && actual.destroy) { try { actual.destroy(); } catch (e) { console.error(e); } }
      actual = null; root.innerHTML = '';
      const user = S.session.user();
      if (!PUBLICAS.includes(ruta) && !user) return S.ir('login');
      if (PUBLICAS.includes(ruta) && user && ruta === 'login') return S.ir('inicio');
      const vista = S.views[ruta];
      if (!vista) { root.append(U.h('div.pendiente', U.h('h2', 'Pantalla "' + ruta + '"'), U.h('p', 'Aún no está convertida.'))); return; }
      if (PUBLICAS.includes(ruta)) { actual = vista; vista.render(root, {}); return; }
      // Pantallas internas: las pinta el shell (S.views.shell) y le pide a la vista que llene el contenido
      S.views.shell.render(root, { ruta, vista, alMontar(v) { actual = v; } });
    },
    start() { window.addEventListener('hashchange', () => this.render()); this.render(); }
  };
})();
