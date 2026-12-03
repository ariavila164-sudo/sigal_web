/* SIGAL web - modulo "Bienvenida": reloj, clima, saludo y carrusel de fondos */
(function () {
  'use strict';
  const SIGAL = window.SIGAL;
  const { Controller } = SIGAL;

  const FONDOS = ['assets/background.jpg', 'assets/background1.png', 'assets/background2.png', 'assets/background3.png'];

  class BienvenidaController extends Controller {
    initialize() {
      this._fondo = 0;
      this._actualizarFechaHora();
      this._reloj();
      this._clima();
      this._saludo();
      this._carrusel();
      this._animaciones();

      const entrar = this.el.btnIniciarSesion;
      const registrar = this.el.btnRegistrarse;
      if (entrar) entrar.addEventListener('click', () => this.iniciarSesion());
      if (registrar) registrar.addEventListener('click', () => this.registrarse());
    }

    dispose() {
      clearInterval(this._tReloj);
      clearInterval(this._tCarrusel);
    }

    /* ------------------------------------------------------------ reloj */
    _reloj() {
      this._tReloj = setInterval(() => this._actualizarFechaHora(), 1000);
    }

    _actualizarFechaHora() {
      const d = new Date();
      let h = d.getHours();
      const ap = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      this.text('lblHora', `${SIGAL.U.pad(h)}:${SIGAL.U.pad(d.getMinutes())}:${SIGAL.U.pad(d.getSeconds())} ${ap}`);
      const texto = `${SIGAL.U.DIAS[d.getDay()]}, ${SIGAL.U.pad(d.getDate())} de ${SIGAL.U.MESES[d.getMonth()]} ${d.getFullYear()}`;
      this.text('lblFecha', SIGAL.U.cap(texto));
    }

    /* ------------------------------------------------------------ clima */
    _clima() {
      this.text('lblTemp', '24°C');
      this.text('lblClima', 'Parcialmente nublado');
    }

    /* ------------------------------------------------------------ saludo */
    _saludo() {
      const hora = new Date().getHours();
      let saludo;
      if (hora >= 6 && hora < 12) saludo = '🌞 ¡Buenos días!';
      else if (hora >= 12 && hora < 19) saludo = '🌤 ¡Buenas tardes!';
      else saludo = '🌙 ¡Buenas noches!';
      this.text('lblSaludo', saludo);
    }

    /* ------------------------------------------------------------ carrusel */
    _carrusel() {
      this._tCarrusel = setInterval(() => this._cambiarFondo(), 30000);
    }

    _cambiarFondo() {
      const img = this.el.imgBackground;
      if (!img) return;
      img.style.transition = 'opacity 1s';
      img.style.opacity = '0';
      setTimeout(() => {
        this._fondo = (this._fondo + 1) % FONDOS.length;
        img.src = FONDOS[this._fondo];
        img.style.opacity = '1';
      }, 1000);
    }

    /* ------------------------------------------------------------ animaciones */
    _animaciones() {
      const suave = (el, ms, delay) => {
        if (!el) return;
        el.style.opacity = '0';
        el.style.transition = `opacity ${ms}ms ease-out, transform ${ms}ms ease-out`;
        el.style.transform = 'scale(.92)';
        setTimeout(() => { el.style.opacity = '1'; el.style.transform = 'scale(1)'; }, delay || 20);
      };
      suave(this.el.imgLogo, 1500, 60);
      suave(this.el.btnIniciarSesion, 1600, 120);
      suave(this.el.btnRegistrarse, 1800, 180);
    }

    /* ------------------------------------------------------------ botones */
    iniciarSesion() { SIGAL.app.showLogin(); }
    registrarse() { SIGAL.app.showRegistro(); }
  }

  SIGAL.controllers.BienvenidaController = BienvenidaController;
})();
