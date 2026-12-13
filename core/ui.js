/* UI-Grundbausteine: Toast, Sheets, Dialoge, Formularfelder, Router, Hülle */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  const h = SB.h;
  const ui = (SB.ui = { filters: { buch: { q: '', waffe: '', anlass: '', art: '' }, disz: { q: '', src: '', art: '', fav: false, grp: '', limit: 60 } } });

  // ---- Toast ----
  let toastEl = null, toastTimer = null;
  ui.toast = function (msg, err) {
    if (toastEl) toastEl.remove();
    toastEl = h('div', { class: 'toast' + (err ? ' fehler' : ''), role: 'status' }, msg);
    document.body.appendChild(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl && toastEl.remove(), err ? 6000 : 3200);
  };

  // ---- Sheets ----
  const layer = () => document.getElementById('layer');
  ui.sheets = [];
  ui.sheet = function (o) {
    const body = h('div', { class: 'sheet-body' });
    const kopf = h('div', { class: 'sheet-kopf' });
    const sheet = h('div', { class: 'sheet' + (o.klein ? ' klein' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || '' });
    const bg = h('div', { class: 'sheet-bg' }, sheet);
    const api = { el: sheet, body, kopf, bg, closed: false };
    const prevFocus = document.activeElement;
    api.close = function (force) {
      if (api.closed) return;
      if (!force && o.beforeClose && o.beforeClose() === false) return;
      api.closed = true;
      bg.remove();
      ui.sheets = ui.sheets.filter((s) => s !== api);
      document.body.style.overflow = ui.sheets.length ? 'hidden' : '';
      if (o.onClose) o.onClose();
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
    };
    api.setTitle = (s) => { const el = kopf.querySelector('h2'); if (el) el.textContent = s; };
    api.setActions = function (actions) {
      kopf.replaceChildren(
        h('button', { class: 'icon-btn', 'aria-label': t('Schließen'), onclick: () => api.close(), type: 'button' }, SB.icon('zurueck')),
        h('h2', null, o.title || ''),
        actions || null
      );
    };
    api.setActions(o.actions);
    sheet.append(kopf, body);
    api.footer = null;
    api.setFooter = function (nodes) {
      if (api.footer) api.footer.remove();
      api.footer = nodes ? h('div', { class: 'sheet-fuss' }, nodes) : null;
      if (api.footer) sheet.appendChild(api.footer);
    };
    if (o.body) body.append(o.body);
    bg.addEventListener('mousedown', (ev) => { if (ev.target === bg && o.klein) api.close(); });
    bg.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); api.close(); } });
    layer().appendChild(bg);
    document.body.style.overflow = 'hidden';
    ui.sheets.push(api);
    return api;
  };
  ui.closeAll = () => ui.sheets.slice().forEach((s) => s.close(true));

  ui.confirm = function (msg, o) {
    o = o || {};
    return new Promise((res) => {
      let done = false;
      const fin = (v) => { if (done) return; done = true; sh.close(true); res(v); };
      const sh = ui.sheet({
        title: o.title || t('Bitte bestätigen'),
        klein: true,
        onClose: () => { if (!done) { done = true; res(false); } },
        body: h('div', null,
          h('p', { style: { margin: '4px 0 16px' } }, msg),
          h('div', { class: 'btnzeile voll' },
            h('button', { class: 'btn sek', type: 'button', onclick: () => fin(false) }, o.cancel || t('Abbrechen')),
            h('button', { class: 'btn' + (o.danger ? ' gefahr' : ''), type: 'button', onclick: () => fin(true) }, o.ok || t('OK'))
          )),
      });
    });
  };

  // ---- Formularbausteine ----
  ui.field = function (label, input, hint) {
    return h('label', { class: 'f' }, h('span', null, label), input, hint ? h('div', { class: 'hilfe' }, hint) : null);
  };
  ui.select = function (opts, value, onchange, disabled) {
    const s = h('select', { disabled, onchange: (e) => onchange(e.target.value) },
      opts.map((o) => h('option', { value: o[0], selected: String(o[0]) === String(value) }, o[1])));
    s.value = value;
    return s;
  };
  ui.seg = function (opts, value, onchange, disabled) {
    const wrap = h('div', { class: 'seg', role: 'group' });
    const draw = (v) => {
      wrap.replaceChildren(...opts.map((o) => h('button', { type: 'button', 'aria-pressed': String(o[0] === v), disabled, onclick: () => { onchange(o[0]); draw(o[0]); } }, o[1])));
    };
    draw(value);
    return wrap;
  };
  // Einklappbarer Abschnitt wie „Wetter und Standort“. Standard: offen; der Zustand wird gemerkt.
  ui.klapp = function (id, titel, kinder, cls) {
    const K = () => (SB.state.settings.klappen = SB.state.settings.klappen || {});
    const d = h('details', { class: 'klapp' + (cls ? ' ' + cls : ''), open: K()[id] !== false },
      h('summary', null, titel), ...kinder.filter(Boolean));
    d.addEventListener('toggle', () => { if (d.open) delete K()[id]; else K()[id] = false; SB.persist(); });
    return d;
  };
  ui.text = function (value, oninput, o) {
    o = o || {};
    return h('input', Object.assign({ type: 'text', value: value || '', oninput: (e) => oninput(e.target.value), autocomplete: 'off' }, o));
  };
  ui.wbkBadge = function (d) {
    const m = { gruen: [t('Grün'), 'gruen'], gelb: [t('Gelb'), 'gelb'], beide: [t('Grün/Gelb'), 'beide'], offen: ['?', ''], frei: [t('frei'), ''] }[d.wbk] || ['?', ''];
    return h('span', { class: 'b ' + m[1], title: t('WBK-Klasse') + (d.wbkAbgeleitet ? ' – ' + t('aus dem Listentext abgeleitet, bitte mit der Originalliste abgleichen') : '') }, m[0] + (d.wbkAbgeleitet && d.wbk !== 'offen' ? '*' : ''));
  };
  // Steel Challenge und Western gelten wie ein eigener Teil des BDS: Kennzeichnung BDS-SC bzw. BDS-W
  ui.srcBadge = (d) => h('span', { class: 'b ' + (d.src === 'Eigene' ? 'eigen' : 'src') }, d.src === 'Eigene' ? t('Eigene') : d.src + (d.teil ? '-' + d.teil : ''));

  // ---- Hülle & Router ----
  const ROUTES = {
    buch: { title: 'Schießbuch', tab: 'buch' },
    waffen: { title: 'Waffenschrank', tab: 'waffen' },
    disz: { title: 'Disziplinen', tab: 'disz' },
    stat: { title: 'Statistik', tab: 'stat' },
    nachweise: { title: 'Nachweise', tab: 'nachweise' },
    profil: { title: 'Profil & Verein', back: true },
    teile: { title: 'Verbände & Kataloge', back: true },
    backup: { title: 'Backup & Austausch', back: true },
    clubshot: { title: 'Clubshot', back: true },
    info: { title: 'Info', back: true },
    versionen: { title: 'Versionsverlauf', back: true },
    recht: { title: 'Rechtsgrundlagen', back: true },
    komfort: { title: 'Komfortfunktionen', back: true },
    staetten: { title: 'Schießstätten', back: true },
    wetter: { title: 'Wetter und Standort', back: true },
    sperre: { title: 'App-Sperre', back: true },
    tresor: { title: 'Tresor', back: true },
    teilen: { title: 'Datei empfangen', back: true },
  };
  // Komfortfunktionen (Nachweise, Quartals-Erinnerung, Adresse/WBK/Sachkunde im Profil): nur bei ausdrücklicher Wahl
  SB.komfort = () => !!(SB.state && SB.state.settings && SB.state.settings.komfort === true);
  const TABS = [['buch', 'Schießbuch', 'buch'], ['waffen', 'Waffen', 'waffe'], ['disz', 'Disziplinen', 'ziel'], ['stat', 'Statistik', 'stat'], ['nachweise', 'Nachweise', 'druck']];

  ui.current = () => {
    const r = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    if (r === 'nachweise' && !SB.komfort()) return 'buch';
    return ROUTES[r] ? r : 'buch';
  };
  ui.go = (r) => { location.hash = '#/' + r; };

  const LOGO = '<circle cx="20" cy="20" r="18" fill="#232A30" stroke="#C9993A" stroke-width="2"/><circle cx="20" cy="20" r="11.5" fill="none" stroke="#F3F4F0" stroke-width="1.6"/><circle cx="20" cy="20" r="5.5" fill="#F3F4F0"/><circle cx="20" cy="20" r="1.6" fill="#C9993A"/>';
  ui.logo = () => { const s = SB.svg(LOGO, '0 0 40 40'); s.setAttribute('class', 'logo'); s.removeAttribute('stroke'); s.style.touchAction = 'manipulation';
    let taps = [];
    s.addEventListener('click', () => { const n = Date.now(); taps = taps.filter((x) => n - x < 1200); taps.push(n); if (taps.length >= 3) { taps = []; if (SB.spiel) SB.spiel.open(); } });
    return s; };

  ui.render = function () {
    const app = document.getElementById('app');
    const r = ui.current();
    const cfg = ROUTES[r];
    const main = h('main', { id: 'main' });
    const kopf = h('header', { class: 'kopf' },
      cfg.back
        ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Zurück'), onclick: () => (history.length > 1 ? history.back() : ui.go('buch')) }, SB.icon('zurueck'))
        : ui.logo(),
      h('h1', null, t(cfg.title), !cfg.back ? h('small', null, SB.state.profile.verein.name) : null),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Menü'), onclick: ui.openMenu }, SB.icon('menu'))
    );
    const tabs = h('nav', { class: 'tabs', 'aria-label': t('Hauptnavigation') },
      TABS.filter((x) => x[0] !== 'nachweise' || SB.komfort()).map((x) => h('a', { href: '#/' + x[0], 'aria-current': cfg.tab === x[0] ? 'page' : null }, SB.icon(x[2]), h('span', null, t(x[1])))));
    const band = window.SB_TEST ? h('div', { class: 'testband', role: 'note' }, t('TESTVERSION – Beispieldaten, nicht für den Einsatz')) : null;
    app.replaceChildren(...[band, kopf, main, tabs].filter(Boolean));
    document.title = r === 'buch' ? t('Schießbuch') : t(cfg.title) + ' – ' + t('Schießbuch');
    ui.main = main;
    const view = SB.views[r];
    if (SB.sperre && SB.sperre.gesperrt(r)) SB.sperre.zeige(main);
    else if (SB.tresor && SB.tresor.verlangt(r)) SB.tresor.zeige(main);
    else if (view) view(main);
    // Plus-Knopf: im Schießbuch und Waffenschrank immer; auf Wunsch (Menü) in jedem Reiter als „Neuer Eintrag“
    if (r === 'buch' || r === 'waffen') {
      app.appendChild(h('button', { class: 'fab', type: 'button', 'aria-label': r === 'buch' ? t('Neuer Eintrag') : t('Neue Waffe'), onclick: () => (r === 'buch' ? SB.openEntry(null) : SB.openWaffe(null)) }, SB.icon('plus')));
    } else if (cfg.tab && SB.state.settings.plusUeberall) {
      app.appendChild(h('button', { class: 'fab', type: 'button', 'aria-label': t('Neuer Eintrag'), onclick: () => SB.openEntry(null) }, SB.icon('plus')));
    }
  };
  ui.refresh = function () {
    const y = window.scrollY;
    ui.render();
    window.scrollTo(0, y);
  };

  ui.setLang = function (l) {
    SB.lang = l === 'en' ? 'en' : 'de';
    SB.state.settings.lang = SB.lang;
    document.documentElement.lang = SB.lang;
    SB.persist();
    ui.render();
  };
  ui.applyTheme = function () {
    const th = SB.state.settings.theme;
    if (th === 'light' || th === 'dark') document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = th === 'light' ? '#171B1F' : '#171B1F';
  };

  // App teilen: Link zur App über die Teilen-Funktion des Geräts (nur bei Auslieferung über http/https, nicht als lokale Datei)
  const appUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  ui.appTeilenMoeglich = () => /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname);
  ui.appTeilen = async function () {
    const data = { title: t('Schießbuch'), text: t('Digitales Schießbuch für Sportschützen – läuft offline im Browser.'), url: appUrl() };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      ui.toast(t('Link kopiert.'));
    } catch (e) { if (!e || e.name !== 'AbortError') ui.toast(t('Teilen nicht möglich.'), true); }
  };

  ui.openMenu = function () {
    const sh = ui.sheet({ title: t('Menü'), klein: true });
    const item = (icon, label, fn) => h('button', { type: 'button', onclick: () => { sh.close(true); fn(); } }, SB.icon(icon), label);
    const body = h('div', { class: 'menu-liste' },
      item('profil', t('Profil & Verein'), () => ui.go('profil')),
      item('schloss', t('App-Sperre'), () => ui.go('sperre')),
      item('schloss', t('Tresor'), () => ui.go('tresor')),
      item('ziel', t('Verbände & Kataloge'), () => ui.go('teile')),
      item('backup', t('Backup & Austausch'), () => ui.go('backup')),
      item('sync', t('Clubshot'), () => ui.go('clubshot')),
      SB.komfort() ? item('ziel', t('Schießstätten'), () => ui.go('staetten')) : null,
      item('stern', t('Komfortfunktionen'), () => ui.go('komfort')),
      item('wolke', t('Wetter und Standort'), () => ui.go('wetter')),
      item('info', t('Info & Hilfe'), () => ui.go('info')),
      item('info', t('Rechtsgrundlagen'), () => ui.go('recht')),
      item('uhr', t('Versionsverlauf'), () => ui.go('versionen')),
      ui.appTeilenMoeglich() ? item('teilen', t('App teilen'), () => ui.appTeilen()) : null,
      ui.installAvailable() ? item('install', t('App installieren'), () => ui.install()) : null,
      h('div', { style: { padding: '14px 4px 4px' } },
        h('div', { class: 'f' }, h('span', null, t('Sprache')),
          ui.seg([['de', 'Deutsch'], ['en', 'English']], SB.lang, (v) => { sh.close(true); ui.setLang(v); })),
        h('div', { class: 'f' }, h('span', null, t('Darstellung')),
          ui.seg([['auto', t('Automatisch')], ['light', t('Hell')], ['dark', t('Dunkel')]], SB.state.settings.theme, (v) => { SB.state.settings.theme = v; SB.persist(); ui.applyTheme(); })),
        h('div', { class: 'f' }, h('span', null, t('Plus-Knopf „Neuer Eintrag“ in jedem Reiter')),
          ui.seg([[false, t('Aus')], [true, t('Ein')]], !!SB.state.settings.plusUeberall, (v) => { SB.state.settings.plusUeberall = v; SB.persist(); ui.refresh(); })),
        h('div', { class: 'f' }, h('span', null, t('Reiter Alle / Kurzwaffe / Langwaffe im Schießbuch')),
          ui.seg([[false, t('Aus')], [true, t('Ein')]], SB.state.settings.buchReiter !== false, (v) => { SB.state.settings.buchReiter = v; SB.persist(); ui.refresh(); }))),
      h('div', { class: 'menu-version', 'data-version': SB.VERSION }, t('Schießbuch · Version {v}', { v: SB.VERSION }),
        h('div', { class: 'menu-autor' }, '© 2026 Boris Erceg', h('br'), 'Schützenverein Breitenstein 1960 e.V.', h('br'),
          h('a', { href: 'https://www.apache.org/licenses/LICENSE-2.0', target: '_blank', rel: 'noopener noreferrer' }, t('Apache License 2.0'))))
    );
    sh.body.append(body);
  };

  // Installation (PWA)
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', () => { deferred = null; });
  ui.installAvailable = () => !!deferred;
  ui.install = async function () {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) {}
    deferred = null;
  };

  SB.views = SB.views || {};
})();
