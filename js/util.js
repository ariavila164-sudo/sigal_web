/* SIGAL - utilidades compartidas (DOM, fechas, avisos, diálogos) */
(function () {
  const U = {};
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const DIAS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  /** h('div.clase#id', {onclick: fn, dataset:{}}, 'texto', hijo...) */
  U.h = function (sel, attrs, ...kids) {
    const m = sel.match(/^([a-z0-9]*)((?:[.#][\w-]+)*)$/i) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, n) => { if (t === '.') el.classList.add(n); else el.id = n; });
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach(c => { if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c)); });
    return el;
  };
  U.$ = (s, r) => (r || document).querySelector(s);
  U.$$ = (s, r) => [...(r || document).querySelectorAll(s)];

  // ---- Fechas (se usan cadenas ISO locales: 'YYYY-MM-DD', 'HH:MM:SS') ----
  const p2 = n => String(n).padStart(2, '0');
  U.isoFecha = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  U.hoy = () => U.isoFecha(new Date());
  U.horaActual = () => { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); };
  U.parseFecha = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  U.fechaCorta = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
  U.hora5 = s => (s || '').slice(0, 5);
  U.fechaLarga = d => `${d.getDate()} de ${cap(MESES[d.getMonth()])} de ${d.getFullYear()}`;
  U.diaSemana = d => cap(DIAS[d.getDay()]);
  U.mes = i => cap(MESES[i]);
  U.sumarDias = (s, n) => { const d = U.parseFecha(s); d.setDate(d.getDate() + n); return U.isoFecha(d); };

  U.nombreCompleto = x => [x.Nombre, x.ApellidoPaterno, x.ApellidoMaterno].filter(Boolean).map(s => s.trim()).join(' ');

  // ---- Avisos tipo toast ----
  U.toast = function (msg, tipo = 'info') {
    let box = U.$('#toasts');
    if (!box) { box = U.h('div#toasts'); document.body.append(box); }
    const t = U.h('div.toast.toast-' + tipo, msg);
    box.append(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  };

  // ---- Diálogos modales ----
  /** U.modal({titulo, cuerpo (Node|string), botones:[{texto, clase, accion:()=>bool|void}], ancho}) -> {cerrar} */
  U.modal = function ({ titulo, cuerpo, botones = [], ancho = 460, cerrarAlFondo = true }) {
    const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') cerrar(); };
    const btns = botones.map(b => U.h('button.btn.' + (b.clase || 'btn-sec'), {
      type: 'button',
      onclick: () => { if (!b.accion || b.accion() !== false) cerrar(); }
    }, b.texto));
    const caja = U.h('div.modal', { style: { maxWidth: ancho + 'px' }, role: 'dialog', 'aria-modal': 'true' },
      titulo ? U.h('h3.modal-titulo', titulo) : null,
      U.h('div.modal-cuerpo', typeof cuerpo === 'string' ? cuerpo : cuerpo),
      btns.length ? U.h('div.modal-botones', btns) : null);
    const fondo = U.h('div.modal-fondo', { onclick: e => { if (cerrarAlFondo && e.target === fondo) cerrar(); } }, caja);
    document.body.append(fondo);
    document.addEventListener('keydown', esc);
    return { cerrar, caja };
  };
  U.alerta = (titulo, msg) => new Promise(r => U.modal({ titulo, cuerpo: msg, botones: [{ texto: 'Aceptar', clase: 'btn-pri', accion: () => r() }] }));
  U.confirmar = (titulo, msg, textoOk = 'Aceptar') => new Promise(r => U.modal({
    titulo, cuerpo: msg, cerrarAlFondo: false,
    botones: [{ texto: 'Cancelar', accion: () => r(false) }, { texto: textoOk, clase: 'btn-pri', accion: () => r(true) }]
  }));

  // ---- Archivos ----
  U.descargar = function (nombre, contenido, mime = 'text/plain;charset=utf-8') {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: mime });
    const a = U.h('a', { href: URL.createObjectURL(blob), download: nombre });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  U.csv = filas => '﻿' + filas.map(f => f.map(c => { c = String(c == null ? '' : c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\r\n');
  U.leerImagen = (file, max = 256) => new Promise((ok, mal) => {
    const fr = new FileReader();
    fr.onerror = () => mal(fr.error);
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => mal(new Error('Imagen inválida'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.85));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });

  window.SIGAL = window.SIGAL || {};
  window.SIGAL.U = U;
})();
