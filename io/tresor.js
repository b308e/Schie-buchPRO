/* Tresor: verschlüsselt die persönlichsten Angaben (Name, Adresse, Mitgliedsnummern, WBK-Nummern, Seriennummern,
   Sachkundenachweis, Zugangsdaten) mit einem eigenen Passwort. AES-256-GCM, Schlüssel aus PBKDF2-SHA256 (600 000 Runden).
   Der Schlüssel liegt nur im Arbeitsspeicher. Ergebnisse, Einträge, Waffen und ihre Zuordnung bleiben unverschlüsselt.
   Offen (entsperrt) hält die App die Werte im Arbeitsspeicher, gespeichert wird nur der verschlüsselte Behälter (state.tresor). */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t, h = SB.h, ui = SB.ui;
  const ITER = 600000, MIN_LEN = 10, AAD = 'schiessbuch-tresor-v1', MAGIC = 'SBT1';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const str = (v) => (typeof v === 'string' ? v : '');
  const SNAP_ORDER = ['name', 'hersteller', 'kaliber', 'serial', 'art'];
  // Bereiche, die ohne Tresor-Passwort nicht erreichbar sind
  const ROUTEN = new Set(['profil', 'sync', 'clubshot', 'nachweise']);

  let key = null;     // CryptoKey, nur im Arbeitsspeicher
  let letzt = null;   // zuletzt verschlüsselter Klartext (JSON-Text)
  let snap = {};      // Seriennummern in den Prüfsummen gesperrter Einträge: { eintragsId: seriennummer }
  let busy = null, nochmal = false;

  const blob = () => SB.state.tresor;
  const aktiv = () => !!(blob() && blob().ct);
  const offen = () => !!key;

  // ---------- Welche Felder gehören in den Tresor ----------
  function sammeln(S) {
    const P = S.profile || {}, o = { p: {}, m: [], wbk: {}, ser: {}, snap: Object.assign({}, snap), tok: {}, sk: '' };
    ['name', 'vorname', 'strasse', 'plz', 'ort'].forEach((k) => { if (P[k]) o.p[k] = P[k]; });
    (P.mitgliedschaften || []).forEach((m, i) => { if (m && m.nr) o.m.push([i, m.verband || '', m.nr]); });
    (P.wbks || []).forEach((k) => { if (k && k.id && (k.nr || k.behoerde)) o.wbk[k.id] = [k.nr || '', k.behoerde || '']; });
    (S.waffen || []).forEach((w) => { if (w && w.serial) o.ser[w.id] = w.serial; });
    const sy = (S.settings && S.settings.sync) || {}, cs = (S.settings && S.settings.clubshot) || {};
    if (sy.token) o.tok.s = sy.token;
    if (cs.token) o.tok.c = cs.token;
    if (cs.user) o.tok.u = cs.user;
    if (P.sachkunde && P.sachkunde.name) o.sk = P.sachkunde.name;
    return o;
  }
  function leeren(S) {
    const P = S.profile || {};
    ['name', 'vorname', 'strasse', 'plz', 'ort'].forEach((k) => { if (k in P) P[k] = ''; });
    (P.mitgliedschaften || []).forEach((m) => { if (m) m.nr = ''; });
    (P.wbks || []).forEach((k) => { if (k) { k.nr = ''; k.behoerde = ''; } });
    (S.waffen || []).forEach((w) => { if (w) w.serial = ''; });
    if (S.settings && S.settings.sync) S.settings.sync.token = '';
    if (S.settings && S.settings.clubshot) { S.settings.clubshot.token = ''; S.settings.clubshot.user = ''; }
    if (P.sachkunde) P.sachkunde.name = '';
  }
  // nurLeere: nur dort eintragen, wo das Feld leer ist (Reste einer unterbrochenen Speicherung bleiben erhalten)
  function anwenden(S, o, nurLeere) {
    const P = S.profile, setze = (obj, k, v) => { if (!nurLeere || !obj[k]) obj[k] = str(v); };
    if (o.p && typeof o.p === 'object') ['name', 'vorname', 'strasse', 'plz', 'ort'].forEach((k) => { if (o.p[k]) setze(P, k, o.p[k]); });
    (Array.isArray(o.m) ? o.m : []).forEach((x) => {
      const m = P.mitgliedschaften && P.mitgliedschaften[x[0]];
      if (m && str(m.verband) === str(x[1])) setze(m, 'nr', x[2]);
    });
    (P.wbks || []).forEach((k) => { const v = o.wbk && o.wbk[k.id]; if (Array.isArray(v)) { setze(k, 'nr', v[0]); setze(k, 'behoerde', v[1]); } });
    (S.waffen || []).forEach((w) => { if (o.ser && o.ser[w.id]) setze(w, 'serial', o.ser[w.id]); });
    if (o.tok && typeof o.tok === 'object') {
      if (o.tok.s && S.settings.sync) setze(S.settings.sync, 'token', o.tok.s);
      if (o.tok.c && S.settings.clubshot) setze(S.settings.clubshot, 'token', o.tok.c);
      if (o.tok.u && S.settings.clubshot) setze(S.settings.clubshot, 'user', o.tok.u);
    }
    if (P.sachkunde && o.sk) setze(P.sachkunde, 'name', o.sk);
  }

  // ---------- Krypto ----------
  async function ableiten(pw, salt, iter) {
    const km = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function verschl(k, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(AAD) }, k, bytes));
    return { iv, ct };
  }
  const entschl = async (k, iv, ct) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(AAD) }, k, ct));

  // Speichert den Klartext verschlüsselt im Zustand (läuft im Hintergrund, falls Werte geändert wurden)
  function planen() {
    if (busy) { nochmal = true; return; }
    busy = (async () => {
      try {
        do {
          nochmal = false;
          if (!key || !aktiv()) break;
          const pj = JSON.stringify(sammeln(SB.state));
          const r = await verschl(key, enc.encode(pj));
          if (!key || !aktiv()) break;
          SB.state.tresor = Object.assign({}, SB.state.tresor, { iv: b64(r.iv), ct: b64(r.ct) });
          letzt = pj;
        } while (nochmal);
      } catch (e) { /* bleibt im Klartext liegen, bis der nächste Versuch klappt */ }
      busy = null;
      SB.persist();
    })();
  }

  // Text für den Gerätespeicher: offen und unverändert → ohne Klartext der Tresor-Felder
  function serialisieren() {
    const S = SB.state;
    if (!aktiv() || !key) return JSON.stringify(S);
    const o = sammeln(S), pj = JSON.stringify(o);
    if (pj !== letzt) { planen(); return JSON.stringify(S); }
    leeren(S);
    try { return JSON.stringify(S); } finally { anwenden(S, o); }
  }

  // ---------- Passwortstärke ----------
  function staerke(pw) {
    pw = String(pw || '');
    let pool = 0;
    if (/[a-zäöüß]/.test(pw)) pool += 26;
    if (/[A-ZÄÖÜ]/.test(pw)) pool += 26;
    if (/[0-9]/.test(pw)) pool += 10;
    if (/[^a-zA-Z0-9äöüÄÖÜß]/.test(pw)) pool += 30;
    const uniq = new Set(pw.split('')).size;
    const bits = pool ? Math.min(pw.length, uniq * 2) * Math.log2(pool) : 0;
    const stufe = pw.length < MIN_LEN ? 0 : bits < 45 ? 1 : bits < 65 ? 2 : bits < 85 ? 3 : 4;
    return { bits, stufe, ok: pw.length >= MIN_LEN && bits >= 40 };
  }
  const STUFEN = () => [t('zu kurz'), t('schwach'), t('mittel'), t('gut'), t('stark')];

  // ---------- Dateien (Sachkundenachweis) ----------
  async function dateiVerschl(b) {
    const r = await verschl(key, new Uint8Array(await b.arrayBuffer()));
    return new Blob([MAGIC, r.iv, r.ct], { type: 'application/octet-stream' });
  }
  async function istVerschl(b) { return !!b && b.size > 16 && (await b.slice(0, 4).text()) === MAGIC; }
  async function dateiEntschl(b, typ) {
    const buf = new Uint8Array(await b.arrayBuffer());
    return new Blob([await entschl(key, buf.slice(4, 16), buf.slice(16))], { type: typ || 'application/octet-stream' });
  }

  const T = (SB.tresor = {
    aktiv, offen,
    zu: () => aktiv() && !key,
    verlangt: (route) => aktiv() && !key && ROUTEN.has(route),
    serialisieren, staerke, MIN_LEN, ITER,
    // Sicherungskopie ohne Tresor-Klartext (für JSON-Backup und Sync); der Behälter selbst bleibt enthalten
    bereinigtKopie(S) { if (aktiv()) leeren(S); return S; },
    // Nach dem Austausch des gesamten Zustands (Backup einspielen): Schlüssel verwerfen
    neuLaden() { key = null; letzt = null; snap = {}; },
    snapSerial: (id) => (key && Object.prototype.hasOwnProperty.call(snap, id) ? snap[id] : undefined),
    snapMerken(id, v) { if (key && snap[id] !== v) { snap[id] = v; SB.save(); } },
    snapAlsObjekt: (id) => ({ vorhanden: key ? Object.prototype.hasOwnProperty.call(snap, id) : false, wert: snap[id] }),
    snapOrder: SNAP_ORDER,
    dateiVerschl, dateiEntschl, istVerschl,

    async einrichten(pw) {
      const S = SB.state;
      if (!staerke(pw).ok) throw new Error('schwach');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await ableiten(pw, salt, ITER);
      // Seriennummern aus den Prüfsummen gesperrter Einträge in den Tresor verlegen (Prüfsumme bleibt gültig)
      const neuSnap = {};
      (S.eintraege || []).forEach((e) => {
        const ws = e.waffeSnap;
        if (!ws || !('serial' in ws)) return;
        if (e.locked && e.hash) { neuSnap[e.id] = str(ws.serial); e.snapSerial = 'tresor'; }
        delete ws.serial;
      });
      snap = neuSnap;
      key = k;
      const pj = JSON.stringify(sammeln(S));
      const r = await verschl(k, enc.encode(pj));
      S.tresor = { v: 1, salt: b64(salt), iter: ITER, iv: b64(r.iv), ct: b64(r.ct) };
      letzt = pj;
      // vorhandenen Sachkundenachweis verschlüsseln
      try {
        const raw = await SB.docs.getRaw('sachkunde');
        if (raw && !(await istVerschl(raw))) await SB.docs.putRaw('sachkunde', await dateiVerschl(raw));
      } catch (e) { /* Nachweis bleibt dann unverändert */ }
      SB.persist();
    },

    async oeffnen(pw) {
      const b = blob();
      if (!b || !b.ct) return false;
      let o, k;
      try {
        k = await ableiten(pw, unb64(b.salt), b.iter);
        o = JSON.parse(dec.decode(await entschl(k, unb64(b.iv), unb64(b.ct))));
      } catch (e) { return false; }
      key = k;
      snap = {};
      if (o.snap && typeof o.snap === 'object') Object.keys(o.snap).forEach((id) => { if (typeof o.snap[id] === 'string') snap[id] = o.snap[id]; });
      letzt = JSON.stringify(o);
      anwenden(SB.state, o, true); // Reste einer unterbrochenen Speicherung haben Vorrang
      SB.persist();
      return true;
    },

    schliessen(versuch) {
      if (!key) return;
      SB.persist();       // Vorher sichern (verschlüsselt)
      const S = SB.state;
      if (letzt !== JSON.stringify(sammeln(S))) {
        // Noch nicht verschlüsselt gesichert: erst fertig verschlüsseln, dann schließen (nie Daten verlieren)
        if ((versuch || 0) < 3) { planen(); (busy || Promise.resolve()).then(() => T.schliessen((versuch || 0) + 1)); }
        return;
      }
      leeren(S);
      key = null; snap = {};
      if (ui && ui.refresh && SB.booted) ui.refresh();
    },

    async aendern(neu) {
      if (!key || !staerke(neu).ok) throw new Error('schwach');
      const S = SB.state;
      let datei = null;
      try { datei = await SB.docs.get('sachkunde'); } catch (e) {}
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await ableiten(neu, salt, ITER);
      const pj = JSON.stringify(sammeln(S));
      const r = await verschl(k, enc.encode(pj));
      key = k;
      S.tresor = { v: 1, salt: b64(salt), iter: ITER, iv: b64(r.iv), ct: b64(r.ct) };
      letzt = pj;
      if (datei) await SB.docs.put('sachkunde', datei);
      SB.persist();
    },

    // Tresor auflösen (nur offen): alles wieder im Klartext speichern
    async aufloesen() {
      if (!key) throw new Error('zu');
      const S = SB.state;
      let datei = null;
      try { datei = await SB.docs.get('sachkunde'); } catch (e) {}
      (S.eintraege || []).forEach((e) => {
        if (e.snapSerial !== 'tresor' || !e.waffeSnap) return;
        const alt = e.waffeSnap, n = {};
        SNAP_ORDER.forEach((k) => { if (k === 'serial') n.serial = str(snap[e.id]); else if (k in alt) n[k] = alt[k]; });
        e.waffeSnap = n; delete e.snapSerial;
      });
      S.tresor = null; key = null; letzt = null; snap = {};
      if (datei) await SB.docs.putRaw('sachkunde', datei);
      SB.persist();
    },

    // Passwort vergessen: Behälter, Nachweis-Datei und die darin geschützten Angaben entfernen; alles andere bleibt
    async zuruecksetzen() {
      const S = SB.state;
      S.tresor = null; key = null; letzt = null; snap = {};
      leeren(S);
      if (S.profile.sachkunde) { S.profile.sachkunde = null; try { await SB.docs.del('sachkunde'); } catch (e) {} }
      SB.persist();
    },
  });

  // Entsperr-Formular: onOk wird nach erfolgreichem Öffnen aufgerufen
  T.formular = function (onOk, opt) {
    opt = opt || {};
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: t('Tresor-Passwort'), 'aria-label': t('Tresor-Passwort') });
    const msg = h('div', { class: 'sperre-text' });
    let arbeit = false;
    const los = async () => {
      if (arbeit || !pw.value) return;
      arbeit = true; msg.className = 'sperre-text'; msg.textContent = t('Wird geprüft …');
      const ok = await T.oeffnen(pw.value);
      arbeit = false;
      if (!ok) { msg.className = 'sperre-text fehl'; msg.textContent = t('Falsches Passwort.'); pw.select(); return; }
      pw.value = '';
      onOk();
    };
    pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') los(); });
    return h('div', { class: 'tresor-form' },
      h('div', { class: 'sperre-kopf' }, SB.icon('schloss'), h('div', null, h('b', null, t('Tresor geschlossen')), h('div', { class: 'muted' }, opt.hinweis || t('Name, Adresse, WBK-Nummern, Seriennummern und Nachweis sind verschlüsselt.')))),
      h('div', { class: 'f' }, pw),
      msg,
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn', type: 'button', onclick: los }, t('Tresor öffnen')),
        h('button', { class: 'btn sek klein', type: 'button', onclick: () => T.vergessen() }, t('Passwort vergessen'))));
  };
  T.zeige = (main) => { main.append(T.formular(() => ui.refresh())); };
  T.fragen = function () {
    return new Promise((resolve) => {
      if (!aktiv() || key) { resolve(true); return; }
      const main = h('div');
      let fertig = false;
      const sh = ui.sheet({ title: t('Tresor öffnen'), klein: true, body: main, onClose: () => { if (!fertig) resolve(false); } });
      main.append(T.formular(() => { fertig = true; sh.close(true); resolve(true); }));
    });
  };
  T.vergessen = async function () {
    const ja = await ui.confirm(t('Ohne das Passwort lässt sich der Tresor nicht öffnen. Zurücksetzen entfernt Name, Adresse, Mitgliedsnummern, WBK-Nummern, Seriennummern, den Sachkundenachweis und die gespeicherten Zugangsdaten. Einträge, Waffen und Ergebnisse bleiben. Du trägst die Angaben danach neu ein. Jetzt zurücksetzen?'), { danger: true, ok: t('Zurücksetzen') });
    if (!ja) return;
    await T.zuruecksetzen();
    ui.toast(t('Tresor zurückgesetzt. Bitte die Angaben neu eintragen.'));
    ui.refresh();
  };

  // ---------- Ansicht: Menü › Tresor ----------
  function passwortFelder(onOk, knopf) {
    const a = h('input', { type: 'password', autocomplete: 'new-password', placeholder: t('Neues Passwort'), 'aria-label': t('Neues Passwort') });
    const b = h('input', { type: 'password', autocomplete: 'new-password', placeholder: t('Passwort wiederholen'), 'aria-label': t('Passwort wiederholen') });
    const balken = h('div', { class: 'staerke' }, h('i'));
    const txt = h('div', { class: 'hilfe' });
    const msg = h('div', { class: 'sperre-text' });
    const zeichne = () => {
      const s = staerke(a.value);
      balken.firstChild.style.width = (a.value ? (s.stufe + 1) * 20 : 0) + '%';
      balken.firstChild.dataset.s = String(s.stufe);
      txt.textContent = a.value ? t('Stärke: {s}', { s: STUFEN()[s.stufe] }) : t('Mindestens {n} Zeichen. Am besten ein Satz oder vier bis fünf zufällige Wörter.', { n: MIN_LEN });
    };
    a.addEventListener('input', zeichne); zeichne();
    let arbeit = false;
    const los = async () => {
      if (arbeit) return;
      const s = staerke(a.value);
      if (!s.ok) { msg.className = 'sperre-text fehl'; msg.textContent = a.value.length < MIN_LEN ? t('Das Passwort ist zu kurz (mindestens {n} Zeichen).', { n: MIN_LEN }) : t('Das Passwort ist zu schwach. Nimm einen längeren Satz.'); return; }
      if (a.value !== b.value) { msg.className = 'sperre-text fehl'; msg.textContent = t('Die Passwörter sind nicht gleich.'); return; }
      arbeit = true; msg.className = 'sperre-text'; msg.textContent = t('Wird verschlüsselt …');
      try { await onOk(a.value); } catch (e) { msg.className = 'sperre-text fehl'; msg.textContent = t('Das hat nicht geklappt.'); }
      arbeit = false;
    };
    return h('div', null, h('div', { class: 'f' }, a), balken, txt, h('div', { class: 'f' }, b), msg,
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn', type: 'button', onclick: los }, knopf)));
  }

  SB.views.tresor = function (main) {
    if (!aktiv()) {
      main.append(
        h('p', null, t('Der Tresor verschlüsselt die persönlichsten Angaben mit einem eigenen Passwort. Das Erfassen von Schüssen bleibt ohne Passwort möglich.')),
        h('h3', null, t('Im Tresor')),
        h('ul', null, ...[t('Name, Vorname, Adresse'), t('Mitgliedsnummern'), t('WBK-Nummern und Behörden'), t('Seriennummern der Waffen'), t('Sachkundenachweis (Datei)'), t('Zugangsdaten für Vereinssoftware und Clubshot')].map((x) => h('li', null, x))),
        h('h3', null, t('Nicht im Tresor')),
        h('p', { class: 'muted' }, t('Ergebnisse, Einträge, Waffen und ihre Zuordnung, Disziplinen und Statistik.')),
        h('div', { class: 'hinweis' }, t('Wer das Passwort vergisst, kann den Tresor nur zurücksetzen. Dann sind diese Angaben weg und du trägst sie neu ein. Einträge und Ergebnisse bleiben erhalten. Das Backup mit Passwort sichert alles.')),
        passwortFelder(async (pw) => { await T.einrichten(pw); ui.toast(t('Tresor eingerichtet.')); ui.refresh(); }, t('Tresor einrichten')));
      return;
    }
    if (!key) { main.append(T.formular(() => ui.refresh())); return; }
    main.append(
      h('div', { class: 'hinweis' }, SB.icon('schloss'), ' ', t('Der Tresor ist geöffnet. Er schließt sich mit der App-Sperre oder auf Knopfdruck.')),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn', type: 'button', onclick: () => { T.schliessen(); } }, SB.icon('schloss'), t('Tresor jetzt schließen'))),
      h('h3', null, t('Passwort ändern')),
      passwortFelder(async (pw) => { await T.aendern(pw); ui.toast(t('Passwort geändert.')); ui.refresh(); }, t('Passwort ändern')),
      h('h3', null, t('Tresor auflösen')),
      h('div', { class: 'hilfe' }, t('Die Angaben werden danach wieder unverschlüsselt gespeichert.')),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr', type: 'button', onclick: async () => {
        if (!(await ui.confirm(t('Den Tresor auflösen? Name, Adresse, WBK- und Seriennummern und der Nachweis liegen danach wieder unverschlüsselt im Gerätespeicher.'), { danger: true, ok: t('Auflösen') }))) return;
        await T.aufloesen(); ui.toast(t('Tresor aufgelöst.')); ui.refresh();
      } }, t('Tresor auflösen'))));
  };
})();
