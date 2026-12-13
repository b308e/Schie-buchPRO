/* Datenformat "schiessbuch-sync" v1 (Umschlag für Clubshot) */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;

  const cfg = () => SB.state.settings.sync;

  const S = (SB.sync = {
    FORMAT: 'schiessbuch-sync',
    VERSION: 1,
    cfg,

    urlProblem(url) {
      url = String(url || '').trim();
      if (!url) return t('Bitte eine Adresse eintragen.');
      let u;
      try { u = new URL(url); } catch (e) { return t('Die Adresse ist ungültig.'); }
      if (u.protocol === 'https:') return '';
      const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|[\w-]+\.local)$/i.test(u.hostname);
      if (u.protocol === 'http:' && local) return '';
      return t('Bitte eine HTTPS-Adresse verwenden (HTTP nur im lokalen Netz).');
    },

    // Ein Eintrag im Austauschformat
    entry(e) {
      const w = SB.entries.waffeOf(e) || {}, d = SB.entries.discOf(e) || {}, c = SB.calc.entry(e), o = cfg();
      const out = {
        id: e.id,
        datum: e.datum,
        schiessstaette: e.ort || '',
        anlass: e.anlass,
        anlassCode: SB.anlass(e.anlass)[2] || '',
        programm: e.programm,
        waffe: { name: w.name || '', hersteller: w.hersteller || '', kaliber: w.kaliber || '', seriennummer: w.serial || '', art: w.art || '' },
        disziplin: { quelle: d.src || '', nr: d.nr || '', titel: d.titel || '', art: d.art || '', wbk: d.wbk || '', schussProgramm: d.schuss || null },
        munition: e.munition || '',
        phasen: (e.phasen || []).map((p) => ({ name: p.name, serien: (p.serien || []).map((s) => ({ schuss: +s.schuss || 0, ringe: s.ringe === '' || s.ringe == null ? null : +s.ringe })) })),
        schussOhneWertung: +e.schussOhne || 0,
        schussGesamt: c.shots,
        ringeGesamt: c.scored ? c.rings : null,
        aufsicht: e.aufsicht || '',
        signatur: o.signaturen && e.signatur ? e.signatur : null,
        fotos: o.fotos && e.fotos && e.fotos.length ? e.fotos : null,
        notiz: e.notiz || '',
        gesperrt: !!e.locked,
        gesperrtAm: e.lockedAt || null,
        pruefsumme: e.hash || null,
        geaendertAm: e.updatedAt || null,
      };
      // additiv (Version 1 bleibt): nur vorhanden, wenn im Eintrag gesetzt
      if (e.wertung) out.wertung = e.wertung;
      if (e.erfassung === 'gesamt') out.erfassung = 'gesamt';
      if (e.wetter && SB.wetter && SB.wetter.fuerSync()) out.wetter = S.wetter(e.wetter);
      if (SB.ablaufOf(e)) out.ablauf = SB.ablaufOf(e);
      return out;
    },

    // Wetter und Standort im Austauschformat (nur auf ausdrücklichen Wunsch)
    wetter(w) {
      const o = { zeit: w.zeit || '' };
      if (w.lat != null && w.lon != null) o.standort = { breite: w.lat, laenge: w.lon, genauigkeitM: w.genau != null ? w.genau : null, hoeheM: w.hoehe != null ? w.hoehe : null };
      const m = { temp: 'temperaturC', feuchte: 'luftfeuchteProzent', druck: 'luftdruckHPa', druckMsl: 'luftdruckMeeresniveauHPa', wind: 'windMs', richtung: 'windrichtungGrad', boe: 'boenMs', dichte: 'luftdichteKgM3', dichtehoehe: 'dichtehoeheM' };
      Object.keys(m).forEach((k) => { if (w[k] != null) o[m[k]] = w[k]; });
      if (w.quellen && w.quellen.length) o.quellen = w.quellen.filter((q) => q.ok).map((q) => q.name);
      if (w.man && Object.keys(w.man).length) o.vonHand = Object.keys(w.man);
      return o;
    },

    envelope(entries, event) {
      const P = SB.state.profile, V = P.verein;
      return {
        format: S.FORMAT,
        version: S.VERSION,
        event: event || 'batch',
        deviceId: cfg().deviceId,
        sentAt: SB.nowIso(),
        app: 'Schießbuch PWA ' + SB.VERSION,
        schuetze: {
          name: P.name, vorname: P.vorname, titel: P.titel || '',
          anschrift: { strasse: P.strasse, plz: P.plz, ort: P.ort },
          mitgliedschaften: (P.mitgliedschaften || []).filter((m) => m.nr).map((m) => ({ verband: m.verband, nr: m.nr })),
        },
        verein: { name: V.name, anschrift: { strasse: V.strasse, plz: V.plz, ort: V.ort }, verbaende: (V.verbaende || []).map((m) => ({ verband: m.verband, nr: m.nr })) },
        eintraege: entries.map(S.entry),
      };
    },
  });

})();
