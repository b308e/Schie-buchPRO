/* Tabelle (CSV, Semikolon, UTF-8): Export aller Einträge, Import als neue Einträge */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t;

  const CSV_HEAD = ['ID', 'Datum', 'Schießstätte', 'Waffe', 'Hersteller', 'Kaliber', 'Seriennummer', 'Art', 'Disziplin-Quelle', 'Disziplin-Nr', 'Disziplin', 'Anlass', 'Programm', 'Schuss', 'Ringe', 'Serien', 'Aufsicht', 'Gesperrt', 'Notiz', 'Munition', 'Wertung', 'Erfassung', 'Ablauf'];
  const q = (v) => {
    const s = v == null ? '' : String(v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  SB.csv = {
    toCSV() {
      const rows = [CSV_HEAD.join(';')];
      SB.entries.sorted().forEach((e) => {
        const w = SB.entries.waffeOf(e) || {}, d = SB.entries.discOf(e) || {}, c = SB.calc.entry(e);
        const serien = (e.phasen || []).map((p) => p.name + ':' + (p.serien || []).map((s) => (s.ringe == null || s.ringe === '' ? '' : s.ringe) + (+s.schuss !== 10 ? '/' + s.schuss : '')).join(',')).join('|');
        rows.push([e.id, e.datum, e.ort, w.name, w.hersteller, w.kaliber, w.serial, w.art, d.src, d.nr, d.titel, e.anlass, e.programm, c.shots, c.rings, serien, e.aufsicht, e.locked ? 'ja' : 'nein', (e.notiz || '').replace(/\r?\n/g, ' '), e.munition || '', e.wertung || '', e.erfassung === 'gesamt' ? 'gesamt' : '', SB.ablaufOf(e)].map(q).join(';'));
      });
      return '﻿' + rows.join('\r\n') + '\r\n';
    },
    parseLine(line) {
      const out = []; let cur = '', inq = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inq) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inq = false; } else cur += c; }
        else if (c === '"') inq = true;
        else if (c === ';') { out.push(cur); cur = ''; }
        else cur += c;
      }
      out.push(cur);
      return out;
    },
    splitRows(text) {
      const rows = []; let cur = '', inq = false;
      text = text.replace(/^﻿/, '');
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') inq = !inq;
        if ((c === '\n' || c === '\r') && !inq) { if (c === '\r' && text[i + 1] === '\n') i++; rows.push(cur); cur = ''; }
        else cur += c;
      }
      if (cur) rows.push(cur);
      return rows.filter((r) => r.trim() !== '');
    },
    fromCSV(text) {
      const rows = SB.csv.splitRows(text);
      if (!rows.length) throw new Error(t('Die CSV-Datei ist leer.'));
      const head = SB.csv.parseLine(rows[0]).map((s) => s.trim());
      if (head.indexOf('Datum') < 0) throw new Error(t('Die CSV-Datei hat keine Spalte „Datum“.'));
      const col = (r, n) => { const i = head.indexOf(n); return i >= 0 ? (r[i] || '').trim() : ''; };
      const res = { added: 0, skipped: 0, waffen: 0 };
      for (let i = 1; i < rows.length; i++) {
        const r = SB.csv.parseLine(rows[i]);
        const datum = col(r, 'Datum');
        const iso = /^\d{4}-\d{2}-\d{2}$/.test(datum) ? datum : (/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(datum) ? datum.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1') : '');
        if (!iso) { res.skipped++; continue; }
        const id = col(r, 'ID');
        if (id && SB.entries.get(id)) { res.skipped++; continue; }
        const e = SB.entries.blank();
        if (id) e.id = id;
        e.datum = iso;
        e.ort = col(r, 'Schießstätte');
        const serial = col(r, 'Seriennummer'), wname = col(r, 'Waffe');
        let w = SB.state.waffen.find((x) => (serial && x.serial === serial) || (!serial && wname && x.name === wname));
        if (!w && (wname || serial)) {
          w = SB.waffen.blank();
          w.name = wname || serial; w.hersteller = col(r, 'Hersteller'); w.kaliber = col(r, 'Kaliber'); w.serial = serial;
          w.art = col(r, 'Art') === 'LW' ? 'LW' : 'KW';
          SB.state.waffen.push(w); res.waffen++;
        }
        e.waffeId = w ? w.id : '';
        const src = col(r, 'Disziplin-Quelle'), nr = col(r, 'Disziplin-Nr');
        const d = nr ? SB.disc.list().find((x) => x.nr === nr && (!src || x.src === src)) : null;
        e.disziplinId = d ? d.id : '';
        e.anlass = SB.ANLAESSE.some((a) => a[0] === col(r, 'Anlass')) ? col(r, 'Anlass') : 'training';
        e.programm = ['voll', 'halb', 'frei'].indexOf(col(r, 'Programm')) >= 0 ? col(r, 'Programm') : 'frei';
        e.aufsicht = col(r, 'Aufsicht');
        e.notiz = col(r, 'Notiz');
        e.munition = col(r, 'Munition');
        // Ältere CSV-Dateien ohne Spalte „Wertung“: Feld weglassen (der Editor leitet sie aus den Werten ab)
        const wt = col(r, 'Wertung');
        if (wt === 'ganz' || wt === 'zehntel') e.wertung = wt; else delete e.wertung;
        if (col(r, 'Erfassung') === 'gesamt') e.erfassung = 'gesamt'; else delete e.erfassung;
        // Ablaufteil (ab 0.17): nur im Training gültig; ältere CSV-Dateien ohne Spalte bleiben vollständige Programme
        const ab = col(r, 'Ablauf');
        if (e.anlass === 'training' && SB.ABLAUF.indexOf(ab) >= 0) e.ablauf = ab; else delete e.ablauf;
        const serien = col(r, 'Serien');
        e.phasen = [];
        if (serien) {
          serien.split('|').forEach((ph) => {
            const k = ph.indexOf(':');
            const name = k >= 0 ? ph.slice(0, k) : 'Serien';
            const list = (k >= 0 ? ph.slice(k + 1) : ph).split(',').filter((s) => s !== '').map((s) => {
              const m = s.split('/');
              return { ringe: SB.parseNum(m[0]), schuss: m[1] ? +m[1] : 10 };
            });
            e.phasen.push({ name, serien: list });
          });
        } else {
          const sh = parseInt(col(r, 'Schuss'), 10) || 0, ri = SB.parseNum(col(r, 'Ringe'));
          e.phasen = [{ name: 'Serien', serien: ri != null && sh ? [{ ringe: ri, schuss: sh }] : [] }];
          if (ri == null) e.schussOhne = sh;
        }
        if (!e.phasen.length) e.phasen = [{ name: 'Serien', serien: [] }];
        SB.state.eintraege.push(e);
        res.added++;
      }
      SB.persist();
      return res;
    },
  };

  SB.io.register({
    id: 'csv',
    export: {
      order: 20, sek: true, label: () => t('Tabelle (CSV)'),
      run() { SB.download('schiessbuch_' + SB.today() + '.csv', SB.csv.toCSV(), 'text/csv;charset=utf-8'); SB.ui.toast(t('CSV gespeichert.')); },
    },
    import: {
      order: 90, // Auffangformat: alles, was kein JSON ist
      detect: () => true,
      async run(text) {
        const ui = SB.ui;
        if (!(await ui.confirm(t('CSV-Zeilen als neue Einträge importieren? Bereits vorhandene IDs werden übersprungen.'), { ok: t('Importieren') }))) return;
        const r = SB.csv.fromCSV(text);
        ui.toast(t('{a} Einträge importiert, {s} übersprungen.', { a: r.added, s: r.skipped }));
        ui.refresh();
      },
    },
  });
})();
