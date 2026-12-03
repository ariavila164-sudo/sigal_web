/* SIGAL - login (equivale a fx_login.fxml + LoginController). Versión base; falta el estilo completo. */
(function () {
  const S = window.SIGAL, U = S.U, h = U.h;
  S.views.login = {
    render(root) {
      const usr = h('input', { placeholder: 'Usuario', autocomplete: 'username' });
      const pwd = h('input', { type: 'password', placeholder: 'Contraseña', autocomplete: 'current-password' });
      const err = h('div', { style: { color: 'var(--bad)', minHeight: '18px' } });
      const entrar = () => {
        const r = S.session.login(usr.value.trim(), pwd.value);
        if (!r.ok) { err.textContent = r.error; return; }
        S.ir('inicio');
      };
      pwd.addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); });
      root.append(h('div', { style: { minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'url(assets/campus_login.jpg) center/cover' } },
        h('div.card', { style: { width: 'min(400px,92vw)', display: 'grid', gap: '14px', background: 'var(--card-solid)' } },
          h('img', { src: 'assets/logo.png', style: { width: '110px', margin: '0 auto' } }),
          h('h2', { style: { textAlign: 'center' } }, 'Iniciar sesión'),
          h('label.campo', 'USUARIO', usr), h('label.campo', 'CONTRASEÑA', pwd), err,
          h('button.btn.btn-pri', { onclick: entrar }, 'Iniciar sesión'))));
      usr.focus();
    }
  };
})();
