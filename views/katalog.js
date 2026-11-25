/* Dialog: Disziplinlisten je Verband importieren / exportieren */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  const h = SB.h;
  const ui = SB.ui;

  SB.openKatalogImport = function (preFile) {
    const sh = ui.sheet({ title: t('Disziplinlisten') });
    const out = h('div');
    const vSel = h('select', { class: 'inp', 'aria-label': t('Verband') },
      h('option', { value: '' }, t('automatisch (aus der Datei)')),
      h('option', { value: 'DSB' }, 'DSB'), h('option', { value: 'BDS' }, 'BDS'), h('option', { value: '*' }, t('anderer Verband …')));
    const vFree = h('input', { class: 'inp', type: 'text', placeholder: t('Kürzel des Verbands, z. B. SBS'), hidden: true, 'aria-label': t('Kürzel des Verbands') });
    vSel.onchange = () => { vFree.hidden = vSel.value !== '*'; };
    const verband = () => (vSel.value === '*' ? vFree.value.trim().toUpperCase() : vSel.value);

    function drawMeta() {
      const meta = SB.state.disz.impMeta || {};
      const vs = Array.from(new Set(SB.disc.baseList().map((d) => d.src).filter((s) => s !== 'Eigene'))).sort();
      return h('div', null,
        h('h3', null, t('Vorhandene Listen')),
        h('div', { class: 'liste' }, vs.map((v) => {
          const m = meta[v];
          const n = SB.disc.baseList().filter((d) => d.src === v).length;
          return h('div', { class: 'eintrag', style: { cursor: 'default' } },
            h('div', null, h('div', { class: 't1' }, v, ' ', h('span', { class: 'b' }, n)),
              h('div', { class: 't2' }, m ? t('Import vom {d}', { d: SB.fmtDate((m.datum || '').slice(0, 10)) }) + (m.stand ? ' · ' + t('Stand') + ' ' + m.stand : '') : t('eingebaute Liste'))),
            h('div', { class: 'btnzeile', style: { margin: 0 } },
              h('button', { class: 'btn sek klein', type: 'button', onclick: () => SB.download('katalog-' + v.toLowerCase() + '_' + SB.today() + '.json', SB.katalog.exportJson(v), 'application/json') }, t('Exportieren')),
              m ? h('button', { class: 'btn sek klein gefahr', type: 'button', onclick: async () => {
                if (await ui.confirm(t('Importierte Änderungen von {v} entfernen? Es gilt wieder die eingebaute Liste.', { v }), { danger: true, ok: t('Entfernen') })) { SB.katalog.remove(v); ui.refresh(); render(); }
              } }, t('Import entfernen')) : null));
        })));
    }

    function preview(parsed) {
      let plan;
      try { plan = SB.katalog.plan(parsed, verband()); } catch (e) { out.replaceChildren(h('div', { class: 'hinweis warn' }, e.message)); return; }
      if (!plan.items.length) { out.replaceChildren(h('div', { class: 'hinweis warn' }, t('Keine verwertbaren Disziplinen gefunden. Bei JSON-Dateien ohne Verbandsangabe oben den Verband wählen.'))); return; }
      const c = plan.counts;
      const changed = plan.items.filter((i) => i.status !== 'gleich');
      out.replaceChildren(
        h('div', { class: 'hinweis ok' }, h('b', null, plan.verbaende.join(', ')), ' · ', t('{n} neu, {a} aktualisiert, {g} unverändert', { n: c.neu, a: c.aktualisiert, g: c.gleich }), plan.stand ? ' · ' + t('Stand') + ' ' + plan.stand : ''),
        plan.skipped ? h('div', { class: 'hinweis' }, t('{n} Einträge ohne Kennziffer wurden übersprungen.', { n: plan.skipped })) : null,
        h('div', { class: 'muted', style: { fontSize: '13px' } }, t('Eigene Änderungen, Favoriten und eigene Disziplinen bleiben erhalten. Bestehende Einträge im Schießbuch sind nicht betroffen.')),
        h('div', { class: 'liste', style: { marginTop: '8px' } }, changed.slice(0, 8).map((i) => h('div', { class: 'eintrag', style: { cursor: 'default' } },
          h('div', null, h('div', { class: 't1' }, i.merged.nr + ' ' + i.merged.titel), h('div', { class: 't2' }, i.merged.waffe || '')),
          h('span', { class: 'b' }, i.status === 'neu' ? t('neu') : t('aktualisiert'))))),
        changed.length > 8 ? h('div', { class: 'muted', style: { fontSize: '13px' } }, t('… und {n} weitere', { n: changed.length - 8 })) : null,
        h('div', { class: 'btnzeile voll', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', disabled: !changed.length, onclick: () => {
          const n = SB.katalog.apply(plan);
          ui.toast(t('{n} Disziplinen übernommen.', { n }));
          ui.refresh(); render();
        } }, t('Übernehmen'))));
    }

    async function load(f) {
      let text;
      try { text = await SB.readFile(f); } catch (e) { ui.toast(t('Datei konnte nicht gelesen werden.'), true); return; }
      try { preview(SB.katalog.parse(text, verband())); } catch (e) { out.replaceChildren(h('div', { class: 'hinweis warn' }, e.message)); }
    }

    function render() {
      sh.body.replaceChildren(
        h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } }, t('Jeder Verband hat seine eigene Importdatei. Unterstützt: JSON (Format „schiessbuch-katalog“) sowie die Kennziffernlisten als Textdatei (BDS Lang-/Kurzwaffen, DSB). Neue Verbände entstehen allein durch den Import.')),
        ui.field(t('Verband'), vSel), vFree,
        h('div', { class: 'btnzeile' }, h('label', { class: 'btn', style: { cursor: 'pointer' } }, SB.icon('install'), t('Liste wählen (JSON oder TXT)'),
          h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true, onchange: (ev) => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (f) load(f); } }))),
        out, drawMeta());
    }
    render();
    if (preFile) load(preFile);
  };
})();
