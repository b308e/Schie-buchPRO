/* Schießstätten-Details (optional): Position für die Navigation, Standgebühren, Schießbahnen, Öffnungszeiten.
   Alles bleibt auf dem Gerät. Die Position wird nur beim Tippen auf „Aktuelle Position übernehmen“ gemessen. */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const TAGE = [['mo', 'Montag'], ['di', 'Dienstag'], ['mi', 'Mittwoch'], ['do', 'Donnerstag'], ['fr', 'Freitag'], ['sa', 'Samstag'], ['so', 'Sonntag']];
  const IDX = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'];
  const f5 = (n) => (Math.round(n * 1e5) / 1e5).toFixed(5);

  const S = (SB.staetten = {
    an: () => SB.komfort() && SB.state.settings.staettenDetails === true,
    liste: () => SB.state.settings.staetten || [],
    find(ort, kz) {
      const k = String(kz || '').trim().toLowerCase(), o = String(ort || '').trim().toLowerCase();
      return S.liste().find((x) => x && ((k && String(x.kuerzel || '').toLowerCase() === k) || (o && String(x.name || '').trim().toLowerCase() === o))) || null;
    },
    hatPos: (x) => !!x && Number.isFinite(x.lat) && Number.isFinite(x.lon) && Math.abs(x.lat) <= 90 && Math.abs(x.lon) <= 180,
    // „48.13743, 11.57549“ oder „48,13743 11,57549“
    parse(s) {
      const m = String(s || '').match(/-?\d+(?:[.,]\d+)?/g);
      if (!m || m.length < 2) return null;
      const lat = parseFloat(m[0].replace(',', '.')), lon = parseFloat(m[1].replace(',', '.'));
      return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
    },
    // Adressen nur aus Zahlen zusammengesetzt
    routeUrl(x) {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const p = f5(x.lat) + ',' + f5(x.lon);
      return ios ? 'https://maps.apple.com/?daddr=' + p : 'https://www.google.com/maps/dir/?api=1&destination=' + p;
    },
    heute: (x) => (x && x.zeiten && x.zeiten[IDX[new Date().getDay()]]) || '',
    pos() {
      return new Promise((res, rej) => {
        if (!navigator.geolocation) return rej(new Error(t('Dieses Gerät bietet keine Standortbestimmung.')));
        if (window.isSecureContext === false) return rej(new Error(t('Der Standort funktioniert nur über eine sichere Verbindung (HTTPS).')));
        navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude, genau: Math.round(p.coords.accuracy) }),
          (e) => rej(new Error(e && e.code === 1 ? t('Der Standortzugriff wurde nicht erlaubt.') : e && e.code === 3 ? t('Die Standortbestimmung hat zu lange gedauert.') : t('Der Standort ist nicht verfügbar.'))),
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
      });
    },
    routeLink(x, cls) {
      return h('a', { class: cls || 'btn sek klein', href: S.routeUrl(x), target: '_blank', rel: 'noopener noreferrer' }, SB.icon('ziel'), t('Route'));
    },
    // Kleine Zeile im Eintrag unter der Schießstätte
    routeNode(ort, kz) {
      if (!S.an()) return null;
      const x = S.find(ort, kz);
      if (!x) return null;
      const heute = S.heute(x);
      if (!S.hatPos(x) && !heute) return null;
      return h('div', { class: 'route-box' }, S.hatPos(x) ? S.routeLink(x) : null, heute ? h('span', { class: 'muted' }, t('Heute') + ': ' + heute) : null);
    },
    // Zeile in der Liste der Schießstätten
    detailsZeile(x) {
      if (!S.an()) return null;
      const info = [S.hatPos(x) ? t('Position gespeichert') : t('Keine Position')];
      return h('div', { class: 'stt-detail' },
        h('button', { class: 'btn sek klein', type: 'button', onclick: () => S.edit(x) }, t('Details')),
        S.hatPos(x) ? S.routeLink(x) : null,
        h('span', { class: 'muted' }, info.join(' · ')));
    },
    edit(x) {
      const sh = ui.sheet({ title: x.name || x.kuerzel || t('Schießstätte') });
      const save = () => SB.save();
      // Position
      const status = h('div', { class: 'hilfe' });
      const routeBox = h('div', { class: 'btnzeile' });
      const koIn = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '48.13743, 11.57549', value: S.hatPos(x) ? f5(x.lat) + ', ' + f5(x.lon) : '' });
      const upd = () => {
        routeBox.replaceChildren(...(S.hatPos(x) ? [S.routeLink(x)] : []));
        status.textContent = S.hatPos(x) ? (x.genau ? t('Genauigkeit der Messung: ± {n} m', { n: x.genau }) : t('Position gespeichert.')) : t('Noch keine Position.');
      };
      koIn.addEventListener('change', () => {
        const v = koIn.value.trim();
        if (!v) { delete x.lat; delete x.lon; delete x.genau; save(); upd(); return; }
        const p = S.parse(v);
        if (!p) { ui.toast(t('Koordinaten nicht lesbar. Beispiel: 48.13743, 11.57549'), true); koIn.value = S.hatPos(x) ? f5(x.lat) + ', ' + f5(x.lon) : ''; return; }
        x.lat = p.lat; x.lon = p.lon; delete x.genau; koIn.value = f5(p.lat) + ', ' + f5(p.lon); save(); upd();
      });
      const hole = h('button', { class: 'btn sek', type: 'button', onclick: async () => {
        hole.disabled = true; status.textContent = t('Position wird bestimmt …');
        try {
          const p = await S.pos();
          x.lat = Math.round(p.lat * 1e5) / 1e5; x.lon = Math.round(p.lon * 1e5) / 1e5; x.genau = p.genau; save();
          koIn.value = f5(x.lat) + ', ' + f5(x.lon);
        } catch (err) { ui.toast(err.message, true); }
        hole.disabled = false; upd();
      } }, SB.icon('ziel'), t('Aktuelle Position übernehmen'));
      upd();
      const pos = ui.klapp('st-pos', t('Position und Route'), [
        h('div', { class: 'hilfe' }, t('Stehst du am Schützenhaus, übernimm die Position. Oder füge Koordinaten aus einer Karten-App ein. Die Route öffnet die Karten-App deines Handys und braucht Internet.')),
        h('div', { style: { height: '8px' } }), ui.field(t('Koordinaten (Breite, Länge)'), koIn), status, h('div', { class: 'btnzeile' }, hole), routeBox]);
      // Zeilenlisten
      const liste = (feld, felder, neu, plus) => {
        x[feld] = x[feld] || [];
        const box = h('div');
        const draw = () => box.replaceChildren(
          ...x[feld].map((z) => h('div', { class: 'st-zeile st-' + feld },
            ...felder.map(([k, ph, w]) => ui.text(z[k] || '', (v) => { z[k] = v; save(); }, { placeholder: t(ph), 'aria-label': t(ph), style: w ? { flex: w } : {} })),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Entfernen'), onclick: () => { x[feld] = x[feld].filter((q) => q !== z); save(); draw(); } }, SB.icon('muell')))),
          h('button', { class: 'btn sek', type: 'button', onclick: () => { x[feld].push(neu()); save(); draw(); } }, SB.icon('plus'), plus));
        draw();
        return box;
      };
      const geb = ui.klapp('st-geb', t('Standgebühren'), [liste('gebuehren', [['text', 'z. B. Pistole 25 m, je Stunde', 3], ['betrag', 'z. B. 5,00 €', 1]], () => ({ text: '', betrag: '' }), t('Preis hinzufügen'))]);
      const bahn = ui.klapp('st-bahn', t('Schießbahnen'), [liste('bahnen', [['dist', 'z. B. 25 m', 1], ['anzahl', 'Anzahl', 1], ['art', 'z. B. Pistole, Gewehr', 2]], () => ({ dist: '', anzahl: '', art: '' }), t('Schießbahn hinzufügen'))]);
      x.zeiten = x.zeiten || {};
      const zeit = ui.klapp('st-zeit', t('Öffnungszeiten'), [
        ...TAGE.map(([k, n]) => h('div', { class: 'st-tag' }, h('span', null, t(n)), ui.text(x.zeiten[k] || '', (v) => { x.zeiten[k] = v; save(); }, { placeholder: t('z. B. 18:00–21:00'), 'aria-label': t(n) }))),
        ui.field(t('Hinweis'), ui.text(x.zeitenNotiz || '', (v) => { x.zeitenNotiz = v; save(); }, { placeholder: t('z. B. nach Vereinbarung') }))]);
      const notiz = ui.klapp('st-notiz', t('Weitere Hinweise'), [h('textarea', { value: x.notiz || '', placeholder: t('Anfahrt, Schlüssel, Ansprechpartner …'), oninput: (ev) => { x.notiz = ev.target.value; save(); } })]);
      sh.body.append(pos, geb, bahn, zeit, notiz);
    },
  });
})();
