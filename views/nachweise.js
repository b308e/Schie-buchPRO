/* Nachweise & Druck: Modus A (Schießbuch), B (Besitznachweis), C (Wettkampfnachweis) */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;

  const S = (SB.nachwState = {
    modus: 'B',
    A: { from: '', to: '', waffeId: '', onlyLocked: false, serien: true, fotos: false },
    B: { ref: '', mode: '', art: '', waffeId: '' },
    C: { from: '', to: '', waffen: null, bds: false },
    // Überlassung: nur im Arbeitsspeicher, der Empfänger wird nicht gespeichert
    D: { zweck: 'a', von: '', bis: '', waffen: [], empf: { name: '', strasse: '', ort: '' } },
  });

  // Datum beim Leihschein: erst übernehmen, wenn das Jahr vollständig ist (sonst springt die Eingabe beim Tippen auf das Jahr 0002 …)
  const datumUeb = (v, fn) => h('input', { type: 'date', value: v || '', min: '1900-01-01', max: '2999-12-31', onblur: (e) => { const x = e.target.value; if (!x || +x.slice(0, 4) >= 1900) { if (x !== (v || '')) fn(x); } }, onchange: (e) => { const x = e.target.value; if (x && +x.slice(0, 4) >= 1900 && document.activeElement !== e.target) fn(x); } });
  const endeAuto = (von) => { const d = SB.parseDate(von); if (!d) return ''; d.setDate(d.getDate() + SB.UEB_MAX_TAGE); return SB.isoDate(d); };
  const dateIn = (v, fn) => h('input', { type: 'date', value: v || '', onchange: (e) => fn(e.target.value) });
  const check = (label, on, fn) =>
    h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '6px 0' } },
      h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!on, onchange: (e) => fn(e.target.checked) }),
      h('span', { style: { margin: 0, color: 'var(--ink)' } }, label));
  const waffenSelect = (val, fn) => ui.select([['', t('Alle Waffen')]].concat(SB.waffen.list(true).map((w) => [w.id, SB.waffen.label(w)])), val, fn);

  function cWaffen() {
    if (S.C.waffen) return S.C.waffen.filter((id) => SB.waffen.get(id));
    const all = SB.waffen.list(true), uk = all.filter((w) => w.ueberkontingent);
    return (uk.length ? uk : all).map((w) => w.id);
  }

  function options() {
    if (S.modus === 'A') return Object.assign({}, S.A);
    if (S.modus === 'B') {
      return { ref: S.B.ref || SB.today(), mode: S.B.mode || (SB.state.settings.quartal === 'rolling' ? 'rolling' : 'kalender'), art: S.B.art, waffeId: S.B.waffeId };
    }
    if (S.modus === 'D') return SB.clone(S.D);
    return { from: S.C.from, to: S.C.to, waffen: cWaffen(), bds: S.C.bds };
  }
  function build() {
    const o = options();
    return S.modus === 'A' ? SB.print.buildA(o) : S.modus === 'B' ? SB.print.buildB(o) : S.modus === 'D' ? SB.print.buildD(o) : SB.print.buildC(o);
  }

  // ---------- Vorschau / Druck / Export ----------
  function ensureStyles(built) {
    let s = document.getElementById('printCss');
    if (!s) { s = document.createElement('style'); s.id = 'printCss'; document.head.appendChild(s); }
    s.textContent = SB.PRINT_CSS;
    let p = document.getElementById('pageCss');
    if (!p) { p = document.createElement('style'); p.id = 'pageCss'; document.head.appendChild(p); }
    p.textContent = '@media print{@page{size:A4 ' + (built.landscape ? 'landscape' : 'portrait') + ';margin:' + (built.flow ? '12mm 12mm 14mm' : '0') + '}}';
  }
  function doPrint(built) {
    ensureStyles(built);
    const root = document.getElementById('printRoot');
    const wrap = h('div', { class: 'vorschau-skal', html: built.html });
    root.replaceChildren(wrap);
    root.hidden = false;
    const done = () => { window.removeEventListener('afterprint', done); root.hidden = true; root.replaceChildren(); };
    window.addEventListener('afterprint', done);
    setTimeout(() => { try { window.print(); } catch (e) { done(); } }, 80);
  }
  function fileName(built, ext) { return built.file + '_' + SB.today() + '.' + ext; }
  function doHtml(built) {
    SB.download(fileName(built, 'html'), SB.print.document(built), 'text/html;charset=utf-8');
    ui.toast(t('HTML-Druckdatei gespeichert – im Browser öffnen und „Drucken“ wählen.'));
  }
  function preview() {
    const built = build();
    ensureStyles(built);
    const W = built.landscape ? 1123 : 794;
    const skal = h('div', { class: 'vorschau-skal', style: { width: W + 'px' }, html: built.html });
    const holder = h('div', { style: { overflow: 'hidden', margin: '0 auto' } }, skal);
    const wrap = h('div', { class: 'vorschau-wrap' }, holder);
    const sh = ui.sheet({ title: built.title, body: wrap });
    sh.setFooter([
      h('button', { class: 'btn sek', type: 'button', onclick: () => doHtml(built) }, t('HTML-Datei')),
      h('button', { class: 'btn', type: 'button', onclick: () => doPrint(built) }, SB.icon('druck'), t('Drucken / PDF')),
    ]);
    const fit = () => {
      const avail = Math.max(240, wrap.clientWidth - 20);
      const k = Math.min(1, avail / W);
      skal.style.transform = 'scale(' + k + ')';
      holder.style.width = Math.round(W * k) + 'px';
      holder.style.height = Math.round(skal.offsetHeight * k) + 'px';
    };
    requestAnimationFrame(() => { fit(); setTimeout(fit, 150); });
    const onResize = () => { if (sh.closed) window.removeEventListener('resize', onResize); else fit(); };
    window.addEventListener('resize', onResize);
  }

  // ---------- Ansicht ----------
  function quarterBlock(r, p, title) {
    const per = r.periods[p];
    const boxes = per.idx.map((i) => {
      const q = r.quarters[i], n = r.perQ[i];
      const lab = S.B.mode === 'rolling' || (!S.B.mode && SB.state.settings.quartal === 'rolling')
        ? SB.monthNames()[q.to.getMonth()] + ' ' + String(q.to.getFullYear()).slice(2)
        : q.label;
      return h('div', { class: 'q ' + (n ? 'ok' : 'fehlt'), title: SB.fmtDate(SB.isoDate(q.from)) + ' – ' + SB.fmtDate(SB.isoDate(q.to)) }, h('b', { class: 'num' }, n), h('span', null, lab));
    });
    const msg = per.complete
      ? t('Alle 4 Quartale belegt – 4 Termine genügen.')
      : t('{c} von 4 Quartalen belegt – nötig sind 6 Termine, vorhanden: {n}.', { c: per.covered, n: per.have });
    return h('div', null,
      h('div', { class: 'muted', style: { fontSize: '13px', margin: '10px 0 2px' } }, title),
      h('div', { class: 'quartale' }, boxes),
      h('div', { class: 'hinweis ' + (per.ok ? 'ok' : 'warn'), style: { margin: '6px 0' } }, msg));
  }

  SB.views.nachweise = function (main) {
    main.append(h('div', { class: 'titelzeile' }, h('h2', null, t('Nachweise & Druck'))));
    main.append(ui.seg([['A', t('Schießbuch')], ['B', t('Besitz')], ['C', t('Wettkampf')], ['D', t('Überlassung')]], S.modus, (v) => { S.modus = v; ui.refresh(); }));

    const box = h('div', { style: { marginTop: '12px' } });
    main.append(box);

    if (S.modus === 'A') {
      box.append(
        h('p', { class: 'muted' }, t('Dein persönliches Schießbuch als DIN-A4-Liste: alle Termine mit Waffe, Disziplin, Ergebnis und Aufsicht.')),
        h('div', { class: 'zwei' },
          ui.field(t('Von'), dateIn(S.A.from, (v) => { S.A.from = v; ui.refresh(); })),
          ui.field(t('Bis'), dateIn(S.A.to, (v) => { S.A.to = v; ui.refresh(); }))),
        ui.field(t('Waffe'), waffenSelect(S.A.waffeId, (v) => { S.A.waffeId = v; ui.refresh(); })),
        check(t('Nur unterschriebene (gesperrte) Einträge'), S.A.onlyLocked, (v) => { S.A.onlyLocked = v; ui.refresh(); }),
        check(t('Einzelne Serienwerte mit ausgeben'), S.A.serien, (v) => { S.A.serien = v; ui.refresh(); }),
        check(t('Trefferbilder auf eigener Seite anhängen'), S.A.fotos, (v) => { S.A.fotos = v; ui.refresh(); }));
      const n = SB.state.eintraege.filter((e) => {
        const d = SB.parseDate(e.datum);
        return (!S.A.from || d >= SB.parseDate(S.A.from)) && (!S.A.to || d <= SB.parseDate(S.A.to)) && (!S.A.waffeId || e.waffeId === S.A.waffeId) && (!S.A.onlyLocked || e.locked);
      }).length;
      box.append(h('div', { class: 'hinweis' }, t('{n} Einträge im Ausdruck.', { n })));
    }

    if (S.modus === 'B') {
      const o = options();
      box.append(
        h('p', { class: 'muted' }, t('Besitznachweis für den weiteren Besitz (§ 14 Abs. 4 WaffG): über 24 Monate je Quartal ein Schießtermin, sonst sechs Termine je 12 Monate.')),
        h('div', { class: 'zwei' },
          ui.field(t('Stichtag (Ende)'), dateIn(S.B.ref || SB.today(), (v) => { S.B.ref = v; ui.refresh(); })),
          ui.field(t('Quartale'), ui.select([['kalender', t('Kalenderquartale')], ['rolling', t('Ab Stichtag (rollierend)')]], o.mode, (v) => { S.B.mode = v; ui.refresh(); }))),
        h('div', { class: 'f' }, h('span', null, t('Waffenkategorie')), ui.seg([['', t('Alle')], ['KW', t('Kurzwaffe')], ['LW', t('Langwaffe')]], S.B.art, (v) => { S.B.art = v; ui.refresh(); }),
          h('div', { class: 'hilfe' }, t('„Alle“ ergibt ein gemeinsames Blatt; je Kategorie getrennte Blätter.'))),
        ui.field(t('Waffe'), waffenSelect(S.B.waffeId, (v) => { S.B.waffeId = v; ui.refresh(); })));
      const r = SB.nachweis.besitz(o);
      box.append(quarterBlock(r, 0, t('Zeitraum 1 (älterer 12-Monatszeitraum)')), quarterBlock(r, 1, t('Zeitraum 2 (jüngerer 12-Monatszeitraum)')));
      box.append(h('div', { class: 'muted', style: { margin: '10px 0 4px', fontSize: '13px' } }, t('Übernommene Termine: {n} von 24 Zeilen', { n: r.rows.length })));
      if (r.rows.length) {
        box.append(h('div', { class: 'liste' }, r.rows.map((e) => {
          const w = SB.entries.waffeOf(e) || {};
          return h('button', { class: 'eintrag', type: 'button', onclick: () => SB.openEntry(e.id) },
            h('div', null, h('div', { class: 't1' }, SB.fmtDate(e.datum), ' ', h('span', { class: 'b' }, w.art || '?')), h('div', { class: 't2' }, SB.waffen.label(w))),
            h('div', { class: 'zahl' }, h('b', { class: 'num' }, SB.calc.entry(e).shots), h('span', null, e.locked ? t('unterschrieben') : t('offen'))));
        })));
      }
      if (r.unsigned) box.append(h('div', { class: 'hinweis warn' }, t('{n} Termine sind noch nicht in der App unterschrieben. Die Unterschriftszelle bleibt im Ausdruck leer – der Schießleiter kann dort von Hand unterschreiben.', { n: r.unsigned })));
      if (!r.periods[0].ok || !r.periods[1].ok) box.append(h('div', { class: 'hinweis warn' }, t('Für mindestens einen 12-Monatszeitraum reichen die erfassten Termine noch nicht aus.')));
    }

    if (S.modus === 'C') {
      box.append(
        h('p', { class: 'muted' }, t('Wettkampfnachweis für Überkontingentwaffen (§ 14 Abs. 5 WaffG): Wettkämpfe mit mindestens Halbprogramm nach DSB-Sportordnung.')),
        h('div', { class: 'zwei' },
          ui.field(t('Von'), dateIn(S.C.from, (v) => { S.C.from = v; ui.refresh(); })),
          ui.field(t('Bis'), dateIn(S.C.to, (v) => { S.C.to = v; ui.refresh(); }))));
      const ws = SB.waffen.list(true), sel = cWaffen();
      if (ws.length) {
        box.append(h('div', { class: 'f' }, h('span', null, t('Waffen im Nachweis')),
          h('div', { class: 'chips' }, ws.map((w) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(sel.indexOf(w.id) >= 0), onclick: () => {
            const cur = cWaffen(), i = cur.indexOf(w.id);
            if (i >= 0) cur.splice(i, 1); else cur.push(w.id);
            S.C.waffen = cur; ui.refresh();
          } }, SB.waffen.label(w) + (w.ueberkontingent ? ' ★' : ''))))));
      } else box.append(h('div', { class: 'hinweis' }, t('Lege zuerst eine Waffe im Waffenschrank an.')));
      box.append(check(t('BDS-Disziplinen trotzdem aufnehmen'), S.C.bds, (v) => { S.C.bds = v; ui.refresh(); }));
      const r = SB.nachweis.wettkampf(options());
      box.append(h('div', { class: 'hinweis ' + (r.rows.length ? 'ok' : 'warn') }, t('{n} anerkennbare Wettkämpfe, {x} nicht übernommen.', { n: r.rows.length, x: r.excluded.length })));
      if (r.unsigned) box.append(h('div', { class: 'hinweis warn' }, t('{n} Wettkämpfe sind noch nicht in der App unterschrieben; Aufsicht und Stempel können von Hand ergänzt werden.', { n: r.unsigned })));
      if (r.excluded.length) {
        box.append(h('details', { class: 'ausgeschlossen' }, h('summary', null, t('Nicht übernommene Einträge anzeigen')),
          h('div', { class: 'liste', style: { marginTop: '8px' } }, r.excluded.slice(0, 40).map((x) => h('button', { class: 'eintrag', type: 'button', onclick: () => SB.openEntry(x.e.id) },
            h('div', null, h('div', { class: 't1' }, SB.fmtDate(x.e.datum), ' · ', SB.waffen.label(SB.entries.waffeOf(x.e))), h('div', { class: 't2' }, x.why)))))));
      }
    }

    if (S.modus === 'D') {
      const D = S.D;
      // Start mit heute vorbelegt; Ende bei Zweck a automatisch Start + 30 Tage, bis es von Hand gesetzt wird
      if (!D.von) { D.von = SB.today(); if (!D.bisManuell) D.bis = D.zweck === 'a' ? endeAuto(D.von) : ''; }
      const tx = (obj, k, ph) => ui.text(obj[k], (v) => { obj[k] = v; }, { placeholder: ph || '', autocomplete: 'off' });
      box.append(
        h('p', { class: 'muted' }, t('Waffenüberlassungsschein für die vorübergehende Überlassung an einen anderen Berechtigten (§ 12 Abs. 1 Nr. 1 WaffG). Überlasser sind immer deine Angaben aus dem Profil.')),
        ui.field(t('Zweck der Überlassung'), ui.select([['a', t('Für einen vom Bedürfnis umfassten Zweck (Training, Wettkampf, Jagd) – § 12 Abs. 1 Nr. 1 a WaffG')], ['b', t('Zur sicheren Verwahrung oder Beförderung – § 12 Abs. 1 Nr. 1 b WaffG')]], D.zweck, (v) => { D.zweck = v; if (v === 'a' && !D.bisManuell) D.bis = endeAuto(D.von); ui.refresh(); })),
        h('div', { class: 'zwei' },
          ui.field(t('vom'), datumUeb(D.von, (v) => { D.von = v; if (!D.bisManuell) D.bis = endeAuto(v); ui.refresh(); })),
          ui.field(t('bis zum'), datumUeb(D.bis, (v) => { D.bis = v; D.bisManuell = !!v && v !== endeAuto(D.von); ui.refresh(); }))),
        h('h3', null, t('Empfänger')),
        ui.field(t('Name, Vorname'), tx(D.empf, 'name')),
        ui.field(t('Straße'), tx(D.empf, 'strasse')),
        ui.field(t('PLZ/Ort'), tx(D.empf, 'ort')),
        h('div', { class: 'hilfe' }, t('Die Angaben zum Empfänger werden nicht gespeichert.')));
      const ws = SB.ueberlassung.waffen();
      D.waffen = D.waffen.filter((id) => ws.some((w) => w.id === id));
      if (ws.length) {
        box.append(h('div', { class: 'f' }, h('span', null, t('Waffen')),
          h('div', { class: 'chips ue-waffen' }, ws.map((w) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(D.waffen.indexOf(w.id) >= 0), onclick: () => {
            const i = D.waffen.indexOf(w.id);
            if (i >= 0) D.waffen.splice(i, 1); else D.waffen.push(w.id);
            ui.refresh();
          } }, SB.waffen.label(w)))),
          h('div', { class: 'hilfe' }, t('Zur Auswahl stehen deine erlaubnispflichtigen Waffen mit zugeordneter WBK.'))));
      } else box.append(h('div', { class: 'hinweis warn' }, t('Keine Waffe mit zugeordneter WBK vorhanden. WBKs im Profil anlegen und den Waffen zuordnen.')));
      const pr = SB.ueberlassung.pruefen(D);
      pr.hinweis.forEach((x) => box.append(h('div', { class: 'hinweis ue-hinweis' }, x)));
      pr.fehler.forEach((x) => box.append(h('div', { class: 'hinweis warn ue-fehler' }, x)));
      if (pr.tage != null && pr.tage >= 0) box.append(h('div', { class: 'muted', style: { fontSize: '13px' } }, t('Zeitraum: {n} Kalendertage', { n: pr.tage })));
      const ok = !pr.fehler.length;
      box.append(h('div', { class: 'btnzeile voll' },
        h('button', { class: 'btn sek', type: 'button', disabled: !ok, onclick: () => doHtml(build()) }, SB.icon('backup'), t('HTML-Datei')),
        h('button', { class: 'btn', type: 'button', disabled: !ok, onclick: preview }, SB.icon('druck'), t('Vorschau & Druck'))));
      if (SB.lang === 'en') box.append(h('div', { class: 'hinweis' }, t('Der Überlassungsschein wird immer auf Deutsch erzeugt.')));
      box.append(h('div', { class: 'hinweis' }, t('Nachbildung des üblichen Behördenvordrucks. Der Empfänger erhält zusätzlich eine Kopie der WBK. Ob die Behörde dieses Formular akzeptiert, bitte im Zweifel vorab klären.')));
      return;
    }

    if (SB.lang === 'en' && S.modus !== 'A') box.append(h('div', { class: 'hinweis' }, t('Besitz- und Wettkampfnachweis werden immer auf Deutsch erzeugt (Behördenformular).')));
    const ok = SB.state.eintraege.length > 0;
    box.append(h('div', { class: 'btnzeile voll' },
      h('button', { class: 'btn sek', type: 'button', disabled: !ok, onclick: () => doHtml(build()) }, SB.icon('backup'), t('HTML-Datei')),
      h('button', { class: 'btn', type: 'button', disabled: !ok, onclick: preview }, SB.icon('druck'), t('Vorschau & Druck'))));
    box.append(h('div', { class: 'hinweis' }, t('Die Formulare sind Nachbildungen im Aufbau der WSV-Vordrucke. Maßgeblich ist das jeweils aktuelle Originalformular – bitte mit dem Verein abstimmen, welche Form die Behörde akzeptiert.')));
  };
})();
