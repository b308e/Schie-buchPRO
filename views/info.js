/* Ansicht Info */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  // ---------- Info ----------
  SB.views.info = function (main) {
    const nBDS = (window.SB_CATALOG || []).filter((d) => d.src === 'BDS').length, nDSB = (window.SB_CATALOG || []).filter((d) => d.src === 'DSB').length;
    const li = (...a) => h('li', null, ...a);
    main.append(h('div', { class: 'info-text' },
      h('p', null, t('Digitales Schießbuch für Sportschützen nach § 14 WaffG. Arbeitet vollständig offline; alle Daten liegen nur auf diesem Gerät.')),
      h('div', { class: 'status info-version' }, h('b', null, t('Version {v}', { v: SB.VERSION })), ' · ' + t('{a} DSB- und {b} BDS-Kennziffern geladen', { a: nDSB, b: nBDS })),
      h('h3', null, t('So geht’s')),
      h('ul', null,
        li(t('Waffen im Waffenschrank anlegen – der Schusszähler rechnet automatisch mit.')),
        li(t('Neuen Eintrag über das Plus anlegen: Datum, Waffe, Disziplin, Serien (10 Schuss) erfassen. Die Ringe werden je Phase und gesamt summiert.')),
        li(t('Zum Abschließen den Namen der Aufsicht eintragen, unterschreiben lassen und den Eintrag sperren. Gesperrte Einträge sind gegen Änderungen geschützt; Entsperren wird protokolliert und löscht die Unterschrift.')),
        li(t('Unter „Nachweise“ entstehen Schießbuch, Besitznachweis und Wettkampfnachweis als DIN-A4-Ausdruck oder HTML-Datei.')),
        li(t('Backups regelmäßig als JSON sichern – Browserdaten können vom System gelöscht werden.'))),
      h('h3', null, t('Installieren')),
      h('p', null, t('Android/Chrome: Menü → „App installieren“. iPhone/iPad: Teilen → „Zum Home-Bildschirm“. Die Installation und der Offline-Modus benötigen eine Auslieferung über HTTPS; als lose Datei funktioniert die App weiterhin, speichert aber browserabhängig.')),
      h('h3', null, t('Wichtige Hinweise')),
      h('ul', null,
        li(t('Die WBK-Einstufung (Grün/Gelb) der BDS-Liste stammt für Langwaffen teils aus dem Listentext (mit * markiert). Bitte im Zweifel mit der Originalliste abgleichen. Der Programmumfang der BDS-Disziplinen ist nicht hinterlegt und kann im Disziplinen-Manager ergänzt werden.')),
        li(t('Armbrust- und Bogendisziplinen sind nicht enthalten; eigene Disziplinen lassen sich jederzeit anlegen.')),
        li(t('Die Nachweise sind Nachbildungen im Aufbau der WSV-Vordrucke. Ob Verein oder Behörde die digitale Unterschrift akzeptieren, entscheiden sie selbst – im Zweifel ausdrucken und handschriftlich unterschreiben lassen.')),
        li(t('Die App ersetzt keine Rechtsberatung.'))),
      h('h3', null, t('Datensicherung')),
      h('p', null, t('Alle Daten liegen nur auf diesem Gerät. Geht das Gerät verloren oder löscht der Browser seine Daten, sind die Einträge weg. Bitte regelmäßig ein Backup erstellen (Menü › Backup & Austausch).')),
      h('p', null, t('Eine Anbindung an Clubshot, die Vereinssoftware, ist über die Vereinssoftware-Funktion möglich. Mehr dazu:'), ' ', h('a', { href: 'https://demo.myclubshot.de/', target: '_blank', rel: 'noopener' }, 'demo.myclubshot.de')),
      h('h3', null, t('Komfortfunktionen')),
      h('p', null, t('Nachweise, Adresse, Waffenbesitzkarten und Sachkunde sind nur sichtbar, wenn die Komfortfunktionen eingeschaltet sind.'), ' ', h('button', { class: 'btn klein', type: 'button', onclick: () => ui.go('komfort') }, t('Komfortfunktionen'))),
      h('h3', null, t('Speicherstatus')),
      h('div', { class: 'status', id: 'persistStatus' }, '…')));
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then((p) => {
        const el = document.getElementById('persistStatus');
        if (el) el.textContent = p ? t('Dauerhafter Speicher ist aktiv.') : t('Der Browser kann Daten bei Speichermangel entfernen – Backups sind wichtig.');
      }).catch(() => {});
    } else document.getElementById('persistStatus').textContent = t('Keine Angabe des Browsers verfügbar.');
  };
})();
