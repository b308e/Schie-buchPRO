/* Datenhaltung (localStorage), Disziplinen, Berechnungen */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  // Die Testversion (Einzeldatei mit Beispieldaten) speichert getrennt, damit sie echte Daten nie berührt
  const KEY = window.SB_TEST ? 'schiessbuch.test' : 'schiessbuch.v1';

  SB.defaults = function () {
    return {
      v: 1,
      tresor: null,
      settings: {
        lang: 'de',
        theme: 'auto',
        defaultOrt: '',
        staetten: [],
        staettenDetails: false,
        heimHinweisAus: false,
        erfassung: 'serien',
        serienLaenge: {},
        backupSachkunde: false,
        statDisz: '',
        trend: 'termin',
        trendTeil: 'gesamt',
        teile: null,
        quartal: 'kalender',
        backupTage: 30,
        plusUeberall: false,
        wetter: { an: false, stellen: 5, inBackup: true, inSync: false },
        sperre: { an: false, minuten: 2, salt: '', iter: 0, hash: '', bio: '', fehl: 0, bis: 0 },
        updPruefen: true,
        cloud: { provider: 'google', google: { clientId: '' }, onedrive: { clientId: '', tenant: 'common' }, keep: 0, last: null },
        clubshot: { url: '', user: '', alle: false, wMap: {}, token: '', proUrl: 'https://svb-dev.myclubshot.de/api/v1/shooting/sync/schiessbuch-pro' },
        sync: { fotos: false, signaturen: true, deviceId: SB.uid() },
      },
      profile: {
        name: '', vorname: '', strasse: '', plz: '', ort: '', wbkNr: '', wbks: [], sachkunde: null,
        mitgliedschaften: [{ verband: 'WSV', nr: '' }, { verband: 'BDS', nr: '' }],
        verein: {
          name: '', strasse: '', plz: '', ort: '',
          verbaende: [{ verband: 'WSV', nr: '' }, { verband: 'BDS', nr: '' }],
        },
      },
      waffen: [],
      eintraege: [],
      disz: { custom: [], over: {}, fav: [], recent: [], imp: {}, impMeta: {} },
      meta: { lastBackup: null, lastSync: null, created: SB.nowIso() },
    };
  };

  function merge(def, data) {
    if (Array.isArray(def)) return Array.isArray(data) ? data : def;
    if (def && typeof def === 'object') {
      const out = {};
      const src = data && typeof data === 'object' ? data : {};
      for (const k in def) out[k] = merge(def[k], src[k]);
      for (const k in src) if (!(k in def)) out[k] = src[k];
      return out;
    }
    return data === undefined || data === null ? def : data;
  }

  SB.merge = merge;

  // Prüft Daten aus fremden Quellen (Backup, Teilen, Cloud) und den gespeicherten Zustand:
  // nur Einträge und Waffen mit Kennung, Bild-Daten nur als echte Bilder, Wetterblock mit Zahlen statt Text,
  // keine Schlüssel wie __proto__. Gültige Daten bleiben unverändert (wichtig für die Prüfsummen gesperrter Einträge).
  const NUM_W = ['lat', 'lon', 'genau', 'hoehe', 'gpsHoehe', 'temp', 'feuchte', 'druckMsl', 'druck', 'wind', 'richtung', 'boe', 'dichte', 'dichtehoehe'];
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const strip = (o, tief) => {
    if (!o || typeof o !== 'object' || tief > 12) return;
    if (Array.isArray(o)) { o.forEach((x) => strip(x, tief + 1)); return; }
    ['__proto__', 'constructor', 'prototype'].forEach((k) => { if (Object.prototype.hasOwnProperty.call(o, k)) delete o[k]; });
    Object.keys(o).forEach((k) => strip(o[k], tief + 1));
  };
  const wetterOk = (w) => {
    if (!obj(w)) return null;
    NUM_W.forEach((k) => { if (k in w && !(w[k] === null || (typeof w[k] === 'number' && isFinite(w[k])))) w[k] = null; });
    if ('stellen' in w && ![2, 3, 4, 5].includes(w.stellen)) w.stellen = 5;
    ['zeit', 'hoeheQuelle', 'ueber'].forEach((k) => { if (k in w && typeof w[k] !== 'string') w[k] = ''; });
    if ('quellen' in w) {
      const q = Array.isArray(w.quellen) ? w.quellen.filter(obj) : [];
      q.forEach((x) => { ['id', 'name', 'fehler', 'zeit'].forEach((k) => { if (k in x) x[k] = typeof x[k] === 'string' ? x[k].slice(0, 200) : ''; }); x.ok = x.ok === true; });
      w.quellen = q;
    }
    if ('abw' in w && !obj(w.abw)) w.abw = {};
    if ('man' in w) { if (!obj(w.man)) w.man = {}; Object.keys(w.man).forEach((k) => { w.man[k] = w.man[k] === true; }); }
    return w;
  };
  SB.bereinigen = function (d) {
    if (!obj(d)) return d;
    strip(d, 0);
    if (Array.isArray(d.eintraege)) {
      d.eintraege = d.eintraege.filter((e) => obj(e) && typeof e.id === 'string' && e.id);
      d.eintraege.forEach((e) => {
        if ('signatur' in e && !SB.bildOk(e.signatur)) e.signatur = '';
        if ('fotos' in e) e.fotos = Array.isArray(e.fotos) ? e.fotos.filter(SB.bildOk) : [];
        if ('wetter' in e) { const w = wetterOk(e.wetter); if (w) e.wetter = w; else delete e.wetter; }
      });
    }
    if (Array.isArray(d.waffen)) d.waffen = d.waffen.filter((w) => obj(w) && typeof w.id === 'string' && w.id);
    if (obj(d.settings) && Array.isArray(d.settings.staetten)) {
      const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
      const zl = (arr, ks) => (Array.isArray(arr) ? arr.filter(obj).slice(0, 50).map((z) => { const o = {}; ks.forEach((k) => { o[k] = str(z[k], 120); }); return o; }) : []);
      d.settings.staetten = d.settings.staetten.filter(obj).slice(0, 200).map((x) => {
        const o = { kuerzel: str(x.kuerzel, 12), name: str(x.name, 120) };
        if (x.fav === true) o.fav = true;
        if (Number.isFinite(x.lat) && Number.isFinite(x.lon) && Math.abs(x.lat) <= 90 && Math.abs(x.lon) <= 180) { o.lat = x.lat; o.lon = x.lon; if (Number.isFinite(x.genau)) o.genau = x.genau; }
        o.gebuehren = zl(x.gebuehren, ['text', 'betrag']); o.bahnen = zl(x.bahnen, ['dist', 'anzahl', 'art']);
        o.zeiten = {}; ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'].forEach((k) => { if (obj(x.zeiten)) o.zeiten[k] = str(x.zeiten[k], 80); });
        o.zeitenNotiz = str(x.zeitenNotiz, 200); o.notiz = str(x.notiz, 1000);
        return o;
      });
    }
    if ('tresor' in d) {
      const b = d.tresor, ok = obj(b) && ['salt', 'iv', 'ct'].every((k) => typeof b[k] === 'string' && b[k].length < 40e6 && /^[A-Za-z0-9+/=]*$/.test(b[k])) && Number.isInteger(b.iter) && b.iter >= 100000 && b.iter <= 5000000;
      d.tresor = ok ? { v: 1, salt: b.salt, iter: b.iter, iv: b.iv, ct: b.ct } : null;
    }
    return d;
  };

  SB.load = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { SB.storageBlocked = true; }
    if (!raw) return SB.defaults();
    try {
      return SB.bereinigen(merge(SB.defaults(), JSON.parse(raw)));
    } catch (e) {
      try { localStorage.setItem(KEY + '.defekt', raw); } catch (e2) {}
      SB.loadError = true;
      return SB.defaults();
    }
  };

  SB.state = SB.load();
  // WBK-Liste nach dem Laden ergänzen (ältere Daten); läuft nach Definition von SB.wbk weiter unten
  SB._wbkStart = true;
  SB.lang = SB.state.settings.lang === 'en' ? 'en' : 'de';

  SB.persist = function () {
    try {
      localStorage.setItem(KEY, SB.tresor && SB.tresor.aktiv() ? SB.tresor.serialisieren() : JSON.stringify(SB.state));
      SB.saveFailed = false;
      return true;
    } catch (e) {
      SB.saveFailed = true;
      if (SB.onStorageError) SB.onStorageError(e);
      return false;
    }
  };
  SB.save = SB.debounce(SB.persist, 150);
  window.addEventListener('pagehide', () => SB.persist());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') SB.persist(); });

  SB.storageInfo = function () {
    let used = 0;
    try { used = (localStorage.getItem(KEY) || '').length * 2; } catch (e) {}
    return { used, limit: 5 * 1024 * 1024 };
  };

  // ---------- Waffen ----------
  SB.waffen = {
    list: (withArchived) => SB.state.waffen.filter((w) => withArchived || !w.archiviert),
    get: (id) => SB.state.waffen.find((w) => w.id === id) || null,
    blank: () => ({ id: SB.uid(), name: '', favDisz: '', hersteller: '', kaliber: '', serial: '', art: 'KW', erlaubnis: 'wbk', visierung: 'offen', visierungen: ['offen'], montiert: '', kompensator: '', griff: '', haltepunkt: 'fleck', gewicht: null, abzug: null, lauf: null, visierLaenge: null, laengeEinheit: 'mm', bauart: '', magazin: null, vergrMin: null, vergrMax: null, magnifier: null, zubehoer: [], wbkNr: '', notiz: '', ueberkontingent: false, startZaehler: 0, archiviert: false }),
    label: (w) => (w ? (w.name || '?') + (w.kaliber ? ' · ' + w.kaliber : '') : '—'),
    upsert(w) {
      const i = SB.state.waffen.findIndex((x) => x.id === w.id);
      if (i >= 0) SB.state.waffen[i] = w; else SB.state.waffen.push(w);
      SB.wbk.abgleich();
      SB.save();
    },
    // Visierungen einer Waffe (Mehrfachauswahl; ältere Daten haben nur das Einzelfeld "visierung")
    sights: (w) => (w && Array.isArray(w.visierungen) && w.visierungen.length ? w.visierungen : w && w.visierung ? [w.visierung] : []),
    // Optik (Zielfernrohr, Rotpunkt) und offene Visierung (Kimme/Korn, Diopter ohne Linse) getrennt betrachten
    optics: (w) => SB.waffen.sights(w).filter((x) => x === 'optik' || x === 'rotpunkt'),
    opens: (w) => SB.waffen.sights(w).filter((x) => x !== 'optik' && x !== 'rotpunkt'),
    // Zubehör (Langwaffen): [{ typ, gewicht, montiert }]; „montiert“ = am Wettkampftag an der Waffe
    zubArten: () => [['zweibein', t('Zweibein')], ['schaftsporn', t('Schaftsporn (Monopod)')], ['riemen', t('Gewehrriemen')], ['handstuetze', t('Handstütze')], ['koppler', t('Magazinkoppler')], ['anschlagschaft', t('Anschlagschaft (Pistole)')], ['flimmer', t('Flimmerband / Flimmerröhre')], ['sonst', t('Sonstiges Anbauteil')]],
    zub: (w) => (w && Array.isArray(w.zubehoer) ? w.zubehoer.filter((z) => z && z.typ) : []),
    zubHat: (w, typ) => SB.waffen.zub(w).some((z) => z.typ === typ && z.montiert !== false),
    // Gewicht der montierten Anbauteile; der Gewehrriemen wird nicht mitgewogen (L 14.03, A 8.01)
    zubGewicht: (w) => SB.waffen.zub(w).reduce((a, z) => a + (z.montiert !== false && z.typ !== 'riemen' && +z.gewicht > 0 ? +z.gewicht : 0), 0),
    // Bauart (Steel Challenge u. a.): Pistole mit montiertem Anschlagschaft gilt als eigene Bauart „pistole-as“ (Langwaffe)
    bauartArten: (art) => {
      const a = { pistole: ['pistole', t('Pistole (halbautomatisch)')], revolver: ['revolver', t('Revolver (Double Action)')], 'revolver-sa': ['revolver-sa', t('Revolver (nur Single Action)')],
        selbstlader: ['selbstlader', t('Selbstlader (Büchse/Flinte)')], repetierer: ['repetierer', t('Repetierer (Kammer, Unterhebel, Vorderschaft)')], einzellader: ['einzellader', t('Einzellader / Kipplauf')], sonst: ['sonst', t('Sonstige')] };
      const keys = art === 'KW' ? ['pistole', 'revolver', 'revolver-sa', 'einzellader', 'sonst'] : art === 'LW' ? ['selbstlader', 'repetierer', 'einzellader', 'sonst'] : Object.keys(a);
      return [['', t('— nicht angegeben —')]].concat(keys.map((k) => a[k]));
    },
    bauartName: (b) => ({ pistole: t('halbautomatische Pistole'), revolver: t('Double-Action-Revolver'), 'revolver-sa': t('Revolver (nur Single Action)'), 'pistole-as': t('Pistole mit Anschlagschaft'), selbstlader: t('halbautomatische Büchse'), repetierer: t('Repetierbüchse'), einzellader: t('Einzellader'), sonst: t('sonstige Bauart') }[b] || b),
    bauartEff: (w) => { const b = w && w.bauart; if (!b) return ''; return b === 'pistole' && SB.waffen.zubHat(w, 'anschlagschaft') ? 'pistole-as' : b; },
    usedBy: (id) => SB.state.eintraege.filter((e) => e.waffeId === id).length,
    remove(id) { SB.state.waffen = SB.state.waffen.filter((w) => w.id !== id); SB.save(); },
  };

  // ---------- Waffenbesitzkarten (ab 0.17) ----------
  // Im Profil: Liste { id, art: 'gruen' | 'gelb' | 'rot' | '', nr, behoerde }. Die Waffe verweist über die Kennung der Karte (w.wbkId)
  // auf sie; die Nummer selbst liegt im Tresor. w.wbkNr gibt es nur noch beim Import und bei alten Daten.
  SB.wbk = {
    arten: () => [['gruen', t('Grün')], ['gelb', t('Gelb')], ['rot', t('Rot')]],
    artName: (a) => ({ gruen: t('Grüne WBK'), gelb: t('Gelbe WBK'), rot: t('Rote WBK') }[a] || t('WBK')),
    list: () => (Array.isArray(SB.state.profile.wbks) ? SB.state.profile.wbks : (SB.state.profile.wbks = [])),
    get: (nr) => (nr ? SB.wbk.list().find((k) => k.nr === String(nr).trim()) || null : null),
    ofWaffe: (w) => (w && w.erlaubnis !== 'frei' ? SB.wbk.list().find((k) => k.id && k.id === w.wbkId) || SB.wbk.get(w.wbkNr) : null),
    blank: () => ({ id: SB.uid(), art: '', nr: '', behoerde: '' }),
    label: (k) => (k ? (k.nr || '?') + (k.art ? ' · ' + SB.wbk.artName(k.art) : '') + (k.behoerde ? ' · ' + k.behoerde : '') : '—'),
    // Neue Nummer einer Karte: Waffen mit der alten Nummer ziehen mit
    umbenennen(k, nr) {
      nr = String(nr || '').trim();
      k.nr = nr;
      SB.save();
    },
    entfernen(k) {
      SB.state.profile.wbks = SB.wbk.list().filter((x) => x !== k);
      SB.state.waffen.forEach((w) => { if (w.wbkId === k.id) w.wbkId = ''; });
      SB.save();
    },
    nutzer: (k) => (k && k.id ? SB.state.waffen.filter((w) => w.wbkId === k.id).length : 0),
    // Übernahme alter Daten: WBK-Nummer aus dem Profil und aus den Waffen werden zu Karten (Art und Behörde leer). Rückgabe: Anzahl neuer Karten
    abgleich() {
      const P = SB.state.profile, L = SB.wbk.list();
      let n = 0;
      const add = (nr) => { nr = String(nr || '').trim(); if (nr && !L.some((k) => k.nr === nr)) { L.push(Object.assign(SB.wbk.blank(), { nr })); n++; } };
      add(P.wbkNr);
      if (P.wbkNr) P.wbkNr = ''; // Einzelfeld ist ab 0.17 durch die Liste ersetzt
      L.forEach((k) => { if (!k.id) k.id = SB.uid(); });
      SB.state.waffen.forEach((w) => {
        if (w.wbkNr) { w.wbkNr = String(w.wbkNr).trim(); add(w.wbkNr); const k = SB.wbk.get(w.wbkNr); if (k) { w.wbkId = k.id; w.wbkNr = ''; } }
        else if (w.wbkNr === '' && w.wbkId === undefined) w.wbkId = '';
      });
      return n;
    },
  };

  // ---------- Disziplinen ----------
  const dz = (SB.disc = {});
  // Basis = eingebauter Katalog, darüber importierte Listen (je Verband), darüber eigene Änderungen (over), dazu eigene Disziplinen
  dz.baseList = function () {
    const imp = SB.state.disz.imp || {};
    const cat = window.SB_CATALOG || [];
    const ids = new Set(cat.map((d) => d.id));
    const out = cat.map((d) => (imp[d.id] && !imp[d.id]._teil ? imp[d.id] : d));
    for (const id in imp) if (!ids.has(id)) out.push(imp[id]);
    return out;
  };
  dz.baseGet = (id) => dz.baseList().find((d) => d.id === id) || null;
  dz.list = function () {
    const over = SB.state.disz.over;
    const base = dz.baseList().map((d) => (over[d.id] ? Object.assign({}, d, over[d.id], { _over: true }) : d));
    return base.concat(SB.state.disz.custom);
  };
  dz.get = (id) => (id ? dz.list().find((d) => d.id === id) || null : null);
  dz.isFav = (id) => SB.state.disz.fav.indexOf(id) >= 0;
  dz.toggleFav = function (id) {
    const f = SB.state.disz.fav, i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.push(id);
    SB.save();
  };
  dz.touch = function (id) {
    const r = SB.state.disz.recent.filter((x) => x !== id);
    r.unshift(id);
    SB.state.disz.recent = r.slice(0, 8);
  };
  dz.blank = () => ({ id: 'c-' + SB.uid(), src: 'Eigene', nr: '', titel: '', waffe: '', art: 'KW', wbk: 'offen', einheit: 'ringe', schuss: null, phasen: [] });
  dz.label = (d) => (d ? (d.src === 'Eigene' ? '' : d.src + ' ') + d.nr + ' ' + d.titel : '—');
  dz.fullLabel = (d) => (d ? dz.label(d) + (d.waffe ? ' – ' + d.waffe : '') : '—');
  dz.saveCustom = function (d) {
    const c = SB.state.disz.custom, i = c.findIndex((x) => x.id === d.id);
    if (i >= 0) c[i] = d; else c.push(d);
    SB.save();
  };
  // Lauflängen-Vorgabe passend zur Waffe: bei gemischten Disziplinen gilt laufRevolver für Revolver
  dz.laufVorgabe = (d, w) => (d.laufRevolver && w && /^revolver/.test(w.bauart || '') ? d.laufRevolver : d.lauf) || null;
  dz.saveOverride = function (d) {
    const base = dz.baseGet(d.id) || {};
    const diff = {};
    ['nr', 'nr2', 'titel', 'waffe', 'art', 'wbk', 'einheit', 'schuss', 'halb', 'kinder', 'maxWert', 'phasen', 'abzug', 'maxGew', 'minImpuls', 'visier', 'lauf', 'laufRevolver', 'visierLaenge', 'visierLinie', 'komp', 'griff', 'erl', 'vergr', 'anschlag', 'schaft', 'riemen', 'zb', 'koppler', 'bauart', 'mag', 'note', 'info', 'wertungStd'].forEach((k) => {
      if (JSON.stringify(d[k]) !== JSON.stringify(base[k])) diff[k] = d[k];
    });
    if (Object.keys(diff).length) SB.state.disz.over[d.id] = diff; else delete SB.state.disz.over[d.id];
    SB.save();
  };
  dz.resetOverride = function (id) { delete SB.state.disz.over[id]; SB.save(); };
  dz.removeCustom = function (id) {
    SB.state.disz.custom = SB.state.disz.custom.filter((d) => d.id !== id);
    SB.state.disz.fav = SB.state.disz.fav.filter((x) => x !== id);
    SB.save();
  };
  dz.duplicate = function (d) {
    const c = Object.assign({}, SB.clone(d), { id: 'c-' + SB.uid(), src: 'Eigene', titel: d.titel + ' ' + t('(Kopie)'), kopieVon: d.id });
    delete c._over;
    delete c.wbkAbgeleitet;
    SB.state.disz.custom.push(c);
    SB.save();
    return c;
  };
  // Gewichtsgrenze, ab der eine Waffe in keiner Standarddisziplin der Gruppe mehr einsetzbar ist (niedrigstes Höchstgewicht der Standarddisziplinen;
  // Dienstsport, Anschlagschaft, Single Action und Revolver unter 4 Zoll bleiben unberücksichtigt)
  dz.fkGewicht = function (d) {
    const ws = dz.list().filter((x) => x.src === d.src && x.titel === d.titel && !x.fk && x.maxGew && !/Dienst|Anschlagschaft|Single Action|unter 4/.test(x.waffe || '')).map((x) => x.maxGew);
    return ws.length ? Math.min.apply(null, ws) : null;
  };
  // ---- Langwaffen (Sporthandbuch Langwaffen, L 14): Hinweise nur bei eingetragenen Werten, Hinweis statt Sperre ----
  const KIND = { offen: 'o', diopter: 'd', optik: 'z', rotpunkt: 'z' };
  const kindName = (k) => ({ o: t('offene Visierung'), d: t('Diopter'), z: t('Optik/Rotpunkt') }[k]);
  const sightName = (s) => ({ offen: t('offene Visierung'), diopter: t('Diopter'), optik: t('Optik'), rotpunkt: t('Rotpunkt') }[s]);
  const kindsText = (erl) => erl.split('').map(kindName).join(' ' + t('oder') + ' ');
  function lwVisier(d, w, out, sights, mont) {
    if (!sights.length) return;
    const bad = sights.filter((s) => d.erl.indexOf(KIND[s]) < 0);
    const good = sights.filter((s) => d.erl.indexOf(KIND[s]) >= 0);
    const a = kindsText(d.erl), b = bad.map(sightName).join(', ');
    if (!good.length) out.push({ k: 'visier', msg: t('In dieser Disziplin zulässig: {a}. An der Waffe ist nur {b} eingetragen.', { a, b }) });
    else if (bad.length && mont && bad.indexOf(mont) >= 0) out.push({ k: 'visier', msg: t('Als montiert ist {b} eingetragen. In dieser Disziplin zulässig: {a}.', { a, b: sightName(mont) }) });
    else if (bad.length && !mont) out.push({ k: 'visier', msg: t('Die Waffe hat auch {b}. In dieser Disziplin zulässig: {a}. Vor dem Wettkampf {b} abmontieren oder abdecken – es darf nur eine Visierung nutzbar sein.', { a, b }) });
    if (SB.waffen.optics(w).length > 1 && !mont) out.push({ k: 'visier', msg: t('Optik und Rotpunkt sind beide eingetragen. Zwei optische Visierungen gleichzeitig sind nicht zugelassen.') });
  }
  // Vergrößerung (L 14.07.4): Eine Optik mit höherem Einstellbereich ist erlaubt, wenn sie auf die Grenze eingestellt wird.
  // Gibt es eine untere Grenze (ZG SL 100), muss schon die kleinste Einstellung darüber liegen. Ein Vergrößerungsmodul wird multipliziert (L 14.07.3).
  function lwVergr(d, w, out, mont) {
    const v = d.vergr;
    if (!v) return;
    const optics = SB.waffen.optics(w);
    if (mont && mont !== 'optik' && mont !== 'rotpunkt') return;
    const opt = mont || (optics.length === 1 ? optics[0] : '');
    if (!opt) return;
    const mg = +w.magnifier > 0 ? +w.magnifier : 1;
    let vmin = +w.vergrMin > 0 ? +w.vergrMin : null, vmax = +w.vergrMax > 0 ? +w.vergrMax : null;
    if (opt === 'rotpunkt') { if (vmin == null) vmin = 1; if (vmax == null) vmax = vmin; }
    if (vmin == null && vmax == null) return;
    if (vmin != null && vmax == null) vmax = vmin;
    const f = (n) => SB.fmtNum(Math.round(n * 10) / 10, n % 1 ? 1 : 0);
    const lo = vmin != null ? vmin * mg : null, hi = vmax * mg;
    const mgTxt = mg !== 1 ? ' ' + t('Das Vergrößerungsmodul ({m}x) ist mitgerechnet, die Werte werden multipliziert (L 14.07.3).', { m: f(mg) }) : '';
    if (v.max) {
      if (lo != null && lo > v.max) out.push({ k: 'vergr', msg: t('Die kleinste Einstellung der Optik ({a}x) liegt über dem erlaubten Höchstwert von {b}x. Die Optik ist in dieser Disziplin nicht verwendbar.', { a: f(lo), b: f(v.max) }) + mgTxt });
      else if (hi > v.max) out.push({ k: 'vergr', info: true, msg: t('Die Optik reicht bis {a}x. Das ist zulässig, wenn sie in dieser Disziplin höchstens auf {b}x eingestellt wird und die Einstellung vom Hersteller eindeutig gekennzeichnet ist (L 14.07.4).', { a: f(hi), b: f(v.max) }) + mgTxt });
    }
    if (v.min) {
      if (lo != null && lo <= v.min) out.push({ k: 'vergr', msg: t('Die kleinste Einstellung der Optik ({a}x) ist nicht größer als {b}x. In dieser Disziplin muss die kleinste Vergrößerung über {b}x liegen. Optiken, die sich auf {b}x oder weniger stellen lassen, sind nicht zugelassen (L 14.07.4).', { a: f(lo), b: f(v.min) }) + mgTxt });
      else if (lo == null && hi <= v.min) out.push({ k: 'vergr', msg: t('Die stärkste Einstellung der Optik ({a}x) ist nicht größer als {b}x. In dieser Disziplin muss die kleinste Vergrößerung über {b}x liegen (L 14.07.4).', { a: f(hi), b: f(v.min) }) + mgTxt });
    }
  }
  // Zubehör: nur montierte Teile lösen einen Hinweis aus (abgenommene Teile sind in Ordnung)
  function lwZubehoer(d, w, out) {
    const has = (typ) => SB.waffen.zubHat(w, typ);
    if (d.zb === 0 && has('zweibein')) out.push({ k: 'zubehoer', msg: d.teil === 'SC' ? t('Das Zweibein ist als montiert eingetragen. In der Steel Challenge darf die Waffe durch Hilfsmittel weder gehalten noch gestützt werden (SC 4.03); es muss abgenommen werden.') : t('Das Zweibein ist als montiert eingetragen. Es ist nur bei „liegend aufgelegt“ erlaubt (L 14.08.7) und muss in dieser Disziplin abgenommen werden.') });
    if (d.anschlag === 'aufgelegt' && has('schaftsporn')) out.push({ k: 'zubehoer', msg: t('Der Schaftsporn am Hinterschaft ist bei „liegend aufgelegt“ nicht zugelassen (L 14.08.6).') });
    if (d.riemen === false && has('riemen')) out.push({ k: 'zubehoer', msg: t('Der Gewehrriemen ist in dieser Disziplin nicht erlaubt. Er ist nur in Disziplinen mit Riemen-Vermerk zugelassen (L 14.10.3).') });
    if (d.koppler === 0 && has('koppler')) out.push({ k: 'zubehoer', msg: t('Magazinkoppler (verbundene Magazine) sind in dieser Disziplin nicht erlaubt (L 14.10.6).') });
    if (d.koppler === 2 && has('koppler')) out.push({ k: 'zubehoer', msg: t('Magazinkoppler (verbundene Magazine) sind im Parcoursteil dieser Disziplin nicht erlaubt (L 14.10.6).') });
  }
  const magText = (m) => (m.min ? t('mind. {n}', { n: SB.fmtNum(m.min, 0) }) : '') + (m.min && m.max ? ', ' : '') + (m.max ? t('höchstens {n}', { n: SB.fmtNum(m.max, 0) }) : '');
  // Kaliber nach Anhang SC B (Steel Challenge). Die Liste ist nicht abschließend (der Range Master kann weitere Kaliber zulassen),
  // darum nur ein Hinweis bei Zentralfeuer; bei den Rimfire-Divisions ist .22 lr / 5,6 mm vorgeschrieben.
  const KAL_ZF = [
    /(^|[^\d.])9\s*(?:mm\s*)?(?:x\s*(?:19|21|23)(?!\d)|(?!\s*x\s*\d)(?!\d))/, // 9 mm Para/Luger, 9x19, 9x21, 9x23
    /(^|[^\d])\.?38\s*(?:super|spec|spl|special|s\s*&?\s*w|sw|auto)?(?!\d)/, // .38 Super Auto, .38 Special, .38 S&W
    /(^|[^\d])\.?40\s*(?:s\s*&?\s*w|sw|auto)?(?!\d)/, // .40 S&W
    /(^|[^\d])\.?44\s*(?:spec|spl|special)/, // .44 Special
    /(^|[^\d])\.?45\s*(?:acp|auto|lc|long\s*colt|colt)?(?!\d)/, // .45 ACP, .45 Long Colt
  ];
  function kaliberCheck(d, w, out) {
    const raw = String(w.kaliber).toLowerCase().replace(/,/g, '.');
    if (d.kal === 'rf') {
      const ok = (/(^|[^\d])\.?22(?!\d)/.test(raw) || /5\.6/.test(raw)) && !/short|mag|wmr|win|(^|[^a-z])z($|[^a-z])/.test(raw);
      if (!ok) out.push({ k: 'kaliber', msg: t('In dieser Disziplin ist nur .22 lr / 5,6 mm zugelassen (Anhang SC B). Eingetragen ist „{k}“.', { k: w.kaliber }) });
    } else if (d.kal === 'zf' && !KAL_ZF.some((r) => r.test(raw))) {
      out.push({ k: 'kaliber', info: true, msg: t('Das Kaliber „{k}“ steht nicht in der Liste des Anhangs SC B (9x19, 9x21, 9x23, .38 Super Auto, .38 Special, .38 S&W, .40 S&W, .44 Special, .45 ACP, .45 Long Colt). Der Range Master kann weitere Kaliber zulassen.', { k: w.kaliber }) });
    }
  }
  // ---- Kaliber: grobe Einordnung für Auswahl und Hinweise ----
  // Klasse: 'luft' (Luftdruck 4,5 mm), 'kk' (Randfeuer .22 / 5,6 mm, .17 HMR), 'gk' (Zentralfeuer), '' = nicht erkennbar.
  // mm: Geschossdurchmesser, soweit erkennbar (Zollangaben werden umgerechnet, .38/.357 = 9,07 mm).
  const ZOLL = { 38: 9.07, 357: 9.07, 380: 9.0, 45: 11.43, 44: 10.9, 40: 10.16, 41: 10.4, 32: 7.9, 30: 7.62, 308: 7.62, 223: 5.56, 25: 6.35, 300: 7.62, 303: 7.9, 270: 6.9, 243: 6.2, 50: 12.7 };
  const kalText = (s) => String(s || '').toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim();
  function kalMm(x) {
    let m = /(?:^|[^\d.])\.(\d{2,3})(?!\d)/.exec(x);
    if (m) return ZOLL[+m[1]] || Math.round((+('0.' + m[1])) * 25.4 * 100) / 100;
    m = /(\d{1,2}(?:\.\d{1,2})?)\s*(?:mm|x\s*\d)/.exec(x);
    if (m) return +m[1];
    m = /(?:^|\s)(\d{1,2}(?:\.\d{1,2})?)(?=\s|$)/.exec(x);
    return m && +m[1] >= 4 && +m[1] <= 13 ? +m[1] : null;
  }
  // Kaliberangabe einer Waffe (Freitext aus dem Waffenschrank)
  dz.kalNorm = function (s) {
    const x = kalText(s);
    if (!x) return { klasse: '', mm: null };
    if (/(^|[^\d.])4\.5\s*mm|(^|[^\d])\.177|diabolo|luft/.test(x)) return { klasse: 'luft', mm: 4.5 };
    if (/(^|[^\d])\.?22(?![\d])|5\.6\s*mm|lfb|\.17\s*hmr|winmag|wmr/.test(x) && !/\.22[0-9]|hornet/.test(x)) return { klasse: 'kk', mm: 5.6 };
    const mm = kalMm(x);
    return { klasse: mm ? 'gk' : '', mm };
  };
  // Kaliber-Vorgabe einer Disziplin: { klasse, mm (genau), min, max, mehrere, text }
  dz.kalVorgabe = function (d) {
    const out = { klasse: '', mm: null, min: null, max: null, mehrere: false, text: '' };
    if (!d || d.art === 'SG') return out;
    if (Array.isArray(d.kaliber) && d.kaliber.length) {
      const ks = d.kaliber.map(dz.kalNorm);
      out.klasse = ks.every((k) => k.klasse === ks[0].klasse) ? ks[0].klasse : '';
      out.mehrere = d.kaliber.length > 1;
      out.text = d.kaliber.join(', ');
      if (!out.mehrere) out.mm = ks[0].mm;
      out.liste = d.kaliber.slice();
      return out;
    }
    if (d.kal === 'rf') return Object.assign(out, { klasse: 'kk', mm: 5.6, text: '.22 lr / 5,6 mm' });
    if (d.kal === 'zf') return Object.assign(out, { klasse: 'gk', mehrere: true, text: t('Zentralfeuer laut Anhang SC B') });
    const raw = d.info && d.info.kaliber ? String(d.info.kaliber) : '';
    if (raw) {
      const x = kalText(raw);
      out.text = raw;
      if (/^4\.5 mm$|^4\.5 mm\b/.test(x) && !/bolzen/.test(x)) return Object.assign(out, { klasse: 'luft', mm: 4.5 });
      if (/bolzen|pfeil|schrot|12\/70|rundkugel|beliebig/.test(x)) return out;
      if (/\.22|5\.6 mm/.test(x)) return Object.assign(out, { klasse: 'kk', mm: 5.6 });
      let m = /(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*mm/.exec(x);
      if (m) return Object.assign(out, { klasse: 'gk', min: +m[1], max: +m[2], mehrere: +m[1] !== +m[2] && +m[2] - +m[1] > 0.05 });
      m = /≤\s*(\d+(?:\.\d+)?)/.exec(x);
      if (m) return Object.assign(out, { klasse: 'gk', max: +m[1], mehrere: true });
      m = /≥\s*(\d+(?:\.\d+)?)/.exec(x);
      if (m) return Object.assign(out, { klasse: 'gk', min: +m[1], mehrere: true });
      const mm = kalMm(x);
      if (mm) return Object.assign(out, { klasse: 'gk', mm });
      return out;
    }
    // BDS: Angaben stehen in der Waffenbezeichnung
    const w = kalText(d.waffe);
    if (!w) return out;
    out.text = '';
    if (/\.22|5\.6 mm|kleinkaliber|\bkk\b|winmag|\.17 hmr/.test(w)) { out.text = /winmag|\.17/.test(w) ? '.22 WinMag / .17 HMR' : '.22 / 5,6 mm'; return Object.assign(out, { klasse: 'kk', mm: 5.6, mehrere: /winmag|\.17/.test(w) }); }
    let m = /mindestens\s*(\.\d{2,3}|\d+(?:\.\d+)?\s*mm)/.exec(w);
    if (m) { const v = kalMm(' ' + m[1]); return Object.assign(out, { klasse: 'gk', min: v, mehrere: true, text: t('mindestens {k}', { k: m[1].trim() }) }); }
    m = /(bis|über|ü\.)\.?\s*(\.\s?\d{2,3}|\d+(?:\.\d+)?\s*mm)/.exec(w);
    if (m) {
      const v = kalMm(' ' + m[2].replace(/\s/g, ''));
      const bis = m[1] === 'bis';
      return Object.assign(out, { klasse: 'gk', min: bis ? null : v, max: bis ? v : null, ueber: !bis, mehrere: true, text: (bis ? t('bis {k}', { k: m[2].trim() }) : t('über {k}', { k: m[2].trim() })) });
    }
    if (/standardkaliber|magnum|kurzwaffenpatrone|\(alle\)/.test(w)) return Object.assign(out, { klasse: 'gk', mehrere: true });
    // Großkaliber ohne genaue Angabe (z. B. „Fallscheiben 25 m (GK-Pistole)“, „Big Bore“), Kleinkaliber („Small Bore“)
    const tt = kalText(d.titel);
    if (/\bgk\b|gk-|big bore/.test(tt + ' ' + w)) return Object.assign(out, { klasse: 'gk', mehrere: true });
    if (/small bore|kk-/.test(tt + ' ' + w)) return Object.assign(out, { klasse: 'kk', mm: 5.6 });
    const mm = /\.\d{2,3}/.test(w) ? kalMm(w) : null;
    if (mm) return Object.assign(out, { klasse: 'gk', mm });
    return out;
  };
  // Passt das Kaliber der Waffe zur Disziplin? 2 = passt, 1 = nicht prüfbar, 0 = passt nicht
  dz.kalPasst = function (d, w) {
    if (!d || !w || !w.kaliber) return 1;
    const v = dz.kalVorgabe(d);
    if (!v.klasse) return 1;
    const k = dz.kalNorm(w.kaliber);
    if (!k.klasse) return 1;
    if (v.klasse !== k.klasse) return 0;
    if (v.klasse !== 'gk' || !k.mm) return 2;
    const tol = 0.15;
    if (v.mm) return Math.abs(v.mm - k.mm) <= tol ? 2 : 0;
    if (v.min != null && (v.ueber ? k.mm <= v.min + 0.1 : k.mm < v.min - tol)) return 0;
    if (v.max != null && k.mm > v.max + tol) return 0;
    return 2;
  };
  // Mehrere Kaliber zulässig? Dann wird im Eintrag nach dem geschossenen Kaliber gefragt.
  dz.mehrKaliber = (d) => dz.kalVorgabe(d).mehrere;
  // Kaliber einer Waffe (bei Wechselsystemen mehrere, z. B. „9 mm Luger / .22 lr“)
  SB.waffen.kaliberListe = (w) => (w && w.kaliber ? String(w.kaliber).split(/\s*(?:\/|;|\+|\bund\b|\boder\b)\s*/).map((x) => x.trim()).filter(Boolean) : []);
  // Disziplinen, die zur Waffe passen (Waffenart und Kaliber). Ohne Waffe: alle. Reihenfolge wie im Katalog.
  // Bauart-Vorgabe einer Disziplin: aus dem Katalog (Feld bauart) oder aus dem Listentext abgeleitet. null = keine Vorgabe erkennbar.
  const VL = /perkussion|steinschloss|radschloss|lunte|vorderlader|\bvl-/;
  dz.vorderlader = (d) => !!d && VL.test(kalText((d.waffe || '') + ' ' + (d.titel || ''))) && !/patronen/.test(kalText(d.waffe));
  dz.bauartVorgabe = function (d) {
    if (!d || d.art === 'SG') return null;
    if (Array.isArray(d.bauart) && d.bauart.length) return d.bauart;
    if (dz.vorderlader(d)) return d.art === 'KW' && /revolver/.test(kalText(d.waffe + ' ' + d.titel)) ? ['revolver-sa', 'sonst'] : ['einzellader', 'revolver-sa', 'sonst'];
    if (d.art !== 'KW') return null;
    const x = kalText(d.waffe + ' ' + d.titel);
    if (/anschlagschaft/.test(x)) return ['pistole-as'];
    const rev = /revolver/.test(x), pis = /pistol/.test(x);
    if (rev && pis) return null;
    if (rev) return /double action/.test(x) ? ['revolver'] : /single action|18[789]0er/.test(x) ? ['revolver-sa'] : ['revolver', 'revolver-sa'];
    if (pis) return /halbautomat/.test(x) ? ['pistole', 'pistole-as'] : ['pistole', 'pistole-as', 'einzellader', 'sonst'];
    return null;
  };
  dz.fuerWaffe = function (w) {
    return dz.list().filter((d) => {
      if (!w) return true;
      if (d.art === 'SG') return false;
      const as = SB.waffen.zubHat(w, 'anschlagschaft');
      if (w.art && d.art !== w.art) {
        if (!(d.artAuch && d.artAuch.indexOf(w.art) >= 0)) return false;
        if (w.art === 'KW' && !as) return false; // Kurzwaffe in einer Langwaffen-Disziplin nur mit Anschlagschaft
      }
      const bv = dz.bauartVorgabe(d), wb = SB.waffen.bauartEff(w);
      if (bv && bv.length === 1 && bv[0] === 'pistole-as' && !as) return false;
      if (bv && wb && bv.indexOf(wb) < 0 && !(wb === 'pistole-as' && bv.indexOf('pistole') >= 0)) return false;
      if (dz.vorderlader(d) && w.kaliber && /kk|luft/.test(dz.kalNorm(w.kaliber).klasse)) return false;
      return dz.kalPasst(d, w) > 0;
    });
  };

  // Hinweise zu Disziplin und Waffe – nur wenn beide Werte vorhanden sind; fehlende Angaben ergeben nie einen Hinweis.
  dz.check = function (d, w) {
    const out = [];
    if (!d || !w || d.art === 'SG') return out;
    const nf = (n) => SB.fmtNum(n, 0);
    if (d.abzug && w.abzug && +w.abzug < d.abzug) out.push({ k: 'abzug', msg: t('Abzugsgewicht der Waffe {a} g liegt unter dem Mindestwert {b} g.', { a: nf(w.abzug), b: nf(d.abzug) }) });
    // Gewicht: Waffe (mit Visierung) plus montiertes Zubehör, ohne Gewehrriemen (L 14.03, A 8.01)
    const zubG = SB.waffen.zubGewicht(w);
    if (d.maxGew && w.gewicht && +w.gewicht + zubG > d.maxGew) {
      out.push({ k: 'gewicht', msg: zubG
        ? t('Waffengewicht {a} g plus montiertes Zubehör {z} g = {s} g liegt über dem Höchstwert {b} g.', { a: nf(w.gewicht), z: nf(zubG), s: nf(+w.gewicht + zubG), b: nf(d.maxGew) })
        : t('Waffengewicht {a} g liegt über dem Höchstwert {b} g.', { a: nf(w.gewicht), b: nf(d.maxGew) }) });
    }
    const lv = dz.laufVorgabe(d, w);
    if (lv && w.lauf) {
      const l = +w.lauf;
      if ((lv.min && l < lv.min - 0.005) || (lv.max && l > lv.max + 0.005)) out.push({ k: 'lauf', msg: t('Lauflänge {a} liegt außerhalb der Vorgabe ({r}).', { a: SB.laenge.fmt(l, 'zoll'), r: SB.laenge.bereich(lv, 'zoll') }) });
    }
    // Mindestvisierlänge (BDS K 2.03): nur für Pistolen mit offener Visierung, nicht für Revolver
    if (d.visierLaenge && d.visierLaenge.min && w.visierLaenge && !/^revolver/.test(w.bauart || '') && +w.visierLaenge < d.visierLaenge.min - 0.005) {
      out.push({ k: 'visierLaenge', msg: t('Visierlänge {a} liegt unter dem Mindestwert {b}.', { a: SB.laenge.fmt(+w.visierLaenge, w.laengeEinheit), b: SB.laenge.fmt(d.visierLaenge.min, w.laengeEinheit) }) });
    }
    // Visierlinie: Höchstwert (z. B. DSB 2.40: 220 mm); die Visierlänge der Waffe ist der Abstand Kimme–Korn
    if (d.visierLinie && d.visierLinie.max && w.visierLaenge && +w.visierLaenge > d.visierLinie.max + 0.005) {
      out.push({ k: 'visierLinie', msg: t('Visierlänge {a} liegt über dem Höchstwert {b}.', { a: SB.laenge.fmt(+w.visierLaenge, 'zoll'), b: SB.laenge.fmt(d.visierLinie.max, 'zoll') }) });
    }
    // Bauart (Pistole, Revolver, Selbstlader, Repetierer …)
    if (d.bauart && d.bauart.length) {
      const wb = SB.waffen.bauartEff(w);
      if (wb && d.bauart.indexOf(wb) < 0) {
        const soll = d.bauart.map(SB.waffen.bauartName).join(' ' + t('oder') + ' ');
        out.push({ k: 'bauart', msg: wb === 'pistole-as'
          ? t('Mit montiertem Anschlagschaft gilt die Pistole als Langwaffe. In dieser Disziplin ist vorgesehen: {a}.', { a: soll })
          : t('Diese Disziplin ist für {a} vorgesehen. An der Waffe ist {b} eingetragen.', { a: soll, b: SB.waffen.bauartName(wb) }) });
      }
    }
    // Magazin- bzw. Trommelkapazität
    if (d.mag && +w.magazin > 0) {
      const m = +w.magazin;
      if ((d.mag.min && m < d.mag.min) || (d.mag.max && m > d.mag.max)) out.push({ k: 'mag', msg: t('Die Magazin-/Trommelkapazität von {a} Patronen liegt außerhalb der Vorgabe ({r}).', { a: nf(m), r: magText(d.mag) }) });
    }
    if (d.kal && w.kaliber) kaliberCheck(d, w, out);
    else if (w.kaliber && dz.kalPasst(d, w) === 0) { const v = dz.kalVorgabe(d); out.push({ k: 'kaliber', msg: t('Das Kaliber der Waffe „{k}“ passt nicht zur Vorgabe der Disziplin ({v}).', { k: w.kaliber, v: v.text || (v.klasse === 'kk' ? '.22 / 5,6 mm' : v.klasse === 'luft' ? '4,5 mm' : t('Zentralfeuer')) }) }); }
    // Visierung: es darf immer nur eine Visierung nutzbar sein; Teile dürfen vor dem Wettkampf abmontiert oder unbrauchbar gemacht werden
    const optics = SB.waffen.optics(w), opens = SB.waffen.opens(w);
    const sights = SB.waffen.sights(w);
    const mont = w.montiert && sights.indexOf(w.montiert) >= 0 ? w.montiert : '';
    const montOptic = mont === 'optik' || mont === 'rotpunkt';
    if (d.erl) {
      // Langwaffen nach Sporthandbuch: erlaubte Arten (o offen/geschlossen, d Diopter, z Optik/Rotpunkt), Vergrößerung, Zubehör
      lwVisier(d, w, out, sights, mont);
      lwVergr(d, w, out, mont);
      lwZubehoer(d, w, out);
    } else {
      if (d.visier === 'offen' && optics.length) {
        if (!opens.length) out.push({ k: 'visier', msg: t('Die Disziplin verlangt offene Visierung, an der Waffe ist nur Optik/Rotpunkt eingetragen.') });
        else if (montOptic) out.push({ k: 'visier', msg: t('Die Optik ist als montiert eingetragen. Für diese Disziplin muss sie abmontiert oder unbrauchbar gemacht werden (es darf nur eine Visierung nutzbar sein).') });
        else if (!mont) out.push({ k: 'visier', msg: t('Die Waffe hat Optik und offene Visierung. Vor dem Wettkampf die Optik abmontieren oder unbrauchbar machen – es darf nur eine Visierung nutzbar sein.') });
      }
      if (d.visier === 'optik' && sights.length) {
        if (!optics.length) out.push({ k: 'visier', msg: t('Die Disziplin verlangt Optik, an der Waffe ist nur offene Visierung/Diopter eingetragen.') });
        else if (opens.length && mont && !montOptic) out.push({ k: 'visier', msg: t('Die Disziplin verlangt Optik, als montiert ist die offene Visierung eingetragen.') });
        else if (opens.length && !mont) out.push({ k: 'visier', msg: t('Die Waffe hat Optik und offene Visierung. Vor dem Wettkampf die offene Visierung abdecken oder abmontieren – es darf nur eine Visierung nutzbar sein.') });
      }
      if ((d.visier === 'offen' || d.visier === 'optik') && optics.length > 1 && !mont) out.push({ k: 'visier', msg: t('Optik und Rotpunkt sind beide eingetragen. Zwei optische Visierungen gleichzeitig sind nicht zugelassen.') });
    }

    // Kompensator: nur in der Freien Klasse erlaubt, sonst muss er entfernt werden
    const flinte = d.art === 'LW' && /Flinte/.test((d.titel || '') + ' ' + (d.waffe || ''));
    const sc = d.teil === 'SC';
    if (d.komp === 'nein' && w.kompensator === 'abnehmbar') out.push({ k: 'komp', msg: sc ? t('In den Standard-Divisions sind Mündungsbremse, Kompensator und Porting nicht erlaubt (SC 3.01). Der Kompensator muss vor dem Wettkampf entfernt werden.') : flinte ? t('Bei Flinten mit offener Visierung sind Kompensator und Laufportierung nicht erlaubt (L 14.04). Der Kompensator muss vor dem Wettkampf entfernt werden.') : t('Der Kompensator muss vor dem Wettkampf entfernt werden (nur in der Freien Klasse erlaubt).') });
    if (d.komp === 'nein' && w.kompensator === 'fest') out.push({ k: 'komp', msg: sc ? t('Der Kompensator lässt sich nicht entfernen. In den Standard-Divisions ist er nicht erlaubt (SC 3.01); in den Open-Divisions ist er zulässig.') : flinte ? t('Der Kompensator lässt sich nicht entfernen. Bei Flinten mit offener Visierung ist er nicht erlaubt (L 14.04), die Waffe ist in dieser Disziplin nicht einsetzbar.') : t('Der Kompensator lässt sich nicht entfernen. Die Waffe ist damit nur in Disziplinen der Freien Klasse einsetzbar.') });

    // Griff: standard (beidseitig gleich) < einseitig (z. B. Daumenauflage) < frei (auch Formgriff)
    const RANK = { standard: 0, einseitig: 1, form: 2, frei: 2 };
    if (d.griff && w.griff && RANK[w.griff] > RANK[d.griff]) {
      const md = /Mehrdistanz/.test(d.titel || '');
      if (d.griff === 'standard') {
        out.push({ k: 'griff', msg: md
          ? t('Bei Mehrdistanz sind nur Griffe erlaubt, die annähernd gleich geformt sind und sich sicher mit der schwachen Hand halten lassen.') + (d.fk ? ' ' + t('(Bei der Freien Klasse ist das Handbuch hier nicht eindeutig.)') : '')
          : t('In dieser Disziplin müssen die Griffschalen dem Original entsprechen, ohne einseitig hervorstehende Kanten.') });
      } else {
        out.push({ k: 'griff', msg: t('Ein Formgriff mit Handballen- oder Handgelenkauflage ist nur in der Freien Klasse erlaubt.') });
      }
    }

    // Freie Klasse mind. .30: mindestens ein Merkmal nötig – Optik, Kompensator, Formgriff oder für die Standardklasse zu hohes Gewicht
    if (d.fk30 && w.kompensator && w.griff && w.gewicht) {
      const lim = dz.fkGewicht(d);
      const merkmal = optics.length > 0 || w.kompensator !== 'nein' || w.griff === 'form' || (lim && +w.gewicht > lim);
      if (!merkmal) out.push({ k: 'fk', msg: t('Diese Freie Klasse verlangt mindestens ein Merkmal: Optik, Kompensator, Formgriff oder ein für die Standardklasse zu hohes Gewicht (über {g} g). An der Waffe ist keines davon eingetragen.', { g: lim ? nf(lim) : '–' }) });
    }
    return out;
  };
  // Kurzinfo laut Liste für Anzeige
  dz.quick = function (d) {
    if (!d) return [];
    const out = [];
    const g = (n) => SB.fmtNum(n, 0) + ' g';
    const tab = !!d.anschlag; // Handbuchzeile der Langwaffen (mit Anschlag, Schaft, Riemen)
    const orig = d.orig || [];
    if (d.abzug) out.push([t('Mindestabzug'), g(d.abzug)]);
    else if (tab) out.push([t('Mindestabzug'), t('beliebig')]);
    if (d.maxGew) out.push([t('Max. Gewicht'), g(d.maxGew)]);
    else if (orig.indexOf('g') >= 0) out.push([t('Max. Gewicht'), t('Original (Serienzustand)')]);
    else if (tab) out.push([t('Max. Gewicht'), t('beliebig')]);
    if (d.minImpuls) out.push([t('Min. Impuls'), d.minImpuls]);
    if (d.erl) {
      const VL = { o: t('offen'), od: t('offen oder Diopter'), z: t('nur Optik'), zd: t('Optik oder Diopter'), odz: t('beliebig') };
      let vt = VL[d.erl] || d.erl;
      if (d.vergr) vt = d.vergr.min ? t('Optik mehr als {a}x bis {b}x', { a: d.vergr.min, b: d.vergr.max }) : t('Optik bis {b}x', { b: d.vergr.max });
      if (orig.indexOf('v') >= 0) vt += ' · ' + t('Original (Serienzustand)');
      out.push([t('Visierung'), vt]);
    } else if (d.visier) out.push([t('Visierung'), { offen: t('offen'), optik: t('Optik'), beliebig: t('beliebig'), original: t('Original (Serienzustand)') }[d.visier]]);
    if (d.anschlag) out.push([t('Anschlag'), { liegend: t('liegend freihändig'), voranschlag: t('stehend freihändig mit Voranschlag'), aufgelegt: t('liegend aufgelegt'), spezial: t('liegend aufgelegt „spezial“'), stehend: t('stehend freihändig'), angestrichen: t('stehend angestrichen') }[d.anschlag]]);
    if (d.schaft) out.push([t('Schaft'), { handel: t('handelsüblich'), beliebig: t('beliebig'), original: t('Original (Serienzustand)') }[d.schaft]]);
    if (d.zb === 1) out.push([t('Zweibein'), d.anschlag === 'spezial' ? t('erlaubt, auch Zwei- und Mehrbeine und Sandsäcke') : t('erlaubt (ein Befestigungspunkt, Beinabstand höchstens 40 cm, handelsüblich)')]);
    else if (d.zb === 0) out.push([t('Zweibein'), t('nicht erlaubt')]);
    if (d.riemen === true) out.push([t('Gewehrriemen'), t('erlaubt (höchstens 40 mm breit)')]);
    else if (d.riemen === false) out.push([t('Gewehrriemen'), t('nicht erlaubt')]);
    if (d.koppler === 0) out.push([t('Magazinkoppler'), t('nicht erlaubt')]);
    else if (d.koppler === 2) out.push([t('Magazinkoppler'), t('im Parcoursteil nicht erlaubt')]);
    if (d.opt) out.push([t('Optionale Disziplin'), t('nicht bei Deutschen Meisterschaften')]);
    if (d.komp) out.push([t('Kompensator'), d.komp === 'ja' ? t('erlaubt') : t('nicht erlaubt')]);
    if (d.griff) out.push([t('Griff'), { standard: t('beidseitig gleich, mit der schwachen Hand sicher haltbar'), einseitig: t('auch einseitig geformt (z. B. Daumenauflage), kein Formgriff'), frei: t('beliebig, auch Formgriff') }[d.griff]]);
    if (d.keinBed) out.push([t('Bedürfnis'), t('keine Bescheinigung')]);
    if (d.lauf) out.push([d.laufRevolver ? t('Lauflänge Pistole') : t('Lauflänge'), SB.laenge.bereich(d.lauf, 'zoll')]);
    if (d.laufRevolver) out.push([t('Lauflänge Revolver'), SB.laenge.bereich(d.laufRevolver, 'zoll')]);
    if (d.visierLaenge && d.visierLaenge.min) out.push([t('Visierlänge'), t('mindestens {b}', { b: SB.laenge.fmt(d.visierLaenge.min) })]);
    if (d.visierLinie && d.visierLinie.max) out.push([t('Visierlinie'), t('höchstens {b}', { b: SB.laenge.fmt(d.visierLinie.max, 'zoll') })]);
    if (d.bauart && d.bauart.length) out.push([t('Bauart'), d.bauart.map(SB.waffen.bauartName).join(' ' + t('oder') + ' ')]);
    if (d.mag) out.push([t('Magazin / Trommel'), magText(d.mag) + ' ' + t('Patronen')]);
    if (d.kal === 'rf') out.push([t('Kaliber'), t('.22 lr / 5,6 mm, Energie 120 bis 200 J (Anhang SC B)')]);
    if (d.kal === 'zf') {
      out.push([t('Kaliber'), t('laut Liste im Anhang SC B (u. a. 9x19, .38 Special, .40 S&W, .45 ACP), weitere nach Prüfung des Range Masters')]);
      out.push([t('Faktor / Energie'), t('Faktor mind. 100 und Energie höchstens 1300 J laut Anhang SC B (SC 3.01 nennt „kein Mindestfaktor“, das Handbuch ist hier widersprüchlich)')]);
    }
    if (d.schuss) out.push([t('Schusszahl'), String(d.schuss)]);
    if (d.note) out.push([t('Hinweis'), t(d.note)]);
    return out;
  };
  dz.gruppen = () => {
    const s = new Set();
    dz.list().forEach((d) => d.titel && s.add(d.src + '|' + d.titel));
    return Array.from(s);
  };
  const HAYSTACK = new WeakMap();
  const hay = (d) => {
    let h = HAYSTACK.get(d);
    if (!h) {
      h = (d.src + ' ' + d.nr + ' ' + (d.nr2 || '') + ' ' + d.titel + ' ' + (d.waffe || '')).toLowerCase();
      HAYSTACK.set(d, h);
    }
    return h;
  };
  dz.search = function (o) {
    o = o || {};
    const q = (o.q || '').trim().toLowerCase();
    const numeric = q !== '' && /^[\d.\-\s/]+$/.test(q);
    const dq = SB.digits(q);
    let out = [];
    for (const d of dz.list()) {
      if (o.art && d.art !== o.art && !(d.artAuch && d.artAuch.indexOf(o.art) >= 0)) continue;
      if (o.src && d.src !== o.src) continue;
      if (o.favOnly && !dz.isFav(d.id)) continue;
      if (o.grp && d.src + '|' + d.titel !== o.grp) continue;
      let rank = 5;
      if (q) {
        if (numeric && dq) {
          const a = SB.digits(d.nr), b = SB.digits(d.nr2);
          if (a === dq || b === dq) rank = 0;
          else if (a.startsWith(dq) || (b && b.startsWith(dq))) rank = 1;
          else if (a.includes(dq) && dq.length >= 3) rank = 2;
          else continue;
        } else {
          const toks = q.split(/\s+/);
          const h = hay(d);
          if (!toks.every((tk) => h.includes(tk))) continue;
          rank = 3;
        }
      }
      out.push({ d, rank });
    }
    out.sort((x, y) => x.rank - y.rank || (dz.isFav(y.d.id) ? 1 : 0) - (dz.isFav(x.d.id) ? 1 : 0));
    return out.map((x) => x.d);
  };

  // ---------- Einträge & Berechnungen ----------
  const calc = (SB.calc = {});
  calc.entry = function (e) {
    let rings = 0, scored = 0;
    const phasen = (e.phasen || []).map((p) => {
      let r = 0, s = 0, n = 0;
      (p.serien || []).forEach((x) => {
        if (x.ringe !== null && x.ringe !== undefined && x.ringe !== '' && !isNaN(+x.ringe)) {
          r += +x.ringe;
          s += +x.schuss || 0;
          n++;
        }
      });
      rings += r;
      scored += s;
      return { name: p.name, rings: r, shots: s, n };
    });
    const shots = scored + (+e.schussOhne || 0);
    return { rings, scored, shots, phasen, avg: scored ? rings / scored : null, avg10: scored ? (rings / scored) * 10 : null };
  };
  calc.serienWerte = function (e) {
    const out = [];
    if (e.erfassung === 'gesamt') return out;
    (e.phasen || []).forEach((p, pi) => (p.serien || []).forEach((x) => {
      if (x.ringe !== null && x.ringe !== undefined && x.ringe !== '' && +x.schuss > 0) out.push({ pi, name: p.name, v: +x.ringe / +x.schuss, ringe: +x.ringe, schuss: +x.schuss });
    }));
    return out;
  };
  calc.waffeShots = function (id) {
    const w = SB.waffen.get(id);
    let app = 0;
    SB.state.eintraege.forEach((e) => { if (e.waffeId !== id) return; const dd = SB.disc.get(e.disziplinId); if (dd && dd.art === 'SG') return; app += calc.entry(e).shots; });
    const start = w ? +w.startZaehler || 0 : 0;
    return { app, start, total: app + start };
  };
  calc.programmShots = function (d) {
    if (!d || !d.schuss) return null;
    return { voll: d.schuss, halb: +d.halb > 0 ? +d.halb : Math.ceil(d.schuss / 2), kinder: +d.kinder > 0 ? +d.kinder : null, halbListe: +d.halb > 0 };
  };

  // Waffen-Hinweise (z. B. „nach 5000 Schuss reinigen“): Zählung ab dem Stand beim Anlegen bzw. ab „Erledigt“
  SB.hinweise = {
    neu: (w) => ({ id: SB.uid(), text: '', schuss: null, wiederholen: true, ab: (w && w.id ? calc.waffeShots(w.id).total : (w && +w.startZaehler) || 0), erledigt: '', fertig: false }),
    seit: (w, x) => Math.max(0, (w && w.id ? calc.waffeShots(w.id).total : (w && +w.startZaehler) || 0) - (+x.ab || 0)),
    faellig: (w) => ((w && w.hinweise) || []).filter((x) => x && !x.fertig && +x.schuss > 0 && x.text && SB.hinweise.seit(w, x) >= +x.schuss),
    erledigt(w, x) { x.ab = (w && w.id ? calc.waffeShots(w.id).total : (w && +w.startZaehler) || 0); x.erledigt = SB.isoDate(new Date()); if (!x.wiederholen) x.fertig = true; },
  };

  // Höchstwert einer Serie. Einträge ohne Feld „wertung“ (ältere Einträge) behalten die bisherige Grenze (Schüsse × 10,9).
  // dec: erlaubte Nachkommastellen (0 = nur ganze Zahlen, 1 = Zehntel, null = unbegrenzt/alt)
  calc.maxSerie = function (e, d, shots) {
    const u = (d && d.einheit) || 'ringe';
    const s = Math.max(0, +shots || 0);
    if (u === 'treffer') return { max: s, dec: 0, grund: 'treffer' };
    if (u === 'punkte') return { max: Infinity, dec: null, grund: 'punkte' };
    if (e && e.wertung === 'ganz') return { max: s * 10, dec: 0, grund: 'ganz' };
    if (e && e.wertung === 'zehntel') return { max: Math.round(s * 109) / 10, dec: 1, grund: 'zehntel' };
    return { max: Math.round(s * 109) / 10, dec: null, grund: 'alt' };
  };
  // Prüft und begrenzt einen Wert. Ergebnis: { v, changed, kind: 'max' | 'dec' | null, m }
  calc.clampSerie = function (e, d, shots, x) {
    const m = calc.maxSerie(e, d, shots);
    let v = Math.max(0, +x || 0), kind = null;
    if (m.dec === 0 && v !== Math.round(v)) { v = Math.round(v); kind = 'dec'; }
    else if (m.dec === 1 && Math.round(v * 10) / 10 !== v) { v = Math.round(v * 10) / 10; kind = 'dec'; }
    if (v > m.max) { v = m.max; kind = 'max'; }
    return { v, changed: v !== x, kind, m };
  };
  // Erfassungsart wechseln. Serien → Gesamt fasst je Phase zusammen (gewertete Serien: Summe der Ringe und Schüsse;
  // noch ungewertete Serien: nur die Schusszahl bleibt als Vorgabe). Gesamt → Serien: die Gesamtserie bleibt als Serie erhalten.
  calc.toGesamt = function (e) {
    (e.phasen || []).forEach((p) => {
      const all = p.serien || [];
      const sc = all.filter((x) => x.ringe !== null && x.ringe !== undefined && x.ringe !== '' && !isNaN(+x.ringe));
      if (sc.length) p.serien = [{ ringe: Math.round(sc.reduce((a, x) => a + +x.ringe, 0) * 10) / 10, schuss: sc.reduce((a, x) => a + (+x.schuss || 0), 0) }];
      else { const n = all.reduce((a, x) => a + (+x.schuss || 0), 0); p.serien = n ? [{ ringe: null, schuss: n }] : []; }
    });
    if (!e.phasen || !e.phasen.length) e.phasen = [{ name: 'Serien', serien: [] }];
    e.erfassung = 'gesamt';
    return e;
  };
  calc.toSerien = function (e, defShots) {
    (e.phasen || []).forEach((p) => (p.serien || []).forEach((x) => { if (!(+x.schuss > 0)) x.schuss = defShots || 10; }));
    delete e.erfassung;
    return e;
  };
  // ---- Durchschnitt je Schuss (je nach Einheit der Disziplin) ----
  calc.unitOf = (e) => ((SB.entries.discOf(e) || {}).einheit) || 'ringe';
  // Anzeigewert: Ringe/Punkte je Schuss, bei Treffern die Trefferquote in Prozent
  calc.perShot = (sum, shots, unit) => (shots > 0 ? (unit === 'treffer' ? (sum / shots) * 100 : sum / shots) : null);
  calc.fmtPerShot = (v, unit) => (v == null ? '–' : unit === 'treffer' ? SB.fmtNum(v, 1) + ' %' : SB.fmtNum(v, 2));
  // Farbstufe des Ø je Schuss (Ringwertung), eigenes System neben den Medaillenfarben der Anlässe.
  // Grenzen auf zwei Nachkommastellen gerundet: Kurzwaffe bis 7,90 normal, 7,91–8,40 Bronze, 8,41–8,80 Silber, ab 8,81 Gold;
  // Langwaffe bis 8,39 normal, 8,40–8,99 Bronze, 9,00–9,59 Silber, ab 9,60 Gold.
  SB.AVG_STUFEN = { KW: [7.91, 8.41, 8.81], LW: [8.4, 9.0, 9.6] };
  calc.avgStufe = function (avg, art) {
    const g = SB.AVG_STUFEN[art];
    if (avg == null || !g) return '';
    const r = Math.round(avg * 100 + 1e-9) / 100;
    return r >= g[2] ? 'gold' : r >= g[1] ? 'silber' : r >= g[0] ? 'bronze' : '';
  };
  // Waffenart (KW/LW) einer Menge von Einträgen für die Farbstufe. Keine Stufe bei gemischten Arten oder anderer Einheit.
  // Zehntelwertung bekommt dieselben Grenzen wie Ganzringwertung (ab 0.17).
  calc.avgArt = function (list) {
    let art = '';
    for (const e of list) {
      if (calc.unitOf(e) !== 'ringe') return '';
      const d = SB.entries.discOf(e), w = SB.entries.waffeOf(e);
      const a = d && (d.art === 'KW' || d.art === 'LW') ? d.art : w && (w.art === 'KW' || w.art === 'LW') ? w.art : '';
      if (!a || (art && a !== art)) return '';
      art = a;
    }
    return art;
  };
  calc.avgLabel = (unit) => (unit === 'treffer' ? SB.t('Trefferquote') : unit === 'punkte' ? SB.t('Ø Punkte je Schuss') : SB.t('Ø Ringe je Schuss'));
  // ---- Ablaufteile (nur im Training): Präzision, Duell/Zeitserie oder eigener Ablauf ----
  // Ohne Feld „ablauf“ ist ein Eintrag ein vollständiges Programm. Wettkämpfe sind immer vollständig.
  SB.ABLAUF = ['praezision', 'duell', 'eigen'];
  // Längen: gespeichert wie im Katalog in cm, angezeigt in mm oder Zoll (2 Nachkommastellen)
  SB.laenge = {
    ZOLL: 2.54,
    anzeige: (cm, einheit) => (cm == null || cm === '' ? null : einheit === 'zoll' ? Math.round((+cm / 2.54) * 100) / 100 : Math.round(+cm * 100) / 10),
    ausEingabe: (v, einheit) => (v == null || !isFinite(v) || v <= 0 ? null : einheit === 'zoll' ? Math.round(v * 2.54 * 1000) / 1000 : Math.round(v * 100) / 1000),
    fmt(cm, einheit) {
      const mm = SB.fmtNum(Math.round(+cm * 100) / 10) + ' mm';
      return einheit === 'zoll' ? SB.fmtNum(Math.round((+cm / 2.54) * 100) / 100, 2) + '″ (' + mm + ')' : mm;
    },
    bereich(r, einheit) {
      const f = (x) => (einheit === 'zoll' ? SB.laenge.fmt(x, 'zoll') : SB.fmtNum(Math.round(x * 100) / 10) + ' mm');
      return [r.min ? 'min. ' + f(r.min) : '', r.max ? 'max. ' + f(r.max) : ''].filter(Boolean).join(' ');
    },
  };
  SB.ablaufOf = (e) => (e && e.anlass === 'training' && SB.ABLAUF.indexOf(e.ablauf) >= 0 ? e.ablauf : '');
  const RX_PRAEZ = /pr[äa]e?zision|precision/i;
  const RX_DUELL = /duell|duel|zeit|intervall|schnell|rapid|20 sek/i;
  // Phasenname (gespeichert, deutsch) eines Ablaufteils; der zweite Teil heißt je nach Disziplin Duell, Zeitserie, Intervall …
  SB.ablaufPhasen = function (k, d) {
    const ph = (d && d.phasen) || [];
    if (k === 'praezision') return [ph.find((x) => RX_PRAEZ.test(x)) || 'Präzision'];
    if (k === 'duell') return [ph.find((x, i) => i > 0 && !RX_PRAEZ.test(x)) || 'Duell'];
    if (k === 'eigen') return ['Eigener Ablauf'];
    return ph.length ? ph.slice() : ['Serien'];
  };
  SB.ablaufName = (k, d) => (k ? t(SB.ablaufPhasen(k, d)[0]) : t('Komplett'));
  // Teil einer Phase eines vollständigen Programms
  const phaseTeil = (name) => (RX_PRAEZ.test(name || '') ? 'praezision' : RX_DUELL.test(name || '') ? 'duell' : '');
  // Wertungsanteile eines Eintrags für Ø und Trend:
  //  vollständiges Programm → „gesamt“ und je erkannter Phase „praezision“ bzw. „duell“; Ablaufteil → nur dieser Teil; eigener Ablauf → nichts
  calc.anteile = function (e, c) {
    c = c || calc.entry(e);
    const a = SB.ablaufOf(e);
    if (!e.disziplinId || a === 'eigen') return [];
    if (a) return c.scored > 0 ? [{ teil: a, rings: c.rings, shots: c.scored }] : [];
    const out = [];
    // Gesamt nur, wenn alle Phasen geschossen sind; sonst zählen nur die vorhandenen Phasen für ihren Teil
    if (calc.vollstaendig(e, c)) out.push({ teil: 'gesamt', rings: c.rings, shots: c.scored });
    if (c.phasen.length > 1) c.phasen.forEach((p) => { const k = phaseTeil(p.name); if (k && p.shots > 0) out.push({ teil: k, rings: p.rings, shots: p.shots }); });
    return out;
  };
  // Zählt der Eintrag als vollständiges Programm (Bestleistung)? Training-Teilabläufe und eigene Abläufe nicht;
  // bei mehreren Phasen müssen alle Phasen gewertete Schüsse haben (Präzision und Duell).
  calc.vollstaendig = function (e, c) {
    if (SB.ablaufOf(e) || !e.disziplinId) return false;
    c = c || calc.entry(e);
    if (!(c.scored > 0)) return false;
    return c.phasen.length < 2 || c.phasen.every((p) => p.shots > 0);
  };
  // Durchschnitt über eine Menge von Einträgen je Teil: { gesamt: { rings, shots, n, avg }, praezision: …, duell: … }
  calc.teilSchnitt = function (list) {
    const out = {};
    list.forEach((e) => calc.anteile(e).forEach((x) => {
      const o = out[x.teil] || (out[x.teil] = { rings: 0, shots: 0, n: 0 });
      o.rings += x.rings; o.shots += x.shots; o.n++;
    }));
    Object.keys(out).forEach((k) => { out[k].avg = out[k].shots ? out[k].rings / out[k].shots : null; });
    return out;
  };

  // Bestleistung: höchste Gesamtzahl eines gewerteten, abgeschlossenen Eintrags in genau dieser Disziplin (ohne Disziplin: keine).
  // Nur vollständige Programme zählen (Gesamtwertung aus Präzision und Duell), nie ein einzelner Ablaufteil.
  calc.bestleistung = function (discId) {
    if (!discId) return null;
    let best = null;
    SB.state.eintraege.forEach((e) => {
      if (!e.locked || e.disziplinId !== discId) return;
      const c = calc.entry(e);
      if (!calc.vollstaendig(e, c)) return;
      const avg = c.rings / c.scored;
      const better = !best || c.rings > best.c.rings || (c.rings === best.c.rings && (avg > best.avg || (avg === best.avg && e.datum > best.e.datum)));
      if (better) best = { e, c, avg };
    });
    return best;
  };
  // Standard-Wertung der Disziplin (Voreinstellung für neue Einträge)
  calc.wertungStd = (d) => (d && d.einheit && d.einheit !== 'ringe' ? 'ganz' : (d && d.wertungStd === 'zehntel' ? 'zehntel' : 'ganz'));

  SB.entries = {
    blank() {
      const last = SB.state.eintraege.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
      const ws = SB.waffen.list();
      // Waffe des zuletzt gespeicherten Eintrags (nach Datum, bei Gleichstand nach Anlagezeit); Einträge ohne Waffe (Armbrust/Bogen) zählen nicht.
      // Ist diese Waffe archiviert oder gelöscht, bleibt die Auswahl leer. Ohne bisherigen Eintrag wird nur eine einzige Waffe vorausgewählt.
      const lastW = SB.entries.sorted().find((x) => x.waffeId && (SB.entries.discOf(x) || {}).art !== 'SG');
      let wid = '';
      if (lastW) { const lw = SB.waffen.get(lastW.waffeId); wid = lw && !lw.archiviert ? lw.id : ''; }
      else if (ws.length === 1) wid = ws[0].id;
      const o = {
        id: SB.uid(), datum: SB.today(), ort: (last && last.ort) || SB.state.settings.defaultOrt || SB.state.profile.verein.name || '', ortKz: (last && last.ort && last.ortKz) || '',
        waffeId: wid,
        disziplinId: '', anlass: 'training', programm: 'frei', ablauf: 'eigen', wertung: 'ganz', munition: '', phasen: [{ name: 'Serien', serien: [] }], schussOhne: 0, notiz: '',
        fotos: [], aufsicht: '', signatur: '', locked: false, lockedAt: null, hash: null, audit: [], createdAt: SB.nowIso(), updatedAt: SB.nowIso(),
      };
      o.erfassung = 'gesamt';
      return o;
    },
    get: (id) => SB.state.eintraege.find((e) => e.id === id) || null,
    sorted() {
      return SB.state.eintraege.slice().sort((a, b) => (b.datum || '').localeCompare(a.datum || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    },
    upsert(e) {
      e.updatedAt = SB.nowIso();
      const i = SB.state.eintraege.findIndex((x) => x.id === e.id);
      if (i >= 0) SB.state.eintraege[i] = e; else SB.state.eintraege.push(e);
      if (e.disziplinId) { SB.disc.touch(e.disziplinId); }
      SB.persist();
    },
    remove(id) { SB.state.eintraege = SB.state.eintraege.filter((e) => e.id !== id); SB.persist(); },
    // Inhalt, der durch die Unterschrift abgesichert wird
    canonical(e, ser) {
      const o = SB.clone(e);
      ['hash', 'locked', 'lockedAt', 'audit', 'updatedAt', 'createdAt', 'fotos', 'wetter', 'snapSerial'].forEach((k) => delete o[k]);
      // Seriennummer im Tresor: in der ursprünglichen Reihenfolge wieder einsetzen (ser = Wert aus Tresor oder aktuelle Waffe)
      if (e.snapSerial === 'tresor' && o.waffeSnap && ser !== undefined) {
        const n = {};
        SB.tresor.snapOrder.forEach((k) => { if (k === 'serial') n.serial = ser; else if (k in o.waffeSnap) n[k] = o.waffeSnap[k]; });
        o.waffeSnap = n;
      }
      return JSON.stringify(o);
    },
    async lock(e) {
      const w = SB.waffen.get(e.waffeId), d = SB.disc.get(e.disziplinId);
      e.waffeSnap = w ? (SB.tresor && SB.tresor.aktiv() ? { name: w.name, hersteller: w.hersteller, kaliber: w.kaliber, art: w.art } : { name: w.name, hersteller: w.hersteller, kaliber: w.kaliber, serial: w.serial, art: w.art }) : (e.waffeArt ? { name: e.waffeArt === 'LW' ? 'Ohne Waffe (Langwaffe)' : 'Ohne Waffe (Kurzwaffe)', art: e.waffeArt } : null);
      e.discSnap = d ? { src: d.src, nr: d.nr, titel: d.titel, waffe: d.waffe, art: d.art, schuss: d.schuss || null } : null;
      e.fotoDigests = await Promise.all((e.fotos || []).map((f) => SB.hash(f)));
      // Wetter und Standort sind über eine eigene Prüfsumme abgesichert; so bleibt die Unterschrift gültig, wenn der Block im Backup fehlt
      if (e.wetter) e.wetterDigest = await SB.hash(JSON.stringify(e.wetter)); else delete e.wetterDigest;
      delete e.snapSerial;
      delete e.snapSerial;
      e.locked = true;
      e.lockedAt = SB.nowIso();
      e.hash = await SB.hash(SB.entries.canonical(e));
      e.audit = (e.audit || []).concat([{ at: e.lockedAt, aktion: 'gesperrt', hash: e.hash }]);
      return e;
    },
    // Status: 'ok' | 'bad' | 'zu' (Tresor geschlossen) | 'fehlt' (Seriennummer fehlt, bitte bei der Waffe nachtragen)
    async verifyStatus(e) {
      if (!e.locked || !e.hash) return 'bad';
      if (e.snapSerial === 'tresor') {
        const T = SB.tresor;
        if (T.zu()) return 'zu';
        const w = SB.waffen.get(e.waffeId), live = w ? w.serial || '' : '';
        const g = T.snapSerial(e.id), cands = [];
        if (g !== undefined) cands.push(g);
        if (live && cands.indexOf(live) < 0) cands.push(live);
        if (!cands.length) cands.push('');
        let treffer = null;
        for (const c of cands) if ((await SB.hash(SB.entries.canonical(e, c))) === e.hash) { treffer = c; break; }
        if (treffer === null) return g === undefined && !live ? 'fehlt' : 'bad';
        if (g === undefined) T.snapMerken(e.id, treffer);
      } else if ((await SB.hash(SB.entries.canonical(e))) !== e.hash) return 'bad';
      return (await SB.entries.restPruefen(e)) ? 'ok' : 'bad';
    },
    async verify(e) { return (await SB.entries.verifyStatus(e)) === 'ok'; },
    async restPruefen(e) {
      // Trefferbilder sind über Einzel-Prüfsummen abgesichert (fehlen sie, z. B. nach Backup ohne Bilder, gilt der Rest)
      const f = e.fotos || [], d = e.fotoDigests || [];
      for (let i = 0; i < f.length; i++) if ((await SB.hash(f[i])) !== d[i]) return false;
      if (e.wetter && (await SB.hash(JSON.stringify(e.wetter))) !== e.wetterDigest) return false;
      return true;
    },
    unlock(e) {
      e.audit = (e.audit || []).concat([{ at: SB.nowIso(), aktion: 'entsperrt', hash: e.hash }]);
      e.locked = false; e.lockedAt = null; e.hash = null; e.signatur = ''; delete e.fotoDigests; delete e.wetterDigest; delete e.snapSerial;
      return e;
    },
    waffeOf: (e) => SB.waffen.get(e.waffeId) || (e.waffeSnap && e.snapSerial === 'tresor' && SB.tresor && SB.tresor.snapSerial(e.id) !== undefined ? Object.assign({}, e.waffeSnap, { serial: SB.tresor.snapSerial(e.id) }) : e.waffeSnap) || null,
    discOf: (e) => SB.disc.get(e.disziplinId) || (e.discSnap ? Object.assign({ id: e.disziplinId }, e.discSnap) : null),
  };

  SB.ANLAESSE = [
    ['training', 'Training', ''],
    ['vm', 'Vereinsmeisterschaft', 'VM'],
    ['km', 'Kreismeisterschaft', 'Sonst.'],
    ['bm', 'Bezirksmeisterschaft', 'Sonst.'],
    ['lm', 'Landesmeisterschaft', 'WüM'],
    ['dm', 'Deutsche Meisterschaft', 'DM'],
    ['rwks', 'Rundenwettkampf (Sommerrunde)', 'RWK'],
    ['rwkw', 'Rundenwettkampf (Winterrunde)', 'RWK'],
    ['liga', 'Ligawettkampf', 'Liga'],
    ['sonst', 'Sonstiger Wettkampf', 'Sonst.'],
  ];
  SB.anlass = (k) => SB.ANLAESSE.find((a) => a[0] === k) || SB.ANLAESSE[0];
  // Farbstufe der Bestleistung nach Anlass (Textfarbe der Kachel). Nicht aufgeführte Anlässe: keine Farbe.
  SB.ANLASS_STUFE = { vm: 'bronze', rwks: 'bronze', rwkw: 'bronze', liga: 'bronze', km: 'silber', bm: 'silber', lm: 'gold', dm: 'gold' };
  SB.stufe = (k) => SB.ANLASS_STUFE[k] || '';
  SB.isWettkampf = (k) => k && k !== 'training';

  if (SB._wbkStart) { delete SB._wbkStart; if (SB.wbk.abgleich()) SB.persist(); }
})();
