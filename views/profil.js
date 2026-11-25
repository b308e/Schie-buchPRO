/* Ansicht Profil & Verein */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const bind = (obj, key) => (v) => { obj[key] = v; SB.save(); };
  const inp = (obj, key, o) => ui.text(obj[key], bind(obj, key), o);

  // Liste aus {verband, nr}-Paaren
  function paare(arr, ph) {
    const box = h('div');
    const draw = () => box.replaceChildren(
      ...arr.map((m, i) => h('div', { class: 'reihe3' },
        ui.text(m.verband, bind(m, 'verband'), { placeholder: t('Verband'), 'aria-label': t('Verband'), autocapitalize: 'characters' }),
        ui.text(m.nr, bind(m, 'nr'), { placeholder: ph, 'aria-label': ph }),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Entfernen'), onclick: () => { arr.splice(i, 1); SB.save(); draw(); } }, SB.icon('muell')))),
      h('button', { class: 'btn sek', type: 'button', onclick: () => { arr.push({ verband: '', nr: '' }); draw(); } }, SB.icon('plus'), t('Verband hinzufügen')));
    draw();
    return box;
  }

  // ---------- Profil ----------
  SB.views.profil = function (main) {
    const P = SB.state.profile, V = P.verein, S = SB.state.settings;
    main.append(
      h('h3', null, t('Schütze')),
      h('div', { class: 'zwei' }, ui.field(t('Name'), inp(P, 'name', { autocomplete: 'family-name' })), ui.field(t('Vorname'), inp(P, 'vorname', { autocomplete: 'given-name' }))),
      ui.field(t('Straße und Hausnummer'), inp(P, 'strasse', { autocomplete: 'street-address' })),
      h('div', { class: 'zwei', style: { gridTemplateColumns: '1fr 2fr' } }, ui.field(t('PLZ'), inp(P, 'plz', { inputmode: 'numeric', autocomplete: 'postal-code' })), ui.field(t('Ort'), inp(P, 'ort', { autocomplete: 'address-level2' }))),
      h('div', { class: 'f' }, h('span', null, t('Mitgliedsnummern je Verband')), paare(P.mitgliedschaften, t('Mitgliedsnummer'))),
      ui.field(t('WBK-Nummer'), inp(P, 'wbkNr', { autocomplete: 'off' }), t('Optional. Wird nur in deinen Daten gespeichert; pro Waffe kann zusätzlich eine eigene WBK-Nummer eingetragen werden.')),
      h('h3', null, t('Sachkundenachweis')),
      sachkunde(P),

      h('h3', null, t('Heimatverein')),
      ui.field(t('Vereinsname'), inp(V, 'name')),
      ui.field(t('Straße und Hausnummer'), inp(V, 'strasse')),
      h('div', { class: 'zwei', style: { gridTemplateColumns: '1fr 2fr' } }, ui.field(t('PLZ'), inp(V, 'plz', { inputmode: 'numeric' })), ui.field(t('Ort'), inp(V, 'ort'))),
      h('div', { class: 'f' }, h('span', null, t('Verbandsnummern des Vereins')), paare(V.verbaende, t('Vereinsnummer'))),
      ui.field(t('Standard-Schießstätte'), inp(S, 'defaultOrt', { placeholder: V.name }), t('Wird bei neuen Einträgen vorausgefüllt. Leer = Vereinsname.')),
      h('div', { class: 'f' }, h('span', null, t('Erfassung bei neuen Einträgen')),
        ui.seg([['serien', t('Serien')], ['gesamt', t('Nur Gesamtergebnis')]], S.erfassung === 'gesamt' ? 'gesamt' : 'serien', (v) => { S.erfassung = v; SB.persist(); }),
        h('div', { class: 'hilfe' }, t('Voreinstellung für neue Einträge. Im Eintrag lässt sie sich jederzeit ändern.'))),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: async () => {
        if (!(await ui.confirm(t('Den Heimatverein auf die Voreinstellung (Schützenverein Breitenstein) zurücksetzen?')))) return;
        P.verein = SB.defaults().profile.verein; SB.persist(); ui.refresh();
      } }, t('Voreinstellung wiederherstellen'))),
      h('div', { class: 'hinweis' }, t('Alle Angaben bleiben auf diesem Gerät und werden nur in deine Ausdrucke und – falls eingerichtet – an deine Vereinssoftware übernommen.')));
  };

  function sachkunde(P) {
    const box = h('div');
    const kb = (n) => (n >= 1048576 ? SB.fmtNum(n / 1048576, 2) + ' MB' : SB.fmtNum(Math.max(1, Math.round(n / 1024)), 0) + ' KB');
    const draw = () => {
      const s = P.sachkunde;
      box.replaceChildren(
        s ? h('div', { class: 'eintrag', style: { cursor: 'default' } }, h('div', null, h('div', { class: 't1' }, s.name), h('div', { class: 't2' }, kb(s.size) + (s.original && s.original > s.size ? ' (' + t('vorher {n}', { n: kb(s.original) }) + ')' : '') + ' · ' + SB.fmtDate((s.savedAt || '').slice(0, 10))))) : h('div', { class: 'muted', style: { fontSize: '14px' } }, t('Noch keine Kopie gespeichert.')),
        h('div', { class: 'btnzeile' },
          h('label', { class: 'btn sek', style: { cursor: 'pointer' } }, SB.icon('install'), s ? t('Ersetzen') : t('Foto oder PDF wählen'),
            h('input', { type: 'file', accept: 'image/*,application/pdf', hidden: true, onchange: async (ev) => {
              const f = ev.target.files && ev.target.files[0];
              ev.target.value = '';
              if (!f) return;
              try {
                const r = await SB.docs.prepare(f);
                await SB.docs.put('sachkunde', r.blob);
                P.sachkunde = { name: r.name, type: r.type, size: r.blob.size, original: r.original, savedAt: SB.nowIso() };
                SB.persist(); draw();
                ui.toast(t('Sachkundenachweis gespeichert.'));
              } catch (e) {
                ui.toast(e.message === 'pdf-zu-gross' ? t('Das PDF ist größer als 4 MB. Bitte als Foto aufnehmen oder verkleinern.') : e.message === 'typ' ? t('Nur Fotos oder PDF-Dateien.') : t('Speichern nicht möglich.'), true);
              }
            } })),
          s ? h('button', { class: 'btn sek', type: 'button', onclick: async () => {
            try {
              const b = await SB.docs.get('sachkunde');
              if (!b) { ui.toast(t('Datei nicht mehr vorhanden.'), true); return; }
              const url = URL.createObjectURL(b);
              const a = h('a', { href: url, download: s.name });
              document.body.appendChild(a); a.click(); a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
            } catch (e) { ui.toast(t('Datei konnte nicht gelesen werden.'), true); }
          } }, t('Herunterladen')) : null,
          s ? h('button', { class: 'btn gefahr klein', type: 'button', onclick: async () => {
            if (!(await ui.confirm(t('Gespeicherte Kopie entfernen?'), { danger: true, ok: t('Entfernen') }))) return;
            try { await SB.docs.del('sachkunde'); } catch (e) {}
            P.sachkunde = null; SB.persist(); draw();
          } }, SB.icon('muell'), t('Entfernen')) : null));
    };
    draw();
    return h('div', null, box, h('div', { class: 'hinweis' }, t('Fotos werden auf max. 1600 px verkleinert (JPEG), PDFs bis 4 MB unverändert gespeichert. Das Dokument liegt nur auf diesem Gerät, wird nicht gedruckt oder an die Vereinssoftware gesendet und ist nicht im JSON-Backup enthalten – bitte separat herunterladen und sichern.')));
  }
})();
