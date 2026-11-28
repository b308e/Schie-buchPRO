/* Ansicht Versionsverlauf */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t;
  SB.views.versionen = function (main) {
    const en = SB.lang === 'en';
    const items = (SB.VERLAUF || []).map((x, i) => {
      const d = x.datum ? SB.fmtDate(x.datum) : '';
      return h('details', { class: 'ver', open: i === 0 ? '' : null },
        h('summary', null, h('b', null, x.grund ? x.v : t('Version {v}', { v: x.v })), d ? h('span', { class: 'ver-datum' }, d) : null, x.v === SB.VERSION ? h('span', { class: 'b' }, t('aktuell')) : null),
        h('ul', null, (en ? x.en : x.de).map((s) => h('li', null, s))));
    });
    main.append(h('div', { class: 'info-text' },
      h('p', null, t('Die Zählung wurde mit 0.16 neu begonnen; die Versionen 1.x davor gehören zur früheren Zählung.')),
      ...items));
  };
})();
