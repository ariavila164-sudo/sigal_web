/* SIGAL web - nucleo: montaje de vistas, controles (combo, tabla, paginacion, grafica), dialogos y utilidades */
(function () {
  'use strict';
  const SIGAL = (window.SIGAL = window.SIGAL || {});
  SIGAL.controllers = {};
  SIGAL.tpl = SIGAL.tpl || {};

  /* ------------------------------------------------------------------ utilidades */
  const U = (SIGAL.U = {});
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.pad = (n, l = 2) => String(n).padStart(l, '0');
  U.MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  U.DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  /** Date -> "yyyy-MM-dd" (formato interno / <input type=date>) */
  U.iso = (d) => `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`;
  /** "yyyy-MM-dd" -> "dd/MM/yyyy" */
  U.fechaUI = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
  /** "dd/MM/yyyy" -> "yyyy-MM-dd" */
  U.fechaISO = (ui) => (ui ? ui.split('/').reverse().join('-') : '');
  U.parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  U.hoy = () => U.iso(new Date());
  U.horaAhora = () => { const d = new Date(); return `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}:${U.pad(d.getSeconds())}`; };
  U.hhmm = (t) => (t || '').substring(0, 5);
  U.minutos = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  U.addDias = (iso, n) => { const d = U.parseISO(iso); d.setDate(d.getDate() + n); return U.iso(d); };
  U.cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  U.blank = (s) => s == null || String(s).trim() === '';
  U.el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.download = (name, data, mime) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  U.pickFile = (accept) => new Promise((resolve) => {
    const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept;
    i.onchange = () => resolve(i.files[0] || null);
    i.oncancel = () => resolve(null);
    i.click();
  });
  U.readDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });

  /* ------------------------------------------------------------------ Combo */
  class Combo {
    constructor(el) {
      this.el = el; el._combo = this;
      this.items = []; this.value = null; this._handlers = []; this.prompt = el.getAttribute('data-prompt') || '';
      this.cell = el.querySelector('.list-cell');
      el.addEventListener('click', (e) => { if (el.classList.contains('disabled')) return; this.toggle(); });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); this.open(); }
      });
      this.render();
    }
    /** items: array de strings u objetos {label, value} */
    setItems(items) {
      this.items = (items || []).map((i) => (typeof i === 'object' && i !== null && 'label' in i ? i : { label: String(i), value: i }));
      if (this.value !== null && !this.items.some((i) => i.value === this.value)) this.value = null;
      this.render();
      return this;
    }
    getItems() { return this.items; }
    getValue() { return this.value; }
    /** Devuelve el item seleccionado ({label,value}) o null */
    getSelected() { return this.items.find((i) => i.value === this.value) || null; }
    getLabel() { const s = this.getSelected(); return s ? s.label : null; }
    setValue(v, silent) {
      const found = this.items.find((i) => i.value === v || i.label === v);
      this.value = found ? found.value : (v === undefined ? null : null);
      this.render();
      if (!silent) this._fire();
      return this;
    }
    clear(silent) { this.value = null; this.render(); if (!silent) this._fire(); }
    selectFirst(silent) { if (this.items.length) this.setValue(this.items[0].value, silent); }
    onChange(fn) { this._handlers.push(fn); return this; }
    setDisabled(b) { this.el.classList.toggle('disabled', !!b); }
    _fire() { this._handlers.forEach((h) => h(this.getSelected())); this.el.dispatchEvent(new CustomEvent('fxaction', { bubbles: false })); }
    render() {
      const s = this.getSelected();
      this.cell.textContent = s ? s.label : this.prompt;
      this.el.classList.toggle('prompt', !s);
    }
    toggle() { if (this.pop) this.close(); else this.open(); }
    open() {
      if (this.pop || !this.items.length) return;
      Combo.closeAll();
      const pop = document.createElement('div');
      pop.className = 'combo-box-popup';
      const lv = document.createElement('div'); lv.className = 'list-view';
      this.items.forEach((it) => {
        const c = document.createElement('div');
        c.className = 'list-cell' + (it.value === this.value ? ' selected' : '');
        c.textContent = it.label;
        c.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); this.value = it.value; this.render(); this.close(); this._fire(); });
        lv.appendChild(c);
      });
      pop.appendChild(lv);
      document.body.appendChild(pop);
      const r = this.el.getBoundingClientRect();
      pop.style.minWidth = r.width + 'px';
      pop.style.left = r.left + 'px';
      const h = pop.offsetHeight;
      const below = window.innerHeight - r.bottom;
      pop.style.top = (below < h + 8 && r.top > below ? Math.max(4, r.top - h - 2) : r.bottom + 2) + 'px';
      this.pop = pop; Combo.current = this;
      const sel = lv.querySelector('.selected'); if (sel) sel.scrollIntoView({ block: 'nearest' });
    }
    close() { if (this.pop) { this.pop.remove(); this.pop = null; } if (Combo.current === this) Combo.current = null; }
    static closeAll() { if (Combo.current) Combo.current.close(); }
  }
  document.addEventListener('mousedown', (e) => {
    if (Combo.current && !Combo.current.el.contains(e.target) && !(Combo.current.pop && Combo.current.pop.contains(e.target))) Combo.closeAll();
  }, true);
  window.addEventListener('resize', () => Combo.closeAll());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') Combo.closeAll(); });
  SIGAL.Combo = Combo;

  /* ------------------------------------------------------------------ Tabla */
  class Table {
    constructor(el) {
      this.el = el; el._table = this;
      this.tbody = el.querySelector('tbody');
      this.ths = {};
      el.querySelectorAll('th').forEach((th) => { this.ths[th.getAttribute('data-id')] = th; });
      this.renderers = {};
      this.items = [];
      this.selectedIndex = -1;
      this.rowHandlers = []; this.dblHandlers = [];
      this.sort = null;
      this.rowFactory = null;
      el.classList.add('empty');
      el.querySelectorAll('th[data-sortable=true]').forEach((th) => th.addEventListener('click', () => this._sortBy(th)));
    }
    /** map: { colId: (row, index) => string | Node | {html} } */
    setColumns(map) { Object.assign(this.renderers, map); this.render(); return this; }
    setItems(items) { this.items = items || []; this.selectedIndex = -1; this.render(); return this; }
    getItems() { return this.items; }
    getSelected() { return this.items[this.selectedIndex] || null; }
    onRowClick(fn) { this.rowHandlers.push(fn); return this; }
    onRowDblClick(fn) { this.dblHandlers.push(fn); return this; }
    setPlaceholderText(t) { const p = this.el.querySelector('.placeholder'); if (p && !p.children.length) p.textContent = t; }
    _sortBy(th) { /* orden simple por texto de la columna cuando hay propiedad */
      const prop = th.getAttribute('data-prop');
      if (!prop) return;
      const dir = this.sort && this.sort.prop === prop && this.sort.dir === 1 ? -1 : 1;
      this.sort = { prop, dir };
      this.items = [...this.items].sort((a, b) => String(a[prop] ?? '').localeCompare(String(b[prop] ?? ''), 'es', { numeric: true }) * dir);
      this.render();
    }
    render() {
      this.tbody.innerHTML = '';
      this.el.classList.toggle('empty', this.items.length === 0);
      const cols = Object.keys(this.ths);
      this.items.forEach((row, i) => {
        const tr = document.createElement('tr');
        tr.className = 'table-row-cell' + (i === this.selectedIndex ? ' selected' : '') + (i % 2 ? ' even' : ' odd');
        cols.forEach((cid) => {
          const td = document.createElement('td');
          td.className = 'table-cell';
          td.setAttribute('data-col', cid);
          let v;
          const r = this.renderers[cid];
          if (r) v = r(row, i);
          else { const prop = this.ths[cid].getAttribute('data-prop'); v = prop ? row[prop] : ''; }
          if (v instanceof Node) td.appendChild(v);
          else if (v && typeof v === 'object' && 'html' in v) td.innerHTML = v.html;
          else td.textContent = v == null ? '' : v;
          tr.appendChild(td);
        });
        tr.addEventListener('click', (e) => {
          if (e.target.closest('button, a, input, select, .combo-box')) return;
          this.selectedIndex = i;
          this.tbody.querySelectorAll('tr').forEach((t, k) => t.classList.toggle('selected', k === i));
          this.rowHandlers.forEach((h) => h(row, i, e));
        });
        tr.addEventListener('dblclick', (e) => { this.dblHandlers.forEach((h) => h(row, i, e)); });
        if (this.rowFactory) this.rowFactory(tr, row, i);
        this.tbody.appendChild(tr);
      });
    }
  }
  SIGAL.Table = Table;

  /* ------------------------------------------------------------------ Paginacion */
  class Pager {
    constructor(el) {
      this.el = el; el._pager = this;
      this.pageCount = parseInt(el.getAttribute('data-pagecount') || '1', 10);
      this.max = parseInt(el.getAttribute('data-maxindicators') || '10', 10);
      this.page = 0; this._h = [];
      this.render();
    }
    onChange(fn) { this._h.push(fn); return this; }
    setPageCount(n) { this.pageCount = Math.max(1, n); if (this.page >= this.pageCount) this.page = this.pageCount - 1; this.render(); return this; }
    setPage(p, silent) { this.page = Math.max(0, Math.min(this.pageCount - 1, p)); this.render(); if (!silent) this._h.forEach((h) => h(this.page)); }
    render() {
      const el = this.el; el.innerHTML = '';
      const ctl = document.createElement('div'); ctl.className = 'pagination-control';
      const box = document.createElement('div'); box.className = 'control-box';
      const mk = (cls, txt, fn, dis) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; b.disabled = !!dis; b.addEventListener('click', fn); return b; };
      box.appendChild(mk('left-arrow-button', '‹', () => this.setPage(this.page - 1), this.page === 0));
      let start = Math.max(0, Math.min(this.page - Math.floor(this.max / 2), this.pageCount - this.max));
      const end = Math.min(this.pageCount, start + this.max);
      for (let i = start; i < end; i++) {
        const b = mk('bullet-button number-button' + (i === this.page ? ' selected' : ''), String(i + 1), () => this.setPage(i));
        box.appendChild(b);
      }
      box.appendChild(mk('right-arrow-button', '›', () => this.setPage(this.page + 1), this.page >= this.pageCount - 1));
      ctl.appendChild(box); el.appendChild(ctl);
    }
  }
  SIGAL.Pager = Pager;

  /* ------------------------------------------------------------------ Grafica de barras apiladas */
  class StackedBars {
    constructor(el) { this.el = el; el._chart = this; this.ylabel = el.getAttribute('data-ylabel') || ''; this.legend = el.getAttribute('data-legend') !== 'false'; this.render([], []); }
    /** categorias: [string]; series: [{name, values:[n]}] */
    render(categorias, series) {
      const el = this.el; el.innerHTML = '';
      const totals = categorias.map((_, i) => series.reduce((a, s) => a + (s.values[i] || 0), 0));
      let max = Math.max(1, ...totals);
      const step = niceStep(max / 5); max = Math.ceil(max / step) * step;
      const plot = document.createElement('div'); plot.className = 'chart-plot';
      const lab = document.createElement('div'); lab.className = 'axis-y-label'; lab.textContent = this.ylabel; plot.appendChild(lab);
      const bars = document.createElement('div'); bars.className = 'bars';
      for (let v = 0; v <= max + 1e-9; v += step) {
        const pct = (v / max) * 100;
        const gl = document.createElement('div'); gl.className = 'grid-line'; gl.style.bottom = `calc(${pct}% )`; gl.style.bottom = pct + '%';
        const tk = document.createElement('div'); tk.className = 'tick'; tk.style.bottom = pct + '%'; tk.textContent = fmtN(v);
        plot.appendChild(gl); plot.appendChild(tk);
      }
      categorias.forEach((c, i) => {
        const g = document.createElement('div'); g.className = 'bar-group'; g.title = `${c}: ` + series.map((s) => `${s.name} ${fmtN(s.values[i] || 0)}`).join(' · ');
        series.forEach((s, k) => {
          const b = document.createElement('div'); b.className = `chart-bar default-color${k}`; b.style.height = ((s.values[i] || 0) / max) * 100 + '%'; g.appendChild(b);
        });
        bars.appendChild(g);
      });
      plot.appendChild(bars); el.appendChild(plot);
      const cats = document.createElement('div'); cats.className = 'cats';
      categorias.forEach((c) => { const d = document.createElement('div'); d.className = 'cat'; d.textContent = c; d.title = c; cats.appendChild(d); });
      el.appendChild(cats);
      if (this.legend && series.length) {
        const lg = document.createElement('div'); lg.className = 'chart-legend';
        series.forEach((s, k) => { const it = document.createElement('div'); it.className = 'chart-legend-item'; it.innerHTML = `<span class="sw chart-bar default-color${k}"></span><span>${U.esc(s.name)}</span>`; lg.appendChild(it); });
        el.appendChild(lg);
      }
    }
  }
  function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw || 1))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function fmtN(n) { return Number.isInteger(n) ? String(n) : n.toFixed(1); }
  SIGAL.StackedBars = StackedBars;

  /* ------------------------------------------------------------------ Dialogos */
  const UI = (SIGAL.UI = {});
  UI.toast = (msg, ms = 3000) => {
    let host = document.querySelector('.toast-host');
    if (!host) { host = document.createElement('div'); host.className = 'toast-host'; document.body.appendChild(host); }
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; host.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };
  const ICONS = { information: 'i', warning: '!', error: '✕', confirmation: '?', success: '✓' };
  /**
   * Muestra un modal. opts: {type, title, message, html, content(Node), buttons:[{label, value, default, cancel}], styleClass, onOpen(dialogPane), validate(value)->bool}
   * Devuelve Promise<value del boton>
   */
  UI.dialog = (opts) => new Promise((resolve) => {
    const scrim = document.createElement('div'); scrim.className = 'modal-scrim';
    const pane = document.createElement('div'); pane.className = 'dialog-pane themed-dialog ' + (opts.styleClass || '');
    const type = opts.type || 'information';
    const header = document.createElement('div'); header.className = 'header-panel';
    if (opts.title) header.innerHTML = `<span class="alert-icon ${type}">${ICONS[type] || 'i'}</span><div class="label"><span class="text">${U.esc(opts.title)}</span></div>`;
    if (opts.title || opts.type) pane.appendChild(header);
    if (opts.content) { pane.appendChild(opts.content); }
    else if (opts.html) { const c = document.createElement('div'); c.className = 'content'; c.style.whiteSpace = 'normal'; c.innerHTML = opts.html; pane.appendChild(c); }
    else if (opts.message != null) { const c = document.createElement('div'); c.className = 'content label'; c.textContent = opts.message; pane.appendChild(c); }
    const bar = document.createElement('div'); bar.className = 'button-bar';
    const buttons = opts.buttons || [{ label: 'Aceptar', value: true, default: true }];
    const done = (v) => { document.removeEventListener('keydown', onKey, true); scrim.remove(); resolve(v); };
    const btnEls = buttons.map((b) => {
      const el = document.createElement('button'); el.type = 'button';
      el.className = 'button' + (b.default ? ' default' : '') + (b.cancel ? ' cancel' : ''); el.innerHTML = `<span class="text">${U.esc(b.label)}</span>`;
      el.addEventListener('click', () => {
        if (b.validate && b.validate(pane) === false) return;
        done(typeof b.value === 'function' ? b.value(pane) : b.value);
      });
      bar.appendChild(el); return el;
    });
    pane.appendChild(bar); scrim.appendChild(pane); document.body.appendChild(scrim);
    const cancelBtn = buttons.find((b) => b.cancel);
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (cancelBtn) done(typeof cancelBtn.value === 'function' ? cancelBtn.value(pane) : cancelBtn.value); else if (buttons.length === 1) done(buttons[0].value); }
      if (e.key === 'Enter' && !(e.target && e.target.tagName === 'TEXTAREA')) { const d = buttons.findIndex((b) => b.default); if (d >= 0) { e.preventDefault(); btnEls[d].click(); } }
    };
    document.addEventListener('keydown', onKey, true);
    if (!opts.noBackdropClose) scrim.addEventListener('mousedown', (e) => { if (e.target === scrim && cancelBtn) done(typeof cancelBtn.value === 'function' ? cancelBtn.value(pane) : cancelBtn.value); });
    if (opts.onOpen) opts.onOpen(pane);
    setTimeout(() => { const f = pane.querySelector('input:not([type=hidden]), textarea') || btnEls.find((b) => b.classList.contains('default')); if (f && f.focus) f.focus(); }, 30);
  });
  /** alert(type, titulo, mensaje) -> Promise */
  UI.alert = (type, title, message) => UI.dialog({ type: String(type).toLowerCase(), title, message, buttons: [{ label: 'Aceptar', value: true, default: true }] });
  UI.info = (title, msg) => UI.alert('information', title, msg);
  UI.warn = (title, msg) => UI.alert('warning', title, msg);
  UI.error = (title, msg) => UI.alert('error', title, msg);
  UI.success = (title, msg) => UI.alert('success', title, msg);
  /** confirm(titulo, mensaje, {ok, cancel}) -> Promise<boolean> */
  UI.confirm = (title, message, o = {}) => UI.dialog({
    type: 'confirmation', title, message, styleClass: 'confirm-dialog',
    buttons: [{ label: o.cancel || 'Cancelar', value: false, cancel: true }, { label: o.ok || 'Aceptar', value: true, default: true }],
  });

  /* ------------------------------------------------------------------ Vistas y controladores */
  const viewCache = {};
  class Controller {
    constructor(viewName, host, opts = {}) {
      this.viewName = viewName; this.host = host; Object.assign(this, opts);
      const def = window.SIGAL_VIEWS[viewName];
      if (!def) throw new Error('Vista no encontrada: ' + viewName);
      const wrap = document.createElement('div');
      wrap.className = 'fx-view ' + def.sheets.map((s) => 'c-' + s).join(' ') + ' v-' + viewName;
      wrap.innerHTML = def.html;
      this.view = wrap;
      this.root = wrap.firstElementChild;
      this.el = {}; this.combo = {}; this.table = {}; this.pager = {}; this.chart = {};
      wrap.querySelectorAll('[data-id]').forEach((n) => {
        const id = n.getAttribute('data-id');
        this.el[id] = n;
        if (n.classList.contains('fx-combo')) this.combo[id] = new Combo(n);
        else if (n.classList.contains('table-view')) this.table[id] = new Table(n);
        else if (n.classList.contains('pagination')) this.pager[id] = new Pager(n);
        else if (n.classList.contains('stacked-bar-chart')) this.chart[id] = new StackedBars(n);
      });
      this._bind();
      this._toggleGroups();
      if (host) { host.innerHTML = ''; host.appendChild(wrap); }
    }
    $(sel) { return this.view.querySelector(sel); }
    $$(sel) { return [...this.view.querySelectorAll(sel)]; }
    _call(name, ev) {
      const fn = this[name];
      if (typeof fn === 'function') return fn.call(this, ev);
      console.warn('[SIGAL] Manejador no implementado:', this.viewName, name);
    }
    _bind() {
      this.view.querySelectorAll('[data-onaction]').forEach((n) => {
        const name = n.getAttribute('data-onaction');
        if (n.classList.contains('fx-combo')) n.addEventListener('fxaction', (e) => this._call(name, e));
        else if (n.tagName === 'INPUT' && (n.type === 'checkbox' || n.type === 'date')) n.addEventListener('change', (e) => this._call(name, e));
        else if (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA') n.addEventListener('keydown', (e) => { if (e.key === 'Enter') this._call(name, e); });
        else n.addEventListener('click', (e) => { if (n.disabled) return; this._call(name, e); });
      });
      this.view.querySelectorAll('[data-onmouseclicked]').forEach((n) => {
        const name = n.getAttribute('data-onmouseclicked');
        n.addEventListener('click', (e) => this._call(name, e));
      });
      this.view.querySelectorAll('[data-onmouseentered]').forEach((n) => n.addEventListener('mouseenter', (e) => this._call(n.getAttribute('data-onmouseentered'), e)));
      this.view.querySelectorAll('[data-onmouseexited]').forEach((n) => n.addEventListener('mouseleave', (e) => this._call(n.getAttribute('data-onmouseexited'), e)));
    }
    _toggleGroups() {
      const groups = {};
      this.view.querySelectorAll('[data-toggle-group]').forEach((b) => { (groups[b.getAttribute('data-toggle-group')] = groups[b.getAttribute('data-toggle-group')] || []).push(b); });
      Object.values(groups).forEach((arr) => arr.forEach((b) => b.addEventListener('click', () => { arr.forEach((o) => o.classList.toggle('selected', o === b)); })));
    }
    /* helpers de visibilidad estilo JavaFX */
    show(el, on = true) { if (typeof el === 'string') el = this.el[el]; if (el) el.classList.toggle('fx-hidden', !on); }
    hide(el) { this.show(el, false); }
    isShown(el) { if (typeof el === 'string') el = this.el[el]; return el && !el.classList.contains('fx-hidden'); }
    text(id, t) {
      const el = typeof id === 'string' ? this.el[id] : id;
      if (!el) return;
      let s = el.querySelector(':scope > .text');
      if (!s) {
        // Las plantillas generadas desde FXML ya traen <span class="text">; las
        // plantillas escritas a mano traen el texto suelto y hay que limpiarlo
        // antes de insertar el valor dinamico.
        el.textContent = '';
        s = document.createElement('span');
        s.className = 'text';
        el.appendChild(s);
      }
      s.textContent = t;
    }
    getText(id) { const el = this.el[id]; if (!el) return ''; if ('value' in el && el.tagName !== 'BUTTON') return el.value; const s = el.querySelector('.text'); return s ? s.textContent : ''; }
    value(id) { const e = this.el[id]; if (!e) return ''; if (e.classList.contains('date-picker')) return e.querySelector('input').value; return e.value; }
    setValue(id, v) { const e = this.el[id]; if (!e) return; if (e.classList.contains('date-picker')) e.querySelector('input').value = v || ''; else e.value = v == null ? '' : v; }
    dateInput(id) { const e = this.el[id]; return e && (e.tagName === 'INPUT' ? e : e.querySelector('input')); }
    addClass(el, c) { (typeof el === 'string' ? this.el[el] : el).classList.add(c); }
    removeClass(el, c) { (typeof el === 'string' ? this.el[el] : el).classList.remove(c); }
    destroy() { Combo.closeAll(); if (this.dispose) this.dispose(); }
  }
  SIGAL.Controller = Controller;

  /** Instancia el controlador registrado (o uno vacio) */
  SIGAL.open = (viewName, host, ctlName, opts) => {
    const C = SIGAL.controllers[ctlName] || Controller;
    const c = new C(viewName, host, opts);
    if (c.initialize) c.initialize();
    return c;
  };
})();
