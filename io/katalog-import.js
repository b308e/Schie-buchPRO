/* Katalog-Import je Verband: JSON (schiessbuch-katalog) und die Kennziffernlisten als Text (BDS Lang-/Kurzwaffen, DSB) */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  const K = (SB.katalog = {});

  const ART = { KW: 'KW', LW: 'LW', SG: 'SG' };
  const WBK = ['gruen', 'gelb', 'beide', 'offen', 'frei'];
  const EINH = ['ringe', 'treffer', 'punkte'];
  const VIS = ['offen', 'optik', 'beliebig'];
  const BAUART = ['pistole', 'revolver', 'revolver-sa', 'pistole-as', 'selbstlader', 'repetierer', 'einzellader', 'sonst'];
  const FORMAT = 'schiessbuch-katalog';

  // ---------- Hilfen ----------
  const num = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  };
  const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const gram = (s) => { const m = /(\d[\d.]*)\s*g\b/.exec(s || ''); return m ? +m[1].replace('.', '') : null; };

  // WBK-Regel: Kurzwaffen grün; Langwaffen grün bei Selbstlader / Vorderschaft-(Pump-)Repetierflinte, sonst gelb
  K.wbkRegel = function (art, text) {
    if (art === 'SG') return 'frei';
    if (art === 'KW') return 'gruen';
    return /Selbstlad|halbautomat|Semi Auto|\bSL\b|PCC|Carbine|Vorderschaft|(?<!Unterhebel)repetierflinte/i.test(text || '') ? 'gruen' : 'gelb';
  };

  // Tabellen mit " | " aus Text lesen; die Kopfzeile bestimmt die Spalten
  function table(text) {
    let cols = null;
    const rows = [];
    String(text).split(/\r?\n/).forEach((line) => {
      if (line.indexOf('|') < 0) return;
      const cells = line.split('|').map((x) => x.trim());
      if (/^(Kennziffer|Kennzahl)/i.test(cells[0])) { cols = cells.map((c) => c.toLowerCase()); return; }
      if (/^-+$/.test(cells[0]) || !cols) return;
      const r = { _first: cells[0] };
      cols.forEach((c, i) => (r[c] = cells[i] || ''));
      rows.push(r);
    });
    return rows;
  }
  const col = (r, key) => { const k = Object.keys(r).find((c) => c.indexOf(key) === 0); return k ? r[k] : ''; };

  function parseSchuss(s) {
    const txt = str(s);
    let m = /^(\d+)\s*x\s*(\d+)/i.exec(txt);
    if (m) return +m[1] * +m[2];
    m = /^(\d+)(?!\s*Schuss)/.exec(txt);
    if (m && !/Schuss pro Serie/i.test(txt)) return +m[1];
    return null;
  }
  function dsbPhasen(nr, anschlag, zeit) {
    if (/^2\.(40|41|45)$/.test(nr)) return ['Präzision', 'Duell'];
    if (nr === '2.17') return ['Präzision', 'Scheibengürtel'];
    if (/^2\.(18|5\d)$/.test(nr) && /150 Sek.*20 Sek/.test(zeit)) return ['Präzision', 'Duell'];
    if (nr === '2.60') return ['150 Sek.', '20 Sek.', '10 Sek.'];
    if (/^4\.(10|20)$/.test(nr)) return ['Langsamlauf', 'Schnelllauf'];
    if (/knieend.*liegend.*stehend|3 x \d+/.test(anschlag) && /^1\.(20|40|5\d|60|7\d|59)$/.test(nr)) return ['Kniend', 'Liegend', 'Stehend'];
    return [];
  }
  function dsbVisier(tx, geraet) {
    if (geraet || !tx) return null;
    const zf = /Zielfernrohr|ZF|Optik/i.test(tx), off = /Kimme|Diopter|Korn|offene|Laufschiene/i.test(tx);
    return zf && off ? 'beliebig' : zf ? 'optik' : 'offen';
  }
  function dsbLauf(tx) {
    const mi = /min\.?\s*([\d,]+)/i.exec(tx || ''), ma = /max\.?\s*([\d,]+)/i.exec(tx || '');
    const n = (x) => (x ? +x[1].replace(',', '.') : null);
    return mi || ma ? { min: n(mi), max: n(ma) } : null;
  }
  function einheitVon(titel, waffe) {
    const s = titel + ' ' + waffe;
    if (/Wurfscheibe|Fallscheiben|Silhouetten|Field Target/i.test(s)) return 'treffer';
    if (/IPSC|Steel Challenge|Western|Speed/i.test(s)) return 'punkte';
    return 'ringe';
  }

  // ---------- Textlisten ----------
  function parseBds(text, kw) {
    const recs = [];
    table(text).forEach((r) => {
      const nrs = r._first.split('/').map((x) => x.trim()).filter(Boolean);
      if (!/^\d{4,5}$/.test(nrs[0] || '')) return;
      const vis = r.beliebig ? 'beliebig' : r.optik ? 'optik' : r.offen ? 'offen' : null;
      const rec = { src: 'BDS', nr: nrs[0], abzug: gram(r.abzug), maxGew: gram(r['max.gew.']), visier: vis, _titel: r.disziplin || '', _waffe: r.waffe || '', art: kw ? 'KW' : 'LW' };
      if (nrs[1]) rec.nr2 = nrs[1];
      if (r['min.impuls']) rec.minImpuls = r['min.impuls'];
      recs.push(rec);
    });
    return recs;
  }
  function parseDsb(text) {
    const recs = [];
    table(text).forEach((r) => {
      const kenn = r._first;
      if (!/^\d\.\d+/.test(kenn)) return;
      const parts = kenn.split('/').map((x) => x.trim());
      const nr = parts[0];
      const titel = col(r, 'wettbewerb'), waffenart = col(r, 'waffenart'), lauf = col(r, 'lauflänge'), visier = col(r, 'visierung');
      const kaliber = col(r, 'kaliber'), distanz = col(r, 'distanz'), anschlag = col(r, 'anschlag'), schuesse = col(r, 'schüsse'), zeit = col(r, 'zeitvorgabe'), scheibe = col(r, 'scheibe'), beschr = col(r, 'beschreibung');
      const geraet = /^5\./.test(nr) ? 'armbrust' : /^6\./.test(nr) ? 'bogen' : null;
      const art = geraet ? 'SG' : /^Kurzwaffe/.test(waffenart) ? 'KW' : /^Langwaffe/.test(waffenart) ? 'LW' : /pistol/i.test(titel) ? 'KW' : 'LW';
      const detail = waffenart.replace(/^(Kurzwaffe|Langwaffe)\/?/, '');
      let wbk = 'gruen', abg = false;
      if (geraet || /^4,5 mm/.test(kaliber)) wbk = 'frei';
      else if (/^7\./.test(nr)) { wbk = 'offen'; abg = true; }
      else if (art === 'KW') { if (/^2\.2[01]$/.test(nr)) { wbk = 'gelb'; abg = true; } }
      else { wbk = /Selbstlad/i.test(waffenart + ' ' + titel) ? 'gruen' : 'gelb'; abg = true; }
      const ph = dsbPhasen(nr, anschlag, zeit), lf = dsbLauf(lauf), vs = dsbVisier(visier, geraet);
      const rec = {
        src: 'DSB', nr, titel, waffe: [detail, kaliber].filter(Boolean).join(' · '), art, wbk,
        einheit: /^3\./.test(nr) ? 'treffer' : 'ringe', schuss: parseSchuss(schuesse),
        info: { lauf, visier, kaliber, distanz, anschlag, schuesse, zeit, scheibe, beschr },
      };
      if (parts[1]) rec.nr2 = parts[1];
      if (geraet) rec.geraet = geraet;
      if (abg) rec.wbkAbgeleitet = true;
      if (ph.length) rec.phasen = ph;
      if (lf) rec.lauf = lf;
      if (vs) rec.visier = vs;
      recs.push(rec);
    });
    return recs;
  }

  // ---------- JSON ----------
  const pick = (o, keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return undefined; };
  function fromJsonItem(o, verband) {
    if (!o || typeof o !== 'object') return null;
    const nr = str(pick(o, ['nr', 'kennziffer', 'kennzahl', 'kennnummer', 'number']));
    if (!nr) return null;
    const rec = { src: str(pick(o, ['src', 'verband', 'quelle'])) || verband, nr };
    rec.titel = str(pick(o, ['titel', 'disziplin', 'wettbewerb', 'name', 'title']));
    rec.waffe = str(pick(o, ['waffe', 'waffenart', 'geraet_text']));
    const nr2 = str(pick(o, ['nr2', 'kennziffer2']));
    if (nr2) rec.nr2 = nr2;
    const art = str(pick(o, ['art', 'waffenart_kurz'])).toUpperCase();
    if (ART[art]) rec.art = art;
    else if (/kurz/i.test(art)) rec.art = 'KW'; else if (/lang/i.test(art)) rec.art = 'LW';
    const wbk = str(pick(o, ['wbk'])).toLowerCase().replace('ü', 'ue').replace('grün', 'gruen');
    if (WBK.indexOf(wbk) >= 0) rec.wbk = wbk;
    else if (o.gruen === true || o.gelb === true) rec.wbk = o.gruen && o.gelb ? 'beide' : o.gruen ? 'gruen' : 'gelb';
    const ein = str(pick(o, ['einheit'])).toLowerCase();
    if (EINH.indexOf(ein) >= 0) rec.einheit = ein;
    const sch = num(pick(o, ['schuss', 'schuesse', 'schusszahl']));
    if (sch !== null && sch > 0) rec.schuss = Math.round(sch);
    if (Array.isArray(o.phasen)) rec.phasen = o.phasen.map(str).filter(Boolean);
    const ab = num(pick(o, ['abzug', 'abzugsgewicht']));
    if (ab !== null) rec.abzug = ab;
    const mg = num(pick(o, ['maxGew', 'maxgew', 'max_gewicht', 'maxGewicht', 'gewicht']));
    if (mg !== null) rec.maxGew = mg;
    const mi = str(pick(o, ['minImpuls', 'min_impuls', 'impuls']));
    if (mi) rec.minImpuls = mi;
    const vs = str(pick(o, ['visier', 'visierung'])).toLowerCase();
    if (VIS.indexOf(vs) >= 0) rec.visier = vs;
    else if (/optik|zf|zielfernrohr/.test(vs) && !/offen|kimme|diopter/.test(vs)) rec.visier = 'optik';
    else if (/offen|kimme|diopter|korn/.test(vs)) rec.visier = /optik|zf|zielfernrohr|beliebig/.test(vs) ? 'beliebig' : 'offen';
    if (o.lauf && typeof o.lauf === 'object') rec.lauf = { min: num(o.lauf.min), max: num(o.lauf.max) };
    if (o.laufRevolver && typeof o.laufRevolver === 'object') rec.laufRevolver = { min: num(o.laufRevolver.min), max: num(o.laufRevolver.max) };
    if (o.visierLaenge && typeof o.visierLaenge === 'object' && num(o.visierLaenge.min)) rec.visierLaenge = { min: num(o.visierLaenge.min) };
    if (o.visierLinie && typeof o.visierLinie === 'object' && num(o.visierLinie.max)) rec.visierLinie = { max: num(o.visierLinie.max) };
    { const hb = num(o.halb), kd = num(o.kinder), mw = num(o.maxWert); if (hb > 0) rec.halb = Math.round(hb); if (kd > 0) rec.kinder = Math.round(kd); if (mw > 0) rec.maxWert = mw; }
    if (o.geraet === 'armbrust' || o.geraet === 'bogen') { rec.geraet = o.geraet; rec.art = 'SG'; }
    if (o.wbkAbgeleitet) rec.wbkAbgeleitet = true;
    // Regeln für Waffenhinweise (optional): Freie Klasse, Kompensator erlaubt, höchste Griffart, keine Bedürfnisbescheinigung
    if (o.fk === true) rec.fk = true;
    if (o.fk30 === true) rec.fk30 = true;
    if (o.keinBed === true) rec.keinBed = true;
    const km = str(o.komp).toLowerCase();
    if (km === 'ja' || km === 'nein') rec.komp = km;
    const gr = str(o.griff).toLowerCase();
    if (['standard', 'einseitig', 'frei'].indexOf(gr) >= 0) rec.griff = gr;
    // Langwaffen (optional, wie im eingebauten Katalog): erlaubte Visierungsarten, Vergrößerung, Anschlag, Schaft, Riemen, Zweibein, Magazinkoppler
    const erl = str(o.erl).toLowerCase();
    if (/^[odz]{1,3}$/.test(erl)) rec.erl = erl;
    if (o.vergr && typeof o.vergr === 'object') { const mx = num(o.vergr.max), mn = num(o.vergr.min); if (mx || mn) rec.vergr = Object.assign(mn ? { min: mn } : {}, mx ? { max: mx } : {}); }
    if (['liegend', 'voranschlag', 'aufgelegt', 'spezial', 'stehend', 'angestrichen'].indexOf(str(o.anschlag)) >= 0) rec.anschlag = str(o.anschlag);
    if (['handel', 'beliebig', 'original'].indexOf(str(o.schaft)) >= 0) rec.schaft = str(o.schaft);
    if (typeof o.riemen === 'boolean') rec.riemen = o.riemen;
    if (o.zb === 0 || o.zb === 1) rec.zb = o.zb;
    if (o.koppler === 0 || o.koppler === 2) rec.koppler = o.koppler;
    if (o.opt === true) rec.opt = true;
    if (Array.isArray(o.orig)) rec.orig = o.orig.filter((x) => ['g', 'v', 's'].indexOf(x) >= 0);
    // Bauart und Magazin (optional): erlaubte Bauarten der Waffe, Magazin-/Trommelkapazität in Patronen, auch für eine zweite Waffenart zugelassen
    if (Array.isArray(o.bauart)) { const b = o.bauart.filter((x) => BAUART.indexOf(x) >= 0); if (b.length) rec.bauart = b; }
    if (o.mag && typeof o.mag === 'object') { const mn = num(o.mag.min), mx = num(o.mag.max); if (mn || mx) rec.mag = Object.assign(mn ? { min: mn } : {}, mx ? { max: mx } : {}); }
    if (Array.isArray(o.artAuch)) { const a = o.artAuch.filter((x) => x === 'KW' || x === 'LW'); if (a.length) rec.artAuch = a; }
    if (typeof o.note === 'string' && o.note.trim()) rec.note = o.note.trim();
    if (o.info && typeof o.info === 'object') rec.info = o.info;
    return rec;
  }
  function parseJson(text, verbandFallback) {
    let j;
    try { j = JSON.parse(text); } catch (e) { throw new Error(t('Die Datei ist kein gültiges JSON.')); }
    let list = null, meta = {};
    if (Array.isArray(j)) list = j;
    else if (j && typeof j === 'object') {
      list = j.disziplinen || j.disciplines || j.items || j.katalog || j.data;
      meta = { verband: str(j.verband || j.src || j.quelle), stand: str(j.stand || j.version_stand || j.date) };
      if (j.format && j.format !== FORMAT) throw new Error(t('Unbekanntes Format: {f}', { f: String(j.format) }));
    }
    if (!Array.isArray(list)) throw new Error(t('Keine Disziplinliste gefunden.'));
    const verband = meta.verband || verbandFallback || '';
    const recs = [];
    list.forEach((o) => { const r = fromJsonItem(o, verband); if (r && r.src) recs.push(r); });
    return { kind: 'json', verband, stand: meta.stand || '', records: recs, skipped: list.length - recs.length };
  }

  // Datei erkennen und lesen
  K.parse = function (text, verbandFallback) {
    const tx = String(text || '').replace(/^﻿/, '');
    if (/^\s*[\[{]/.test(tx)) return parseJson(tx, verbandFallback);
    const head = tx.split(/\r?\n/).slice(0, 8).join(' ');
    let kind, recs, verband;
    if (/DSB/.test(head) && /Kennzahl/.test(tx)) { kind = 'dsb'; verband = 'DSB'; recs = parseDsb(tx); }
    else if (/BDS/.test(head) || /Kennziffer\s*\|\s*Gr/i.test(tx)) { const kw = /Kurzwaffen/i.test(head); kind = kw ? 'bds-kurz' : 'bds-lang'; verband = 'BDS'; recs = parseBds(tx, kw); }
    else throw new Error(t('Dateiformat nicht erkannt. Erwartet: JSON (schiessbuch-katalog) oder eine Kennziffernliste als Textdatei.'));
    const m = /Stand:?\s*([^\r\n]+)/.exec(tx);
    return { kind, verband, stand: m ? m[1].trim() : '', records: recs, skipped: 0 };
  };

  // ---------- Abgleich & Übernahme ----------
  const FIELDS = ['titel', 'waffe', 'nr2', 'art', 'wbk', 'wbkAbgeleitet', 'einheit', 'schuss', 'halb', 'kinder', 'maxWert', 'visierLinie', 'phasen', 'abzug', 'maxGew', 'minImpuls', 'visier', 'lauf', 'laufRevolver', 'visierLaenge', 'geraet', 'info', 'fk', 'fk30', 'komp', 'griff', 'keinBed', 'erl', 'vergr', 'anschlag', 'schaft', 'riemen', 'zb', 'koppler', 'opt', 'orig', 'note', 'bauart', 'mag', 'artAuch'];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  K.plan = function (parsed, verbandOverride) {
    const base = SB.disc.baseList();
    const items = [];
    const counts = { neu: 0, aktualisiert: 0, gleich: 0 };
    const verbaende = new Set();
    parsed.records.forEach((rec0) => {
      const rec = Object.assign({}, rec0);
      if (verbandOverride) rec.src = verbandOverride;
      if (!rec.src || rec.src === 'Eigene') return;
      verbaende.add(rec.src);
      const ex = base.find((d) => d.src === rec.src && (d.nr === rec.nr || (d.nr2 && d.nr2 === rec.nr) || (rec.nr2 && d.nr === rec.nr2)));
      let merged;
      if (ex) {
        merged = Object.assign({}, ex);
        FIELDS.forEach((k) => { if (rec[k] !== undefined && rec[k] !== null && !(k === 'titel' && !rec[k]) && !(k === 'waffe' && !rec[k])) merged[k] = rec[k]; });
        if (rec.wbk && !rec.wbkAbgeleitet) delete merged.wbkAbgeleitet;
        if (ex.wbk === 'beide' && parsed.kind.indexOf('bds') === 0) merged.wbk = 'beide';
      } else {
        const art = rec.art || 'KW';
        const titel = rec.titel || rec._titel || rec.src;
        const waffe = rec.waffe || rec._waffe || '';
        merged = Object.assign({ id: rec.src.toLowerCase() + '-' + rec.nr.replace(/\s+/g, ''), src: rec.src, nr: rec.nr, schuss: null }, { titel, waffe, art });
        FIELDS.forEach((k) => { if (rec[k] !== undefined && rec[k] !== null) merged[k] = rec[k]; });
        merged.titel = titel; merged.waffe = waffe;
        if (!merged.einheit) merged.einheit = einheitVon(titel, waffe);
        if (!merged.wbk) { merged.wbk = K.wbkRegel(art, waffe + ' ' + titel); if (art === 'LW') merged.wbkAbgeleitet = true; }
        if (!merged.art) merged.art = art;
      }
      let status;
      if (!ex) status = 'neu';
      else if (same(merged, ex)) status = 'gleich';
      else status = 'aktualisiert';
      counts[status]++;
      items.push({ rec, existing: ex, merged, status });
    });
    return { items, counts, verbaende: Array.from(verbaende), kind: parsed.kind, stand: parsed.stand, skipped: parsed.skipped || 0 };
  };

  K.apply = function (plan) {
    const imp = SB.state.disz.imp;
    let n = 0;
    plan.items.forEach((it) => {
      if (it.status === 'gleich') return;
      imp[it.merged.id] = it.merged;
      n++;
    });
    const meta = SB.state.disz.impMeta;
    plan.verbaende.forEach((v) => { meta[v] = { stand: plan.stand || '', datum: SB.nowIso(), kind: plan.kind, n: plan.items.filter((i) => i.merged.src === v && i.status !== 'gleich').length + ((meta[v] && meta[v].n) || 0) }; });
    SB.save();
    return n;
  };

  // importierte Daten eines Verbands wieder entfernen (eingebauter Katalog gilt wieder)
  K.remove = function (verband) {
    const imp = SB.state.disz.imp;
    Object.keys(imp).forEach((id) => { if (imp[id].src === verband && !imp[id]._teil) delete imp[id]; });
    delete SB.state.disz.impMeta[verband];
    SB.save();
  };

  // Export eines Verbands als Importdatei
  K.exportJson = function (verband) {
    const list = SB.disc.baseList().filter((d) => d.src === verband).map((d) => {
      const o = SB.clone(d);
      return o;
    });
    const meta = SB.state.disz.impMeta[verband] || {};
    return JSON.stringify({ format: FORMAT, version: 1, verband, stand: meta.stand || '', erzeugt: SB.nowIso(), disziplinen: list }, null, 1);
  };

  // Backup-Dialog: Katalogdateien (JSON) erkennen und an den Katalog-Import weiterreichen
  SB.io.register({
    id: 'katalog',
    import: {
      order: 20,
      detect: (text) => /"format"\s*:\s*"schiessbuch-katalog"/.test(String(text).slice(0, 400)),
      run: (text, f) => { SB.openKatalogImport(f); },
    },
  });
})();
