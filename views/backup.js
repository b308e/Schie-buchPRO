/* Ansicht Backup & Austausch */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  // ---------- Backup ----------
  function mb(n) { return SB.fmtNum(n / 1048576, 2) + ' MB'; }

  SB.views.backup = function (main) {
    const info = SB.storageInfo(), pct = Math.min(100, Math.round((info.used / info.limit) * 100));
    const fotoN = SB.state.eintraege.reduce((s, e) => s + (e.fotos ? e.fotos.length : 0), 0);
    let withFotos = true;
    const last = SB.state.meta.lastBackup;
    SB.backup.vorbereiten();

    main.append(
      h('h3', null, t('Speicher')),
      h('div', { class: 'balken' + (pct > 90 ? ' voll' : '') }, h('i', { style: { width: Math.max(2, pct) + '%' } })),
      h('div', { class: 'status' }, t('{u} von ca. {l} belegt', { u: mb(info.used), l: mb(info.limit) }) + ' · ' + t('{n} Trefferbilder', { n: fotoN })),
      pct > 80 ? h('div', { class: 'hinweis warn' }, t('Der Speicher wird knapp. Erstelle ein Backup und entferne alte Trefferbilder.')) : null,

      h('h3', null, t('Exportieren')),
      h('div', { class: 'status' }, last ? t('Letztes Backup: {d}', { d: SB.fmtDate(last.slice(0, 10)) }) : t('Noch kein Backup erstellt.')),
      ui.field(t('Erinnerung an das Backup'), ui.select([[0, t('Aus')], [7, t('nach 7 Tagen')], [14, t('nach 14 Tagen')], [30, t('nach 30 Tagen')], [60, t('nach 60 Tagen')], [90, t('nach 90 Tagen')]], +SB.state.settings.backupTage || 0, (v) => { SB.state.settings.backupTage = +v; SB.persist(); }), t('Ab fünf Einträgen erscheint im Schießbuch ein Hinweis, wenn das letzte Backup älter ist.')),
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: true, onchange: (e) => { withFotos = e.target.checked; } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Trefferbilder im Backup mitsichern'))),
      SB.state.profile.sachkunde ? h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '2px' } },
        h('input', { type: 'checkbox', 'aria-label': t('Sachkundenachweis im Backup mitsichern'), style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!SB.state.settings.backupSachkunde, onchange: (e) => { SB.state.settings.backupSachkunde = e.target.checked; SB.persist(); SB.backup.vorbereiten(); } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Sachkundenachweis im Backup mitsichern'))) : null,
      SB.state.profile.sachkunde ? h('div', { class: 'hilfe muted', style: { fontSize: '13px', marginTop: 0 } }, t('Deine Entscheidung: Der Nachweis enthält persönliche Daten. Mitsichern nur, wenn das Backup sicher liegt – am besten verschlüsselt.')) : null,
      h('div', { class: 'btnzeile voll' }, ...SB.io.exporters().map((x) =>
        h('button', { class: 'btn' + (x.sek ? ' sek' : ''), type: 'button', onclick: async () => { if (x.id === 'csv' && SB.tresor && SB.tresor.zu() && !(await SB.tresor.fragen())) return; x.run({ fotos: withFotos }); } }, x.icon ? SB.icon(x.icon) : null, x.label()))),
      h('div', { class: 'hilfe muted', style: { fontSize: '13px' } }, t('CSV öffnet sich in Excel/Numbers (Trennzeichen Semikolon, UTF-8). Das JSON-Backup enthält alles inkl. Unterschriften und Prüfsummen.')),
      h('div', { class: 'hinweis' }, t('Das JSON-Backup enthält persönliche Daten wie WBK-Nummern und Adresse im Klartext. Zum Weitergeben oder Ablegen außerhalb dieses Geräts die verschlüsselte Sicherung nehmen. Zugangsdaten (Sync- und Clubshot-Token) werden nie mitgesichert; nach dem Einspielen auf einem neuen Gerät trägst du sie neu ein.')),

      // eigene Abschnitte der Formate (verschlüsselt, Cloud, …)
      ...SB.io.sections().flatMap((x) => [
        h('h3', null, x.title()),
        h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } }, x.intro()),
        x.build(() => withFotos)]),

      h('h3', null, t('Importieren')),
      h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } }, t('Spiele nur Dateien ein, die von dir oder aus einer Quelle stammen, der du vertraust.')),
      h('div', { class: 'btnzeile' }, h('label', { class: 'btn sek', style: { cursor: 'pointer' } }, SB.icon('install'), t('Datei wählen (JSON oder CSV)'),
        h('input', { type: 'file', accept: '.json,.csv,application/json,text/csv,text/plain', hidden: true, onchange: async (ev) => {
          const f = ev.target.files && ev.target.files[0];
          ev.target.value = '';
          if (f) SB.io.importFile(f);
        } }))),

      h('h3', null, t('Alle Daten löschen')),
      h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Entfernt alle Einträge, Waffen, eigene Disziplinen und das Profil von diesem Gerät. Vorher ein Backup erstellen!')),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr', type: 'button', onclick: wipe }, SB.icon('muell'), t('Alles löschen'))));
  };

  async function wipe() {
    if (!(await ui.confirm(t('Wirklich ALLE Daten auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.'), { danger: true, ok: t('Alles löschen') }))) return;
    const keep = SB.state.settings;
    keep.sync = SB.defaults().settings.sync;
    if (SB.tresor) SB.tresor.neuLaden();
    SB.state = SB.defaults();
    SB.state.settings = keep;
    try { await SB.docs.del('sachkunde'); } catch (e) {}
    SB.persist();
    ui.toast(t('Alle Daten gelöscht.'));
    ui.refresh();
  }

  // ---------- Von der Teilen-Funktion empfangene Datei (Web Share Target) ----------
  const TEILEN = 'sb-teilen';
  async function teilenListe() {
    if (!window.caches) return [];
    const c = await caches.open(TEILEN), out = [];
    for (const rq of await c.keys()) {
      const r = await c.match(rq);
      if (!r) continue;
      const zeit = +r.headers.get('X-Zeit') || 0;
      if (Date.now() - zeit > 864e5) { await c.delete(rq); continue; }
      out.push({ key: rq, name: decodeURIComponent(r.headers.get('X-Name') || 'datei'), zeit, r });
    }
    return out;
  }
  async function teilenLeeren() { try { if (window.caches) await caches.delete(TEILEN); } catch (e) {} }
  SB.teilenAufraeumen = () => { teilenListe().catch(() => {}); };
  SB.views.teilen = function (main) {
    const fehler = ((location.hash.split('?')[1] || '').match(/fehler=(\w+)/) || [])[1];
    const box = h('div');
    main.append(box);
    const meldung = (txt, warn) => box.replaceChildren(h('div', { class: 'hinweis' + (warn ? ' warn' : '') }, txt),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn', type: 'button', onclick: () => ui.go('backup') }, t('Zu Backup & Austausch'))));
    if (fehler) {
      meldung({ gross: t('Die Datei ist zu groß (mehr als 25 MB) und wurde nicht übernommen.'), leer: t('Es wurde keine Datei empfangen.'), lesen: t('Die Datei konnte nicht gelesen werden.') }[fehler] || t('Die Datei konnte nicht übernommen werden.'), true);
      return;
    }
    box.append(h('p', { class: 'muted' }, '…'));
    teilenListe().then((liste) => {
      if (!liste.length) { meldung(t('Keine empfangene Datei vorhanden. Teile eine Backup-Datei aus einer anderen App mit „Schießbuch“, oder wähle sie unter Backup & Austausch aus.')); return; }
      Promise.all(liste.map(async (x) => { x.text = await x.r.text(); return x; })).then((arr) => {
        box.replaceChildren(
          h('p', null, t('Über die Teilen-Funktion empfangen. Prüfe die Datei und spiele sie ein, wenn sie von dir stammt.')),
          ...arr.map((x) => {
            const bin = x.text.indexOf('\u0000') >= 0;
            const art = bin ? t('keine lesbare Textdatei')
              : (SB.cbackup && SB.cbackup.isEncrypted(x.text)) ? t('verschlüsseltes Backup (Passwort nötig)')
              : /^\s*\{/.test(x.text) ? t('JSON (Backup)') : t('Tabelle (CSV)');
            return h('div', { class: 'wbk-karte' },
              h('div', null, h('b', null, x.name)),
              h('div', { class: 'muted' }, art + ' · ' + Math.max(1, Math.round(x.text.length / 1024)) + ' KB'),
              h('div', { class: 'btnzeile' },
                bin ? null : h('button', { class: 'btn', type: 'button', onclick: async () => {
                  const vor = JSON.stringify(SB.state).length + ':' + (SB.state.meta.lastImport || '');
                  await SB.io.importFile({ name: x.name }, x.text);
                  // die Rückfragen (Zusammenführen/Ersetzen, Passwort) laufen als Fenster weiter: warten, bis sie geschlossen sind
                  for (let i = 0; i < 400 && ui.sheets.length; i++) await new Promise((res) => setTimeout(res, 300));
                  const nach = JSON.stringify(SB.state).length + ':' + (SB.state.meta.lastImport || '');
                  if (vor !== nach) { await teilenLeeren(); ui.go('buch'); }
                } }, SB.icon('install'), t('Einspielen')),
                h('button', { class: 'btn sek', type: 'button', onclick: async () => { await teilenLeeren(); ui.toast(t('Datei verworfen.')); ui.go('backup'); } }, t('Verwerfen'))));
          }),
          h('div', { class: 'hilfe' }, t('Die Datei liegt nur kurz auf diesem Gerät und wird nach dem Einspielen oder spätestens nach einem Tag entfernt.')));
      });
    }).catch(() => meldung(t('Die Datei konnte nicht gelesen werden.'), true));
  };
})();
