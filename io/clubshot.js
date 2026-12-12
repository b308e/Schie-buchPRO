/* Clubshot-Anbindung (Einbahnstraße): überträgt Trainingsergebnisse an die Mobile-API von Clubshot.
   Ablauf: Anmeldung (JWT, nur im Arbeitsspeicher) -> Session des Tages suchen/anlegen -> Ergebnis senden.
   Clubshot kennt nur Summen je Ergebnis (Ringe, Schüsse); einzelne Serien bleiben im Schießbuch.
   Ab 0.27.1 zusätzlich: Übertragung mit persönlichem Token im Format „schiessbuch-sync“ (SB.clubshot.pro). */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  const cfg = () => SB.state.settings.clubshot;
  const sent = () => (SB.state.meta.clubshot = SB.state.meta.clubshot || {});
  const SESSION_NAME = 'Schießbuch';
  const FED_FALLBACK = { DSB: 1, BDS: 2 };
  const arr = (j) => (Array.isArray(j) ? j : (j && (j.data || j.items)) || []);
  const idOf = (j) => (j && (j.id != null ? j.id : j.data && j.data.id != null ? j.data.id : null));
  const cache = {};

  const C = (SB.clubshot = {
    token: null,
    SESSION_NAME,
    configured: () => !!String(cfg().url || '').trim(),
    base: () => String(cfg().url || '').trim().replace(/\/+$/, ''),
    urlProblem: (u) => SB.sync.urlProblem(u),
    reset() { C.token = null; Object.keys(cache).forEach((k) => delete cache[k]); },

    async api(path, opt) {
      opt = opt || {};
      const bad = C.urlProblem(cfg().url);
      if (bad) throw new Error(bad);
      const hd = { Accept: 'application/json' };
      if (opt.body) hd['Content-Type'] = 'application/json';
      if (C.token) hd.Authorization = 'Bearer ' + C.token;
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const to = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
      let res;
      try {
        res = await fetch(C.base() + path, { method: opt.method || 'GET', headers: hd, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: 'omit', signal: ctl ? ctl.signal : undefined });
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error(t('Zeitüberschreitung – keine Antwort der Gegenstelle.'));
        throw new Error(navigator.onLine === false ? t('Keine Internetverbindung.') : t('Verbindung fehlgeschlagen (Adresse, Netzwerk oder CORS-Freigabe der Gegenstelle prüfen).'));
      } finally { if (to) clearTimeout(to); }
      let j = null;
      try { j = await res.json(); } catch (e) { j = null; }
      if (!res.ok) {
        const m = j && ((j.error && j.error.message) || j.message || j.detail);
        throw new Error('HTTP ' + res.status + (m ? ' – ' + m : ''));
      }
      return j;
    },

    async login(user, pass) {
      C.reset();
      const j = await C.api('/api/v1/auth/login', { method: 'POST', body: { username: user, password: pass } });
      if (!j || !j.token) throw new Error(t('Anmeldung ohne Token beantwortet (Zwei-Faktor-Anmeldung wird nicht unterstützt).'));
      C.token = j.token;
    },

    async cats() { return cache.cats || (cache.cats = arr(await C.api('/api/v1/equipment-categories'))); },
    async fedId(src) {
      const k = String(src || '').trim().toUpperCase();
      if (!k) return null;
      try {
        const l = cache.feds || (cache.feds = arr(await C.api('/api/v1/federations')));
        const f = l.find((x) => String(x.shortName || x.short || x.name || '').toUpperCase() === k);
        if (f) return f.id;
      } catch (e) { /* Rückfall */ }
      return FED_FALLBACK[k] || null;
    },
    async discs(fed, weapon) {
      const k = 'd' + fed + '-' + weapon;
      return cache[k] || (cache[k] = arr(await C.api('/api/v1/disciplines?federationId=' + fed + '&weaponId=' + weapon)));
    },

    // Waffenkategorie (Name in Clubshot) aus Waffenart, Bauart und Kaliber
    katName(w) {
      const k = String(w.kaliber || '').toLowerCase().replace(/,/g, '.').replace(/\s+/g, '');
      const kw = w.art === 'KW', rev = /revolver/.test(w.bauart || '');
      if (/4\.5|\.177|luft/.test(k) || /luft/i.test((w.name || '') + (w.bauart || ''))) return kw ? 'Luftpistole' : 'Luftgewehr';
      const kk = /\.22|5\.6/.test(k);
      if (kw) {
        if (kk) return 'Pistole KK';
        if (rev) return /\.44/.test(k) ? 'Revolver .44' : 'Revolver GK';
        if (/\.45(acp|auto)?$|\.45acp|45auto/.test(k)) return 'Pistole .45 ACP';
        return 'Pistole GK';
      }
      if (kk) return 'Büchse KK';
      if (/\.223|5\.56/.test(k)) return 'Büchse .223';
      if (/\.308|7\.62x51/.test(k)) return 'Büchse .308';
      return 'Büchse GK';
    },

    isSent: (e) => !!sent()[e.id],

    // Kandidaten: Standard nur gesperrte (unterschriebene) Einträge, noch nicht gesendet
    candidates(alle) {
      return SB.state.eintraege.filter((e) => !C.isSent(e) && (alle || (e.locked && e.hash))).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
    },

    // Prüft einen Eintrag und ordnet Verband, Waffenkategorie und Disziplin zu
    async plan(e) {
      const w = SB.entries.waffeOf(e), d = SB.entries.discOf(e), c = SB.calc.entry(e);
      const p = { e, w, d, ok: false, msg: '', cat: null, disc: null, fed: null, rings: c.rings, shots: c.shots };
      if (SB.isWettkampf(e.anlass)) { p.msg = t('Wettkampf – wird noch nicht übertragen.'); return p; }
      if (!w || !d) { p.msg = t('Waffe oder Disziplin fehlt.'); return p; }
      if (!c.scored) { p.msg = t('Keine Ringe eingetragen.'); return p; }
      if ((d.einheit || 'ringe') !== 'ringe') { p.msg = t('Wertung nicht in Ringen – wird nicht übertragen.'); return p; }
      const cats = await C.cats();
      const ov = cfg().wMap && cfg().wMap[w.id];
      p.cat = cats.find((x) => String(x.id) === String(ov)) || cats.find((x) => x.name === C.katName(w)) || null;
      if (!p.cat) { p.katFehlt = true; p.msg = t('Keine passende Waffenkategorie bei Clubshot.'); return p; }
      p.fed = await C.fedId(d.src);
      if (!p.fed) { p.msg = t('Verband „{v}“ ist bei Clubshot nicht bekannt.', { v: d.src || '?' }); return p; }
      const nrs = [d.nr, d.nr2].map((x) => String(x || '').trim()).filter(Boolean);
      const l = await C.discs(p.fed, p.cat.id);
      p.disc = l.find((x) => nrs.includes(String(x.number).trim())) || null;
      if (!p.disc) { p.msg = t('Disziplin {n} ist bei Clubshot für „{k}“ nicht vorhanden.', { n: nrs[0] || '?', k: p.cat.name }); return p; }
      if (p.disc.structureType && p.disc.structureType !== 'simple') { p.msg = t('Kombinierte Disziplinen werden noch nicht übertragen.'); return p; }
      p.ok = true;
      return p;
    },

    async sessionFor(datum, memo) {
      if (memo[datum]) return memo[datum];
      let id = null;
      try {
        const l = arr(await C.api('/api/v1/shooting/sessions?type=training&per_page=100'));
        const s = l.find((x) => String(x.date || '').slice(0, 10) === datum && x.name === SESSION_NAME);
        if (s) id = s.id;
      } catch (e) { /* neu anlegen */ }
      if (id == null) {
        const j = await C.api('/api/v1/shooting/sessions', { method: 'POST', body: { date: datum, name: SESSION_NAME, type: 'training' } });
        id = idOf(j);
        if (id == null) throw new Error(t('Antwort ohne Session-ID: {a}', { a: JSON.stringify(j).slice(0, 120) }));
      }
      memo[datum] = id;
      return id;
    },

    // Sendet einen geprüften Eintrag; memo = Session-Zwischenspeicher je Lauf
    async send(p, memo) {
      const e = p.e;
      const sid = await C.sessionFor(e.datum, memo);
      const body = { date: e.datum + 'T12:00', disciplineId: p.disc.id, federationId: p.fed, rings: p.rings, shots: p.shots, sessionId: sid, weaponId: p.cat.id };
      if (p.disc.targetDefinition && p.disc.targetDefinition.id) body.targetDefinitionId = p.disc.targetDefinition.id;
      const j = await C.api('/api/v1/shooting/training', { method: 'POST', body });
      sent()[e.id] = { hash: e.hash || '', id: idOf(j), at: SB.nowIso() };
      SB.persist();
    },
  });

  // ---------- Übertragung mit Token (Schießbuch PRO Sync, ab 0.27.1) ----------
  // Dieselbe Struktur wie die Vereinssoftware-Schnittstelle („schiessbuch-sync“ v1, siehe docs/sync-format.md des Entwicklers):
  // POST mit Bearer-Token, bis zu 10 Einträge je Paket, 2xx = übertragen, Ping mit leerer Liste.
  // Daneben bleibt die Anmeldung mit Benutzername und Passwort (oben) unverändert.
  const P = (C.pro = {
    ENDPOINT: 'https://svb-dev.myclubshot.de/api/v1/shooting/sync/schiessbuch-pro',
    busy: false,
    token: () => String(cfg().token || '').trim(),
    url: () => String(cfg().proUrl || '').trim(),
    configured: () => !!(P.token() && P.url()),
    marks: () => (SB.state.meta.clubshotPro = SB.state.meta.clubshotPro || {}),
    // gesperrte Einträge, die noch nicht (in dieser Fassung) übertragen wurden
    pending: () => SB.state.eintraege.filter((e) => e.locked && e.hash && P.marks()[e.id] !== e.hash),
    // Umschlag wie bei der Vereinssoftware, aber ohne Unterschrift und Trefferbilder
    envelope(list, event) {
      const env = SB.sync.envelope(list, event);
      env.eintraege.forEach((x) => { x.signatur = null; x.fotos = null; });
      return env;
    },
    async post(env) {
      if (SB.tresor && SB.tresor.zu()) throw new Error(t('Der Tresor ist geschlossen. Bitte zuerst öffnen (Menü › Tresor).'));
      const bad = SB.sync.urlProblem(P.url());
      if (bad) throw new Error(bad);
      if (!P.token()) throw new Error(t('Bitte zuerst den Token eintragen.'));
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const to = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
      let res;
      try {
        res = await fetch(P.url(), {
          method: 'POST', credentials: 'omit', signal: ctl ? ctl.signal : undefined,
          headers: {
            'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer ' + P.token(),
            'X-Schiessbuch-Format': SB.sync.FORMAT + '/' + SB.sync.VERSION, 'X-Schiessbuch-Device': SB.state.settings.sync.deviceId,
          },
          body: JSON.stringify(env),
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error(t('Zeitüberschreitung – keine Antwort der Gegenstelle.'));
        throw new Error(navigator.onLine === false ? t('Keine Internetverbindung.') : t('Verbindung fehlgeschlagen (Adresse, Netzwerk oder CORS-Freigabe der Gegenstelle prüfen).'));
      } finally { if (to) clearTimeout(to); }
      if (res.ok) return res;
      if (res.status === 401) throw new Error(t('Token fehlt oder ist ungültig. Bitte den Token in Clubshot prüfen.'));
      if (res.status === 403) throw new Error(t('Die Funktion „Schießbuch PRO Sync“ ist für diesen Verein bei Clubshot nicht freigeschaltet.'));
      if (res.status === 422) throw new Error(t('Clubshot hat die Daten nicht akzeptiert (ungültiges Format).'));
      throw new Error('HTTP ' + res.status + (res.statusText ? ' ' + res.statusText : ''));
    },
    ping: () => P.post(P.envelope([], 'ping')),
    // Sendet alle offenen Einträge in Paketen zu 10. Nach einem Fehler bleiben die übrigen offen.
    async flush() {
      if (P.busy) return { sent: 0, failed: 0, busy: true };
      if (!P.configured()) return { sent: 0, failed: 0, nocfg: true };
      const list = P.pending();
      if (!list.length) return { sent: 0, failed: 0 };
      if (navigator.onLine === false) return { sent: 0, failed: list.length, offline: true };
      P.busy = true;
      let n = 0, error = null;
      try {
        for (let i = 0; i < list.length; i += 10) {
          const chunk = list.slice(i, i + 10);
          await P.post(P.envelope(chunk, 'entries'));
          const m = P.marks();
          chunk.forEach((e) => { m[e.id] = e.hash; });
          n += chunk.length;
          SB.state.meta.clubshotProLast = SB.nowIso();
          SB.persist();
        }
      } catch (e) { error = e; }
      P.busy = false;
      return { sent: n, failed: list.length - n, error: error && error.message };
    },
  });
})();
