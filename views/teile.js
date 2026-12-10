/* Ansicht „Verbände & Kataloge“: Welche Disziplinlisten (Katalogteile) die App lädt und für den Offline-Betrieb speichert */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;

  SB.views.teile = function (main) {
    const test = !!window.SB_TEST;
    let gesp = new Set(); // Teile im Offline-Speicher (wird asynchron ermittelt)
    let busy = null; // Schlüssel des Teils, der gerade geladen oder entfernt wird
    const box = h('div');

    const gruppen = () => {
      const out = [];
      SB.teile.index().forEach((x) => {
        let g = out.find((y) => y.v === x.verband);
        if (!g) out.push((g = { v: x.verband, items: [] }));
        g.items.push(x);
      });
      return out;
    };

    function pruefeSpeicher() {
      SB.teile.gespeichert().then((s) => { gesp = s; draw(); });
    }
    // Der Service Worker legt die Datei erst nach dem Abruf ab: kurz danach noch einmal nachsehen
    const spaeter = () => setTimeout(pruefeSpeicher, 1500);

    function meldeFehler(keys) {
      if (!keys.length) return;
      ui.toast(t('Katalogteil {k} konnte nicht geladen werden. Bitte Verbindung prüfen und erneut versuchen.', { k: keys.join(', ') }), true);
    }

    async function toggle(x, an) {
      if (busy) return;
      const alt = SB.teile.gewaehlt();
      const neu = an ? alt.concat(x.key) : alt.filter((k) => k !== x.key);
      if (!an) {
        const v = SB.teile.verwendet(x.key);
        if (v.ids.length) {
          const ok = await ui.confirm(
            t('Aus {k} werden noch Disziplinen gebraucht – durch Einträge im Schießbuch, Favoriten oder die Liste „zuletzt benutzt“. Diese bleiben als Kopie erhalten; alles andere wird entfernt und aus dem Offline-Speicher gelöscht.', { k: x.kurz }),
            { title: t('{k} abwählen?', { k: x.kurz }), ok: t('Abwählen') });
          if (!ok) { draw(); return; }
        }
      }
      busy = x.key;
      draw();
      const fehl = await SB.teile.setzen(neu);
      busy = null;
      meldeFehler(fehl);
      if (!an && !fehl.length) ui.toast(t('{k} abgewählt und aus dem Offline-Speicher entfernt.', { k: x.kurz }));
      pruefeSpeicher();
      spaeter();
    }

    async function nochmal(x) {
      if (busy) return;
      busy = x.key;
      draw();
      const fehl = await SB.teile.laden([x.key]);
      busy = null;
      meldeFehler(fehl);
      pruefeSpeicher();
      spaeter();
    }

    function zeile(x) {
      const an = SB.teile.istGewaehlt(x.key);
      const fest = !!x.fest;
      const fehl = !!SB.teile.fehler[x.key];
      const laedt = busy === x.key || (an && !fehl && !SB.teile.geladen(x.key));
      const offline = gesp.has(x.key) || test;
      let st = null;
      if (fehl) st = h('span', { class: 'b rot' }, t('Laden fehlgeschlagen'));
      else if (laedt) st = h('span', { class: 'b' }, t('Wird geladen …'));
      else if (an) st = h('span', { class: 'b' + (offline ? ' gruen' : '') }, offline ? t('Offline bereit') : t('Geladen'));
      const t2 = [x.stand ? t('Stand') + ' ' + x.stand : '', t('{n} Disziplinen', { n: x.n }), t('ca. {k} KB', { k: x.kb }), fest ? t('immer geladen') : ''].filter(Boolean).join(' · ');
      return h('label', { class: 'teil' + (an ? '' : ' aus') },
        h('input', { type: 'checkbox', checked: an, disabled: !!busy || test || fest, 'aria-label': x.kurz, onchange: (e) => toggle(x, e.target.checked) }),
        h('div', { class: 'mitte' },
          h('div', { class: 't1' }, t(x.name)),
          h('div', { class: 't2' }, t2),
          x.quelle ? h('div', { class: 't3' }, t('Quelle') + ': ' + t(x.quelle)) : null,
          fest ? h('div', { class: 't3' }, t('Enthält: {l}', { l: (x.ids || []).map((id) => id.replace(/^[a-z]+-/, '')).join(', ') })) : null,
          fehl && !busy ? h('button', { class: 'btn sek klein', type: 'button', onclick: (e) => { e.preventDefault(); e.stopPropagation(); nochmal(x); } }, t('Erneut laden')) : null),
        st);
    }

    function draw() {
      const n = SB.teile.gewaehlt().length;
      box.replaceChildren(
        h('div', { class: 'status' }, n
          ? t('Aktiv: {n} Disziplinen aus {k}', { n: (window.SB_CATALOG || []).length, k: SB.teile.gewaehlt().map((k) => (SB.teile.info(k) || {}).kurz).join(', ') })
          : t('Keine Liste gewählt – es stehen nur eigene Disziplinen zur Verfügung.')),
        ...gruppen().flatMap((g) => [h('h3', null, g.v), h('div', { class: 'liste teile' }, g.items.map(zeile))]));
    }

    // „BDS-SP“ nicht am Bindestrich umbrechen
    const einleitung = t('Hier wählst du, welche Disziplinlisten die App lädt und für den Offline-Betrieb auf diesem Gerät speichert. Immer geladen ist die Basisliste mit DSB 1.10, 1.40, 2.10, 2.40, 2.53 und BDS 1001, 1101. Die vollständigen Listen DSB und BDS-SP (das BDS-Standardprogramm) sowie Steel Challenge und Western schaltest du bei Bedarf dazu.');
    const intro = einleitung.split('BDS-SP').flatMap((x, i) => (i ? [h('span', { style: { whiteSpace: 'nowrap' } }, 'BDS-SP'), x] : [x]));
    main.append(
      h('p', { class: 'muted', style: { marginTop: 0, fontSize: '16px' } }, ...intro),
      test ? h('div', { class: 'hinweis' }, t('Testversion: Der Katalog enthält nur vier Beispieldisziplinen.')) : null,
      box,
      h('div', { class: 'hilfe muted', style: { fontSize: '13px', marginTop: '10px' } }, t('Vorhandene Einträge im Schießbuch bleiben immer lesbar – auch wenn ihre Liste abgewählt wird.')),
      h('h3', null, t('Eigene Listen')),
      h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } }, t('Disziplinlisten anderer Verbände oder eigene Anpassungen kannst du als Datei importieren und exportieren.')),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: () => SB.openKatalogImport() }, SB.icon('install'), t('Disziplinlisten'))));
    draw();
    pruefeSpeicher();
  };
})();
