/* SIGAL - sesión y temas (equivale a UsuarioDAO.validar + ThemeManager) */
(function () {
  const S = window.SIGAL, SK = 'sigal.sesion';
  const TEMAS = { AZUL_ORIGINAL: 'azul', OSCURO: 'oscuro', CLARO: 'claro' };

  S.theme = {
    /** Acepta el valor de BD ('OSCURO', 'claro'...) o el nombre corto. Desconocido -> azul. */
    apply(valor) {
      const k = String(valor || '').trim().toUpperCase();
      const t = TEMAS[k] || (Object.values(TEMAS).includes(String(valor).toLowerCase()) ? String(valor).toLowerCase() : 'azul');
      document.documentElement.dataset.theme = t;
      return t;
    },
    valorBD(corto) { return Object.keys(TEMAS).find(k => TEMAS[k] === corto) || 'AZUL_ORIGINAL'; }
  };

  const T = () => S.db.table('usuario');
  S.session = {
    user() {
      try { const j = JSON.parse(sessionStorage.getItem(SK)); if (!j) return null;
        const u = T().find(j.id); if (u) u._acceso = j.acceso; return u; } catch (e) { return null; }
    },
    /** Devuelve {ok:true, user} o {ok:false, error}. Igual que validar(): usuario+contraseña+Estado='Activo'. */
    login(nombreUsuario, contrasena) {
      const u = T().where(x => x.NombreUsuario === nombreUsuario && x.Contrasena === contrasena && x.Estado === 'Activo')[0];
      if (!u) return { ok: false, error: 'Usuario o contraseña incorrectos' };
      sessionStorage.setItem(SK, JSON.stringify({ id: u.ID_Usuario, acceso: new Date().toISOString() }));
      S.theme.apply(u.Tema);
      return { ok: true, user: u };
    },
    logout() { sessionStorage.removeItem(SK); S.theme.apply('AZUL_ORIGINAL'); },
    esSuper() { const u = this.user(); return !!u && u.Rol === 'Superusuario'; },
    actualizar(patch) { const u = this.user(); return u ? T().update(u.ID_Usuario, patch) : null; }
  };
})();
