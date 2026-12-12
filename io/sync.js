/* Vereinssoftware-Schnittstelle: Sync-Format "schiessbuch-sync" v1, REST/Webhook-Versand */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;

  const cfg = () => SB.state.settings.sync;
  const synced = () => (SB.state.meta.synced = SB.state.meta.synced || {});

  const S = (SB.sync = {
    FORMAT: 'schiessbuch-sync',
    VERSION: 1,
    busy: false,
    cfg,
    configured: () => !!String(cfg().url || '').trim(),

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

    // gesperrte Einträge, die noch nicht (in dieser Fassung) übertragen wurden
    pending() {
      const m = synced();
      return SB.state.eintraege.filter((e) => e.locked && e.hash && m[e.id] !== e.hash);
    },

    headers() {
      const o = cfg(), hd = { 'Content-Type': 'application/json', 'X-Schiessbuch-Format': S.FORMAT + '/' + S.VERSION, 'X-Schiessbuch-Device': o.deviceId };
      const name = String(o.authHeader || '').trim(), tok = String(o.token || '').trim();
      if (name && tok) hd[name] = name.toLowerCase() === 'authorization' && !/^\w+\s/.test(tok) ? 'Bearer ' + tok : tok;
      return hd;
    },

    async post(env) {
      if (SB.tresor && SB.tresor.zu()) throw new Error(t('Der Tresor ist geschlossen. Bitte zuerst öffnen (Menü › Tresor).'));
      const o = cfg();
      const bad = S.urlProblem(o.url);
      if (bad) throw new Error(bad);
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const to = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
      try {
        const res = await fetch(o.url.trim(), { method: o.method === 'PUT' ? 'PUT' : 'POST', headers: S.headers(), body: JSON.stringify(env), signal: ctl ? ctl.signal : undefined });
        if (!res.ok) throw new Error('HTTP ' + res.status + (res.statusText ? ' ' + res.statusText : ''));
        return res;
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error(t('Zeitüberschreitung – keine Antwort der Gegenstelle.'));
        if (e instanceof TypeError) throw new Error(navigator.onLine === false ? t('Keine Internetverbindung.') : t('Verbindung fehlgeschlagen (Adresse, Netzwerk oder CORS-Freigabe der Gegenstelle prüfen).'));
        throw e;
      } finally { if (to) clearTimeout(to); }
    },

    async ping() { return S.post(S.envelope([], 'ping')); },

    // Sendet alle offenen Einträge in Paketen
    async flush() {
      if (S.busy) return { sent: 0, failed: 0, busy: true };
      if (!S.configured()) return { sent: 0, failed: 0, nocfg: true };
      const list = S.pending();
      if (!list.length) return { sent: 0, failed: 0 };
      if (navigator.onLine === false) return { sent: 0, failed: list.length, offline: true };
      S.busy = true;
      let sent = 0, error = null;
      try {
        for (let i = 0; i < list.length; i += 10) {
          const chunk = list.slice(i, i + 10);
          await S.post(S.envelope(chunk, 'entries'));
          const m = synced();
          chunk.forEach((e) => { m[e.id] = e.hash; });
          sent += chunk.length;
          SB.state.meta.lastSync = SB.nowIso();
          SB.persist();
        }
      } catch (e) { error = e; }
      S.busy = false;
      return { sent, failed: list.length - sent, error: error && error.message };
    },

    // Aufruf nach dem Sperren eines Eintrags
    async onLocked() {
      if (!cfg().auto || !S.configured()) return;
      const r = await S.flush();
      if (SB.ui && SB.ui.toast) {
        if (r.sent) SB.ui.toast(t('An Vereinssoftware übertragen ({n}).', { n: r.sent }));
        else if (r.offline) SB.ui.toast(t('Offline – wird später übertragen.'));
        else if (r.error) SB.ui.toast(t('Übertragung fehlgeschlagen: {e}', { e: r.error }), true);
      }
    },

    // Beispiel für die Dokumentation
    sample() {
      const demo = {
        id: '3f2c…', datum: '2026-05-14', schiessstaette: 'Schützenverein Breitenstein', anlass: 'rwks', anlassCode: 'RWK', programm: 'voll',
        waffe: { name: 'Walther GSP Expert', hersteller: 'Walther', kaliber: '.22 lr', seriennummer: 'A123456', art: 'KW' },
        disziplin: { quelle: 'DSB', nr: '2.10', titel: 'Sportpistole', art: 'KW', wbk: 'gruen', schussProgramm: 60 },
        phasen: [{ name: 'Präzision', serien: [{ schuss: 10, ringe: 91 }] }], schussGesamt: 10, ringeGesamt: 91,
        aufsicht: 'Max Muster', signatur: 'data:image/png;base64,…', fotos: null, gesperrt: true, gesperrtAm: '2026-05-14T19:02:11Z', pruefsumme: 'sha256:…',
      };
      const env = S.envelope([], 'entries');
      env.eintraege = [demo];
      return JSON.stringify(env, null, 2);
    },
  });

  window.addEventListener('online', () => { if (cfg().auto && S.configured()) S.flush(); });
})();
