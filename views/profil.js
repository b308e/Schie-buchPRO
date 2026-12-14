/* Ansicht Profil & Verein */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const bind = (obj, key) => (v) => { obj[key] = v; SB.save(); };
  const inp = (obj, key, o) => ui.text(obj[key], bind(obj, key), o);

  // Waffenbesitzkarten: Art (grün, gelb, rot), Nummer, ausstellende Behörde
  // Eine eingetragene WBK ist gesperrt (Schutz vor versehentlicher Änderung); Entsperren gilt nur, solange die App offen ist
  const frei = new WeakSet();
  function wbkListe() {
    const box = h('div', { class: 'wbk-liste' });
    const feld = (lab, v) => h('div', { class: 'f' }, h('span', null, lab), h('div', { style: { padding: '10px 0', fontWeight: '600' } }, v || '–'));
    const karte = (k) => {
      const zu = !!k.nr && !frei.has(k);
      if (zu) {
        return h('div', { class: 'karte wbk-karte' },
          h('div', { class: 'zwei' }, feld(t('Art der WBK'), k.art ? SB.wbk.artName(k.art) : ''), feld(t('WBK-Nummer'), k.nr)),
          feld(t('Ausstellende Behörde'), k.behoerde),
          h('div', { class: 'btnzeile' },
            h('span', { class: 'muted', style: { fontSize: '13px', flex: '1' } }, SB.icon('schloss'), ' ', t('gesperrt'), ' · ', t('{n} Waffen eingetragen', { n: SB.wbk.nutzer(k) })),
            h('button', { class: 'btn sek klein', type: 'button', onclick: async () => {
              const n = SB.wbk.nutzer(k);
              if (!(await ui.confirm(n ? t('WBK entsperren? Eine geänderte Nummer gilt dann für alle {n} Waffen dieser Karte.', { n }) : t('WBK entsperren und bearbeiten?'), { ok: t('Entsperren') }))) return;
              frei.add(k); draw();
            } }, t('Entsperren'))));
      }
      return h('div', { class: 'karte wbk-karte' },
        h('div', { class: 'f' }, h('span', null, t('Art der WBK')), ui.seg(SB.wbk.arten(), k.art, (v) => { k.art = v; SB.save(); })),
        h('div', { class: 'zwei' },
          ui.field(t('WBK-Nummer'), ui.text(k.nr, SB.debounce((v) => SB.wbk.umbenennen(k, v), 300), { autocomplete: 'off', autocapitalize: 'characters' })),
          ui.field(t('Ausstellende Behörde'), ui.text(k.behoerde, bind(k, 'behoerde'), { placeholder: t('z. B. Landratsamt …') }))),
        h('div', { class: 'btnzeile' },
          h('span', { class: 'muted', style: { fontSize: '13px', flex: '1' } }, t('{n} Waffen eingetragen', { n: SB.wbk.nutzer(k) })),
          k.nr ? h('button', { class: 'btn klein', type: 'button', onclick: () => { frei.delete(k); SB.save(); draw(); ui.toast(t('WBK gesperrt.')); } }, SB.icon('schloss'), t('Sperren')) : null,
          h('button', { class: 'btn sek klein', type: 'button', onclick: async () => {
            const n = SB.wbk.nutzer(k);
            if (n && !(await ui.confirm(t('Auf dieser WBK sind {n} Waffen eingetragen. Beim Entfernen verlieren sie die Zuordnung. Trotzdem entfernen?', { n }), { ok: t('Entfernen'), danger: true }))) return;
            SB.wbk.entfernen(k); draw();
          } }, SB.icon('muell'), t('Entfernen'))));
    };
    const draw = () => box.replaceChildren(
      ...SB.wbk.list().map(karte),
      h('button', { class: 'btn sek', type: 'button', onclick: () => { const k = SB.wbk.blank(); frei.add(k); SB.wbk.list().push(k); SB.save(); draw(); } }, SB.icon('plus'), t('WBK hinzufügen')));
    draw();
    return box;
  }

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

  // Je Verband eine Zeile: Verband, eigene Mitgliedsnummer, Vereinsnummer (zwei Listen, nach Verbandsname zusammengeführt)
  // Eigene Schießstätten: Kürzel zum schnellen Eintragen, ausgeschriebener Name wird im Eintrag und im Ausdruck verwendet
  function staettenBlock(S) {
    S.staetten = S.staetten || [];
    const box = h('div', { class: 'f' });
    const draw = () => {
      box.replaceChildren(
        h('span', null, t('Schießstätten')),
        h('div', { class: 'f' }, h('span', null, t('Details: Route, Standgebühren, Schießbahnen, Öffnungszeiten')),
          ui.seg([[false, t('Aus')], [true, t('Ein')]], S.staettenDetails === true, (v) => { S.staettenDetails = v; SB.persist(); draw(); })),
        h('div', { class: 'hilfe', style: { marginBottom: '8px' } }, t('Name ausgeschrieben und Kürzel. Im Eintrag genügt das Kürzel, im Ausdruck steht der Name. Mit dem Stern merkst du Favoriten, sie stehen in der Auswahl oben.')),
        ...S.staetten.map((x) => h('div', { class: 'stt-eintrag' }, h('div', { class: 'stt-zeile' },
          h('button', { class: 'stern', type: 'button', 'aria-pressed': String(!!x.fav), 'aria-label': t('Favorit'), onclick: (ev) => { x.fav = !x.fav; SB.save(); ev.currentTarget.setAttribute('aria-pressed', String(!!x.fav)); ev.currentTarget.querySelector('svg').setAttribute('fill', x.fav ? 'currentColor' : 'none'); } }, SB.icon('stern')),
          ui.text(x.kuerzel, (v) => { x.kuerzel = v.trim(); SB.save(); }, { placeholder: t('Kürzel'), 'aria-label': t('Kürzel'), autocapitalize: 'characters', maxlength: '12' }),
          ui.text(x.name, (v) => { x.name = v; SB.save(); }, { placeholder: t('Name der Schießstätte'), 'aria-label': t('Name der Schießstätte') }),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Entfernen'), onclick: () => { S.staetten = S.staetten.filter((y) => y !== x); SB.save(); draw(); } }, SB.icon('muell'))), SB.staetten.detailsZeile(x))),
        h('button', { class: 'btn sek', type: 'button', onclick: () => { S.staetten.push({ kuerzel: '', name: '' }); SB.save(); draw(); } }, SB.icon('plus'), t('Schießstätte hinzufügen')));
    };
    draw();
    return box;
  }

  SB.views.staetten = function (main) {
    main.append(staettenBlock(SB.state.settings));
    main.querySelectorAll('.stern[aria-pressed="true"] svg').forEach((v) => v.setAttribute('fill', 'currentColor'));
  };
  function verbandZeilen(P, V) {
    const box = h('div');
    const key = (s) => String(s || '').trim().toUpperCase();
    const find = (arr, k) => arr.find((m) => key(m.verband) === k);
    const draw = () => {
      const keys = [];
      P.mitgliedschaften.concat(V.verbaende).forEach((m) => { const k = key(m.verband); if (keys.indexOf(k) < 0) keys.push(k); });
      box.replaceChildren(
        h('div', { class: 'reihe4 kopfzeile' }, h('span', null, t('Verband')), h('span', null, t('Mitgliedsnummer')), h('span', null, t('Vereinsnummer')), h('span')),
        ...keys.map((k0) => {
          let k = k0, m = find(P.mitgliedschaften, k), v = find(V.verbaende, k);
          const holen = (arr, cur) => { if (cur) return cur; const o = { verband: k, nr: '' }; arr.push(o); return o; };
          return h('div', { class: 'reihe4' },
            ui.text(k, (x) => { const n = key(x); k = n; [m, v].forEach((o) => { if (o) o.verband = n; }); SB.save(); }, { placeholder: t('Verband'), 'aria-label': t('Verband'), autocapitalize: 'characters' }),
            ui.text(m ? m.nr : '', (x) => { m = holen(P.mitgliedschaften, m); m.nr = x; SB.save(); }, { placeholder: t('Nummer'), 'aria-label': t('Mitgliedsnummer') }),
            ui.text(v ? v.nr : '', (x) => { v = holen(V.verbaende, v); v.nr = x; SB.save(); }, { placeholder: t('Nummer'), 'aria-label': t('Vereinsnummer') }),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Entfernen'), onclick: () => {
              P.mitgliedschaften = P.mitgliedschaften.filter((o) => key(o.verband) !== k); V.verbaende = V.verbaende.filter((o) => key(o.verband) !== k);
              SB.save(); draw(); } }, SB.icon('muell')));
        }),
        h('button', { class: 'btn sek', type: 'button', onclick: () => { P.mitgliedschaften.push({ verband: '', nr: '' }); SB.save(); draw(); } }, SB.icon('plus'), t('Verband hinzufügen')));
    };
    draw();
    return box;
  }

  // ---------- Profil ----------
  SB.views.profil = function (main) {
    const P = SB.state.profile, V = P.verein, S = SB.state.settings;
    main.append(
      h('h3', null, t('Schütze')),
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!P.titelAn, onchange: (e) => { P.titelAn = e.target.checked; if (!P.titelAn) P.titel = ''; SB.persist(); ui.refresh(); } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Titel führen (z. B. Dr.)'))),
      P.titelAn ? ui.field(t('Titel'), inp(P, 'titel', { placeholder: 'Dr.', autocomplete: 'honorific-prefix' })) : null,
      h('div', { class: 'zwei' }, ui.field(t('Name'), inp(P, 'name', { autocomplete: 'family-name' })), ui.field(t('Vorname'), inp(P, 'vorname', { autocomplete: 'given-name' }))),
      ...(SB.komfort() ? [
        ui.field(t('Straße und Hausnummer'), inp(P, 'strasse', { autocomplete: 'street-address' })),
        h('div', { class: 'zwei', style: { gridTemplateColumns: '1fr 2fr' } }, ui.field(t('PLZ'), inp(P, 'plz', { inputmode: 'numeric', autocomplete: 'postal-code' })), ui.field(t('Ort'), inp(P, 'ort', { autocomplete: 'address-level2' })))] : []),
      h('div', { class: 'f' }, h('span', null, t('Verbände: Mitgliedsnummer und Vereinsnummer')), verbandZeilen(P, V)),
      ...(SB.komfort() ? [
        h('h3', null, t('Waffenbesitzkarten')),
        h('div', { class: 'hilfe', style: { marginBottom: '8px' } }, t('Optional. Bei jeder Waffe wählst du eine dieser Karten aus. Nummer und Behörde erscheinen im Waffenüberlassungsschein.')),
        wbkListe(),
        h('h3', null, t('Sachkundenachweis')),
        sachkunde(P)] : [
        h('div', { class: 'hinweis' }, t('Adresse, Waffenbesitzkarten und Sachkundenachweis erscheinen, sobald die Komfortfunktionen eingeschaltet sind (Menü › Komfortfunktionen).'), ' ',
          h('button', { class: 'btn klein', type: 'button', onclick: () => ui.go('komfort') }, t('Komfortfunktionen')))]),

      h('h3', null, t('Heimatverein')),
      ui.field(t('Vereinsname'), inp(V, 'name', { placeholder: t('z. B. Schützenverein Musterstadt') })),
      ui.field(t('Straße und Hausnummer'), inp(V, 'strasse', { placeholder: t('z. B. Schützenweg 1') })),
      h('div', { class: 'zwei', style: { gridTemplateColumns: '1fr 2fr' } }, ui.field(t('PLZ'), inp(V, 'plz', { inputmode: 'numeric', placeholder: '12345' })), ui.field(t('Ort'), inp(V, 'ort', { placeholder: t('z. B. Musterstadt') }))),
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !S.ortAbw && !S.defaultOrt, onchange: (e) => { S.ortAbw = !e.target.checked; if (e.target.checked) S.defaultOrt = ''; SB.persist(); ui.refresh(); } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Der Heimatverein ist meine Standard-Schießstätte'))),
      S.ortAbw || S.defaultOrt ? ui.field(t('Abweichende Standard-Schießstätte'), inp(S, 'defaultOrt', { placeholder: V.name }), t('Wird bei neuen Einträgen vorausgefüllt.')) : null,
      SB.komfort() ? staettenBlock(S) : null,
      h('div', { class: 'f' }, h('span', null, t('Erfassung bei neuen Einträgen')),
        ui.seg([['serien', t('Serien')], ['gesamt', t('Nur Gesamtergebnis')]], S.erfassung === 'gesamt' ? 'gesamt' : 'serien', (v) => { S.erfassung = v; SB.persist(); }),
        h('div', { class: 'hilfe' }, t('Voreinstellung für neue Einträge. Im Eintrag lässt sie sich jederzeit ändern.'))),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: async () => {
        if (!(await ui.confirm(t('Den Heimatverein auf die Voreinstellung (Schützenverein Breitenstein) zurücksetzen?')))) return;
        P.verein = SB.defaults().profile.verein; SB.persist(); ui.refresh();
      } }, t('Voreinstellung wiederherstellen'))),
      h('div', { class: 'hinweis' }, t('Alle Angaben bleiben auf diesem Gerät und werden nur in deine Ausdrucke und – falls eingerichtet – an Clubshot übernommen.')));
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

  // ---------- Komfortfunktionen ----------
  const KOMFORT_PUNKTE = () => [
    t('Nachweise: Schießbuch, Besitznachweis, Wettkampfnachweis und Waffenüberlassungsschein (Leihschein) als Ausdruck'),
    t('Quartals-Erinnerung im Schießbuch (Besitznachweis für WBK-Waffen)'),
    t('Adresse, Waffenbesitzkarten und Sachkundenachweis im Profil')];
  SB.setKomfort = function (an) {
    SB.state.settings.komfort = !!an;
    SB.persist();
    ui.refresh();
  };
  SB.views.komfort = function (main) {
    const an = SB.komfort();
    main.append(
      h('p', null, t('Die App kommt ohne diese Zusatzfunktionen aus: Waffen, Schießbuch, Disziplinen, Statistik, Backup und die Anbindung an Clubshot bleiben immer verfügbar.')),
      h('h3', null, t('Zusätzlich enthalten')),
      h('ul', null, ...KOMFORT_PUNKTE().map((x) => h('li', null, x))),
      h('div', { class: 'f' }, h('span', null, t('Komfortfunktionen')),
        ui.seg([[false, t('Aus')], [true, t('Ein')]], an, (v) => { SB.setKomfort(v); })),
      h('div', { class: 'hilfe' }, t('Ausschalten blendet nur aus – bereits eingegebene Daten (Adresse, Waffenbesitzkarten, Sachkundenachweis) bleiben erhalten und erscheinen wieder, wenn du sie einschaltest.')));
  };
  // Beim ersten Start fragen; bei vorhandenen Daten (Update) bleibt alles wie gewohnt eingeschaltet
  SB.komfortPruefen = function () {
    const S = SB.state.settings, P = SB.state.profile;
    if (S.komfort === true || S.komfort === false) return;
    const hat = (SB.state.eintraege || []).length || (SB.state.waffen || []).length || P.name || P.vorname || P.sachkunde || P.strasse || P.plz || P.ort ||
      (P.wbks || []).length || (P.mitgliedschaften || []).some((m) => m && (m.nummer || m.nr));
    if (hat) { S.komfort = true; SB.persist(); return; }
    if (SB.komfortFrageOffen) return;
    SB.komfortFrageOffen = true;
    let fertig = false;
    const sh = ui.sheet({ title: t('Komfortfunktionen'), klein: true, onClose: () => { SB.komfortFrageOffen = false; if (!fertig) { S.komfort = false; SB.persist(); ui.refresh(); } } });
    const wahl = (v) => { fertig = true; S.komfort = v; SB.persist(); sh.close(true); ui.refresh(); };
    sh.body.append(h('div', null,
      h('p', null, t('Soll die App auch die Zusatzfunktionen anbieten?')),
      h('ul', null, ...KOMFORT_PUNKTE().map((x) => h('li', null, x))),
      h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Das lässt sich jederzeit im Menü unter „Komfortfunktionen“ ändern.')),
      h('div', { class: 'btnzeile voll' },
        h('button', { class: 'btn', type: 'button', onclick: () => wahl(true) }, t('Ja, einschalten')),
        h('button', { class: 'btn sek', type: 'button', onclick: () => wahl(false) }, t('Nein, schlank bleiben')))));
  };
})();
