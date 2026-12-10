/* Nachweise: Quartalslogik und DIN-A4-Druckansichten (Modus A, B, C) */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t, esc = SB.esc;

  SB.PRINT_CSS = `
.a4.ue{font-size:10.5pt;line-height:1.45;padding:18mm 20mm}.a4.ue h1{text-align:center;font-size:16pt;margin:0 0 2mm}.ue-unter{text-align:center;font-size:10.5pt;margin:0 auto 9mm;max-width:140mm}.a4.ue h2{font:700 10.5pt Arial,Helvetica,sans-serif;margin:0 0 2mm}.ue-zeile{display:grid;grid-template-columns:32mm 1fr;align-items:end;min-height:9mm;margin:0 0 1mm}.ue-zeile small{font-size:9.5pt;color:#111}.ue-zeile span{border-bottom:.5pt solid #111;padding:0 1mm .6mm;font-size:11pt}.ue-text{margin:5mm 0}.ue-tab{width:100%;border-collapse:collapse;margin:2mm 0 4mm}.a4 .ue-tab th,.a4 .ue-tab td{border:.6pt solid #111;padding:1.4mm 1.6mm;text-align:left;vertical-align:top}.a4 .ue-tab th{font-size:9pt;font-weight:700;background:#f2f2f2}.a4 .ue-tab td{height:8.5mm;font-size:10pt}.ue-dat{display:inline-block;min-width:26mm;border-bottom:.5pt solid #111;text-align:center}.ue-sig{display:grid;grid-template-columns:1fr 1fr;gap:16mm;margin-top:22mm}.ue-sig div{border-top:.5pt solid #111;padding-top:1.2mm;font-size:8.5pt}
*{box-sizing:border-box}
.a4{width:210mm;background:#fff;color:#111;font:9.5pt/1.35 Arial,Helvetica,sans-serif;padding:11mm 12mm 12mm;margin:0 auto 12px;box-shadow:0 2px 12px rgba(0,0,0,.35);position:relative;text-align:left}
.a4.fix{height:296mm;overflow:hidden}
.a4.quer{width:297mm}
.a4.quer.fix{height:209mm}
.a4 h1{font:700 13pt/1.2 Arial,Helvetica,sans-serif;margin:0 0 1mm;color:#111}
.a4 .sub{font-size:8.4pt;color:#444;margin:0 0 3mm}
.a4 .kopf2{display:grid;grid-template-columns:1fr 1fr;gap:2mm 8mm;margin:2mm 0 3mm}
.a4 .kopf2 div{border-bottom:.5pt solid #111;padding:.8mm 0 .6mm;min-height:8.5mm;font-size:10pt}
.a4 .kopf2 small{display:block;font-size:6.8pt;color:#555;line-height:1.1}
.a4 table{border-collapse:collapse;width:100%;table-layout:fixed}
.a4 th,.a4 td{border:.5pt solid #222;padding:.7mm 1.3mm;vertical-align:middle;font-size:8.3pt;overflow:hidden;word-wrap:break-word}
.a4 th{background:#e8e8e8;text-align:left;font-weight:700;font-size:7.6pt;line-height:1.15}
.a4 tr{page-break-inside:avoid;break-inside:avoid}
.a4 thead{display:table-header-group}
.a4 .r{text-align:right}
.a4 .c{text-align:center}
.a4 .cb{display:inline-block;width:3mm;height:3mm;border:.5pt solid #111;vertical-align:-.6mm;margin-right:.7mm;position:relative}
.a4 .cb.on::after{content:"\\00d7";position:absolute;left:0;right:0;top:-.5mm;text-align:center;font-size:9pt;line-height:4mm;font-weight:700}
.a4 .sig{height:5.8mm;max-width:28mm;object-fit:contain;display:block}
.a4 .small{font-size:6.6pt;color:#333;line-height:1.15}
.a4 .hinw{font-size:7.4pt;color:#333;margin:2.2mm 0;line-height:1.3}
.a4 .unterschriften{display:grid;grid-template-columns:.8fr 1.3fr 1.3fr;gap:7mm;margin-top:9mm}
.a4 .unterschriften div{border-top:.5pt solid #111;padding-top:1mm;font-size:7.4pt;min-height:9mm}
.a4 .fuss{font-size:6.6pt;color:#555;margin-top:3mm;line-height:1.25}
.a4 .serien{font-size:7pt;color:#444;line-height:1.2;margin-top:.4mm}
.a4 .tot td{font-weight:700;background:#f3f3f3}
.a4 .fotos{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin-top:4mm}
.a4 .fotos figure{margin:0;break-inside:avoid;page-break-inside:avoid}
.a4 .fotos img{width:100%;max-height:105mm;object-fit:contain;border:.5pt solid #888;background:#fafafa}
.a4 .fotos figcaption{font-size:7.4pt;color:#333}
.a4 .neu{page-break-before:always;break-before:page}
@media print{.a4.flow{padding:0!important;width:auto!important;box-shadow:none!important}}
`;

  // ---------- Hilfen ----------
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = SB.isoDate;
  function endOfMonth(y, m) { return new Date(y, m + 1, 0); }

  SB.nachweis = {
    // 8 Quartale, ältestes zuerst; period 0 = älterer, 1 = jüngerer 12-Monatszeitraum
    quarters(refIso, mode) {
      const R = SB.parseDate(refIso) || new Date();
      const out = [];
      if (mode === 'rolling') {
        for (let j = 7; j >= 0; j--) {
          const to = SB.addMonths(R, -3 * j);
          const from = SB.addMonths(R, -3 * (j + 1));
          from.setDate(from.getDate() + 1);
          out.push({ from, to, label: SB.fmtDate(iso(from)) + ' – ' + SB.fmtDate(iso(to)), period: j >= 4 ? 0 : 1 });
        }
        return out;
      }
      const qIdx = R.getFullYear() * 4 + Math.floor(R.getMonth() / 3);
      for (let k = 0; k < 8; k++) {
        const q = qIdx - 7 + k, y = Math.floor(q / 4), qq = ((q % 4) + 4) % 4;
        out.push({ from: new Date(y, qq * 3, 1), to: endOfMonth(y, qq * 3 + 2), label: 'Q' + (qq + 1) + '/' + y, period: k < 4 ? 0 : 1 });
      }
      return out;
    },
    // Besitznachweis (§ 14 Abs. 4 WaffG): je Quartal ein Termin, sonst sechs Termine je 12 Monate
    besitz(o) {
      const qs = SB.nachweis.quarters(o.ref, o.mode);
      const lo = qs[0].from, hi = qs[7].to;
      const cands = SB.state.eintraege.filter((e) => {
        const d = SB.parseDate(e.datum);
        if (!d || d < lo || d > hi) return false;
        const w = SB.entries.waffeOf(e);
        if (!w) return false;
        if (o.art && w.art !== o.art) return false;
        if (o.waffeId && e.waffeId !== o.waffeId) return false;
        return SB.calc.entry(e).shots > 0;
      });
      const rank = (e) => (e.locked ? 1 : 0);
      const qOf = (e) => { const d = SB.parseDate(e.datum); return qs.findIndex((q) => d >= q.from && d <= q.to); };
      const perQ = qs.map((q, i) => cands.filter((e) => qOf(e) === i).sort((a, b) => rank(b) - rank(a) || b.datum.localeCompare(a.datum)));
      const periods = [0, 1].map((p) => {
        const idx = [0, 1, 2, 3].map((k) => p * 4 + k);
        const covered = idx.filter((i) => perQ[i].length).length;
        const have = idx.reduce((s, i) => s + perQ[i].length, 0);
        const complete = covered === 4;
        const ok = complete || have >= 6;
        let picked = [];
        if (complete) picked = idx.map((i) => perQ[i][0]);
        else {
          idx.forEach((i) => { if (perQ[i].length) picked.push(perQ[i][0]); });
          const rest = idx.reduce((a, i) => a.concat(perQ[i].slice(1)), []).sort((a, b) => rank(b) - rank(a) || b.datum.localeCompare(a.datum));
          while (picked.length < 6 && rest.length) picked.push(rest.shift());
        }
        return { idx, covered, have, complete, ok, needed: complete ? 4 : 6, picked };
      });
      const rows = periods.reduce((a, p) => a.concat(p.picked), []).sort((a, b) => a.datum.localeCompare(b.datum));
      return { quarters: qs, perQ: perQ.map((a) => a.length), periods, rows, unsigned: rows.filter((e) => !e.locked).length };
    },
    // Wettkampfnachweis Überkontingent (§ 14 Abs. 5 WaffG)
    wettkampf(o) {
      const rows = [], excluded = [];
      const from = o.from ? SB.parseDate(o.from) : null, to = o.to ? SB.parseDate(o.to) : null;
      SB.entries.sorted().reverse().forEach((e) => {
        const d = SB.parseDate(e.datum);
        if (!d || (from && d < from) || (to && d > to)) return;
        if (o.waffen && o.waffen.length && o.waffen.indexOf(e.waffeId) < 0) return;
        const ds = SB.entries.discOf(e);
        let why = '';
        if (!SB.isWettkampf(e.anlass)) why = t('kein Wettkampf (Training)');
        else if (e.programm === 'frei') why = t('Programm „Frei/Training“ – mindestens Halbprogramm nötig');
        else if (ds && ds.art === 'SG') why = t('Armbrust/Bogen – keine Schusswaffe');
        else if (ds && ds.src === 'BDS' && !o.bds) why = t('BDS-Disziplin – im WSV-Formular nur DSB-SpO/Liste B anerkannt');
        else if (!ds) why = t('keine Disziplin gewählt');
        else {
          const p = SB.calc.programmShots(ds);
          const sh = SB.calc.entry(e).shots;
          if (p && sh < p.halb) why = t('nur {a} von {b} Schuss (Halbprogramm)', { a: sh, b: p.halb });
        }
        if (why) excluded.push({ e, why }); else rows.push(e);
      });
      return { rows, excluded, unsigned: rows.filter((e) => !e.locked).length };
    },
  };

  // ---------- Waffenüberlassungsschein (§ 12 Abs. 1 Nr. 1 WaffG, ab 0.17) ----------
  // Zweck a: Bedürfnis (Training, Wettkampf, Jagd), höchstens 30 Kalendertage (Vorgabe des Nutzers, strenger als „ein Monat“ in den meisten Monaten).
  // Zweck b: sichere Verwahrung oder Beförderung, keine Höchstfrist, aber ein festes Ende (BT-Drs. 14/7758).
  SB.UEB_MAX_TAGE = 30;
  SB.ueberlassung = {
    // Waffen, die überlassen werden können: erlaubnispflichtig und einer WBK im Profil zugeordnet
    waffen: () => SB.waffen.list().filter((w) => w.erlaubnis !== 'frei' && SB.wbk.ofWaffe(w)),
    tage(von, bis) {
      const a = SB.parseDate(von), b = SB.parseDate(bis);
      return a && b ? Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5) : null;
    },
    // Prüfung: fehler verhindern den Druck, hinweis wird angezeigt
    pruefen(o) {
      const f = [], hw = [];
      const ws = (o.waffen || []).filter((id) => SB.waffen.get(id));
      if (!ws.length) f.push(t('Bitte mindestens eine Waffe auswählen.'));
      if (!o.von) f.push(t('Bitte das Datum „vom“ eintragen.'));
      if (o.zweck === 'b') {
        hw.push(t('§ 12 Abs. 1 Nr. 1 b WaffG: Überlassung „vorübergehend zum Zwecke der sicheren Verwahrung oder der Beförderung“. Eine Höchstfrist gibt es nicht. Das Ende muss aber „von vornherein festgelegt oder zumindest absehbar sein“ (Begründung BT-Drs. 14/7758).'));
        if (!o.bis) f.push(t('Bitte ein Rückgabedatum („bis zum“) eintragen. Auch bei Verwahrung und Beförderung muss das Ende festgelegt sein.'));
      } else if (!o.bis) f.push(t('Bitte das Datum „bis zum“ eintragen.'));
      const d = o.von && o.bis ? SB.ueberlassung.tage(o.von, o.bis) : null;
      if (d != null && d < 0) f.push(t('Das Datum „bis zum“ liegt vor dem Datum „vom“.'));
      if (o.zweck !== 'b' && d != null && d > SB.UEB_MAX_TAGE) f.push(t('Zeitraum zu lang ({n} Tage). § 12 Abs. 1 Nr. 1 a WaffG erlaubt die Überlassung „lediglich vorübergehend, höchstens aber für einen Monat für einen von seinem Bedürfnis umfassten Zweck oder im Zusammenhang damit“. Die App lässt höchstens {m} Kalendertage zu. Für eine längere Überlassung den Zweck auf „Verwahrung oder Beförderung“ (Nr. 1 b) umstellen oder die Überlassung vorher mit der Waffenbehörde abstimmen.', { n: d, m: SB.UEB_MAX_TAGE }));
      return { fehler: f, hinweis: hw, tage: d, waffen: ws };
    },
  };

  // ---------- gemeinsame Bausteine ----------
  function profil() {
    const P = SB.state.profile;
    const name = [(P.titel ? P.titel + ' ' : '') + (P.name || ''), P.vorname].filter(Boolean).join(', ');
    const v = P.verein;
    const wsv = (v.verbaende || []).find((x) => /wsv/i.test(x.verband)) || (v.verbaende || [])[0] || {};
    return { name, verein: (wsv.nr ? wsv.nr + ', ' : '') + (v.name || ''), v, P };
  }
  const wname = (w) => (w.hersteller && w.name && w.name.toLowerCase().indexOf(w.hersteller.toLowerCase()) === 0 ? w.name : [w.hersteller, w.name].filter(Boolean).join(' '));
  const cb = (on) => '<span class="cb' + (on ? ' on' : '') + '"></span>';
  const kopfFeld = (label, val) => '<div><small>' + esc(label) + '</small>' + esc(val || '') + '</div>';
  function sigCell(e) {
    if (!e || !e.locked) return '';
    return (SB.bildOk(e.signatur) ? '<img class="sig" src="' + esc(e.signatur) + '" alt="">' : '') + '<div class="small">' + esc(e.aufsicht || '') + '</div>';
  }
  const hinweisFuss = () => '<div class="fuss">' + esc(t('Vorbefüllt mit der Schießbuch-App. Ort/Datum sowie Stempel und Unterschriften von Vorstand und Bedürfnisbeauftragtem werden handschriftlich ergänzt. Der Aufbau folgt dem WSV-Vordruck; maßgeblich ist das jeweils aktuelle Originalformular des Verbands.')) + '</div>';
  const unterschriften = () => '<div class="unterschriften"><div>' + esc(t('Ort / Datum')) + '</div><div>' + esc(t('Stempel & Unterschrift des Vorstandes lt. Vereinsregister')) + '</div><div>' + esc(t('Stempel & Unterschrift Bedürfnisbeauftragter')) + '</div></div>';

  // ---------- Modus B: Besitznachweis ----------
  SB.print = {
    buildB(o) {
      const r = SB.nachweis.besitz(o), pr = profil();
      const rows = r.rows.slice(0, 24);
      let body = '';
      for (let i = 0; i < 24; i++) {
        const e = rows[i];
        if (!e) { body += '<tr style="height:7.3mm"><td></td><td></td><td></td><td></td><td></td><td></td></tr>'; continue; }
        const w = SB.entries.waffeOf(e) || {};
        body += '<tr style="height:7.3mm"><td>' + esc(SB.fmtDate(e.datum)) + '</td><td>' + cb(w.art === 'KW') + 'KW ' + cb(w.art === 'LW') + 'LW<div class="small">' + esc(wname(w)) + '</div></td><td>' + esc(w.serial || '') + '</td><td>' + esc(w.kaliber || '') + '</td><td class="r">' + SB.calc.entry(e).shots + '</td><td>' + sigCell(e) + '</td></tr>';
      }
      const html = '<div class="a4 fix"><h1>' + esc(t('Nachweis der Sportschützeneigenschaften')) + '</h1><div class="sub">' + esc(t('Anlage zum Bedürfnisantrag zum weiteren Besitz einer Waffe nach § 14 Abs. 4 WaffG')) + '</div>' +
        '<div class="kopf2">' + kopfFeld(t('Name, Vorname'), pr.name) + kopfFeld(t('Vereinsnr., Verein'), pr.verein) + '</div>' +
        '<table><colgroup><col style="width:19mm"><col style="width:50mm"><col style="width:31mm"><col style="width:23mm"><col style="width:20mm"><col></colgroup><thead><tr><th>' + esc(t('Datum')) + '</th><th>' + esc(t('Art / Waffe')) + '</th><th>' + esc(t('Seriennummer')) + '</th><th>' + esc(t('Kaliber')) + '</th><th class="r">' + esc(t('Schusszahl')) + '</th><th>' + esc(t('Unterschrift des zuständigen Schießleiters')) + '</th></tr></thead><tbody>' + body + '</tbody></table>' +
        '<div class="hinw">' + esc(t('Erforderlich: je ein Trainingstermin pro Quartal in den letzten zwei 12-Monatszeiträumen (24 Monate rückwirkend) mit einer eigenen Schusswaffe der Kategorie Kurzwaffe und/oder Langwaffe. Bei Fehlquartalen (z. B. Verletzung, Urlaub, Krankheit, Studium) sind sechs Trainingstermine je 12-Monatszeitraum nötig. Die Waffen müssen als eigene Waffen dokumentiert sein.')) + '</div>' +
        '<div class="hinw">' + esc(t('Die Angaben wurden wahrheitsgemäß gemacht. Die unterzeichnenden Schießleiter sind vom Verein beauftragt, die Schießtage zu leiten.')) + '</div>' +
        unterschriften() + hinweisFuss() + '</div>';
      return { html, landscape: false, title: t('Besitznachweis § 14 Abs. 4 WaffG'), file: 'Besitznachweis' };
    },

    // ---------- Modus C: Wettkampfnachweis ----------
    buildC(o) {
      const r = SB.nachweis.wettkampf(o), pr = profil();
      const PER = 13;
      const pages = [];
      const rows = r.rows;
      const n = Math.max(1, Math.ceil(rows.length / PER));
      for (let pg = 0; pg < n; pg++) {
        let body = '';
        for (let i = 0; i < PER; i++) {
          const e = rows[pg * PER + i];
          if (!e) { body += '<tr style="height:8mm">' + '<td></td>'.repeat(9) + '</tr>'; continue; }
          const w = SB.entries.waffeOf(e) || {}, d = SB.entries.discOf(e) || {};
          body += '<tr style="height:8mm"><td>' + esc(SB.fmtDate(e.datum)) + '</td><td class="c">' + esc(SB.anlass(e.anlass)[2]) + '</td><td>' + esc(d.src === 'BDS' ? 'BDS ' + (d.nr || '') : d.nr || '') + '</td><td>' + esc(w.hersteller || '') + '</td><td>' + esc(w.name || '') + '</td><td>' + esc(w.serial || '') + '</td><td>' + esc(e.munition || w.kaliber || '') + '</td><td>' + sigCell(e) + '</td><td></td></tr>';
        }
        pages.push('<div class="a4 quer fix"><h1>' + esc(t('Wettkampfnachweis für Überkontingentwaffen gem. § 14 Abs. 5 WaffG')) + '</h1><div class="sub">' + esc(t('zum Nachweis des Bedürfnisses zum Erwerb und zum weiteren Besitz')) + (n > 1 ? ' · ' + esc(t('Blatt {a} von {b}', { a: pg + 1, b: n })) : '') + '</div>' +
          '<div class="kopf2">' + kopfFeld(t('Name, Vorname'), pr.name) + kopfFeld(t('Vereinsnr., Verein'), pr.verein) + '</div>' +
          '<table><colgroup><col style="width:22mm"><col style="width:19mm"><col style="width:22mm"><col style="width:30mm"><col style="width:38mm"><col style="width:38mm"><col style="width:30mm"><col><col style="width:22mm"></colgroup><thead><tr><th>' + esc(t('Datum')) + '</th><th class="c">' + esc(t('Wettkampf')) + '</th><th>' + esc(t('Disziplin-Nr.')) + '</th><th>' + esc(t('Hersteller')) + '</th><th>' + esc(t('Modell')) + '</th><th>' + esc(t('Herstellungs- / Seriennummer')) + '</th><th>' + esc(t('Bezeichnung der Munition')) + '</th><th>' + esc(t('Unterschrift Aufsicht, Schießleitung oder Waffenkontrolle')) + '</th><th>' + esc(t('Stempel oder Marke')) + '</th></tr></thead><tbody>' + body + '</tbody></table>' +
          '<div class="hinw">' + esc(t('Wettkampf: VM = Vereinsmeisterschaft, WüM = Württembergische Meisterschaft, DM = Deutsche Meisterschaft, RWK = Rundenwettkampf, Liga = Ligawettkampf, Sonst. = sonstige Wettkämpfe nach DSB-Sportordnung oder Liste B. Anerkannt werden nur Wettkämpfe, die mindestens den Umfang eines Halbprogramms haben.')) + '</div>' +
          unterschriften() + hinweisFuss() + '</div>');
      }
      return { html: pages.join(''), landscape: true, title: t('Wettkampfnachweis § 14 Abs. 5 WaffG'), file: 'Wettkampfnachweis' };
    },

    // ---------- Modus D: Waffenüberlassungsschein ----------
    buildD(o) {
      const P = SB.state.profile, E = o.empf || {};
      const b = o.zweck === 'b';
      const zf = b ? '1 b' : '1 a';
      const zeile = (label, val) => '<div class="ue-zeile"><small>' + esc(label) + '</small><span>' + esc(val || '') + '</span></div>';
      const ws = (o.waffen || []).map((id) => SB.waffen.get(id)).filter(Boolean);
      const ROWS = Math.max(6, ws.length);
      let body = '';
      for (let i = 0; i < ROWS; i++) {
        const w = ws[i], k = w ? SB.wbk.ofWaffe(w) : null;
        body += '<tr>' + (w ? '<td>' + esc(k ? k.nr : w.wbkNr || '') + '</td><td>' + esc(k ? k.behoerde : '') + '</td><td>' + esc(wname(w) + (w.kaliber ? ', ' + w.kaliber : '')) + '</td><td>' + esc(w.serial || '') + '</td>' : '<td></td><td></td><td></td><td></td>') + '</tr>';
      }
      const dat = (x) => '<b class="ue-dat">' + esc(x ? SB.fmtDate(x) : '') + '</b>';
      const zweck = b
        ? esc(t('zur sicheren Verwahrung bzw. zur Beförderung vom')) + ' ' + dat(o.von) + ' ' + esc(t('bis zum')) + ' ' + dat(o.bis) + ' <b>' + esc(t('(Ende festgelegt)')) + '</b>'
        : esc(t('für einen vom Bedürfnis umfassten Zweck bzw. im Zusammenhang damit vom')) + ' ' + dat(o.von) + ' ' + esc(t('bis zum')) + ' ' + dat(o.bis) + ' <b>' + esc(t('(nicht länger als einen Monat!)')) + '</b>';
      const html = '<div class="a4 fix ue">' +
        '<h1>' + esc(t('Waffenüberlassungsschein')) + '</h1>' +
        '<div class="ue-unter">' + esc(t('Vorübergehende Überlassung erlaubnispflichtiger Schusswaffen im Rahmen des § 12 Abs. 1 Ziffer {z} Waffengesetz (WaffG)', { z: zf })) + '</div>' +
        '<h2>' + esc(t('Der Berechtigte/Waffenbesitzkarteninhaber (Überlasser)')) + '</h2>' +
        zeile(t('Name, Vorname'), [(P.titel ? P.titel + ' ' : '') + (P.name || ''), P.vorname].filter(Boolean).join(', ')) + zeile(t('Straße'), P.strasse) + zeile(t('PLZ/Ort'), [P.plz, P.ort].filter(Boolean).join(' ')) +
        '<p class="ue-text">' + esc(t('überlässt dem Waffenbesitzkarteninhaber/sonstigen Berechtigten (Empfänger)')) + '</p>' +
        zeile(t('Name, Vorname'), E.name) + zeile(t('Straße'), E.strasse) + zeile(t('PLZ/Ort'), E.ort) +
        '<p class="ue-text">' + esc(t('die nachfolgend aufgeführten Schusswaffen einschließlich der dazugehörigen Munition')) + '</p>' +
        '<table class="ue-tab"><colgroup><col style="width:34mm"><col style="width:46mm"><col><col style="width:38mm"></colgroup><thead><tr><th>' + esc(t('WBK-Nr. des Überlassers')) + '</th><th>' + esc(t('ausstellende Behörde')) + '</th><th>' + esc(t('Hersteller oder Modell')) + '</th><th>' + esc(t('Herstellungsnummer')) + '</th></tr></thead><tbody>' + body + '</tbody></table>' +
        '<p class="ue-text">' + zweck + '</p>' +
        '<p class="ue-text"><b>' + esc(t('Die Schusswaffen und die Munition dürfen nicht an Dritte weitergegeben werden.')) + '</b></p>' +
        '<p class="ue-text">' + esc(t('Der Empfänger hat eine Kopie der Waffenbesitzkarte(n) des Überlassers erhalten und ist auf § 12 Abs. 1 Ziffer {z}, Ziffer 5, Abs. 2 Ziffer 1 und § 36 WaffG hingewiesen worden.', { z: zf })) + '</p>' +
        '<div class="ue-sig"><div>' + esc(t('(Datum, Unterschrift des Überlassers)')) + '</div><div>' + esc(t('(Datum, Unterschrift des Empfängers)')) + '</div></div>' +
        '</div>';
      return { html: html.replace(/§ /g, '§\u00a0').replace(/Abs\. /g, 'Abs.\u00a0'), landscape: false, title: t('Waffenüberlassungsschein'), file: 'Waffenueberlassungsschein' };
    },

    // ---------- Modus A: Persönliches Schießbuch ----------
    buildA(o) {
      const pr = profil();
      const from = o.from ? SB.parseDate(o.from) : null, to = o.to ? SB.parseDate(o.to) : null;
      const list = SB.entries.sorted().reverse().filter((e) => {
        const d = SB.parseDate(e.datum);
        if (from && d < from) return false;
        if (to && d > to) return false;
        if (o.waffeId && e.waffeId !== o.waffeId) return false;
        if (o.onlyLocked && !e.locked) return false;
        return true;
      });
      let sumShots = 0, sumRings = 0;
      const body = list.map((e) => {
        const c = SB.calc.entry(e), w = SB.entries.waffeOf(e) || {}, d = SB.entries.discOf(e);
        sumShots += c.shots; sumRings += c.rings;
        const ser = o.serien && e.erfassung !== 'gesamt' ? e.phasen.map((p) => {
          const v = (p.serien || []).filter((s) => s.ringe != null).map((s) => SB.fmtNum(s.ringe));
          return v.length ? esc(p.name) + ': ' + v.join(' · ') : '';
        }).filter(Boolean).join(' | ') : '';
        return '<tr><td>' + esc(SB.fmtDate(e.datum)) + '<div class="small">' + esc(e.ort || '') + '</div></td><td>' + esc(w.name || '') + '<div class="small">' + esc([w.kaliber, w.serial ? 'SN ' + w.serial : ''].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(d ? SB.disc.label(d) : '') + (ser ? '<div class="serien">' + ser + '</div>' : '') + '</td><td>' + esc(SB.isWettkampf(e.anlass) ? t(SB.anlass(e.anlass)[1]) : t('Training')) + '<div class="small">' + esc({ voll: t('Vollprogramm'), halb: t('Halbprogramm'), frei: t('Frei / Training') }[e.programm] || '') + '</div></td><td class="r">' + c.shots + '</td><td class="r">' + (c.scored ? SB.fmtNum(c.rings) : '–') + '</td><td>' + sigCell(e) + '</td></tr>';
      }).join('');
      const zeitraum = (o.from || o.to) ? (o.from ? SB.fmtDate(o.from) : '…') + ' – ' + (o.to ? SB.fmtDate(o.to) : '…') : t('gesamter Zeitraum');
      const mitglied = (pr.P.mitgliedschaften || []).filter((m) => m.nr).map((m) => m.verband + ' ' + m.nr).join(' · ');
      let html = '<div class="a4 flow"><h1>' + esc(t('Persönliches Schießbuch')) + '</h1><div class="sub">' + esc(t('Zeitraum: {z}', { z: zeitraum })) + ' · ' + esc(t('erstellt am {d}', { d: SB.fmtDate(SB.today()) })) + '</div>' +
        '<div class="kopf2">' + kopfFeld(t('Name, Vorname'), pr.name) + kopfFeld(t('Verein'), [pr.v.name, [pr.v.strasse, [pr.v.plz, pr.v.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', ')) +
        kopfFeld(t('Anschrift'), [pr.P.strasse, [pr.P.plz, pr.P.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')) + kopfFeld(t('Mitgliedsnummern'), mitglied) + '</div>' +
        '<table><colgroup><col style="width:25mm"><col style="width:33mm"><col><col style="width:31mm"><col style="width:13mm"><col style="width:14mm"><col style="width:24mm"></colgroup><thead><tr><th>' + esc(t('Datum')) + ' / ' + esc(t('Schießstätte')) + '</th><th>' + esc(t('Waffe')) + '</th><th>' + esc(t('Disziplin')) + '</th><th>' + esc(t('Anlass')) + '</th><th class="r">' + esc(t('Schuss')) + '</th><th class="r">' + esc(t('Ringe')) + '</th><th>' + esc(t('Aufsicht')) + '</th></tr></thead><tbody>' +
        (body || '<tr><td colspan="7" class="c" style="padding:6mm">' + esc(t('Keine Einträge im gewählten Zeitraum.')) + '</td></tr>') +
        '<tr class="tot"><td colspan="4">' + esc(t('Summe: {n} Termine', { n: list.length })) + '</td><td class="r">' + sumShots + '</td><td class="r">' + SB.fmtNum(sumRings) + '</td><td></td></tr></tbody></table>' +
        '<div class="fuss">' + esc(t('Eintrag „unterschrieben“: abgeschlossene Einträge tragen Name und Unterschrift der Standaufsicht.')) + '</div></div>';
      if (o.fotos) {
        const withPhotos = list.filter((e) => e.fotos && e.fotos.length);
        if (withPhotos.length) {
          html += '<div class="a4 flow neu"><h1>' + esc(t('Trefferbilder')) + '</h1><div class="fotos">' + withPhotos.map((e) => e.fotos.filter(SB.bildOk).map((src) => '<figure><img src="' + esc(src) + '" alt=""><figcaption>' + esc(SB.fmtDate(e.datum) + ' · ' + (SB.entries.discOf(e) ? SB.disc.label(SB.entries.discOf(e)) : '')) + '</figcaption></figure>').join('')).join('') + '</div></div>';
        }
      }
      return { html, landscape: false, flow: true, title: t('Persönliches Schießbuch'), file: 'Schiessbuch' };
    },

    // Vollständiges Standalone-HTML-Dokument (druckbar, mobil skalierend)
    document(built) {
      return SB.withLang(built.lang || SB.lang, () => SB.print._document(built));
    },
    _document(built) {
      const w = built.landscape ? 1123 : 794;
      const btnLabel = t('Drucken / als PDF speichern');
      return '<!doctype html><html lang="' + SB.lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(built.title) + '</title><style>' +
        'html,body{margin:0;background:#6b7075;font-family:Arial,Helvetica,sans-serif}.bar{position:sticky;top:0;z-index:5;background:#171B1F;color:#fff;padding:8px 12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.bar button{font:inherit;padding:8px 14px;border-radius:6px;border:0;background:#C9993A;color:#171B1F;font-weight:700;cursor:pointer}.wrap{padding:10px 0;transform-origin:top left;width:' + w + 'px}' +
        SB.PRINT_CSS + '@page{size:A4 ' + (built.landscape ? 'landscape' : 'portrait') + ';margin:' + (built.flow ? '12mm 12mm 14mm' : '0') + '}' +
        '@media print{html,body{background:#fff}.bar{display:none}.wrap{transform:none!important;padding:0;width:auto!important}.a4{margin:0!important;box-shadow:none!important;page-break-after:always;break-after:page}.a4:last-child{page-break-after:auto;break-after:auto}}' +
        '</style></head><body><div class="bar"><button onclick="window.print()">' + esc(btnLabel) + '</button><span>' + esc(built.title) + '</span></div><div class="wrap" id="wrap">' + built.html + '</div><script>(function(){var w=document.getElementById("wrap"),W=' + w + ';function f(){var k=Math.min(1,(window.innerWidth-4)/W);w.style.transform="scale("+k+")";document.body.style.height=(w.offsetHeight*k+60)+"px"}window.addEventListener("resize",f);window.addEventListener("beforeprint",function(){w.style.transform="none";document.body.style.height="auto"});window.addEventListener("afterprint",f);f()})()</script></body></html>';
    },
  };

  // Amtliche Formulare (B, C) werden immer auf Deutsch erzeugt, das persönliche Schießbuch folgt der App-Sprache
  ['buildB', 'buildC', 'buildD'].forEach((k) => {
    const fn = SB.print[k];
    SB.print[k] = (o) => { const b = SB.withLang('de', () => fn(o)); b.lang = 'de'; return b; };
  });
  const fnA = SB.print.buildA;
  SB.print.buildA = (o) => { const b = fnA(o); b.lang = SB.lang; return b; };
})();
