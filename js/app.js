/* SIGAL web - aplicacion base: sesion, tema, login, registro, menu lateral y dialogos de sistema */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { U, UI, Controller } = SIGAL;
  const $app = () => document.getElementById('app');

  /* ---------------------------------------------------------------- ThemeManager */
  const THEMES = { OSCURO: 'css/theme_dark.css', CLARO: 'css/theme_light.css', AZUL_ORIGINAL: 'css/theme_azul.css' };
  const ThemeManager = (SIGAL.ThemeManager = {
    actual: 'AZUL_ORIGINAL',
    desdeValorBD(v) { const k = String(v || '').trim().toUpperCase(); return THEMES[k] ? k : 'AZUL_ORIGINAL'; },
    getTema() { return this.actual; },
    setTema(t) { this.actual = this.desdeValorBD(t); this.apply(); },
    isOscuro() { return this.actual === 'OSCURO'; },
    setOscuro(b) { this.setTema(b ? 'OSCURO' : 'CLARO'); },
    apply() { const l = document.getElementById('theme-link'); if (l) l.setAttribute('href', THEMES[this.actual]); document.body.dataset.theme = this.actual; },
  });

  /* ---------------------------------------------------------------- Sesion */
  const session = (SIGAL.session = { idUsuario: 0, nombre: 'Usuario', rol: 'Usuario', correo: '', horaAcceso: null, foto: null });

  /* ---------------------------------------------------------------- Avatar */
  SIGAL.AvatarUtil = {
    /** img: <img>, icono: nodo por defecto, src: dataURL o null */
    aplicar(img, icono, src) {
      if (!img) return;
      if (src) {
        img.src = src; img.classList.remove('fx-hidden'); img.style.borderRadius = '50%'; img.style.objectFit = 'cover';
        if (icono) icono.classList.add('fx-hidden');
      } else {
        img.removeAttribute('src'); img.classList.add('fx-hidden');
        if (icono) icono.classList.remove('fx-hidden');
      }
    },
  };

  /** Muestra una vista como dialogo modal superpuesto (equivale a un Stage modal) */
  UI.overlay = (viewName, ctlName, opts = {}) => {
    const scrim = document.createElement('div');
    scrim.className = 'modal-scrim overlay-host' + (opts.full ? ' overlay-full' : '');
    scrim.style.background = opts.full ? 'transparent' : 'rgba(5,8,20,.55)';
    document.body.appendChild(scrim);
    const host = document.createElement('div'); host.style.display = 'contents';
    scrim.appendChild(host);
    const ctl = SIGAL.open(viewName, host, ctlName, Object.assign({ close: () => { ctl.destroy(); scrim.remove(); } }, opts.params || {}));
    if (!opts.full) { ctl.view.style.width = 'auto'; ctl.view.style.height = 'auto'; ctl.root.style.width = 'auto'; ctl.root.style.height = 'auto'; }
    else { scrim.style.alignItems = 'stretch'; scrim.style.justifyContent = 'stretch'; ctl.view.style.flex = '1'; }
    return ctl;
  };

  /* ---------------------------------------------------------------- Login */
  class LoginController extends Controller {
    initialize() {
      const f = this.el;
      this.hide('txtContrasenaVisible');
      f.txtUsuario.focus();
      try { const u = localStorage.getItem('sigal.remember'); if (u) { f.txtUsuario.value = u; f.chkRecordarme.checked = true; } } catch (e) {}
      // "Ctrl+Enter / Enter" en la contrasena ya dispara onIniciarSesion via data-onAction si existe; reforzamos:
      [f.txtUsuario, f.pwdContrasena, f.txtContrasenaVisible].forEach((i) => i && i.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.onIniciarSesion(); }));
      f.txtContrasenaVisible.addEventListener('input', () => { f.pwdContrasena.value = f.txtContrasenaVisible.value; });
      f.pwdContrasena.addEventListener('input', () => { f.txtContrasenaVisible.value = f.pwdContrasena.value; });
      const reg = this.$('[data-onaction="onRegistrar"]') || this.$$('.hyperlink, .button').find((b) => /regist/i.test(b.textContent));
      if (reg) reg.addEventListener('click', () => SIGAL.app.showRegistro());
    }
    onTogglePassword() {
      const f = this.el; const visible = !f.pwdContrasena.classList.contains('fx-hidden');
      if (visible) { f.txtContrasenaVisible.value = f.pwdContrasena.value; this.hide('pwdContrasena'); this.show('txtContrasenaVisible'); f.txtContrasenaVisible.focus(); }
      else { f.pwdContrasena.value = f.txtContrasenaVisible.value; this.hide('txtContrasenaVisible'); this.show('pwdContrasena'); f.pwdContrasena.focus(); }
    }
    async onIniciarSesion() {
      const f = this.el; const usuario = f.txtUsuario.value.trim();
      const pass = f.pwdContrasena.classList.contains('fx-hidden') ? f.txtContrasenaVisible.value : f.pwdContrasena.value;
      if (!usuario) { await UI.warn('Campo obligatorio', 'Ingrese su usuario institucional.'); f.txtUsuario.focus(); return; }
      if (!pass.trim()) { await UI.warn('Campo obligatorio', 'Ingrese su contraseña.'); (f.pwdContrasena.classList.contains('fx-hidden') ? f.txtContrasenaVisible : f.pwdContrasena).focus(); return; }
      const u = SIGAL.UsuarioDAO.validar(usuario, pass);
      if (!u) { UI.error('Acceso denegado', 'Usuario o contraseña incorrectos.'); return; }
      try { if (f.chkRecordarme.checked) localStorage.setItem('sigal.remember', usuario); else localStorage.removeItem('sigal.remember'); } catch (e) {}
      SIGAL.app.showMenu(u);
    }
  }
  SIGAL.controllers.LoginController = LoginController;

  /* ---------------------------------------------------------------- Registro */
  class RegistroController extends Controller {
    initialize() {
      this.rolAdmin = false;
      this.hide('txtContrasenaVisible'); this.hide('txtConfirmarContrasenaVisible');
      this.combo.cmbRol.setItems([{ label: 'Usuario', value: 'Usuario' }, { label: '🔒 Administrador', value: 'Superusuario' }]);
      this.combo.cmbRol.onChange(async (sel) => {
        this.rolAdmin = false;
        if (sel && sel.value === 'Superusuario') {
          const ctl = UI.overlay('fx_admin', 'AdminController');
          const ok = await ctl.resultado;
          if (ok) { this.rolAdmin = true; UI.success('Autorizado', 'Autorización de administrador correcta.'); }
          else this.combo.cmbRol.clear(true);
        }
      });
    }
    _toggle(passId, visId, flagName) {
      const p = this.el[passId], v = this.el[visId]; const showing = !v.classList.contains('fx-hidden');
      if (!showing) { v.value = p.value; this.hide(p); this.show(v); } else { p.value = v.value; this.hide(v); this.show(p); }
    }
    onToggleContrasena() { this._toggle('pwdContrasena', 'txtContrasenaVisible'); }
    onToggleConfirmarContrasena() { this._toggle('pwdConfirmarContrasena', 'txtConfirmarContrasenaVisible'); }
    _val(passId, visId) { const v = this.el[visId]; return v.classList.contains('fx-hidden') ? this.el[passId].value : v.value; }
    onVolverLogin() { SIGAL.app.showLogin(); }
    async onRegistrarse() {
      const f = this.el; const nombre = f.txtNombre.value.trim(), ap = f.txtApellidoPaterno.value.trim(), am = f.txtApellidoMaterno.value.trim(), correo = f.txtCorreo.value.trim();
      const pass = this._val('pwdContrasena', 'txtContrasenaVisible'), conf = this._val('pwdConfirmarContrasena', 'txtConfirmarContrasenaVisible'); const rol = this.combo.cmbRol.getValue();
      if (!nombre || !ap || !am || !correo || !pass || !conf || !rol) { UI.error('Registro', 'Complete todos los campos.'); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { UI.error('Registro', 'Ingrese un correo electrónico válido.'); return; }
      if (pass !== conf) { UI.error('Registro', 'Las contraseñas no coinciden.'); return; }
      if (rol === 'Superusuario' && !this.rolAdmin) { UI.error('Registro', 'Se requiere la autorización de un administrador.'); return; }
      let nombreUsuario = correo.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, ''); const base = nombreUsuario; let n = 1;
      while (SIGAL.UsuarioDAO.existeNombreUsuario(nombreUsuario, 0)) nombreUsuario = base + (++n);
      const nuevo = SIGAL.UsuarioDAO.registrar({ nombre, apellidoPaterno: ap, apellidoMaterno: am, nombreUsuario, correo, contrasena: pass, rol });
      if (!nuevo) { UI.error('Registro', 'Ya existe una cuenta con ese correo electrónico.'); return; }
      await UI.success('Registro', `Cuenta creada. Su usuario para iniciar sesión es: ${nombreUsuario}`);
      SIGAL.app.showLogin();
    }
  }
  SIGAL.controllers.RegistroController = RegistroController;

  /* ---------------------------------------------------------------- Admin (autorizacion para registrar administradores) */
  class AdminController extends Controller {
    initialize() {
      this.resultado = new Promise((res) => { this._res = res; });
      this.hide('txtContrasenaVisible');
      this.el.txtUsuario.focus();
      [this.el.txtUsuario, this.el.pwdContrasena, this.el.txtContrasenaVisible].forEach((i) => i && i.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.onIngresar(); if (e.key === 'Escape') this.onCancelar(); }));
    }
    onToggleContrasena() {
      const p = this.el.pwdContrasena, v = this.el.txtContrasenaVisible;
      if (p.classList.contains('fx-hidden')) { p.value = v.value; this.hide(v); this.show(p); } else { v.value = p.value; this.hide(p); this.show(v); }
    }
    _pass() { return this.el.pwdContrasena.classList.contains('fx-hidden') ? this.el.txtContrasenaVisible.value : this.el.pwdContrasena.value; }
    onCancelar() { this._res(false); this.close(); }
    onIngresar() {
      const usuario = this.el.txtUsuario.value.trim(), pass = this._pass();
      if (!usuario || !pass.trim()) { UI.error('Administrador', 'Complete usuario y contraseña.'); return; }
      const u = SIGAL.UsuarioDAO.validar(usuario, pass);
      if (!u || u.rol !== 'Superusuario') { UI.error('Administrador', 'Credenciales inválidas o la cuenta no es de administrador.'); return; }
      this._res(true); this.close();
    }
  }
  SIGAL.controllers.AdminController = AdminController;

  /* ---------------------------------------------------------------- Cerrar sesion */
  class CerrarSesionController extends Controller {
    initialize() { document.addEventListener('keydown', this._esc = (e) => { if (e.key === 'Escape') this.manejarCancelar(); }); }
    dispose() { document.removeEventListener('keydown', this._esc); }
    manejarCancelar() { this.close(); }
    manejarConfirmar() { const fn = this.onConfirmar; this.close(); if (fn) fn(); }
  }
  SIGAL.controllers.CerrarSesionController = CerrarSesionController;

  /* ---------------------------------------------------------------- Menu principal */
  const MODULOS = {
    fx_inicio: ['InicioController', 'Inicio', ''],
    fx_asignaciones: ['AsignacionesController', 'Asignaciones', 'Gestiona las asignaciones de espacios y horarios'],
    fx_espacios: ['EspaciosController', 'Registro de Espacios', 'Administra los espacios disponibles en el Edificio F'],
    fx_profesores: ['ProfesoresController', 'Profesores', 'Consulta y administra el catálogo de profesores'],
    fx_horarios: ['HorarioController', 'Horarios', 'Visualiza y organiza los horarios por espacio'],
    fx_consultas: ['ConsultaController', 'Consultas', 'Consulta el historial de reservaciones'],
    fx_reportes: ['ReportesController', 'Reportes', 'Genera reportes de ocupación y uso'],
    fx_avisos: ['AvisosController', 'Avisos', 'Publica y revisa avisos e incidencias'],
    fx_ajustes: ['AjustesController', 'Ajustes', 'Configura tu perfil, notificaciones y apariencia'],
    fx_cuenta: ['CuentaController', 'Cuenta', 'Administra los datos de tu cuenta'],
    fx_acerca: ['AcercaController', 'Acerca del Sistema', 'Información sobre el sistema SIGAL'],
    fx_disponibilidad: ['DisponibilidadController', 'Disponibilidad', 'Espacios disponibles en este momento'],
  };
  const NAV = { navInicio: 'fx_inicio', navAsignaciones: 'fx_asignaciones', navRegistroEspacios: 'fx_espacios', navProfesores: 'fx_profesores', navHorarios: 'fx_horarios', navConsultas: 'fx_consultas', navReportes: 'fx_reportes', navAvisos: 'fx_avisos', navAjustes: 'fx_ajustes', navCuenta: 'fx_cuenta', navAcerca: 'fx_acerca' };

  class MenuController extends Controller {
    initialize() {
      this.colapsado = false; this.moduloActual = null; this.modCtl = null;
      this.hide('panelCuenta'); this.hide('scrimCuenta');
      this.el.panelCuenta.style.opacity = '1';
      this.cargarUsuario();
      this.iniciarReloj();
      Object.keys(NAV).concat(['btnCerrarSesion']).forEach((id) => { const b = this.el[id]; if (b) { const lab = b.querySelector('.nav-item-label, .nav-item-logout-label'); b.title = lab ? lab.textContent : ''; } });
      this.setFotoPerfilSesion(session.foto);
      this.abrirModulo('fx_inicio');
    }
    dispose() { clearInterval(this._t); if (this.modCtl) this.modCtl.destroy(); }
    getUsuarioActual() { return session.nombre; }
    getRolActual() { return session.rol; }
    getCorreoActual() { return session.correo; }
    getIdUsuarioActual() { return session.idUsuario; }
    getHoraAccesoTexto() {
      const d = session.horaAcceso; if (!d) return '—';
      let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
      return `${U.pad(d.getDate())}/${U.pad(d.getMonth() + 1)}/${d.getFullYear()} ${U.pad(h)}:${U.pad(d.getMinutes())} ${ap}`;
    }
    getFotoPerfilActual() { return session.foto; }
    setFotoPerfilSesion(src) { session.foto = src || null; SIGAL.AvatarUtil.aplicar(this.el.imgAvatarChip, this.el.iconoAvatarChip, src); SIGAL.AvatarUtil.aplicar(this.el.imgAvatarPanel, this.el.iconoAvatarPanel, src); }
    actualizarNombreUsuarioEnSesion(n) { session.nombre = n; this.cargarUsuario(); }
    cargarUsuario() {
      if (this.moduloActual === 'fx_inicio' || !this.moduloActual) { this.text('lblBienvenida', `¡Bienvenido(a), ${session.nombre}!`); this.text('lblRol', `Rol: ${session.rol}`); }
      this.text('lblCuentaNombre', session.nombre); this.text('lblCuentaRol', `Rol: ${session.rol}`);
    }
    iniciarReloj() {
      const tick = () => {
        const d = new Date();
        this.text('lblHora', `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`);
        this.text('lblFechaLarga', `${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}`);
        this.text('lblDiaSemana', U.DIAS[d.getDay()]);
      };
      tick(); this._t = setInterval(tick, 1000);
    }
    _marcarNav(btn) {
      Object.keys(NAV).forEach((id) => { const b = this.el[id]; if (!b) return; b.classList.remove('nav-item-active'); b.classList.add('nav-item'); });
      if (btn) { btn.classList.remove('nav-item'); btn.classList.add('nav-item-active'); }
    }
    onNavInicio() { this._marcarNav(this.el.navInicio); this.abrirModulo('fx_inicio'); }
    onNavGenerico(ev) { const b = ev.currentTarget; this._marcarNav(b); const m = NAV[b.getAttribute('data-id')]; if (m) this.abrirModulo(m); }
    marcarNavPorModulo(nombre) { const id = Object.keys(NAV).find((k) => NAV[k] === nombre); this._marcarNav(id ? this.el[id] : null); }
    abrirModulo(nombre) {
      const def = MODULOS[nombre]; if (!def) return;
      if (this.modCtl) this.modCtl.destroy();
      this.moduloActual = nombre;
      try {
        this.modCtl = SIGAL.open(nombre, this.el.contentPane, def[0], { menu: this });
      } catch (e) {
        console.error(e); UI.error('No se pudo abrir esa sección', `Ocurrió un problema cargando '${nombre}'.\n${e.message}`);
      }
      if (nombre === 'fx_inicio') this.cargarUsuario(); else { this.text('lblBienvenida', def[1]); this.text('lblRol', def[2]); }
      this.marcarNavPorModulo(nombre);
    }
    /* sidebar */
    onToggleSidebar() {
      this.colapsado = !this.colapsado; const c = this.colapsado; const s = this.el.sidebarRoot;
      s.style.transition = 'width .18s, min-width .18s, max-width .18s';
      const w = (c ? 76 : 252) + 'px'; s.style.width = w; s.style.minWidth = w; s.style.maxWidth = w;
      s.querySelectorAll('.menu-sidebar-tagline, .nav-item-label, .nav-item-logout-label').forEach((n) => n.classList.toggle('fx-hidden', c));
      Object.keys(NAV).concat(['btnCerrarSesion']).forEach((id) => { const b = this.el[id]; if (b) b.style.justifyContent = c ? 'center' : 'flex-start'; });
      const logo = this.el.imgLogoSidebar; if (logo) { const t = (c ? 40 : 96) + 'px'; logo.style.width = t; logo.style.height = t; }
      const ic = this.el.iconoToggleSidebar; if (ic) { ic.style.transition = 'transform .18s'; ic.style.transform = c ? 'rotate(180deg)' : 'rotate(0deg)'; }
    }
    /* cuenta */
    _abrirCuenta() { this.show('panelCuenta'); this.show('scrimCuenta'); }
    _cerrarCuenta() { this.hide('panelCuenta'); this.hide('scrimCuenta'); }
    onToggleMenuCuenta() { if (this.isShown('panelCuenta')) this._cerrarCuenta(); else this._abrirCuenta(); }
    onCerrarMenuCuenta() { this._cerrarCuenta(); }
    onIrCuenta() { this._cerrarCuenta(); this.abrirModulo('fx_cuenta'); }
    onIrAjustes() { this._cerrarCuenta(); this.abrirModulo('fx_ajustes'); }
    onIrAcerca() { this._cerrarCuenta(); this.abrirModulo('fx_acerca'); }
    onCambiarCuenta() { this._cerrarCuenta(); this.onCerrarSesion(); }
    onCerrarSesionDesdeMenu() { this._cerrarCuenta(); this.onCerrarSesion(); }
    onCerrarSesion() { UI.overlay('fx_cerrar_sesion', 'CerrarSesionController', { full: true, params: { onConfirmar: () => SIGAL.app.showLogin() } }); }
  }
  SIGAL.controllers.MenuController = MenuController;

  /* ---------------------------------------------------------------- Aplicacion */
  SIGAL.app = {
    current: null,
    _mount(view, ctl, opts) { if (this.current) this.current.destroy(); this.current = SIGAL.open(view, $app(), ctl, opts); return this.current; },
    showBienvenida() { document.title = 'SIGAL - Bienvenida'; ThemeManager.apply(); this._mount('fx_bienvenida', 'BienvenidaController'); },
    showLogin() { Object.assign(session, { idUsuario: 0, nombre: 'Usuario', rol: 'Usuario', correo: '', horaAcceso: null, foto: null }); document.title = 'SIGAL - Iniciar sesión'; ThemeManager.apply(); this._mount('fx_login', 'LoginController'); },
    showRegistro() { this._mount('fx_registro', 'RegistroController'); },
    showMenu(u) {
      Object.assign(session, { idUsuario: u.idUsuario, nombre: u.nombre, rol: u.rol, correo: u.correoElectronico, horaAcceso: new Date(), foto: u.fotoPerfil || null });
      ThemeManager.setTema(u.tema);
      document.title = 'SIGAL - Sistema Integral de Gestión y Asignación de Laboratorios';
      this._mount('fx_menu', 'MenuController');
    },
  };
  SIGAL.start = () => {
    ThemeManager.apply();
    if (/^#login$/i.test(location.hash)) SIGAL.app.showLogin();
    else SIGAL.app.showBienvenida();
  };
})();
