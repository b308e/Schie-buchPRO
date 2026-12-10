/* Statistik & Auswertung */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const NS = 'http://www.w3.org/2000/svg';
  const st = { disz: '', waffe: '', zeit: '12' };

  // points: [{x:number, v:number, label}], x = Zeitpunkt (ms) oder laufende Schusszahl; trend: [{x, v}] (dicke Linie)
  // o.unit 'treffer' = Prozent, sonst Ringe/Punkte je Schuss; o.xText(x) = Beschriftung der x-Achse
  function lineChart(points, o) {
    const W = 640, H = 220, pl = 40, pr = 14, pt = 14, pb = 30;
    const pct = o.unit === 'treffer';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('Leistungsentwicklung'));
    const xs = points.map((p) => p.x);
    let x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    if (x1 === x0) { const d = o.spread || 1; x0 -= d; x1 += d; }
    const vs = points.map((p) => p.v).concat((o.trend || []).map((p) => p.v));
    const vmin = Math.min.apply(null, vs), vmax = Math.max.apply(null, vs);
    let lo, hi;
    if (pct) {
      lo = Math.max(0, Math.floor(vmin - 10)); hi = Math.min(100, Math.ceil(vmax + 5));
      let r = Math.max(20, Math.ceil((hi - lo) / 4) * 4);
      hi = lo + r;
      if (hi > 100) { hi = 100; lo = Math.max(0, 100 - r); }
    } else {
      // Ø je Schuss: Achse in halben Ringen, damit die Beschriftung mit einer Nachkommastelle auskommt
      // obere Grenze höchstens 11 (Zehntelwertung bis 10,9 je Schuss)
      lo = Math.max(0, Math.floor(vmin - 0.3)); hi = Math.min(11, Math.ceil(vmax + 0.2));
      if (hi - lo < 2) lo = Math.max(0, hi - 2);
      if ((hi - lo) % 2) { if (hi < 11) hi++; else lo = Math.max(0, lo - 1); }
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
      s += '<text x="' + X(tx) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="11" fill="var(--muted)">' + SB.esc(o.xText(tx)) + '</text>';
    }
    const path = points.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
    s += '<path d="' + path + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>';
    if (o.trend && o.trend.length >= 2) {
      s += '<path class="trend" d="' + o.trend.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ') + '" fill="none" stroke="var(--messing-f)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    points.forEach((p) => { s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="4" fill="var(--papier)" stroke="var(--ink)" stroke-width="2"><title>' + SB.esc(p.label) + '</title></circle>'; });
    svg.innerHTML = s;
    return svg;
  }
  const datumKurz = (x) => SB.fmtDate(SB.isoDate(new Date(x))).replace(/^(\d{2}\.\d{2})\.\d{4}$/, '$1.').replace(/^\d{4}-(\d{2}-\d{2})$/, '$1');

  // Trend auf Termin-Basis: gleitender Durchschnitt über 3 Termine (ab 4 Terminen)
  function trendTermine(pts) {
    if (pts.length < 4) return null;
    return pts.map((p, i) => { const a = pts.slice(Math.max(0, i - 2), i + 1); return { x: p.x, v: a.reduce((q, r) => q + r.v, 0) / a.length }; });
  }
  // Fenstergröße für den Trend auf Schuss-Basis: richtet sich nach der Gesamtzahl, damit der Verlauf weder zappelt noch flach wird
  const fensterGroesse = (total) => (total >= 1200 ? 300 : total >= 600 ? 200 : total >= 240 ? 100 : Math.max(20, Math.round(total / 3 / 10) * 10));
  // Trend auf Schuss-Basis: Ø der letzten n Schüsse (Ringe ÷ Schüsse, nach Schusszahl gewichtet; ein Termin am Fensteranfang zählt anteilig)
  function trendSchuesse(serie, n) {
    if (serie.length < 2) return null;
    return serie.map((p, i) => {
      let r = 0, s = 0;
      for (let j = i; j >= 0 && s < n; j--) {
        const take = Math.min(serie[j].shots, n - s);
        r += serie[j].rings * (take / serie[j].shots); s += take;
      }
      return { x: p.x, v: SB.calc.perShot(r, s, serie.unit) };
    });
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
      main.append(h('div', { class: 'leer' }, h('b', null, t('Noch keine Daten')), t('Sobald du Schießtermine erfasst hast, erscheinen hier Kennzahlen und Verlauf.')), SB.spiel ? SB.spiel.rekordZeile() : null);
      return;
    }
    const now = new Date();
    const from = st.zeit === 'all' ? null : SB.addMonths(now, -parseInt(st.zeit, 10));
    const inRange = (e) => { if (!from) return true; const d = SB.parseDate(e.datum); return d && d >= from; };
    const rows = all.filter(inRange).filter((e) => (!st.disz || e.disziplinId === st.disz) && (!st.waffe || e.waffeId === st.waffe));
    const calc = rows.map((e) => ({ e, c: SB.calc.entry(e) }));
    const shots = calc.reduce((s, x) => s + x.c.shots, 0);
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

    // Wertungsanteile je Eintrag: vollständiges Programm (gesamt, dazu Präzision und Duell aus den Phasen),
    // Ablaufteil im Training (nur dieser Teil) oder eigener Ablauf (keine Wertung)
    calc.forEach((x) => { x.a = SB.calc.anteile(x.e, x.c); });
    const teilVon = (x, k) => x.a.find((y) => y.teil === k);
    const summe = (list, k, unit) => {
      let r = 0, n = 0;
      const es = [];
      list.forEach((x) => { const y = teilVon(x, k); if (y) { r += y.rings; n += y.shots; es.push(x.e); } });
      return { rings: r, shots: n, list: es, avg: SB.calc.perShot(r, n, unit) };
    };
    const stufeVon = (sm, unit) => (unit === 'ringe' ? SB.calc.avgStufe(sm.avg, SB.calc.avgArt(sm.list)) : '');

    // Ø je Schuss: Summe der Ringe ÷ Summe der gewerteten Schüsse, nur aus vollständigen Programmen
    // (ohne Disziplinwahl nur Ringwertungen). Ablaufteile erscheinen getrennt darunter.
    const avgBase = calc.filter((x) => (selId ? x.e.disziplinId === selId : (x.e.disziplinId && SB.calc.unitOf(x.e) === 'ringe')));
    const g = summe(avgBase, 'gesamt', selUnit), pz = summe(avgBase, 'praezision', selUnit), du = summe(avgBase, 'duell', selUnit);
    const avgTxt = SB.calc.fmtPerShot(g.avg, selUnit);
    const avgSt = stufeVon(g, selUnit);
    const anderes = !selId && calc.some((x) => x.c.scored > 0 && SB.calc.unitOf(x.e) !== 'ringe');
    const teilNamen = { praezision: selD ? SB.ablaufName('praezision', selD) : t('Präzision'), duell: selD ? SB.ablaufName('duell', selD) : t('Duell/Zeitserie') };
    const teilWerte = [['praezision', pz], ['duell', du]].filter((y) => y[1].shots > 0);
    const avgTile = h('div', { class: 'kz kz-wahl kz-avg', tabindex: '0', role: 'button', 'data-stufe': avgSt,
      'aria-label': SB.calc.avgLabel(selUnit) + ': ' + avgTxt + ' (' + t('aus {n} Schuss', { n: SB.fmtNum(g.shots, 0) }) + '). ' + hintText },
      h('span', { class: 'kz-schuss', title: t('Gewertete Schüsse aus vollständigen Programmen') }, t('{n} Schuss', { n: SB.fmtNum(g.shots, 0) })),
      h('b', { class: 'num' + (avgSt ? ' avg-' + avgSt : '') }, avgTxt),
      h('span', null, SB.calc.avgLabel(selUnit)),
      teilWerte.length ? h('small', { class: 'kz-teile' }, teilWerte.map((y) => teilNamen[y[0]] + ' ' + SB.calc.fmtPerShot(y[1].avg, selUnit)).join(' · ')) : null,
      h('small', null, selD ? SB.disc.label(selD) : t('Alle Disziplinen') + (anderes ? ' (' + t('nur Ringwertung') + ')' : '')),
      !g.shots && teilWerte.length ? h('small', null, t('Noch kein vollständiges Programm – nur Teilabläufe.')) : null,
      pickIcon());
    longPress(avgTile, open);

    // Bestleistung: nur mit gewählter Disziplin und nur aus vollständigen Programmen (Präzision und Duell), Textfarbe nach Anlass
    const best = SB.calc.bestleistung(selId);
    const stufe = best ? SB.stufe(best.e.anlass) : '';
    let bestTile;
    if (!selId || !best) {
      bestTile = h('div', { class: 'kz kz-best kz-wahl', tabindex: '0', role: 'button', 'aria-label': t('Bestleistung') + ': ' + hintText },
        h('span', { class: 'kz-titel' }, t('Bestleistung')),
        h('b', { class: 'num kz-nix' }, '– – –'),
        h('small', null, !selId ? t('Disziplin wählen (lange drücken)') : SB.disc.label(selD) + ' · ' + t('Noch kein abgeschlossenes, vollständiges Programm in dieser Disziplin.')),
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
        avgTile,
        h('div', { class: 'kz' }, h('b', { class: 'num' }, SB.fmtNum(shots, 0)), h('span', null, t('Schüsse'))),
        h('div', { class: 'kz' }, h('b', { class: 'num' }, SB.fmtNum(rows.length, 0)), h('span', null, t('Termine'))),
        bestTile));

    // Verlauf: Ø je Schuss (Einheit der gewählten Filter-Disziplin, sonst Ringe). Verstecktes Menü (langes Drücken):
    // Basis Termine (Ø je Termin, gleitend über 3 Termine) oder Schüsse (x-Achse = geschossene Schüsse, gleitender Ø über die letzten n Schuss)
    // und Wertung Gesamt (vollständige Programme), Präzision oder Duell/Zeitserie. Die Wahl wird gemerkt.
    const set = SB.state.settings;
    const basis = set.trend === 'schuss' ? 'schuss' : 'termin';
    const teil = ['gesamt', 'praezision', 'duell'].indexOf(set.trendTeil) >= 0 ? set.trendTeil : 'gesamt';
    const chartUnit = st.disz ? ((SB.disc.get(st.disz) || {}).einheit || 'ringe') : 'ringe';
    const filterD = st.disz ? SB.disc.get(st.disz) : null;
    const teilText = teil === 'gesamt' ? t('Gesamt') : teil === 'praezision' ? (filterD ? SB.ablaufName('praezision', filterD) : t('Präzision')) : (filterD ? SB.ablaufName('duell', filterD) : t('Duell/Zeitserie'));
    const serie = calc.filter((x) => SB.calc.unitOf(x.e) === chartUnit && teilVon(x, teil)).sort((a, b) => a.e.datum.localeCompare(b.e.datum)).map((x) => {
      const y = teilVon(x, teil);
      return { e: x.e, rings: y.rings, shots: y.shots, v: SB.calc.perShot(y.rings, y.shots, chartUnit) };
    });
    serie.unit = chartUnit;
    const label = (p) => SB.fmtDate(p.e.datum) + ': ' + SB.fmtNum(p.rings) + ' / ' + p.shots + ' (Ø ' + SB.calc.fmtPerShot(p.v, chartUnit) + ')';
    let chart = null, legende = '';
    if (serie.length >= 2) {
      if (basis === 'schuss') {
        let cum = 0;
        serie.forEach((p) => { cum += p.shots; p.x = cum; });
        const n = fensterGroesse(cum);
        chart = lineChart(serie.map((p) => ({ x: p.x, v: p.v, label: label(p) + ' · ' + t('bis Schuss {n}', { n: SB.fmtNum(p.x, 0) }) })),
          { unit: chartUnit, trend: trendSchuesse(serie, n), spread: 10, xText: (x) => SB.fmtNum(Math.round(x), 0) });
        legende = t('x-Achse: geschossene Schüsse ({n} insgesamt) · dicke Linie: Ø der letzten {w} Schuss', { n: SB.fmtNum(cum, 0), w: n });
      } else {
        const pts = serie.map((p) => ({ x: SB.parseDate(p.e.datum).getTime(), v: p.v, label: label(p) }));
        chart = lineChart(pts, { unit: chartUnit, trend: trendTermine(pts), spread: 864e5 * 15, xText: datumKurz });
        legende = SB.calc.avgLabel(chartUnit) + ' ' + t('pro Termin · dicke Linie: gleitender Durchschnitt über 3 Termine');
      }
    }
    const openTrend = () => {
      const sh = ui.sheet({ title: t('Leistungsentwicklung'), klein: true });
      const draw = () => {
        const s2 = SB.state.settings;
        const b2 = s2.trend === 'schuss' ? 'schuss' : 'termin', t2 = s2.trendTeil || 'gesamt';
        const wahl = (k, v) => { s2[k] = v; SB.persist(); draw(); ui.refresh(); };
        sh.body.replaceChildren(
          h('div', { class: 'f', 'data-trend': 'basis' }, h('span', null, t('Basis')),
            ui.seg([['termin', t('Termine')], ['schuss', t('Schüsse')]], b2, (v) => wahl('trend', v)),
            h('div', { class: 'hilfe' }, b2 === 'schuss'
              ? t('Jeder Punkt steht an der Stelle der bis dahin geschossenen Schüsse. Die dicke Linie ist der Ø der letzten Schüsse – ein Termin mit vielen Schüssen zählt mehr als ein kurzer.')
              : t('Jeder Punkt ist ein Termin. Die dicke Linie ist der gleitende Durchschnitt über 3 Termine.'))),
          h('div', { class: 'f', 'data-trend': 'teil' }, h('span', null, t('Wertung')),
            ui.seg([['gesamt', t('Gesamt')], ['praezision', t('Präzision')], ['duell', t('Duell/Zeitserie')]], t2, (v) => wahl('trendTeil', v)),
            h('div', { class: 'hilfe' }, t('Gesamt nutzt nur vollständige Programme. Präzision und Duell/Zeitserie nutzen Trainings mit diesem Ablaufteil und die entsprechende Phase vollständiger Programme. Eigene Abläufe zählen nicht.'))));
      };
      draw();
      return sh;
    };
    const titel = t('Leistungsentwicklung') + (basis === 'schuss' ? ' · ' + t('nach Schüssen') : '') + (teil !== 'gesamt' ? ' · ' + teilText : '');
    // Info-Knopf: erklärt, was die dicke Trendlinie und ihr Fenster bedeuten
    const trendInfo = () => {
      const sh = ui.sheet({ title: t('Was zeigt der Trend?'), klein: true });
      const w = basis === 'schuss' && serie.length ? fensterGroesse(serie[serie.length - 1].x) : null;
      sh.body.append(
        h('p', null, t('Die dünne Linie zeigt jeden Termin einzeln, sie schwankt von Tag zu Tag. Die dicke Linie ist der Trend: ein gleitender Durchschnitt, der diese Schwankungen glättet und zeigt, ob du dich langfristig verbesserst.')),
        h('p', null, t('Das Fenster ist die Menge, über die gemittelt wird:')),
        h('ul', null,
          h('li', null, t('Basis Termine: immer die letzten 3 Termine.')),
          h('li', null, t('Basis Schüsse: die letzten n Schüsse. n wächst automatisch mit deiner Gesamtzahl – unter 240 Schuss etwa ein Drittel davon (mindestens 20), ab 240 Schuss 100, ab 600 Schuss 200, ab 1200 Schuss 300. So zappelt die Linie anfangs nicht und wird später nicht zu träge.'))),
        w ? h('p', { class: 'hinweis' }, t('Aktuell: Ø der letzten {w} Schuss.', { w })) : null,
        h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Basis und Wertung wählst du mit langem Druck auf das Diagramm.')));
    };
    box.append(h('h3', { class: 'mit-info' }, h('span', null, titel), h('button', { class: 'info-knopf', type: 'button', 'aria-label': t('Was zeigt der Trend?'), title: t('Was zeigt der Trend?'), onclick: trendInfo }, 'i')));
    const verlauf = chart
      ? h('div', { class: 'verlauf kz-wahl', tabindex: '0', role: 'button', 'data-basis': basis, 'data-teil': teil, 'aria-label': titel + '. ' + t('Lange drücken oder Enter: Darstellung wählen') },
        chart, h('div', { class: 'legende' }, legende), pickIcon())
      : h('div', { class: 'hinweis kz-wahl verlauf-leer', tabindex: '0', role: 'button', 'data-basis': basis, 'data-teil': teil },
        teil === 'gesamt' ? t('Für den Verlauf werden mindestens zwei Termine mit Ringwerten benötigt.') : t('Für den Verlauf „{t}“ werden mindestens zwei Termine mit diesem Ablaufteil benötigt.', { t: teilText }),
        ' ', h('span', { class: 'muted' }, t('Lange drücken: Darstellung wählen')));
    longPress(verlauf, openTrend);
    box.append(verlauf);

    // Ø nach Disziplin: Gesamt nur aus vollständigen Programmen, Präzision und Duell/Zeitserie getrennt
    const by = {};
    calc.forEach((x) => {
      if (!x.a.length) return;
      const k = x.e.disziplinId || '';
      const o = by[k] || (by[k] = { list: [], best: null });
      o.list.push(x);
      SB.calc.serienWerte(x.e).forEach((sv) => { if (o.best == null || sv.ringe > o.best) o.best = sv.ringe; });
    });
    const keys = Object.keys(by).map((k) => {
      const o = by[k], d = SB.disc.get(k), u = (d && d.einheit) || 'ringe';
      return Object.assign(o, { k, d, u, g: summe(o.list, 'gesamt', u), pz: summe(o.list, 'praezision', u), du: summe(o.list, 'duell', u) });
    }).sort((a, b) => (b.g.shots + b.pz.shots + b.du.shots) - (a.g.shots + a.pz.shots + a.du.shots));
    const mitTeilen = keys.some((o) => o.pz.shots || o.du.shots);
    box.append(h('h3', null, t('Durchschnitt nach Disziplin')));
    if (keys.length) {
      const zelle = (sm, u, farbe) => {
        const stf = farbe ? stufeVon(sm, u) : '';
        return h('td', { class: 'r num' + (stf ? ' avg-' + stf : '') }, sm.shots ? SB.calc.fmtPerShot(sm.avg, u) : '–');
      };
      box.append(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tab tab-disz' },
        h('thead', null, h('tr', null, h('th', null, t('Disziplin')), h('th', { class: 'r' }, t('Termine')), h('th', { class: 'r' }, mitTeilen ? t('Ø gesamt') : t('Ø je Schuss')),
          mitTeilen ? h('th', { class: 'r' }, t('Ø Präzision')) : null, mitTeilen ? h('th', { class: 'r' }, t('Ø Duell/Zeit')) : null, h('th', { class: 'r' }, t('Beste Serie')))),
        h('tbody', null, keys.map((o) => h('tr', null, h('td', null, o.d ? SB.disc.label(o.d) : t('Ohne Disziplin')), h('td', { class: 'r num' }, o.list.length),
          zelle(o.g, o.u, true), mitTeilen ? zelle(o.pz, o.u) : null, mitTeilen ? zelle(o.du, o.u) : null,
          h('td', { class: 'r num' }, o.best == null ? '–' : SB.fmtNum(o.best))))))));
    } else box.append(h('div', { class: 'hinweis' }, t('Keine Termine mit Ringwerten im gewählten Zeitraum.')));

    // Schüsse je Waffe
    box.append(h('h3', null, t('Schüsse je Waffe')));
    const wsl = SB.waffen.list(true).map((w) => ({ w, c: SB.calc.waffeShots(w.id) })).filter((x) => x.c.total > 0).sort((a, b) => b.c.total - a.c.total);
    box.append(wsl.length ? h('div', { class: 'liste' }, wsl.map((x) => h('div', { class: 'eintrag', style: { cursor: 'default' } }, h('div', null, h('div', { class: 't1' }, x.w.name), h('div', { class: 't2' }, [x.w.kaliber, x.w.art].filter(Boolean).join(' · '))), h('div', { class: 'zahl' }, h('b', { class: 'num' }, SB.fmtNum(x.c.total, 0)), h('span', null, t('Schuss')))))) : h('div', { class: 'hinweis' }, t('Noch keine Schüsse erfasst.')));

    main.append(h('div', { class: 'titelzeile' }, h('h2', null, t('Statistik'))), h('div', { class: 'drei' }, f1, f2, f3), box, SB.spiel ? SB.spiel.rekordZeile() : null);
  };
})();
