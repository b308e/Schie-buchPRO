/* Update-Hinweis: Die App fragt die kleine Datei version.json von der eigenen Adresse ab (kein Fremdserver). Gibt es eine
   neuere Version, erscheint ein Hinweis mit den Änderungen seit der installierten Version und dem Knopf „Jetzt aktualisieren“.
   Nach dem Aktualisieren zeigt die App einmal „Neu in Version …“. Die Texte der Datei werden nur als Text angezeigt. */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t, ui = SB.ui;
  const INTERVALL = 6 * 3600 * 1000;

  const cmp = (a, b) => {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  };
  const VOK = /^\d+(\.\d+){0,3}$/;
  const eintragOk = (x) => !!x && typeof x.v === 'string' && VOK.test(x.v) && Array.isArray(x.de) && Array.isArray(x.en);
  // Die Datei muss eine gültige Versionsnummer und eine Liste haben; unbrauchbare Einträge werden übersprungen
  const gueltig = (j) => !!j && typeof j.version === 'string' && VOK.test(j.version) && Array.isArray(j.verlauf);
  const an = () => SB.state.settings.updPruefen !== false;
  const meta = () => { if (!SB.state.meta) SB.state.meta = {}; return SB.state.meta; };
  const web = () => /^https?:$/.test(location.protocol);

  let banner = null, abgelehnt = '';
  const weg = () => { if (banner) { banner.remove(); banner = null; } };

  function liste(eintraege) {
    const en = SB.lang === 'en';
    return h('div', { class: 'upd-liste' }, eintraege.map((x) => h('div', null,
      h('b', null, t('Version {v}', { v: x.v })),
      h('ul', null, (en ? x.en : x.de).filter((s) => typeof s === 'string').map((s) => h('li', null, s))))));
  }
  function zeige(kopf, eintraege, knoepfe) {
    weg();
    banner = h('div', { class: 'upd', role: 'status' },
      h('div', { class: 'upd-kopf' }, SB.icon('install'), h('b', null, kopf)),
      eintraege.length ? h('details', { class: 'upd-det' }, h('summary', null, t('Was ist neu?')), liste(eintraege)) : null,
      h('div', { class: 'btnzeile' }, ...knoepfe));
    document.body.appendChild(banner);
    const mein = banner;
    setTimeout(() => { if (banner === mein && !mein.querySelector('details[open]')) weg(); }, 15000);
  }

  const U = (SB.update = {
    cmp, gueltig,
    // Holt version.json; liefert die Daten oder wirft einen Fehler
    async holen() {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('http');
      const j = await r.json();
      if (!gueltig(j)) throw new Error('format');
      j.verlauf = j.verlauf.filter(eintragOk);
      return j;
    },
    // Prüft auf eine neuere Version. Ergebnis: 'neu', 'aktuell' oder 'fehler'
    async pruefen(manuell) {
      if (!web() || (typeof navigator.onLine === 'boolean' && !navigator.onLine)) return 'fehler';
      try {
        const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
        if (reg) reg.update().catch(() => {});
        const j = await U.holen();
        meta().updPruefung = Date.now(); SB.persist();
        if (cmp(j.version, SB.VERSION) > 0) {
          if (manuell || abgelehnt !== j.version) U.anbieten(j);
          return 'neu';
        }
        return 'aktuell';
      } catch (e) { return 'fehler'; }
    },
    anbieten(j) {
      const seit = j.verlauf.filter((x) => cmp(x.v, SB.VERSION) > 0 && cmp(x.v, j.version) <= 0).sort((a, b) => cmp(b.v, a.v));
      zeige(t('Neue Version {v} verfügbar', { v: j.version }), seit, [
        h('button', { class: 'btn', type: 'button', onclick: U.aktualisieren }, t('Jetzt aktualisieren')),
        h('button', { class: 'btn sek', type: 'button', onclick: () => { abgelehnt = j.version; weg(); } }, t('Später'))]);
    },
    // Neue Dateien holen (der Service Worker übernimmt sie), danach neu laden
    async aktualisieren() {
      if (banner) banner.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      const fertig = new Promise((res) => {
        if (!navigator.serviceWorker) return res();
        const to = setTimeout(res, 20000);
        navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(to); res(); }, { once: true });
      });
      try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg) await reg.update(); } catch (e) {}
      await Promise.race([fertig, new Promise((r) => setTimeout(r, 8000))]);
      location.reload();
    },
    // Nach einer Aktualisierung einmal zeigen, was neu ist
    neuInVersion() {
      const m = meta(), gesehen = m.gesehen;
      m.gesehen = SB.VERSION;
      if (gesehen === SB.VERSION) return;
      const hatDaten = !!(SB.state.eintraege.length || SB.state.waffen.length || (SB.state.profile && SB.state.profile.name));
      if (!gesehen && !hatDaten) { SB.persist(); return; }
      const e = (SB.VERLAUF || []).filter(eintragOk).filter((x) => (gesehen ? cmp(x.v, gesehen) > 0 : cmp(x.v, SB.VERSION) === 0) && cmp(x.v, SB.VERSION) <= 0).sort((a, b) => cmp(b.v, a.v));
      SB.persist();
      if (!e.length) return;
      zeige(t('Neu in Version {v}', { v: SB.VERSION }), e, [h('button', { class: 'btn', type: 'button', onclick: weg }, t('OK'))]);
    },
    // Prüfung beim Start und beim Zurückkehren in die App, höchstens alle 6 Stunden
    start() {
      U.neuInVersion();
      const faellig = () => an() && (Date.now() - (meta().updPruefung || 0) > INTERVALL);
      setTimeout(() => { if (faellig()) U.pruefen(false); }, 4000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && faellig()) U.pruefen(false); });
    },
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(U.start, 800)); else setTimeout(U.start, 800);
})();
