/* Ansicht Versionsverlauf */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t, ui = SB.ui;
  SB.views.versionen = function (main) {
    const en = SB.lang === 'en';
    const items = (SB.VERLAUF || []).map((x, i) => {
      const d = x.datum ? SB.fmtDate(x.datum) : '';
      return h('details', { class: 'ver', open: i === 0 ? '' : null },
        h('summary', null, h('b', null, x.grund ? x.v : t('Version {v}', { v: x.v })), d ? h('span', { class: 'ver-datum' }, d) : null, x.v === SB.VERSION ? h('span', { class: 'b' }, t('aktuell')) : null),
        h('ul', null, (en ? x.en : x.de).map((s) => h('li', null, s))));
    });
    const sp = h('div', { class: 'hilfe' });
    const upd = h('div', { class: 'upd-einst' },
      h('div', { class: 'f' }, h('span', null, t('Auf neue Version prüfen')),
        ui.seg([[false, t('Aus')], [true, t('Ein')]], SB.state.settings.updPruefen !== false, (v) => { SB.state.settings.updPruefen = v; SB.persist(); })),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: async () => {
        sp.textContent = t('Es wird geprüft …');
        const r = await SB.update.pruefen(true);
        sp.textContent = r === 'aktuell' ? t('Du hast die neueste Version ({v}).', { v: SB.VERSION }) : r === 'neu' ? '' : t('Die Prüfung war nicht möglich (kein Netz oder keine Auslieferung über das Web).');
      } }, t('Jetzt prüfen'))), sp,
      h('div', { class: 'hilfe' }, t('Die App fragt dazu nur ihre eigene Adresse ab, ohne persönliche Daten.')));
    main.append(upd, h('div', { class: 'info-text' },
      h('p', null, t('Die Zählung wurde mit 0.16 neu begonnen; die Versionen 1.x davor gehören zur früheren Zählung.')),
      ...items));
  };
})();
