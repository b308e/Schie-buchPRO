/* Wetter und Standort: Einstellungsseite (Menü) und Block im Eintrag */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t, h = SB.h, ui = SB.ui, W = SB.wetter;

  const dez = (v, n) => (v == null ? '' : String(v).replace('.', SB.lang === 'en' ? '.' : ','));
  const zahl = (s) => {
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (s === '') return null;
    const v = parseFloat(s);
    return isFinite(v) ? v : null;
  };
  const zeitText = (iso) => {
    try { return new Date(iso).toLocaleString(SB.lang === 'en' ? 'en-GB' : 'de-DE', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return iso || ''; }
  };
  const nk = (v, n) => (v == null ? '–' : v.toLocaleString(SB.lang === 'en' ? 'en' : 'de', { minimumFractionDigits: n, maximumFractionDigits: n }));

  const QUELLEN_LINKS = [
    ['Open-Meteo', 'https://open-meteo.com/', 'CC BY 4.0'],
    ['Bright Sky (Deutscher Wetterdienst)', 'https://brightsky.dev/', ''],
    ['MET Norway', 'https://api.met.no/', 'CC BY 4.0'],
  ];

  // ---------- Einstellungsseite ----------
  SB.views.wetter = function (main) {
    const c = W.cfg();
    const save = () => SB.persist();
    main.append(
      h('p', null, t('Wer möchte, kann zu jedem Eintrag Standort und Wetter festhalten, zum Beispiel für das Schießen auf große Entfernungen. Wer das nicht braucht, lässt die Funktion aus und sieht davon nichts.')),
      h('div', { class: 'f' }, h('span', null, t('Wetter und Standort')),
        ui.seg([[false, t('Aus')], [true, t('Ein')]], c.an, (v) => { c.an = v; save(); ui.refresh(); })),
      h('h3', null, t('Standort')),
      ui.field(t('Genauigkeit der Koordinaten'), ui.select([
        [5, t('Sehr genau (≈ 1 m)')], [4, t('Genau (≈ 10 m)')], [3, t('Grob (≈ 100 m)')], [2, t('Sehr grob (≈ 1 km)')],
      ], c.stellen, (v) => { c.stellen = parseInt(v, 10); save(); }),
      t('Die Koordinaten werden auf diese Genauigkeit gerundet, bevor sie an die Wetterdienste gehen und bevor sie im Eintrag gespeichert werden. Für das Wetter genügen 100 m; für die Dokumentation eines Schießplatzes sind 1 m sinnvoll.')),
      h('p', { class: 'hilfe' }, t('Der Standort wird bei jedem Abruf neu gemessen und nirgends dauerhaft als „Heimatort“ gespeichert. Er steht nur im jeweiligen Eintrag.')),
      h('h3', null, t('Sicherung und Weitergabe')),
      h('div', { class: 'f' }, h('span', null, t('Wetter und Standort im Backup mitsichern')),
        ui.seg([[false, t('Nein')], [true, t('Ja')]], c.inBackup !== false, (v) => { c.inBackup = v; save(); }),
        h('div', { class: 'hilfe' }, t('Bei „Nein“ bleiben die Werte nur auf diesem Gerät. Die Prüfsumme gesperrter Einträge bleibt gültig.'))),
      h('div', { class: 'f' }, h('span', null, t('An Vereinssoftware und Clubshot mitsenden')),
        ui.seg([[false, t('Nein')], [true, t('Ja')]], c.inSync === true, (v) => { c.inSync = v; save(); }),
        h('div', { class: 'hilfe' }, t('Standardmäßig wird beides nicht mitgesendet.'))),
      h('h3', null, t('Woher die Daten kommen')),
      h('p', null, t('Die App fragt mehrere freie Wetterdienste gleichzeitig ab, ganz ohne Konto und ohne Schlüssel, und nimmt den mittleren Wert. Die Abweichung zwischen den Quellen wird angezeigt. Fällt ein Dienst aus, zählen die übrigen.')),
      h('ul', null, ...QUELLEN_LINKS.map((q) => h('li', null, h('a', { href: q[1], target: '_blank', rel: 'noopener' }, q[0]), q[2] ? ' · ' + q[2] : ''))),
      h('p', { class: 'hilfe' }, t('Bei jedem Abruf erfahren die Dienste die gerundeten Koordinaten und die Internetadresse des Geräts. Ohne Netz kannst du die Werte von Hand eintragen. Die Standortbestimmung braucht eine sichere Verbindung (HTTPS); das ist bei der installierten App der Fall.')),
      h('p', { class: 'hilfe' }, t('Die Werte sind Modell- und Stationsdaten für den Ort, keine Messung am Schützenstand. Wer es genau braucht, trägt eigene Messwerte ein; von Hand geänderte Werte bleiben erhalten.'))
    );
  };

  // ---------- Block im Eintrag ----------
  // e: Eintrag, ro: () => gesperrt, mark: Änderung melden
  W.panel = function (e, ro, mark) {
    const box = h('details', { class: 'wetter', open: !!e.wetter });
    const cfg = W.cfg();
    let busy = false, meldung = '';

    const letzter = () => SB.entries.sorted().find((x) => x.id !== e.id && x.wetter);
    const holen = async (fn) => {
      if (busy) return;
      busy = true; meldung = t('Standort und Wetter werden geholt …'); draw();
      try {
        const o = await fn();
        // von Hand gesetzte Höhe bei einem zweiten Abruf behalten
        if (e.wetter && e.wetter.man && e.wetter.man.hoehe && e.wetter.hoehe != null) { o.hoehe = e.wetter.hoehe; o.hoeheQuelle = 'manuell'; o.man.hoehe = true; W.neuRechnen(o); }
        e.wetter = o; mark(); meldung = '';
        if (!o.quellen.some((q) => q.ok)) meldung = t('Kein Wetterdienst hat geantwortet. Der Standort ist gespeichert; die Werte kannst du von Hand eintragen.');
      } catch (err) { meldung = (err && err.message) || t('Das hat nicht geklappt.'); }
      busy = false; draw();
    };

    const eingabe = (feld, label, einheit, o) => {
      const w = e.wetter;
      const inp = h('input', { type: 'text', inputmode: 'decimal', value: dez(w[feld]), disabled: ro(), autocomplete: 'off',
        oninput: (ev) => {
          const v = zahl(ev.target.value);
          w[feld] = v == null ? null : (o && o.ganz ? Math.round(v) : v);
          w.man = w.man || {}; w.man[feld] = true;
          if (feld === 'hoehe') w.hoeheQuelle = 'manuell';
          if (feld === 'druck' && v == null) delete w.man.druck;
          W.neuRechnen(w);
          if (feld !== 'druck' && !w.man.druck) { const di = refs.druck; if (di) di.value = dez(w.druck); }
          mark(); ableitung();
        } });
      refs[feld] = inp;
      return ui.field(label + (einheit ? ' (' + einheit + ')' : ''), inp);
    };
    const refs = {};
    const ab = h('div', { class: 'wetter-ab' });
    const ableitung = () => {
      const w = e.wetter;
      if (!w) { ab.replaceChildren(); return; }
      if (w.dichte == null) { ab.replaceChildren(h('div', { class: 'hilfe' }, t('Für Luftdichte und Dichtehöhe fehlen Temperatur oder Luftdruck.'))); return; }
      const ft = Math.round(w.dichtehoehe * 3.28084);
      ab.replaceChildren(h('div', { class: 'wetter-da' },
        h('div', null, h('b', null, t('Luftdichte')), ' ', nk(w.dichte, 3), ' kg/m³'),
        h('div', null, h('b', null, t('Dichtehöhe')), ' ', w.dichtehoehe, ' m (', ft, ' ft)')));
    };

    function draw() {
      const w = e.wetter, sperre = ro();
      const teile = [h('summary', null, t('Wetter und Standort'), w && W.kurz(w) ? h('span', { class: 'wetter-kurz' }, W.kurz(w)) : null)];
      if (meldung) teile.push(h('div', { class: 'hinweis', role: 'status' }, meldung));
      if (!sperre) {
        const prev = letzter();
        teile.push(h('div', { class: 'btnzeile' },
          h('button', { class: 'btn', type: 'button', disabled: busy, onclick: () => holen(() => W.holeMitStandort()) }, t('Standort und Wetter holen')),
          prev ? h('button', { class: 'btn sek', type: 'button', disabled: busy, onclick: () => {
            const k = SB.clone(prev.wetter); k.ueber = prev.datum; e.wetter = k; mark(); meldung = ''; draw();
          } }, t('Vom vorherigen Eintrag übernehmen')) : null,
          !w ? h('button', { class: 'btn sek', type: 'button', disabled: busy, onclick: () => {
            e.wetter = { zeit: SB.nowIso(), lat: null, lon: null, stellen: cfg.stellen, genau: null, hoehe: null, hoeheQuelle: '', gpsHoehe: null, temp: null, feuchte: null, druckMsl: null, druck: null, wind: null, richtung: null, boe: null, quellen: [], abw: {}, man: {} };
            mark(); draw();
          } }, t('Von Hand eintragen')) : null));
      }
      if (w) {
        // Position
        const ort = h('div', { class: 'wetter-ort' });
        if (w.lat != null && w.lon != null) {
          ort.append(h('div', null, w.lat.toFixed(w.stellen || 5), ', ', w.lon.toFixed(w.stellen || 5), w.genau != null ? ' · ' + t('Gerät ±{m} m', { m: w.genau }) : ''));
        }
        if (w.ueber) ort.append(h('div', { class: 'hilfe' }, t('Übernommen aus dem Eintrag vom {d}.', { d: SB.fmtDate(w.ueber) })));
        if (w.zeit) ort.append(h('div', { class: 'hilfe' }, t('Stand: {z}', { z: zeitText(w.zeit) })));
        teile.push(ort);
        // Ort von Hand (z. B. in der Halle ohne Empfang)
        if (!sperre) {
          let la = w.lat, lo = w.lon;
          teile.push(h('details', { class: 'wetter-hand' },
            h('summary', null, t('Ort von Hand eintragen')),
            h('div', { class: 'zwei' },
              ui.field(t('Breite (Grad)'), h('input', { type: 'text', inputmode: 'decimal', value: dez(w.lat), autocomplete: 'off', oninput: (ev) => { la = ev.target.value; } })),
              ui.field(t('Länge (Grad)'), h('input', { type: 'text', inputmode: 'decimal', value: dez(w.lon), autocomplete: 'off', oninput: (ev) => { lo = ev.target.value; } }))),
            h('button', { class: 'btn sek', type: 'button', disabled: busy, onclick: () => holen(() => W.holeFuerOrt(la, lo)) }, t('Wetter für diesen Ort holen'))));
        }
        teile.push(h('div', { class: 'zwei' }, eingabe('temp', t('Temperatur'), '°C'), eingabe('feuchte', t('Luftfeuchte'), '%', { ganz: true })));
        teile.push(h('div', { class: 'zwei' }, eingabe('druck', t('Luftdruck am Ort'), 'hPa'), eingabe('hoehe', t('Höhe über NN'), 'm', { ganz: true })));
        teile.push(h('div', { class: 'zwei' }, eingabe('wind', t('Wind'), 'm/s'), eingabe('richtung', t('Windrichtung, von'), '°', { ganz: true })));
        teile.push(h('div', { class: 'zwei' }, eingabe('boe', t('Böen'), 'm/s')));
        const hq = { gelaende: t('Höhe aus dem Geländemodell der Wetterquelle'), gps: t('Höhe vom GPS (kann über dem Ellipsoid liegen)'), manuell: t('Höhe von Hand eingetragen') }[w.hoeheQuelle];
        if (hq || w.gpsHoehe != null) teile.push(h('div', { class: 'hilfe' }, [hq, w.hoeheQuelle !== 'gps' && w.gpsHoehe != null ? t('GPS meldet {m} m', { m: w.gpsHoehe }) : ''].filter(Boolean).join(' · ')));
        teile.push(ab);
        // Quellen und Abweichung
        const qs = w.quellen || [];
        if (qs.length) {
          teile.push(h('div', { class: 'wetter-quellen' }, qs.map((q) => h('span', { class: q.ok ? 'ok' : 'fehl', title: q.ok ? '' : q.fehler }, (q.ok ? '✓ ' : '✗ ') + q.name + (q.ok ? '' : ' (' + q.fehler + ')')))));
          const a = w.abw || {}, tx = [];
          if (a.temp != null) tx.push(nk(a.temp, 1) + ' °C');
          if (a.druckMsl != null) tx.push(nk(a.druckMsl, 1) + ' hPa');
          if (a.wind != null) tx.push(nk(a.wind, 1) + ' m/s');
          if (a.richtung != null) tx.push(a.richtung + '°');
          if (tx.length) teile.push(h('div', { class: 'hilfe' }, t('Die Quellen weichen um höchstens {x} voneinander ab.', { x: tx.join(', ') })));
        }
        if (qs.some((q) => q.ok)) teile.push(h('div', { class: 'hilfe' }, t('Wetterdaten: Open-Meteo.com (CC BY 4.0), Deutscher Wetterdienst über Bright Sky, MET Norway (CC BY 4.0).')));
        if (!sperre) teile.push(h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr klein', type: 'button', onclick: async () => {
          if (await ui.confirm(t('Wetter und Standort aus diesem Eintrag entfernen?'), { danger: true, ok: t('Entfernen') })) { delete e.wetter; mark(); draw(); }
        } }, SB.icon('muell'), t('Wetterdaten entfernen'))));
      } else if (sperre) {
        teile.push(h('div', { class: 'hilfe' }, t('Zu diesem Eintrag wurden keine Wetterdaten erfasst.')));
      }
      box.replaceChildren(...teile);
      ableitung();
    }
    draw();
    return box;
  };
  // Der Block erscheint, wenn die Funktion eingeschaltet ist oder der Eintrag schon Wetterdaten hat
  W.sichtbar = (e) => W.an() || !!(e && e.wetter);
})();
