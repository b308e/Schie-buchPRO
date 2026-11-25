/* Statistik & Auswertung */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const NS = 'http://www.w3.org/2000/svg';
  const st = { disz: '', waffe: '', zeit: '12' };

  // points: [{date:Date, v:number, label}]; unit 'treffer' = Prozent, sonst Ringe/Punkte je Schuss
  function lineChart(points, unit) {
    const W = 640, H = 220, pl = 40, pr = 14, pt = 14, pb = 30;
    const pct = unit === 'treffer';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('Leistungsentwicklung'));
    const xs = points.map((p) => p.date.getTime());
    let x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    if (x1 === x0) { x0 -= 864e5 * 15; x1 += 864e5 * 15; }
    const vs = points.map((p) => p.v);
    const vmin = Math.min.apply(null, vs), vmax = Math.max.apply(null, vs);
    let lo, hi;
    if (pct) {
      lo = Math.max(0, Math.floor(vmin - 10)); hi = Math.min(100, Math.ceil(vmax + 5));
      let r = Math.max(20, Math.ceil((hi - lo) / 4) * 4);
      hi = lo + r;
      if (hi > 100) { hi = 100; lo = Math.max(0, 100 - r); }
    } else {
      // Ø je Schuss: Achse in halben Ringen, damit die Beschriftung mit einer Nachkommastelle auskommt
      lo = Math.max(0, Math.floor(vmin - 0.3)); hi = Math.ceil(vmax + 0.2);
      let r = Math.max(2, hi - lo);
      if (r % 2) r++;
      hi = lo + r;
    }
    const X = (x) => pl + ((x - x0) / (x1 - x0)) * (W - pl - pr);
    const Y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
    let s = '';
    for (let i = 0; i <= 4; i++) {
      const v = lo + ((hi - lo) * i) / 4;
      s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--linie)"/><text x="' + (pl - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + SB.fmtNum(v, pct ? 0 : 1) + '</text>';
    }
    const ticks = Math.min(5, points.length);
    for (let i = 0; i < ticks; i++) {
      const tx = x0 + ((x1 - x0) * i) / Math.max(1, ticks - 1);
      s += '<text x="' + X(tx) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="11" fill="var(--muted)">' + SB.fmtDate(SB.isoDate(new Date(tx))).replace(/^(\d{2}\.\d{2})\.\d{4}$/, '$1.').replace(/^\d{4}-(\d{2}-\d{2})$/, '$1') + '</text>';
    }
    const path = points.map((p, i) => (i ? 'L' : 'M') + X(p.date.getTime()).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
    s += '<path d="' + path + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>';
    // gleitender Durchschnitt (3)
    if (points.length >= 4) {
      const ma = points.map((p, i) => { const a = points.slice(Math.max(0, i - 2), i + 1); return { x: p.date.getTime(), v: a.reduce((q, r) => q + r.v, 0) / a.length }; });
      s += '<path d="' + ma.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ') + '" fill="none" stroke="var(--messing-f)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    points.forEach((p) => { s += '<circle cx="' + X(p.date.getTime()).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="4" fill="var(--papier)" stroke="var(--ink)" stroke-width="2"><title>' + SB.esc(p.label) + '</title></circle>'; });
    svg.innerHTML = s;
    return svg;
  }

  // Verstecktes Menü: langes Drücken (Touch/Maus), Rechtsklick oder Enter/Leertaste öffnen die Auswahl
  function longPress(el, fn) {
    let tm = null, sx = 0, sy = 0, fired = false;
    const clear = () => { if (tm) clearTimeout(tm); tm = null; };
    const fire = () => {
      if (fired) return;
      fired = true; clear();
      setTimeout(() => { fired = false; }, 600);
      fn();
    };
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button > 0) return;
      sx = ev.clientX; sy = ev.clientY; clear();
      tm = setTimeout(fire, 550);
    });
    el.addEventListener('pointermove', (ev) => { if (tm && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) clear(); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => el.addEventListener(n, clear));
    el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); fire(); });
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fire(); } });
  }

  // Disziplinauswahl für die Kennzahlen Ø und Bestleistung (gemerkt in den Einstellungen)
  function pickKennzahlDisc(all, current) {
    const cnt = {};
    all.forEach((e) => { if (e.disziplinId && SB.disc.get(e.disziplinId)) cnt[e.disziplinId] = (cnt[e.disziplinId] || 0) + 1; });
    const ids = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
    const sh = ui.sheet({ title: t('Disziplin für Ø und Bestleistung') });
    const choose = (id) => { SB.state.settings.statDisz = id; SB.persist(); sh.close(true); ui.refresh(); };
    const row = (id, label, sub) => h('button', { class: 'eintrag', type: 'button', 'data-disz': id, 'aria-pressed': String(id === current), onclick: () => choose(id) },
      h('div', null, h('div', { class: 't1' }, label), sub ? h('div', { class: 't2' }, sub) : null),
      id === current ? h('div', { class: 'zahl' }, SB.icon('haken')) : null);
    sh.body.append(
      h('p', { class: 'muted', style: { margin: '0 0 10px' } }, t('Gilt für die Kennzahlen Ø und Bestleistung. Die Filter oben bleiben davon unabhängig.')),
      h('div', { class: 'liste' }, [row('', t('Alle Disziplinen'), t('Ø über alle Ringwertungen, keine Bestleistung'))].concat(ids.map((id) => row(id, SB.disc.label(SB.disc.get(id)), t('{n} Termine', { n: cnt[id] }))))));
    return sh;
  }

  SB.views.stat = function (main) {
    const all = SB.state.eintraege;
    if (!all.length) {
      main.append(h('div', { class: 'leer' }, h('b', null, t('Noch keine Daten')), t('Sobald du Schießtermine erfasst hast, erscheinen hier Kennzahlen und Verlauf.')));
      return;
    }
    const now = new Date();
    const from = st.zeit === 'all' ? null : SB.addMonths(now, -parseInt(st.zeit, 10));
    const inRange = (e) => { if (!from) return true; const d = SB.parseDate(e.datum); return d && d >= from; };
    const rows = all.filter(inRange).filter((e) => (!st.disz || e.disziplinId === st.disz) && (!st.waffe || e.waffeId === st.waffe));
    const calc = rows.map((e) => ({ e, c: SB.calc.entry(e) }));
    const shots = calc.reduce((s, x) => s + x.c.shots, 0);
    const scored = calc.filter((x) => x.c.scored > 0);
    const box = h('div');

    // Filter
    const usedDisc = Array.from(new Set(all.map((e) => e.disziplinId).filter(Boolean)));
    const f1 = ui.select([['', t('Alle Disziplinen')]].concat(usedDisc.map((id) => [id, SB.disc.label(SB.disc.get(id) || { src: '', nr: '?', titel: id })])), st.disz, (v) => { st.disz = v; ui.refresh(); });
    const f2 = ui.select([['', t('Alle Waffen')]].concat(SB.waffen.list(true).map((w) => [w.id, SB.waffen.label(w)])), st.waffe, (v) => { st.waffe = v; ui.refresh(); });
    const f3 = ui.select([['3', t('3 Monate')], ['6', t('6 Monate')], ['12', t('12 Monate')], ['24', t('24 Monate')], ['all', t('Alles')]], st.zeit, (v) => { st.zeit = v; ui.refresh(); });
    [f1, f2, f3].forEach((s) => s.classList.add('inp'));

    // Gewählte Disziplin für Ø und Bestleistung (langes Drücken); leer = alle
    const selD = SB.state.settings.statDisz ? SB.disc.get(SB.state.settings.statDisz) : null;
    const selId = selD ? selD.id : '';
    const selUnit = selD ? selD.einheit || 'ringe' : 'ringe';
    const open = () => pickKennzahlDisc(all, selId);
    const hintText = t('Lange drücken oder Enter: Disziplin wählen');
    const pickIcon = () => h('span', { class: 'kz-pick', 'aria-hidden': 'true' }, SB.icon('filter'));

    // Ø je Schuss: Summe der Ringe ÷ Summe der gewerteten Schüsse (ohne Disziplinwahl nur Ringwertungen)
    const avgSet = scored.filter((x) => (selId ? x.e.disziplinId === selId : SB.calc.unitOf(x.e) === 'ringe'));
    const sumR = avgSet.reduce((s, x) => s + x.c.rings, 0), sumS = avgSet.reduce((s, x) => s + x.c.scored, 0);
    const avgTxt = SB.calc.fmtPerShot(SB.calc.perShot(sumR, sumS, selUnit), selUnit);
    const anderes = !selId && scored.some((x) => SB.calc.unitOf(x.e) !== 'ringe');
    const avgTile = h('div', { class: 'kz kz-wahl kz-avg', tabindex: '0', role: 'button', 'aria-label': SB.calc.avgLabel(selUnit) + ': ' + avgTxt + '. ' + hintText },
      h('b', { class: 'num' }, avgTxt), h('span', null, SB.calc.avgLabel(selUnit)),
      h('small', null, selD ? SB.disc.label(selD) : t('Alle Disziplinen') + (anderes ? ' (' + t('nur Ringwertung') + ')' : '')), pickIcon());
    longPress(avgTile, open);

    // Bestleistung: nur mit gewählter Disziplin, Textfarbe nach Anlass
    const best = SB.calc.bestleistung(selId);
    const stufe = best ? SB.stufe(best.e.anlass) : '';
    let bestTile;
    if (!selId || !best) {
      bestTile = h('div', { class: 'kz kz-best kz-wahl', tabindex: '0', role: 'button', 'aria-label': t('Bestleistung') + ': ' + hintText },
        h('span', { class: 'kz-titel' }, t('Bestleistung')),
        h('b', { class: 'num kz-nix' }, '– – –'),
        h('small', null, !selId ? t('Disziplin wählen (lange drücken)') : SB.disc.label(selD) + ' · ' + t('Noch kein abgeschlossener, gewerteter Eintrag in dieser Disziplin.')),
        pickIcon());
    } else {
      const bu = selUnit, an = SB.anlass(best.e.anlass);
      bestTile = h('div', { class: 'kz kz-best kz-wahl' + (stufe ? ' medal-' + stufe : ''), 'data-stufe': stufe, tabindex: '0', role: 'button',
        'aria-label': t('Bestleistung') + ': ' + SB.fmtNum(best.c.rings) + ' ' + SB.einheitLabel(bu) + ', ' + t(an[1]) + '. ' + hintText },
        h('span', { class: 'kz-titel' }, t('Bestleistung')),
        h('b', { class: 'num' }, SB.fmtNum(best.c.rings), h('small', null, SB.einheitLabel(bu))),
        h('small', null, 'Ø ' + SB.calc.fmtPerShot(SB.calc.perShot(best.c.rings, best.c.scored, bu), bu) + ' ' + t('je Schuss')),
        h('small', null, SB.disc.label(selD)),
        h('small', null, SB.fmtDate(best.e.datum) + ' · ' + t(an[1])),
        pickIcon());
    }
    longPress(bestTile, open);

    box.append(
      h('div', { class: 'kennzahlen' },
        h('div', { class: 'kz' }, h('b', { class: 'num' }, SB.fmtNum(shots, 0)), h('span', null, t('Schüsse'))),
        h('div', { class: 'kz' }, h('b', { class: 'num' }, SB.fmtNum(rows.length, 0)), h('span', null, t('Termine'))),
        avgTile, bestTile));

    // Verlauf: Ø je Schuss pro Termin (Einheit der gewählten Filter-Disziplin, sonst Ringe)
    const chartUnit = st.disz ? ((SB.disc.get(st.disz) || {}).einheit || 'ringe') : 'ringe';
    const pts = scored.filter((x) => SB.calc.unitOf(x.e) === chartUnit).sort((a, b) => a.e.datum.localeCompare(b.e.datum)).map((x) => {
      const v = SB.calc.perShot(x.c.rings, x.c.scored, chartUnit);
      return { date: SB.parseDate(x.e.datum), v, label: SB.fmtDate(x.e.datum) + ': ' + SB.fmtNum(x.c.rings) + ' / ' + x.c.scored + ' (Ø ' + SB.calc.fmtPerShot(v, chartUnit) + ')' };
    });
    box.append(h('h3', null, t('Leistungsentwicklung')));
    if (pts.length >= 2) box.append(h('div', { class: 'verlauf' }, lineChart(pts, chartUnit), h('div', { class: 'legende' }, SB.calc.avgLabel(chartUnit) + ' ' + t('pro Termin · dicke Linie: gleitender Durchschnitt über 3 Termine'))));
    else box.append(h('div', { class: 'hinweis' }, t('Für den Verlauf werden mindestens zwei Termine mit Ringwerten benötigt.')));

    // Ø nach Disziplin
    const by = {};
    scored.forEach((x) => {
      const k = x.e.disziplinId || '';
      const o = by[k] || (by[k] = { n: 0, shots: 0, rings: 0, best: null });
      o.n++; o.shots += x.c.scored; o.rings += x.c.rings;
      const sv = SB.calc.serienWerte(x.e);
      sv.forEach((s) => { if (o.best == null || s.ringe > o.best) o.best = s.ringe; });
    });
    box.append(h('h3', null, t('Durchschnitt nach Disziplin')));
    const keys = Object.keys(by).sort((a, b) => by[b].shots - by[a].shots);
    if (keys.length) {
      box.append(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tab' },
        h('thead', null, h('tr', null, h('th', null, t('Disziplin')), h('th', { class: 'r' }, t('Termine')), h('th', { class: 'r' }, t('Ø je Schuss')), h('th', { class: 'r' }, t('Beste Serie')))),
        h('tbody', null, keys.map((k) => {
          const o = by[k], d = SB.disc.get(k), u = (d && d.einheit) || 'ringe';
          return h('tr', null, h('td', null, d ? SB.disc.label(d) : t('Ohne Disziplin')), h('td', { class: 'r num' }, o.n), h('td', { class: 'r num' }, SB.calc.fmtPerShot(SB.calc.perShot(o.rings, o.shots, u), u)), h('td', { class: 'r num' }, o.best == null ? '–' : SB.fmtNum(o.best)));
        })))));
    } else box.append(h('div', { class: 'hinweis' }, t('Keine Termine mit Ringwerten im gewählten Zeitraum.')));

    // Schüsse je Waffe
    box.append(h('h3', null, t('Schüsse je Waffe')));
    const wsl = SB.waffen.list(true).map((w) => ({ w, c: SB.calc.waffeShots(w.id) })).filter((x) => x.c.total > 0).sort((a, b) => b.c.total - a.c.total);
    box.append(wsl.length ? h('div', { class: 'liste' }, wsl.map((x) => h('div', { class: 'eintrag', style: { cursor: 'default' } }, h('div', null, h('div', { class: 't1' }, x.w.name), h('div', { class: 't2' }, [x.w.kaliber, x.w.art].filter(Boolean).join(' · '))), h('div', { class: 'zahl' }, h('b', { class: 'num' }, SB.fmtNum(x.c.total, 0)), h('span', null, t('Schuss')))))) : h('div', { class: 'hinweis' }, t('Noch keine Schüsse erfasst.')));

    main.append(h('div', { class: 'titelzeile' }, h('h2', null, t('Statistik'))), h('div', { class: 'drei' }, f1, f2, f3), box);
  };
})();
