/* Start der App */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, t = SB.t;

  SB.onStorageError = function () {
    ui.toast(t('Speichern nicht möglich – der Browser-Speicher ist voll. Bitte Backup erstellen und Trefferbilder entfernen.'), true);
  };

  // Rücksprung der Cloud-Anmeldung (Popup): Code an das Hauptfenster melden, App nicht starten
  if (SB.cloud && SB.cloud.handlePopup()) return;

  document.documentElement.lang = SB.lang;
  ui.applyTheme();
  if (window.SB_TEST) document.body.classList.add('test');

  let lastRoute = null;
  window.addEventListener('hashchange', () => {
    ui.closeAll();
    const r = ui.current();
    ui.render();
    if (r !== lastRoute) window.scrollTo(0, 0);
    lastRoute = r;
  });

  // Katalogteile: die gewählten Teile laden (meist aus dem Offline-Speicher, kaum spürbar), in der Testversion die Beispieldaten
  // einspielen, dann zeichnen. Dauert das Laden länger als einen Moment, erscheint die Oberfläche trotzdem und wird danach ergänzt.
  const boot = SB.teile.pruefen()
    .catch(() => ({ neu: [], fehl: [] }))
    .then(async (res) => {
      if (window.SB_TEST && SB.testSeed) { try { await SB.testSeed(); } catch (e) { console.error(e); } }
      return res;
    });
  let gezeichnet = false;
  const zeichne = () => { gezeichnet = true; ui.render(); lastRoute = ui.current(); SB.booted = true; };
  const meldungen = (res) => {
    if (res.fehl.length) ui.toast(t('Katalogteil {k} konnte nicht geladen werden. Unter Menü › Verbände & Kataloge erneut versuchen.', { k: res.fehl.join(', ') }), true);
    else if (res.neu.length) ui.toast(t('Zugeschaltet: {k} – vorhandene Einträge nutzen Disziplinen daraus.', { k: res.neu.join(', ') }));
  };
  boot.then((res) => {
    SB.bootDone = true;
    if (gezeichnet) ui.refresh(); else zeichne();
    if (SB.komfortPruefen) SB.komfortPruefen();
    if (SB.teilenAufraeumen) SB.teilenAufraeumen();
    if (SB.loadError) ui.toast(t('Die gespeicherten Daten waren beschädigt. Eine Kopie wurde gesichert, die App startet leer.'), true);
    else if (SB.storageBlocked) ui.toast(t('Der Browser blockiert den Speicher – Daten gehen beim Schließen verloren.'), true);
    else meldungen(res);
  });
  setTimeout(() => { if (!gezeichnet) zeichne(); }, 600);

  // Dauerhaften Speicher anfragen (verhindert automatisches Aufräumen durch den Browser)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}

  // Offline-Fähigkeit
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // offene Einträge nachsenden
  if (SB.sync && SB.state.settings.sync.auto && SB.sync.configured()) setTimeout(() => SB.sync.flush(), 3000);

})();
