/* Waffenschrank: Import/Export (CSV mit Semikolon oder JSON) */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;

  const HEAD = ['Name', 'Hersteller', 'Kaliber', 'Seriennummer', 'Art', 'Erlaubnis', 'Visierungen', 'Montiert', 'Haltepunkt', 'Gewicht_g', 'Abzug_g', 'Lauf_cm', 'WBK-Nr', 'Überkontingent', 'Startstand', 'Notiz', 'Kompensator', 'Griff', 'Vergroesserung_min', 'Vergroesserung_max', 'Magnifier', 'Zubehoer', 'Bauart', 'Magazin', 'Visier_cm', 'Laengeneinheit', 'Favorit_Disziplin'];
  const q = (v) => { const s = v == null ? '' : String(v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const ALIAS = {
    name: ['name', 'modell', 'bezeichnung', 'waffe'], hersteller: ['hersteller', 'marke'], kaliber: ['kaliber', 'kal.', 'kal'],
    serial: ['seriennummer', 'serial', 'sn', 'waffennummer', 'wnr'], art: ['art', 'waffenart', 'kategorie'], erlaubnis: ['erlaubnis', 'erlaubnispflicht'],
    visierungen: ['visierungen', 'visierung', 'visier'], montiert: ['montiert'], haltepunkt: ['haltepunkt'],
    gewicht: ['gewicht_g', 'gewicht', 'waffengewicht'], abzug: ['abzug_g', 'abzug', 'abzugsgewicht'], lauf: ['lauf_cm', 'lauf', 'lauflänge', 'lauflaenge'],
    wbkNr: ['wbk-nr', 'wbk', 'wbk-nummer', 'wbknr'], ueberkontingent: ['überkontingent', 'ueberkontingent'], startZaehler: ['startstand', 'startzähler', 'schüsse'], notiz: ['notiz', 'notizen', 'bemerkung'],
    kompensator: ['kompensator', 'mündungsbremse', 'muendungsbremse'], griff: ['griff'],
    vergrMin: ['vergroesserung_min', 'vergrößerung_min', 'vergrmin'], vergrMax: ['vergroesserung_max', 'vergrößerung_max', 'vergrmax'],
    magnifier: ['magnifier', 'vergrößerungsmodul', 'vergroesserungsmodul'], zubehoer: ['zubehoer', 'zubehör'],
    bauart: ['bauart', 'waffensystem'], visierLaenge: ['visier_cm', 'visierlaenge', 'visierlänge'], laengeEinheit: ['laengeneinheit', 'längeneinheit', 'einheit'], magazin: ['magazin', 'magazinkapazitaet', 'magazinkapazität', 'trommel'],
    favDisz: ['favorit_disziplin', 'favorit', 'favdisz', 'lieblingsdisziplin'],
  };
  // Zubehör in der CSV: typ:gewicht:ja|nein, mehrere mit | getrennt (z. B. zweibein:350:ja|riemen::nein); Typ = zweibein, schaftsporn, riemen, handstuetze, koppler, anschlagschaft, flimmer, sonst
  const ZTYP = { anschlagschaft: 'anschlagschaft', schulterstuetze: 'anschlagschaft', zweibein: 'zweibein', bipod: 'zweibein', schaftsporn: 'schaftsporn', monopod: 'schaftsporn', riemen: 'riemen', gewehrriemen: 'riemen', handstuetze: 'handstuetze', 'handstütze': 'handstuetze', koppler: 'koppler', magazinkoppler: 'koppler', flimmer: 'flimmer', flimmerband: 'flimmer', sonst: 'sonst', sonstiges: 'sonst' };
  const zubParse = (v) => {
    const list = Array.isArray(v) ? v : String(v == null ? '' : v).split('|').map((x) => { const p = x.split(':'); return { typ: p[0], gewicht: p[1], montiert: p[2] }; });
    const out = [];
    list.forEach((z) => {
      if (!z) return;
      const typ = ZTYP[String(z.typ == null ? '' : z.typ).trim().toLowerCase()];
      if (!typ) return;
      out.push({ typ, gewicht: num(z.gewicht), montiert: !/^(nein|0|false|aus|abgenommen)$/i.test(String(z.montiert == null ? '' : z.montiert).trim()) });
    });
    return out;
  };
  const zubText = (w) => SB.waffen.zub(w).map((z) => z.typ + ':' + (z.gewicht || '') + ':' + (z.montiert === false ? 'nein' : 'ja')).join('|');
  const VIS = { offen: 'offen', kimme: 'offen', diopter: 'diopter', optik: 'optik', zf: 'optik', zielfernrohr: 'optik', rotpunkt: 'rotpunkt', redot: 'rotpunkt', leuchtpunkt: 'rotpunkt' };
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
  const yes = (v) => /^(ja|1|true|x|yes|wahr)$/i.test(String(v == null ? '' : v).trim());

  // Favoriten-Disziplin: in der Datei als „Verband Kennziffer“ (z. B. „BDS 1101“, „DSB 2.40“); zugeordnet über den geladenen Katalog,
  // sonst über die Kennung (bds-1101), damit sie greift, sobald der Katalogteil geladen ist
  const favText = (w) => { const d = w.favDisz ? SB.disc.get(w.favDisz) : null; return d ? d.src + ' ' + d.nr : (w.favDisz || ''); };
  function favAus(v) {
    const x = String(v == null ? '' : v).trim();
    if (!x) return '';
    if (SB.disc.get(x)) return x;
    const d = SB.disc.list().find((y) => (y.src + ' ' + y.nr).toLowerCase() === x.toLowerCase());
    if (d) return d.id;
    const m = /^([A-Za-z]+)[\s-]+([\d.]+)$/.exec(x);
    return m ? m[1].toLowerCase() + '-' + m[2] : '';
  }
  function normalize(o) {
    const w = SB.waffen.blank();
    const g = (k) => { for (const a of ALIAS[k]) { for (const key in o) if (key.trim().toLowerCase() === a) { const v = o[key]; if (v !== undefined && v !== null && v !== '') return v; } } return ''; };
    w.name = String(g('name')).trim();
    if (!w.name) return null;
    w.hersteller = String(g('hersteller')).trim();
    w.kaliber = String(g('kaliber')).trim();
    w.serial = String(g('serial')).trim();
    const art = String(g('art')).trim().toLowerCase();
    w.art = /^(lw|lang)/.test(art) ? 'LW' : 'KW';
    const er = String(g('erlaubnis')).trim().toLowerCase();
    w.erlaubnis = /frei/.test(er) ? 'frei' : 'wbk';
    const vis = Array.isArray(g('visierungen')) ? g('visierungen') : String(g('visierungen')).split(/[,;|/]+/);
    const vs = [];
    vis.forEach((x) => { const k = VIS[String(x).trim().toLowerCase()]; if (k && vs.indexOf(k) < 0) vs.push(k); });
    if (vs.length) { w.visierungen = vs; w.visierung = vs[0]; }
    const mo = VIS[String(g('montiert')).trim().toLowerCase()];
    w.montiert = mo && w.visierungen.indexOf(mo) >= 0 ? mo : '';
    w.haltepunkt = /spiegel/i.test(String(g('haltepunkt'))) ? 'spiegel' : 'fleck';
    w.gewicht = num(g('gewicht')); w.abzug = num(g('abzug')); w.lauf = num(g('lauf'));
    w.vergrMin = num(g('vergrMin')); w.vergrMax = num(g('vergrMax')); w.magnifier = num(g('magnifier')); w.zubehoer = zubParse(g('zubehoer'));
    const ba = String(g('bauart')).trim().toLowerCase();
    w.bauart = /^(pistole|revolver|revolver-sa|selbstlader|repetierer|einzellader|sonst)$/.test(ba) ? ba : /single/.test(ba) ? 'revolver-sa' : /revolver/.test(ba) ? 'revolver' : /pistole/.test(ba) ? 'pistole' : /selbstlad|halbauto/.test(ba) ? 'selbstlader' : /repetier|unterhebel|vorderschaft/.test(ba) ? 'repetierer' : /einzel|kipp/.test(ba) ? 'einzellader' : '';
    w.magazin = num(g('magazin'));
    w.visierLaenge = num(g('visierLaenge'));
    w.laengeEinheit = /^(zoll|inch|in|")$/i.test(String(g('laengeEinheit')).trim()) ? 'zoll' : 'mm';
    w.favDisz = favAus(g('favDisz'));
    w.wbkNr = SB.tresor && SB.tresor.zu() ? '' : String(g('wbkNr')).trim();
    w.ueberkontingent = yes(g('ueberkontingent'));
    w.startZaehler = Math.max(0, parseInt(g('startZaehler'), 10) || 0);
    w.notiz = String(g('notiz')).trim();
    const ko = String(g('kompensator')).trim().toLowerCase();
    w.kompensator = /^(nein|keiner|ohne|kein)/.test(ko) ? 'nein' : /abnehm|entfernbar|wechsel/.test(ko) && !/nicht/.test(ko) ? 'abnehmbar' : /fest|nicht/.test(ko) ? 'fest' : '';
    const gr = String(g('griff')).trim().toLowerCase();
    w.griff = /form/.test(gr) ? 'form' : /einseitig|daumen/.test(gr) ? 'einseitig' : /standard|original|symmetr/.test(gr) ? 'standard' : '';
    return w;
  }

  SB.waffenIO = {
    toCSV() {
      const rows = [HEAD.join(';')];
      SB.waffen.list(true).forEach((w) => rows.push([w.name, w.hersteller, w.kaliber, w.serial, w.art, w.erlaubnis === 'frei' ? 'frei' : 'wbk', SB.waffen.sights(w).join(','), w.montiert || '', w.haltepunkt, w.gewicht, w.abzug, w.lauf, w.wbkNr, w.ueberkontingent ? 'ja' : 'nein', w.startZaehler || 0, (w.notiz || '').replace(/\r?\n/g, ' '), w.kompensator || '', w.griff || '', w.vergrMin, w.vergrMax, w.magnifier, zubText(w), w.bauart || '', w.magazin, w.visierLaenge, w.laengeEinheit === 'zoll' ? 'zoll' : 'mm', favText(w)].map(q).join(';')));
      return '﻿' + rows.join('\r\n') + '\r\n';
    },
    toJSON() { return JSON.stringify({ format: 'schiessbuch-waffen', version: 1, erzeugt: SB.nowIso(), waffen: SB.waffen.list(true).map((w) => { const k = SB.wbk.ofWaffe(w); return Object.assign({}, w, { wbkNr: k ? k.nr : '' }); }) }, null, 1); },
    parse(text) {
      const tx = String(text).replace(/^﻿/, '');
      let objs = [];
      if (/^\s*[\[{]/.test(tx)) {
        let j;
        try { j = JSON.parse(tx); } catch (e) { throw new Error(t('Die Datei ist kein gültiges JSON.')); }
        objs = Array.isArray(j) ? j : j.waffen || [];
        if (!Array.isArray(objs)) throw new Error(t('Keine Waffenliste gefunden.'));
      } else {
        const rows = SB.csv.splitRows(tx).filter((r) => r.trim());
        if (rows.length < 2) throw new Error(t('Keine Waffenliste gefunden.'));
        const sep = (rows[0].match(/;/g) || []).length >= (rows[0].match(/,/g) || []).length ? ';' : ',';
        const split = (line) => (sep === ';' ? SB.csv.parseLine(line) : parseComma(line));
        const head = split(rows[0]).map((s) => s.trim());
        for (let i = 1; i < rows.length; i++) { const r = split(rows[i]); const o = {}; head.forEach((k, j) => (o[k] = r[j])); objs.push(o); }
      }
      return objs.map(normalize).filter(Boolean);
    },
    // Abgleich: gleiche Seriennummer (bzw. ohne SN: Name + Kaliber) = dieselbe Waffe
    plan(list) {
      const cur = SB.waffen.list(true);
      const items = list.map((w) => {
        const ex = cur.find((x) => (w.serial && x.serial && x.serial.trim().toLowerCase() === w.serial.toLowerCase()) || (!w.serial && !x.serial && x.name.trim().toLowerCase() === w.name.toLowerCase() && (x.kaliber || '').trim().toLowerCase() === (w.kaliber || '').toLowerCase()));
        return { w, ex, status: ex ? 'vorhanden' : 'neu' };
      });
      return items;
    },
    apply(items, update) {
      let n = 0, u = 0;
      items.forEach((it) => {
        if (!it.ex) { SB.waffen.upsert(it.w); n++; }
        else if (update) {
          const m = Object.assign({}, it.ex);
          ['hersteller', 'kaliber', 'art', 'erlaubnis', 'visierungen', 'visierung', 'montiert', 'haltepunkt', 'gewicht', 'abzug', 'lauf', 'wbkNr', 'notiz', 'kompensator', 'griff', 'vergrMin', 'vergrMax', 'magnifier', 'zubehoer', 'bauart', 'magazin', 'visierLaenge', 'laengeEinheit', 'favDisz'].forEach((k) => { const v = it.w[k]; if (v !== null && v !== '' && !(Array.isArray(v) && !v.length)) m[k] = v; });
          SB.waffen.upsert(m); u++;
        }
      });
      return { n, u };
    },
  };
  function parseComma(line) {
    const out = []; let cur = '', inq = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inq) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; }
      else if (c === '"') inq = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  }

  SB.openWaffenIO = function () {
    const sh = ui.sheet({ title: t('Waffenschrank: Import/Export') });
    const out = h('div');
    let update = true;
    const show = (items) => {
      const neu = items.filter((i) => !i.ex).length, vor = items.length - neu;
      out.replaceChildren(
        h('div', { class: 'hinweis ok' }, t('{n} neu, {v} bereits vorhanden', { n: neu, v: vor })),
        h('div', { class: 'liste' }, items.slice(0, 8).map((i) => h('div', { class: 'eintrag', style: { cursor: 'default' } },
          h('div', null, h('div', { class: 't1' }, i.w.name, ' ', h('span', { class: 'b' }, i.w.art)), h('div', { class: 't2' }, [i.w.hersteller, i.w.kaliber, i.w.serial ? 'SN ' + i.w.serial : ''].filter(Boolean).join(' · '))),
          h('span', { class: 'b' }, i.ex ? t('vorhanden') : t('neu'))))),
        items.length > 8 ? h('div', { class: 'muted', style: { fontSize: '13px' } }, t('… und {n} weitere', { n: items.length - 8 })) : null,
        vor ? h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } }, h('input', { type: 'checkbox', checked: update, style: { width: '22px', height: '22px', minHeight: 0 }, onchange: (e) => { update = e.target.checked; } }), h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Vorhandene Waffen mit den Daten der Datei ergänzen (Schusszähler und Einträge bleiben unberührt)'))) : null,
        h('div', { class: 'btnzeile voll' }, h('button', { class: 'btn', type: 'button', disabled: !neu && !(vor && update), onclick: () => {
          const r = SB.waffenIO.apply(items, update);
          ui.toast(t('{n} Waffen angelegt, {u} ergänzt.', { n: r.n, u: r.u }));
          sh.close(true); ui.refresh();
        } }, t('Übernehmen'))));
    };
    sh.body.append(
      h('h3', { style: { marginTop: 0 } }, t('Exportieren')),
      h('div', { class: 'btnzeile' },
        h('button', { class: 'btn sek', type: 'button', onclick: async () => { if (SB.tresor.zu() && !(await SB.tresor.fragen())) return; SB.download('waffenschrank_' + SB.today() + '.csv', SB.waffenIO.toCSV(), 'text/csv;charset=utf-8'); } }, t('Tabelle (CSV)')),
        h('button', { class: 'btn sek', type: 'button', onclick: async () => { if (SB.tresor.zu() && !(await SB.tresor.fragen())) return; SB.download('waffenschrank_' + SB.today() + '.json', SB.waffenIO.toJSON(), 'application/json'); } }, t('JSON'))),
      h('h3', null, t('Importieren')),
      h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } }, t('CSV (Semikolon oder Komma, erste Zeile = Spaltenüberschriften wie beim Export) oder JSON. Gleiche Seriennummer = dieselbe Waffe, es entstehen keine Doppelten.')),
      h('div', { class: 'btnzeile' }, h('label', { class: 'btn', style: { cursor: 'pointer' } }, SB.icon('install'), t('Datei wählen (CSV oder JSON)'),
        h('input', { type: 'file', accept: '.csv,.json,.txt,text/csv,application/json,text/plain', hidden: true, onchange: async (ev) => {
          const f = ev.target.files && ev.target.files[0];
          ev.target.value = '';
          if (!f) return;
          try { const list = SB.waffenIO.parse(await SB.readFile(f)); if (!list.length) throw new Error(t('Keine Waffen mit Namen gefunden.')); show(SB.waffenIO.plan(list)); }
          catch (e) { out.replaceChildren(h('div', { class: 'hinweis warn' }, e.message)); }
        } }))),
      out);
  };
})();
