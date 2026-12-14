/* Schießbuch: Liste und Eintrags-Editor (Serien, Foto, Signatur, Sperre) */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const NS = 'http://www.w3.org/2000/svg';

  function discLine(e) {
    const d = SB.entries.discOf(e);
    return d ? SB.disc.label(d) : t('Ohne Disziplin');
  }
  function anlassLabel(k) { return t(SB.anlass(k)[1]); }
  // Graue Zeile unter der Disziplin: Waffenname mit kleinem hochgestelltem KW/LW, dann Anlass, Ablaufteil und Ort
  function t2Knoten(e, w) {
    const art = w && w.art;
    const rest = [SB.isWettkampf(e.anlass) ? anlassLabel(e.anlass) : '', SB.ablaufOf(e) ? SB.ablaufName(SB.ablaufOf(e), SB.entries.discOf(e)) : '', e.ort].filter(Boolean);
    const out = [];
    if (w && w.name) { out.push(w.name); if (art === 'KW' || art === 'LW') out.push(h('sup', { class: 'wart' }, art)); }
    if (rest.length) { if (out.length) out.push(' · '); out.push(rest.join(' · ')); }
    return out;
  }
  // Schusszahl aus den Serien (auch ohne Ringe, z. B. „Nur Gesamtergebnis“) plus Schüsse ohne Wertung; nur für die Anzeige in der Liste
  function serienSchuss(e) {
    return (e.phasen || []).reduce((s, p) => s + (p.serien || []).reduce((a, x) => a + (+x.schuss || 0), 0), 0) + (+e.schussOhne || 0);
  }

  // ---------- Liste ----------
  // Quartals-Erinnerung: Quartal endet in weniger als 30 Tagen und es fehlt noch ein Termin mit einer WBK-Waffe dieser Kategorie
  SB.quartalLuecken = function (heute) {
    const d = heute || new Date();
    const q0 = new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1), q1 = new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3 + 3, 0);
    const rest = Math.round((Date.UTC(q1.getFullYear(), q1.getMonth(), q1.getDate()) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (rest >= 30) return { arten: [], ende: SB.isoDate(q1), rest };
    const arten = ['KW', 'LW'].filter((art) => {
      if (!SB.waffen.list().some((w) => w.art === art && w.erlaubnis !== 'frei')) return false;
      return !SB.state.eintraege.some((e) => {
        const dt = SB.parseDate(e.datum); const w = SB.entries.waffeOf(e);
        return dt && dt >= q0 && dt <= q1 && w && w.art === art && w.erlaubnis !== 'frei' && SB.calc.entry(e).shots > 0;
      });
    });
    return { arten, ende: SB.isoDate(q1), rest };
  };
  // Hinweise oben im Schießbuch (erster Start: Speicher ist flüchtig; Quartals-Erinnerung)
  function kopfHinweise() {
    const out = [];
    if (!SB.state.meta.backupHinweis) {
      out.push(ui.klapp('backuphinweis', h('span', null, h('b', null, t('Wichtig:') + ' '), t('Deine Daten liegen nur in diesem Browser.') + ' ', h('b', { class: 'rot-wort' }, t('Backup'))), [
        h('p', null, t('Cache leeren, die App deinstallieren oder das Gerät wechseln löscht sie. Sichere deshalb regelmäßig ein Backup (Menü › Backup & Austausch).')),
        h('button', { class: 'btn klein', type: 'button', onclick: () => { SB.state.meta.backupHinweis = SB.nowIso(); SB.persist(); ui.refresh(); } }, t('Verstanden'))], 'hinweis warn start-hinweis'));
    }
    const ql = SB.komfort() ? SB.quartalLuecken() : { arten: [] };
    ql.arten.forEach((art) => out.push(h('div', { class: 'hinweis quartal-erinnerung' },
      t('Im laufenden Quartal fehlt noch ein Schießtermin mit einer {a} (Besitznachweis). Das Quartal endet am {d}.', { a: art === 'KW' ? t('Kurzwaffe') : t('Langwaffe'), d: SB.fmtDate(ql.ende) }))));
    return out;
  }

  SB.views.buch = function (main) {
    main.append(...kopfHinweise());
    const f = ui.filters.buch;
    const all = SB.entries.sorted();
    const ws = SB.waffen.list(true);
    const match = (e) => {
      if (f.waffe && e.waffeId !== f.waffe) return false;
      if (f.art) { const wa = SB.entries.waffeOf(e); if (((wa && wa.art) || e.waffeArt || '') !== f.art) return false; }
      if (f.anlass === 'wk' && !SB.isWettkampf(e.anlass)) return false;
      if (f.anlass && f.anlass !== 'wk' && e.anlass !== f.anlass) return false;
      if (f.q) {
        const w = SB.entries.waffeOf(e) || {};
        const hay = [discLine(e), SB.entries.discOf(e) && SB.entries.discOf(e).waffe, w.name, w.hersteller, e.ort, e.notiz, e.aufsicht, SB.fmtDate(e.datum)].join(' ').toLowerCase();
        if (!f.q.toLowerCase().split(/\s+/).every((tk) => hay.indexOf(tk) >= 0)) return false;
      }
      return true;
    };
    const box = h('div');
    const draw = () => {
      const list = all.filter(match);
      const shots = list.reduce((s, e) => s + SB.calc.entry(e).shots, 0);
      const parts = [h('div', { class: 'muted', style: { fontSize: '13px', margin: '4px 2px 0' } }, t('{n} Termine', { n: list.length }) + ' · ' + t('{n} Schuss', { n: SB.fmtNum(shots, 0) }))];
      let cur = '';
      let grp = null;
      list.forEach((e) => {
        const key = (e.datum || '').slice(0, 7);
        if (key !== cur) {
          cur = key;
          parts.push(h('div', { class: 'monat' }, SB.monthLong(e.datum)));
          grp = h('div', { class: 'gruppe' });
          parts.push(grp);
        }
        const c = SB.calc.entry(e);
        const w = SB.entries.waffeOf(e);
        const d = (e.datum || '').split('-');
        const hasRings = c.scored > 0;
        grp.appendChild(h('button', { class: 'zeile', type: 'button', onclick: () => SB.openEntry(e.id) },
          h('div', { class: 'tag' }, h('b', { class: 'num' }, d[2] || ''), h('span', null, SB.monthNames()[(+d[1] || 1) - 1])),
          h('div', { class: 'mitte' },
            h('div', { class: 't1' }, discLine(e)),
            h('div', { class: 't2' }, ...t2Knoten(e, w)),
            e.locked ? h('span', { class: 'stempel' }, SB.icon('schloss'), t('unterschrieben')) : null),
          h('div', { class: 'res' }, h('b', { class: 'num' }, hasRings ? SB.fmtNum(c.rings) : '–'), h('span', null, hasRings ? c.shots + ' ' + t('Schuss') : (serienSchuss(e) ? serienSchuss(e) + ' ' + t('Schuss') : '')))));
      });
      if (!list.length) {
        parts.push(all.length
          ? h('div', { class: 'leer' }, h('b', null, t('Keine Treffer')), t('Filter ändern oder zurücksetzen.'))
          : h('div', { class: 'leer' }, h('b', null, t('Noch kein Schießtermin')),
              ws.length ? t('Tippe auf das Plus, um deinen ersten Termin zu erfassen.') : t('Lege zuerst im Waffenschrank eine Waffe an, dann kannst du Termine erfassen.'),
              !ws.length ? h('div', { class: 'btnzeile', style: { justifyContent: 'center' } }, h('button', { class: 'btn', type: 'button', onclick: () => SB.openWaffe(null) }, SB.icon('plus'), t('Waffe anlegen'))) : null));
      }
      box.replaceChildren(...parts);
    };
    const filt = h('div', { class: 'zwei', style: { marginTop: '8px' } },
      ui.select([['', t('Alle Waffen')], ['@KW', t('Alle Kurzwaffen')], ['@LW', t('Alle Langwaffen')]].concat(ws.map((w) => [w.id, SB.waffen.label(w)])), f.waffe || (f.art ? '@' + f.art : ''),
        (v) => { if (v.charAt(0) === '@') { f.waffe = ''; f.art = v.slice(1); } else { f.waffe = v; f.art = ''; } ui.refresh(); }),
      ui.select([['', t('Alle Anlässe')], ['wk', t('Nur Wettkämpfe')]].concat(SB.ANLAESSE.map((a) => [a[0], t(a[1])])), f.anlass, (v) => { f.anlass = v; draw(); }));
    filt.querySelectorAll('select').forEach((s) => s.classList.add('inp'));
    const days = SB.state.meta.lastBackup ? (Date.now() - Date.parse(SB.state.meta.lastBackup)) / 864e5 : Infinity;
    const bTage = +SB.state.settings.backupTage || 0; // 0 = Erinnerung aus
    // Hinweis: nicht beim Appstart, danach höchstens einmal je Sitzung (bis die App neu geladen wird)
    const sit = SB.sitzung || (SB.sitzung = { start: false, hinweis: false });
    let zeigeHinweis = false;
    if (!sit.start) sit.start = true; else if (!sit.hinweis) { zeigeHinweis = true; }
    main.append(
      h('div', { class: 'suche' }, SB.icon('suche'), h('input', { type: 'search', class: 'inp', placeholder: t('Suchen (Disziplin, Waffe, Ort …)'), 'aria-label': t('Suche'), value: f.q, oninput: (e) => { f.q = e.target.value; draw(); } })),
      filt,
      SB.state.settings.buchReiter !== false ? h('div', { style: { marginTop: '8px' } }, ui.seg([['', t('Alle')], ['KW', t('Kurzwaffe')], ['LW', t('Langwaffe')]], f.art || '', (v) => { f.art = v; if (v) f.waffe = ''; ui.refresh(); })) : null,
      all.length >= 5 && bTage > 0 && days > bTage && zeigeHinweis && (sit.hinweis = true) ? h('div', { class: 'hinweis backup-erinnerung' }, t('Deine Daten liegen nur auf diesem Gerät. Erstelle ab und zu ein Backup.'), ' ', h('button', { class: 'btn klein', type: 'button', onclick: () => ui.go('backup') }, t('Jetzt sichern'))) : null,
      box);
    draw();
  };

  // ---------- Signaturfeld ----------
  function sigPad(onChange) {
    const wrap = h('div', { class: 'sigbox' });
    const cv = h('canvas', { 'aria-label': t('Unterschrift der Standaufsicht') });
    wrap.append(cv, h('span', { class: 'platz' }, t('Hier mit dem Finger unterschreiben')));
    let ctx, drawing = false, strokes = 0, last = null;
    const size = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cv.width = Math.max(10, Math.round(r.width * dpr));
      cv.height = Math.max(10, Math.round(r.height * dpr));
      ctx = cv.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111';
    };
    const pos = (ev) => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    cv.addEventListener('pointerdown', (ev) => { drawing = true; try { cv.setPointerCapture(ev.pointerId); } catch (err) {} last = pos(ev); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(last[0] + 0.01, last[1]); ctx.stroke(); wrap.querySelector('.platz').hidden = true; ev.preventDefault(); });
    cv.addEventListener('pointermove', (ev) => { if (!drawing) return; const p = pos(ev); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; ev.preventDefault(); });
    const end = () => { if (!drawing) return; drawing = false; strokes++; onChange(cv.toDataURL('image/png')); };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    requestAnimationFrame(size);
    return { el: wrap, clear() { ctx && ctx.clearRect(0, 0, cv.width, cv.height); strokes = 0; wrap.querySelector('.platz').hidden = false; onChange(''); }, strokes: () => strokes };
  }

  // ---------- Verlauf (Ermüdung) ----------
  // vals: Werte je Serie (v = Ringe je Schuss); unit 'treffer' zeigt die Trefferquote in Prozent
  function fatigueSvg(vals, unit) {
    const W = 600, H = 132, pl = 34, pr = 8, pt = 10, pb = 22;
    const n = vals.length;
    const f = unit === 'treffer' ? 100 : 1;
    const v = vals.map((x) => x.v * f);
    let lo = Math.max(0, Math.floor(Math.min.apply(null, v) - (f === 100 ? 10 : 0.3))), hi = Math.ceil(Math.max.apply(null, v) + (f === 100 ? 5 : 0.2));
    if (f === 100) hi = Math.min(100, hi);
    const span = f === 100 ? 20 : 2;
    if (hi - lo < span) { if (f === 100 && lo + span > 100) lo = 100 - span; hi = lo + span; }
    const X = (i) => pl + ((W - pl - pr) / n) * (i + 0.5);
    const Y = (val) => pt + (H - pt - pb) * (1 - (val - lo) / (hi - lo));
    const bw = Math.min(34, ((W - pl - pr) / n) * 0.7);
    const col = ['var(--ink)', 'var(--messing-f)', 'var(--muted)', 'var(--gruen)'];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('Leistungsverlauf der Serien'));
    let s = '';
    [lo, (lo + hi) / 2, hi].forEach((tv) => { s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(tv) + '" y2="' + Y(tv) + '" stroke="var(--linie)" stroke-width="1"/><text x="' + (pl - 5) + '" y="' + (Y(tv) + 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + SB.fmtNum(tv, f === 100 ? 0 : 1) + '</text>'; });
    vals.forEach((x, i) => {
      const y = Y(x.v);
      s += '<rect x="' + (X(i) - bw / 2) + '" y="' + y + '" width="' + bw + '" height="' + (H - pb - y) + '" rx="2" fill="' + col[x.pi % col.length] + '"><title>' + SB.esc(x.name + ': ' + SB.fmtNum(x.ringe) + ' / ' + x.schuss) + '</title></rect>';
      if (n <= 24) s += '<text x="' + X(i) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="10.5" fill="var(--muted)">' + (i + 1) + '</text>';
    });
    const avg = v.reduce((a, b) => a + b, 0) / n;
    s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(avg) + '" y2="' + Y(avg) + '" stroke="var(--rot)" stroke-width="1.4" stroke-dasharray="5 4"/>';
    if (n >= 3) {
      const mx = (n - 1) / 2, my = avg;
      let num = 0, den = 0;
      v.forEach((y, i) => { num += (i - mx) * (y - my); den += (i - mx) * (i - mx); });
      const k = den ? num / den : 0;
      s += '<line x1="' + X(0) + '" y1="' + Y(my + k * (0 - mx)) + '" x2="' + X(n - 1) + '" y2="' + Y(my + k * (n - 1 - mx)) + '" stroke="var(--messing-f)" stroke-width="2.6" stroke-linecap="round"/>';
    }
    svg.innerHTML = s;
    return svg;
  }
  SB.fatigueSvg = fatigueSvg;

  // ---------- Editor ----------
  SB.openEntry = function (id) {
    const orig = id ? SB.entries.get(id) : null;
    const e = orig ? SB.clone(orig) : SB.entries.blank();
    const isNew = !orig;
    let dirty = false;
    const ro = () => !!e.locked;
    const mark = () => { dirty = true; };
    const disc = () => SB.entries.discOf(e);
    const weapon = () => SB.entries.waffeOf(e) || (e.waffeArt ? { art: e.waffeArt, name: '', kaliber: '' } : null);
    const unit = () => (disc() && disc().einheit) || 'ringe';
    // Serienlänge: Vorgabe der Disziplin (Feld serie), sonst 25 bei Gewehr-Mehrdistanz, sonst 10; die eigene Wahl wird je Disziplin gemerkt
    const baseSize = () => { const d = disc(); return d && +d.serie > 0 ? +d.serie : (d && /^(3\.|47)/.test(d.nr) ? 25 : 10); };
    const sizeDefault = () => { const d = disc(), m = SB.state.settings.serienLaenge || {}; return (d && +m[d.id]) || baseSize(); };
    // Ganzring/Zehntel: Ältere, noch nicht gesperrte Einträge ohne Feld bekommen die Wertung aus ihren Werten (nur im Editor, bis zum Speichern)
    let wertungManuell = !isNew;
    let discManuell = !isNew;
    // „Nur Gesamtergebnis“: je Phase genau eine Serie. Gesperrte, unvollständig geformte Einträge werden als Serien gezeigt.
    const isGesamt = () => e.erfassung === 'gesamt' && (!ro() || e.phasen.every((p) => (p.serien || []).length === 1));
    const touchedPh = new WeakSet();
    if (!e.wertung && !e.locked) {
      const dd = disc();
      const hat = e.phasen.some((p) => p.serien.some((x) => x.ringe != null));
      const zehntel = e.phasen.some((p) => p.serien.some((x) => x.ringe != null && (x.ringe !== Math.round(x.ringe) || x.ringe > (+x.schuss || 0) * 10)));
      e.wertung = hat ? (zehntel ? 'zehntel' : 'ganz') : SB.calc.wertungStd(dd);
    }

    const sh = ui.sheet({
      title: isNew ? t('Neuer Eintrag') : SB.fmtDate(e.datum),
      beforeClose: () => {
        if (dirty && !ro()) {
          ui.confirm(t('Nicht gespeicherte Änderungen verwerfen?'), { danger: true, ok: t('Verwerfen') }).then((ok) => { if (ok) { dirty = false; sh.close(true); } });
          return false;
        }
        return true;
      },
    });

    // Teilbereiche, die gezielt neu gezeichnet werden
    const infoBox = h('div');
    // Disziplin: Auswahlliste mit den Disziplinen, die zu Waffenart und Kaliber der gewählten Waffe passen; alles Weitere über die Suche
    const openSuche = () => { const w = weapon(); SB.pickDisc({ art: w ? w.art : '', onPick: (d) => { discManuell = true; setDisc(d); }, onLoad: () => drawDisc() }); };
    const discSel = h('select', { class: 'disc-sel', 'aria-label': t('Disziplin'), disabled: ro(), onchange: (ev) => {
      const v = ev.target.value;
      if (v === '__suche') { ev.target.value = e.disziplinId || ''; openSuche(); return; }
      if (v === '') { e.disziplinId = ''; e.discSnap = null; mark(); drawDisc(); drawKaliber(); drawAblauf(); drawWertung(); drawInfo(); drawSerien(); drawSumme(); return; }
      const d = SB.disc.get(v);
      if (d) { discManuell = true; setDisc(d); }
    } });
    // Im geschlossenen Feld steht nur die Nummer, in der geöffneten Liste Nummer und Name
    const vollTexte = () => [...discSel.options].forEach((o) => { if (o.dataset.voll) o.textContent = o.dataset.voll; });
    const kurzTexte = () => { const o = discSel.selectedOptions[0]; const d = o && o.dataset.voll ? SB.disc.get(o.value) : null; if (d && d.nr) o.textContent = d.nr; };
    ['focus', 'mousedown', 'touchstart'].forEach((ev) => discSel.addEventListener(ev, vollTexte));
    ['change', 'blur'].forEach((ev) => discSel.addEventListener(ev, kurzTexte));
    const discSuche = h('button', { class: 'btn sek disc-suche', type: 'button', 'aria-label': t('Disziplin suchen'), title: t('Disziplin suchen'), disabled: ro(), onclick: openSuche }, SB.icon('suche'));
    const discSub = h('div', { class: 'hilfe disc-sub' });
    const kalBox = h('div');
    const kalInfo = h('div', { class: 'hilfe kal-info' });
    const serienBox = h('div');
    const summeBox = h('div');
    const verlaufBox = h('div');
    const fotoBox = h('div');
    const sigBox = h('div');
    const lockBanner = h('div');
    const serienHead = h('h3');
    // Kaliber: kommt aus dem Waffenschrank. Ein Auswahlfeld erscheint nur, wenn die Disziplin mehrere Kaliber zulässt
    // (Optionen: die Kaliber der Waffe, z. B. bei Wechselsystem). Gespeichert wird es wie bisher im Feld „munition“.
    function drawKaliber() {
      const w = SB.waffen.get(e.waffeId), d = disc();
      const liste = SB.waffen.kaliberListe(w);
      const mehr = !!(w && d && liste.length && SB.disc.mehrKaliber(d));
      const info = [];
      if (mehr) {
        const opts = liste.slice();
        if (e.munition && opts.indexOf(e.munition) < 0) {
          if (!ro() && e.munition === w.kaliber) e.munition = opts[0]; else opts.push(e.munition);
        }
        if (!e.munition) e.munition = opts[0];
        const v = SB.disc.kalVorgabe(d);
        const sel = ui.select(opts.map((k) => [k, k]), e.munition, (val) => { e.munition = val; mark(); }, ro());
        sel.classList.add('kal-sel');
        kalBox.replaceChildren(ui.field(t('Kaliber'), sel, v.text ? t('Die Disziplin lässt mehrere Kaliber zu ({v}). Vorgegeben ist das Kaliber der Waffe.', { v: v.text }) : t('Die Disziplin lässt mehrere Kaliber zu. Vorgegeben ist das Kaliber der Waffe.')));
      } else {
        kalBox.replaceChildren();
        if (w && w.kaliber) info.push(t('Kaliber: {k}', { k: w.kaliber }));
      }
      // Ältere Einträge: frei eingetragene Munition bleibt erhalten und wird angezeigt
      if (e.munition && !mehr && (!w || (e.munition !== w.kaliber && liste.indexOf(e.munition) < 0))) info.push(t('Munition: {m}', { m: e.munition }));
      kalInfo.replaceChildren(info.join(' · '));
      kalInfo.hidden = !info.length;
    }

    // Disziplin setzen (Auswahl von Hand oder automatisch über die Waffe)
    function setDisc(d) {
      e.disziplinId = d.id; e.discSnap = null;
      if (!wertungManuell) e.wertung = SB.calc.wertungStd(d);
      // Präzision/Duell gibt es nur bei Disziplinen mit mehreren Phasen
      if ((e.ablauf === 'praezision' || e.ablauf === 'duell') && !hatTeile(d) && !hasData()) delete e.ablauf;
      mark(); applyTemplate(); drawDisc(); drawKaliber(); drawAblauf(); drawWertung(); drawInfo(); drawSerien(); drawSumme();
    }
    // Vorgeschlagene Disziplin für die gewählte Waffe: Favorit der Waffe, sonst die zuletzt mit ihr geschossene
    function autoDisc() {
      const w = SB.waffen.get(e.waffeId);
      if (!w) return null;
      let d = w.favDisz ? SB.disc.get(w.favDisz) : null;
      if (!d) {
        const x = SB.entries.sorted().find((en) => en.id !== e.id && en.waffeId === w.id && en.disziplinId && SB.disc.get(en.disziplinId));
        d = x ? SB.disc.get(x.disziplinId) : null;
      }
      return d;
    }
    const optLabel = (d) => {
      const s = SB.disc.label(d) + (d.src !== 'DSB' && d.waffe ? ' – ' + d.waffe : '');
      return s.length > 90 ? s.slice(0, 88) + '…' : s;
    };
    function drawDisc() {
      const d = disc();
      const w = SB.waffen.get(e.waffeId);
      const passend = !w && e.waffeArt ? SB.disc.list().filter((x) => x.art === e.waffeArt) : SB.disc.fuerWaffe(w);
      const ids = new Set(passend.map((x) => x.id));
      const oben = [];
      const push = (id) => { if (id && ids.has(id) && oben.indexOf(id) < 0) oben.push(id); };
      if (w) push(w.favDisz);
      (SB.state.disz.fav || []).forEach(push);
      (SB.state.disz.recent || []).forEach(push);
      const opt = (x) => h('option', { value: x.id, 'data-voll': optLabel(x) }, optLabel(x));
      const nodes = [h('option', { value: '' }, t('— keine Disziplin —'))];
      if (d && !ids.has(d.id)) nodes.push(h('optgroup', { label: t('Aktuell gewählt') }, opt(d)));
      if (oben.length) nodes.push(h('optgroup', { label: t('Favoriten und zuletzt verwendet') }, oben.map((id) => opt(passend.find((x) => x.id === id)))));
      const gruppen = new Map();
      passend.filter((x) => oben.indexOf(x.id) < 0).forEach((x) => {
        const k = x.src === 'Eigene' ? t('Eigene Disziplinen') : x.src + (x.teil ? '-' + x.teil : '');
        if (!gruppen.has(k)) gruppen.set(k, []);
        gruppen.get(k).push(x);
      });
      gruppen.forEach((list, k) => nodes.push(h('optgroup', { label: w ? t('{g} · passend zur Waffe', { g: k }) : k }, list.map(opt))));
      nodes.push(h('option', { value: '__suche' }, t('Weitere Disziplinen suchen oder Listen laden …')));
      discSel.replaceChildren(...nodes);
      discSel.value = d ? d.id : '';
      kurzTexte();
      discSub.textContent = d ? [d.titel || d.name, d.waffe].filter(Boolean).join(' · ') : (t('Wähle eine Disziplin für Serien und Wertung.') + (w ? ' ' + t('Angezeigt werden Disziplinen, die zu Waffenart und Kaliber passen.') : ''));
      discSub.hidden = !discSub.textContent;
    }
    function programmInfo() {
      const d = disc(), p = SB.calc.programmShots(d), c = SB.calc.entry(e);
      return { d, p, c };
    }
    function drawInfo() {
      const { d, p, c } = programmInfo();
      const nodes = [];
      const w = weapon();
      if (d && w && d.art !== 'SG' && d.art !== w.art && w.art && !(d.artAuch && d.artAuch.indexOf(w.art) >= 0)) nodes.push(h('div', { class: 'hinweis warn' }, t('Achtung: Die Disziplin ist für {a} vorgesehen, die gewählte Waffe ist eine {b}.', { a: d.art === 'KW' ? t('Kurzwaffe') : t('Langwaffe'), b: w.art === 'KW' ? t('Kurzwaffe') : t('Langwaffe') })));
      const chk = d && w ? SB.disc.check(d, w) : [];
      chk.forEach((x) => nodes.push(h('div', { class: x.info ? 'hinweis' : 'hinweis warn' }, t('Hinweis:') + ' ' + x.msg)));
      SB.hinweise.faellig(w).forEach((x) => nodes.push(h('div', { class: 'hinweis warn' }, t('Wartung: {t} (fällig nach {n} Schuss, seit der letzten Erledigung {a}).', { t: x.text, n: SB.fmtNum(x.schuss, 0), a: SB.fmtNum(SB.hinweise.seit(w, x), 0) }))));
      // Kurzinfo ohne die Angaben, zu denen schon ein Hinweis steht (keine doppelte Zeile)
      const QK = { abzug: ['Mindestabzug'], gewicht: ['Max. Gewicht'], visier: ['Visierung'], vergr: ['Visierung'], zubehoer: ['Zweibein', 'Gewehrriemen', 'Magazinkoppler'], komp: ['Kompensator'], griff: ['Griff'], lauf: ['Lauflänge'], visierLinie: ['Visierlinie'], bauart: ['Bauart'], mag: ['Magazin / Trommel'], kaliber: ['Kaliber'] };
      const doppelt = new Set();
      chk.forEach((x) => (QK[x.k] || []).forEach((l) => doppelt.add(t(l))));
      if (d && d.art === 'SG') nodes.push(h('div', { class: 'hinweis' }, t('Armbrust/Bogen: Training und Fortschritt – keine Schusswaffe, daher keine Waffenprüfung und kein Eintrag in den Waffennachweisen.')));
      const q = SB.disc.quick(d), qNote = q.filter((x) => x[0] === t('Hinweis')), qRest = q.filter((x) => x[0] !== t('Hinweis') && !doppelt.has(x[0]));
      if (qRest.length) nodes.push(ui.klapp('kurzinfo', t('Angaben laut Liste'), [h('div', { class: 'hinweis' }, qRest.map((x) => x[0] + ': ' + x[1]).join(' · '), h('div', { class: 'muted', style: { fontSize: '12px' } }, t('laut Liste, ohne Gewähr')))]));
      qNote.forEach((x) => nodes.push(h('div', { class: 'hinweis' }, x[1])));
      if (d && d.src === 'BDS' && SB.isWettkampf(e.anlass)) nodes.push(h('div', { class: 'hinweis' }, t('Hinweis: Für den WSV-Wettkampfnachweis zählen nur Wettkämpfe nach DSB-Sportordnung oder Liste B.')));
      if (e.programm !== 'frei') {
        if (!p) nodes.push(h('div', { class: 'hinweis' }, t('Für diese Disziplin ist kein Programmumfang hinterlegt. Du kannst ihn unter „Disziplinen“ ergänzen.')));
        else if (SB.ablaufOf(e) !== 'eigen') {
          const need = programNeed();
          const ok = c.shots >= need;
          const teil = SB.ablaufOf(e) ? ' (' + SB.ablaufName(SB.ablaufOf(e), d) + ')' : '';
          nodes.push(h('div', { class: 'hinweis ' + (ok ? 'ok' : (c.shots ? 'warn' : '')) }, (e.programm === 'voll' ? t('Vollprogramm') : t('Halbprogramm')) + teil + ': ' + c.shots + ' / ' + need + ' ' + t('Schuss') + (ok ? ' ✓' : '')));
        }
      } else if (SB.isWettkampf(e.anlass)) nodes.push(h('div', { class: 'hinweis' }, t('Für Wettkampfnachweise muss mindestens ein Halbprogramm geschossen sein.')));
      const warn = nodes.filter((n) => n.className && n.className.indexOf('warn') >= 0), rest = nodes.filter((n) => warn.indexOf(n) < 0);
      infoBox.replaceChildren(...rest, ...(warn.length ? [ui.klapp('warnung', t('Warnungen') + ' (' + warn.length + ')', warn)] : []));
    }

    // Vorlage für Phasen aus der Disziplin übernehmen (nur wenn noch nichts eingetragen ist)
    function hasData() { return e.phasen.some((p) => p.serien.some((s) => s.ringe != null)); }
    function applyTemplate() {
      const d = disc();
      if (!d || hasData()) return;
      const names = phasenNamen();
      if (e.phasen.length === 1 && !e.phasen[0].serien.length || e.phasen.every((p) => !p.serien.length) || isGesamt()) {
        e.phasen = names.map((n) => ({ name: n, serien: [] }));
      }
      if (isGesamt()) ensureGesamtRows(true);
    }
    // ---- Nur Gesamtergebnis: je Phase eine Zeile mit Schusszahl und Ringen ----
    // Bei einem Ablaufteil (Training) gilt der Anteil dieses Teils am Programm, beim eigenen Ablauf keine Vorgabe
    function programNeed() {
      const d = disc(), p = SB.calc.programmShots(d), a = SB.ablaufOf(e);
      if (!p || a === 'eigen') return 0;
      const n = p ? (e.programm === 'halb' ? p.halb : p.voll) : 0;
      return a && d.phasen && d.phasen.length > 1 ? Math.ceil(n / d.phasen.length) : n;
    }
    function phaseDefaults() {
      const need = programNeed(), n = Math.max(1, e.phasen.length), out = [];
      let left = need;
      for (let i = 0; i < n; i++) { const k = Math.min(Math.ceil(need / n), left); out.push(k); left -= k; }
      return out;
    }
    // force: Schusszahl noch nicht gewerteter Zeilen aus dem Programm der Disziplin neu vorbelegen
    function ensureGesamtRows(force) {
      const def = phaseDefaults();
      e.phasen.forEach((ph, i) => {
        if (!ph.serien.length) ph.serien = [{ ringe: null, schuss: def[i] || 0 }];
        else if (force && ph.serien[0].ringe == null) ph.serien[0].schuss = def[i] || 0;
      });
    }
    function redrawAll() { drawErfassung(); drawWertung(); drawSerien(); drawSumme(); drawVerlauf(); drawInfo(); }
    // ---- Ablauf im Training: ganzes Programm, nur Präzision, nur Duell/Zeitserie oder eigener Ablauf ohne Wertung ----
    const hatTeile = (d) => !!(d && d.phasen && d.phasen.length > 1);
    // Phasennamen für die Erfassung: bei „Ein Gesamtwert“ nur eine Phase „Gesamt“ (zählt nur für Gesamt-Ø und Bestleistung)
    const einsAktiv = () => !!e.gesamtEins && isGesamt() && !SB.ablaufOf(e);
    const phasenNamen = () => (einsAktiv() ? ['Gesamt'] : SB.ablaufPhasen(SB.ablaufOf(e), disc()));
    // ---- Schaltleiste (wie ein Sicherungskasten): schmale Schalter mit Anfangsbuchstaben, darunter der Name der Gruppe ----
    const kastenBox = h('div', { class: 'kasten-box' });
    function kGruppe(label, opts, value, onchange) {
      return h('div', { class: 'k-gr', style: { flex: opts.length + ' 1 0' } },
        h('div', { class: 'k-sw', role: 'group', 'aria-label': label }, opts.map((o) => h('button', { type: 'button', 'aria-pressed': String(String(o[0]) === String(value)), title: o[2], 'aria-label': o[2], disabled: ro(), onclick: () => onchange(o[0]) }, o[1]))),
        h('div', { class: 'k-lab' }, label));
    }
    const kurz = (s) => (s || '?').charAt(0).toUpperCase();
    function drawKasten() {
      const d = disc(), a = SB.ablaufOf(e), gr = [], aktiv = [], hilfen = [];
      const pr = [['voll', 'V', t('Vollprogramm')], ['halb', 'H', t('Halbprogramm')], ['frei', 'F', t('Frei / Training')]];
      gr.push(kGruppe(t('Programm'), pr, e.programm, setProgramm));
      aktiv.push((pr.find((x) => x[0] === e.programm) || pr[2])[2]);
      if (e.anlass === 'training') {
        const opts = [['', 'K', t('Komplett')]];
        if (hatTeile(d) || a === 'praezision' || a === 'duell') ['praezision', 'duell'].forEach((k) => opts.push([k, kurz(SB.ablaufName(k, d)), SB.ablaufName(k, d)]));
        opts.push(['eigen', 'E', t('Eigen')]);
        gr.push(kGruppe(t('Ablauf'), opts, a, setAblauf));
        aktiv.push(SB.ablaufName(a, d) === t('Komplett') ? t('Komplett') : (opts.find((x) => x[0] === a) || opts[0])[2]);
        hilfen.push(ablaufHilfe());
      }
      const mehrPh = (!a && hatTeile(d)) || e.gesamtEins;
      const eo = [['serien', 'S', t('Serien')]].concat(mehrPh ? [['phase', 'P', t('Gesamt je Phase')], ['eins', 'G', t('Ein Gesamtwert')]] : [['phase', 'G', t('Nur Gesamtergebnis')]]);
      const ev = !isGesamt() ? 'serien' : einsAktiv() ? 'eins' : 'phase';
      gr.push(kGruppe(t('Erfassung'), eo, ev, setErfassung));
      aktiv.push(eo.find((x) => x[0] === ev)[2]);
      hilfen.push(ev === 'serien' ? t('Du trägst jede Serie einzeln ein. Wer nur das Gesamtergebnis kennt, wählt „Nur Gesamtergebnis“.')
        : ev === 'eins' ? t('Ein Wert für das ganze Programm. Zählt für den Gesamt-Ø und die Bestleistung, nicht für den Ø Präzision oder Duell.')
          : t('Du trägst je Phase nur Schusszahl und Ringe insgesamt ein. Serienverlauf und Ermüdungskurve entfallen.'));
      if (unit() === 'ringe' && !(ro() && !e.wertung)) {
        const wo = [['ganz', 'G', t('Ganzringe')], ['zehntel', 'Z', t('Zehntelringe')]];
        gr.push(kGruppe(t('Wertung'), wo, e.wertung || 'ganz', setWertung));
        aktiv.push(wo.find((x) => x[0] === (e.wertung || 'ganz'))[2]);
        hilfen.push((e.wertung || 'ganz') === 'zehntel' ? t('Zehntelringe: ein Schuss zählt bis 10,9.') : t('Ganzringe: ein Schuss zählt bis 10.'));
      }
      if (!isGesamt()) {
        const sz = [5, 10].concat(baseSize() > 10 ? [baseSize()] : []);
        if (sz.indexOf(sizeDefault()) < 0) sz.push(sizeDefault());
        gr.push(kGruppe(t('Serie'), sz.map((n) => [n, String(n), t('{n} Schuss je Serie', { n })]), sizeDefault(), setSerie));
        aktiv.push(t('{n} Schuss je Serie', { n: sizeDefault() }));
      }
      serienHead.textContent = isGesamt() ? t('Ergebnis') : t('Serien');
      kastenBox.replaceChildren(h('div', { class: 'kasten' }, gr),
        h('div', { class: 'k-aktiv' }, aktiv.join(' · ')),
        hilfen.length ? ui.klapp('hilfen', t('Hinweise zu den Schaltern'), [h('div', { class: 'hilfe' }, hilfen.join(' '))]) : null);
    }
    function setProgramm(v) { e.programm = v; mark(); if (isGesamt() && !hasData()) ensureGesamtRows(true); drawKasten(); drawInfo(); drawSerien(); }
    function setSerie(n) {
      const d = disc();
      if (ro() || +n === sizeDefault()) return;
      if (d) { SB.state.settings.serienLaenge = Object.assign({}, SB.state.settings.serienLaenge, { [d.id]: +n }); SB.persist(); }
      // Noch keine Werte: Serien mit der neuen Länge neu aufteilen
      if (!hasData() && e.phasen.some((p) => p.serien.length)) { if (programNeed()) prepare(true); else e.phasen.forEach((p) => p.serien.forEach((x) => { x.schuss = +n; })); }
      mark(); drawKasten(); drawSerien(); drawSumme();
    }
    function drawAblauf() { drawKasten(); }
    function ablaufHilfe() {
      const d = disc(), a = SB.ablaufOf(e);
      return {
        '': t('Ganzes Programm. Zählt für den Ø und für die Bestleistung.'),
        praezision: t('Nur der Teil {n}. Zählt für den Ø {n}, nicht für den Gesamt-Ø und nicht für die Bestleistung.', { n: SB.ablaufName('praezision', d) }),
        duell: t('Nur der Teil {n}. Zählt für den Ø {n}, nicht für den Gesamt-Ø und nicht für die Bestleistung.', { n: SB.ablaufName('duell', d) }),
        eigen: t('Eigener Ablauf ohne Wertung: bleibt im Schießbuch und die Schüsse zählen für die Waffe, aber nicht für Ø und Bestleistung.'),
      }[a];
    }
    async function setAblauf(v) {
      if (v === SB.ablaufOf(e)) return;
      if (hasData() && !(await ui.confirm(t('Beim Wechsel des Ablaufs werden die eingetragenen Werte gelöscht. Fortfahren?'), { ok: t('Fortfahren'), danger: true }))) { drawAblauf(); return; }
      if (v) { e.ablauf = v; delete e.gesamtEins; } else delete e.ablauf;
      e.phasen = phasenNamen().map((n) => ({ name: n, serien: [] }));
      if (isGesamt()) ensureGesamtRows(true);
      mark(); drawAblauf(); redrawAll();
    }
    function drawErfassung() { drawKasten(); }
    // Erfassung: serien = Einzelserien, phase (bzw. gesamt) = je Phase ein Gesamtwert, eins = ein Wert fürs ganze Programm
    function setErfassung(v) {
      if (v === 'gesamt') v = 'phase';
      const cur = !isGesamt() ? 'serien' : einsAktiv() ? 'eins' : 'phase';
      if (v === cur || ro()) return;
      if (v === 'eins') {
        const go = () => {
          if (!isGesamt()) SB.calc.toGesamt(e);
          const sc = e.phasen.reduce((s2, p) => s2 + p.serien.reduce((a2, x) => a2 + (+x.schuss || 0), 0), 0);
          const rg = hasData() ? e.phasen.reduce((s2, p) => s2 + p.serien.reduce((a2, x) => a2 + (+x.ringe || 0), 0), 0) : null;
          e.gesamtEins = true;
          e.phasen = [{ name: 'Gesamt', serien: [{ ringe: rg, schuss: sc }] }];
          ensureGesamtRows(rg == null); mark(); redrawAll();
        };
        if (!hasData()) { go(); return; }
        ui.confirm(t('Die eingetragenen Werte werden zu einem Gesamtwert zusammengefasst. Fortfahren?'), { ok: t('Fortfahren') }).then((ok) => { if (ok) go(); else drawKasten(); });
        return;
      }
      if (cur === 'eins') {
        const go = () => {
          delete e.gesamtEins;
          if (v === 'phase') { e.phasen = phasenNamen().map((n) => ({ name: n, serien: [] })); ensureGesamtRows(true); }
          else if (!hasData()) { e.phasen = phasenNamen().map((n) => ({ name: n, serien: [] })); SB.calc.toSerien(e, sizeDefault()); delete e.erfassung; }
          else SB.calc.toSerien(e, sizeDefault());
          mark(); redrawAll();
        };
        if (v === 'phase' && hasData()) { ui.confirm(t('Der Gesamtwert wird gelöscht, du trägst danach je Phase ein. Fortfahren?'), { ok: t('Fortfahren'), danger: true }).then((ok) => { if (ok) go(); else drawKasten(); }); return; }
        go(); return;
      }
      if (v === 'phase') {
        const viele = e.phasen.some((p) => p.serien.filter((x) => x.ringe != null).length > 1);
        const go = () => { SB.calc.toGesamt(e); ensureGesamtRows(!hasData()); mark(); redrawAll(); };
        if (!viele) { go(); return; }
        ui.confirm(t('Die Einzelserien werden je Phase zu einem Gesamtwert zusammengefasst. Fortfahren?'), { ok: t('Fortfahren') }).then((ok) => { if (ok) go(); else drawKasten(); });
      } else {
        SB.calc.toSerien(e, sizeDefault()); mark(); redrawAll();
      }
    }
    function prepare(still) {
      const d = disc(), p = SB.calc.programmShots(d);
      if (!p) { if (!still) ui.toast(t('Für diese Disziplin ist kein Programmumfang hinterlegt – Serien von Hand hinzufügen.'), true); return; }
      if (hasData()) { if (!still) ui.toast(t('Es sind bereits Serien mit Werten eingetragen.'), true); return; }
      const need = programNeed();
      const names = SB.ablaufPhasen(SB.ablaufOf(e), d);
      if (!need) { ui.toast(t('Für einen eigenen Ablauf gibt es keine Vorgabe – Serien von Hand hinzufügen.'), true); return; }
      const size = sizeDefault();
      const perPhase = Math.ceil(need / names.length);
      let left = need;
      e.phasen = names.map((n) => {
        const serien = [];
        let ph = Math.min(perPhase, left);
        left -= ph;
        while (ph > 0) { const s = Math.min(size, ph); serien.push({ ringe: null, schuss: s }); ph -= s; }
        return { name: n, serien };
      });
      mark(); drawSerien(); drawSumme();
    }

    // Prüfung und Begrenzung eines Serienwerts; liefert { v, changed, msg }
    function checkRing(x, shots) {
      const r = SB.calc.clampSerie(e, disc(), shots, x);
      let msg = '';
      if (r.changed) {
        const m = r.m, par = { n: shots, m: SB.fmtNum(m.max), v: SB.fmtNum(r.v) };
        if (r.kind === 'dec') msg = m.dec === 0 ? t('Nur ganze Zahlen möglich – auf {v} gerundet.', par) : t('Höchstens eine Nachkommastelle – auf {v} gerundet.', par);
        else if (m.grund === 'ganz') msg = t('Maximum bei {n} Schuss (Ganzringe): {m}. Der Wert wurde begrenzt.', par);
        else if (m.grund === 'zehntel') msg = t('Maximum bei {n} Schuss (Zehntelringe): {m}. Der Wert wurde begrenzt.', par);
        else if (m.grund === 'treffer') msg = t('Maximum bei {n} Schuss (Treffer): {m}. Der Wert wurde begrenzt.', par);
        else msg = t('Wert auf das Maximum ({m}) begrenzt.', par);
      }
      const tip = r.changed && r.kind === 'max' && !isGesamt() && x >= 2 * r.m.max && r.m.max > 0 ? t('Tipp: Für ein Gesamtergebnis oben „Nur Gesamtergebnis“ wählen.') : '';
      return { v: r.v, changed: r.changed, msg: msg + (tip ? ' ' + tip : '') };
    }
    const decStr = (v) => String(v).replace('.', SB.lang === 'en' ? '.' : ',');

    // Schalter Ganzringe / Zehntelringe (nur bei Wertung in Ringen)
    function drawWertung() { drawKasten(); }
    function setWertung(v) {
      if (v === e.wertung) return;
      const prev = e.wertung;
      e.wertung = v;
      const changes = [];
      e.phasen.forEach((ph) => ph.serien.forEach((x) => {
        if (x.ringe == null) return;
        const r = SB.calc.clampSerie(e, disc(), +x.schuss || 0, x.ringe);
        if (r.changed) changes.push([x, r.v]);
      }));
      const done = () => { wertungManuell = true; mark(); drawWertung(); drawSerien(); drawSumme(); drawVerlauf(); drawInfo(); };
      if (!changes.length) { done(); return; }
      ui.confirm(t('Bei {n} Serien passt der Wert nicht zur neuen Wertung und wird gerundet bzw. begrenzt. Fortfahren?', { n: changes.length }), { ok: t('Fortfahren') }).then((ok) => {
        if (!ok) { e.wertung = prev; drawKasten(); return; }
        changes.forEach((c) => { c[0].ringe = c[1]; });
        done();
      });
    }

    // Phasennamen: nächster freier Name (erst fehlende Namen der Disziplinvorlage, dann „Phase n“ mit kleinstem freien n)
    const nameKey = (n) => String(n || '').trim().toLowerCase();
    function nextPhaseName(skip) {
      const used = new Set(e.phasen.filter((p) => p !== skip).map((p) => nameKey(p.name)));
      const d = disc();
      const tpl = d && d.phasen && d.phasen.length ? d.phasen : [];
      for (const n of tpl) if (!used.has(nameKey(n))) return n;
      for (let i = 1; ; i++) { const n = t('Phase') + ' ' + i; if (!used.has(nameKey(n))) return n; }
    }
    // Eindeutiger Name innerhalb des Eintrags; bei Doppelung „ (2)“, „ (3)“ …
    function uniquePhaseName(ph) {
      let base = String(ph.name || '').trim();
      if (!base) return nextPhaseName(ph);
      const used = new Set(e.phasen.filter((p) => p !== ph).map((p) => nameKey(p.name)));
      if (!used.has(nameKey(base))) return base;
      base = base.replace(/\s*\(\d+\)$/, '');
      for (let i = 2; ; i++) { const n = base + ' (' + i + ')'; if (!used.has(nameKey(n))) return n; }
    }
    const phaseHasValues = (ph) => ph.serien.some((x) => x.ringe != null);

    function drawGesamt() {
      const u = SB.einheitLabel(unit());
      const rows = e.phasen.map((ph) => {
        const x = ph.serien[0];
        const hint = h('div', { class: 'hilfe' });
        const upHint = () => {
          const n = +x.schuss || 0;
          if (!n) { hint.textContent = ''; return; }
          const m = SB.calc.maxSerie(e, disc(), n);
          hint.textContent = m.max === Infinity ? '' : t('Höchstwert bei {n} Schuss: {m}', { n, m: SB.fmtNum(m.max) });
        };
        const ringIn = h('input', { type: 'text', inputmode: 'decimal', 'data-g': 'ringe', value: x.ringe == null ? '' : decStr(x.ringe), disabled: ro(), autocomplete: 'off', 'aria-label': t('{u} gesamt', { u }),
          oninput: (ev) => {
            const n = SB.parseNum(ev.target.value); x.ringe = n == null ? null : n; mark();
            if (n != null && +x.schuss > 0 && SB.calc.clampSerie(e, disc(), +x.schuss, n).changed) ev.target.setAttribute('aria-invalid', 'true'); else ev.target.removeAttribute('aria-invalid');
            drawSumme(); drawInfo();
          },
          onchange: (ev) => {
            const n = SB.parseNum(ev.target.value);
            if (n == null) { x.ringe = null; ev.target.value = ''; }
            else if (!(+x.schuss > 0)) { x.ringe = Math.max(0, n); }
            else { const c = checkRing(n, +x.schuss); if (c.changed) ui.toast(c.msg, true); x.ringe = c.v; ev.target.value = decStr(c.v); ev.target.removeAttribute('aria-invalid'); }
            drawSumme(); drawInfo();
          } });
        const shIn = h('input', { type: 'number', min: '1', max: '9999', inputmode: 'numeric', 'data-g': 'schuss', value: +x.schuss > 0 ? x.schuss : '', disabled: ro(), 'aria-label': t('Schusszahl'),
          onchange: (ev) => {
            x.schuss = Math.max(0, parseInt(ev.target.value, 10) || 0);
            // Wettkampf und Wertungsprogramm: höchstens so viele Schuss wie die Disziplin vorsieht (Training bleibt frei)
            const pm = SB.calc.programmShots(disc());
            if (pm && e.anlass !== 'training' && x.schuss > 0) {
              const lim = e.programm === 'halb' ? pm.halb : pm.voll;
              const rest = Math.max(0, lim - e.phasen.reduce((a, q) => a + (q === ph ? 0 : (+(q.serien[0] && q.serien[0].schuss) || 0)), 0));
              if (x.schuss > rest) { x.schuss = rest; ui.toast(t('Höchstens {n} Schuss laut Programm. Der Wert wurde begrenzt.', { n: lim }), true); }
            }
            ev.target.value = x.schuss || ''; mark();
            if (x.ringe != null && x.schuss > 0) { const c = checkRing(x.ringe, x.schuss); if (c.changed) { ui.toast(c.msg, true); x.ringe = c.v; ringIn.value = decStr(c.v); } }
            upHint(); drawSumme(); drawInfo();
          } });
        upHint();
        return h('div', { class: 'phase gesamt' },
          e.phasen.length > 1 ? h('div', { class: 'phase-kopf' }, h('b', { style: { flex: '1' } }, ph.name)) : null,
          h('div', { class: 'zwei' }, ui.field(t('Schusszahl'), shIn), ui.field(t('{u} gesamt', { u }), ringIn)),
          hint);
      });
      serienBox.replaceChildren(...rows);
    }

    function drawSerien() {
      if (isGesamt()) { drawGesamt(); return; }
      const u = SB.einheitLabel(unit());
      const nodes = e.phasen.map((ph, pi) => {
        const sum = h('span', { class: 'sum num' });
        const upd = () => {
          let r = 0, s = 0;
          ph.serien.forEach((x) => { if (x.ringe != null) { r += x.ringe; s += +x.schuss || 0; } });
          sum.replaceChildren(SB.fmtNum(r), h('small', null, s + ' ' + t('Schuss')));
        };
        const grid = h('div', { class: 'raster' });
        ph.serien.forEach((x, si) => {
          const ring = h('input', { class: 'ring', type: 'text', inputmode: 'decimal', value: x.ringe == null ? '' : String(x.ringe).replace('.', SB.lang === 'en' ? '.' : ','), disabled: ro(), 'aria-label': t('Serie {n}, {u}', { n: si + 1, u }),
            oninput: (ev) => {
              const n = SB.parseNum(ev.target.value); x.ringe = n == null ? null : n; mark();
              if (n != null && SB.calc.clampSerie(e, disc(), +x.schuss || 0, n).changed) ev.target.setAttribute('aria-invalid', 'true'); else ev.target.removeAttribute('aria-invalid');
              upd(); drawSumme(); drawVerlauf(); drawInfo();
            },
            onchange: (ev) => {
              const n = SB.parseNum(ev.target.value);
              if (n == null) { x.ringe = null; ev.target.value = ''; }
              else { const c = checkRing(n, +x.schuss || 0); if (c.changed) ui.toast(c.msg, true); x.ringe = c.v; ev.target.value = decStr(c.v); ev.target.removeAttribute('aria-invalid'); }
              upd(); drawSumme(); drawVerlauf(); drawInfo();
            } });
          const sz = h('input', { type: 'number', min: '1', max: '200', value: x.schuss, disabled: ro(), 'aria-label': t('Schüsse in Serie {n}', { n: si + 1 }),
            onchange: (ev) => {
              x.schuss = Math.max(1, parseInt(ev.target.value, 10) || 10); ev.target.value = x.schuss; mark();
              if (x.ringe != null) { const c = checkRing(x.ringe, x.schuss); if (c.changed) { ui.toast(c.msg, true); x.ringe = c.v; ring.value = decStr(c.v); } }
              upd(); drawSumme(); drawVerlauf(); drawInfo();
            } });
          grid.appendChild(h('div', { class: 'zelle' },
            h('label', null, h('span', null, 'S' + (si + 1))),
            ro() ? null : h('button', { class: 'x', type: 'button', 'aria-label': t('Serie entfernen'), onclick: () => { ph.serien.splice(si, 1); mark(); drawSerien(); drawSumme(); drawVerlauf(); drawInfo(); } }, '×'),
            ring, h('div', { class: 'sz' }, sz, t('Sch.'))));
        });
        if (!ro()) grid.appendChild(h('button', { class: 'zelle neu', type: 'button', onclick: () => {
          const last = ph.serien[ph.serien.length - 1];
          ph.serien.push({ ringe: null, schuss: last ? last.schuss : sizeDefault() });
          mark(); drawSerien();
          const cells = serienBox.querySelectorAll('.phase')[pi].querySelectorAll('input.ring');
          if (cells.length) cells[cells.length - 1].focus();
        } }, '+ ' + t('Serie')));
        upd();
        return h('div', { class: 'phase' },
          h('div', { class: 'phase-kopf' },
            h('input', { class: 'pn', type: 'text', value: ph.name, list: 'phasen-vorschlag', disabled: ro(), 'aria-label': t('Phase'), oninput: (ev) => { ph.name = ev.target.value; touchedPh.add(ph); mark(); },
              onchange: (ev) => { const n = uniquePhaseName(ph); if (n !== ev.target.value.trim()) ui.toast(t('Der Phasenname war schon vergeben – umbenannt in „{n}“.', { n }), true); ph.name = n; ev.target.value = n; drawVerlauf(); } }),
            sum,
            ro() || e.phasen.length < 2 ? null : h('button', { class: 'icon-btn', style: { color: 'var(--muted)', width: '36px', height: '36px' }, type: 'button', 'aria-label': t('Phase entfernen'), onclick: async () => {
              if (phaseHasValues(ph) && !(await ui.confirm(t('Die Phase „{n}“ enthält Werte. Wirklich löschen?', { n: ph.name }), { danger: true, ok: t('Löschen') }))) return;
              e.phasen.splice(pi, 1); mark(); drawSerien(); drawSumme(); drawVerlauf(); drawInfo();
            } }, SB.icon('muell'))),
          grid);
      });
      const tools = ro() ? null : h('div', { class: 'btnzeile' },
        h('button', { class: 'btn sek klein', type: 'button', onclick: () => { e.phasen.push({ name: nextPhaseName(null), serien: [] }); mark(); drawSerien(); } }, '+ ' + t('Phase')),
        e.programm !== 'frei' ? h('button', { class: 'btn sek klein', type: 'button', onclick: prepare }, t('Serien vorbereiten')) : null);
      serienBox.replaceChildren(
        h('datalist', { id: 'phasen-vorschlag' }, ['Präzision', 'Duell', 'Drehscheibe', 'Serien', 'Kniend', 'Liegend', 'Stehend'].map((v) => h('option', { value: v }))),
        ...nodes, tools);
    }
    function drawSumme() {
      const c = SB.calc.entry(e);
      const u = SB.einheitLabel(unit());
      summeBox.replaceChildren(h('div', { class: 'summe' },
        h('b', { class: 'num' }, SB.fmtNum(c.rings)), h('span', null, u),
        h('span', null, '·'), h('b', { class: 'num', style: { fontSize: '24px' } }, SB.fmtNum(c.shots, 0)), h('span', null, t('Schuss')),
        c.avg != null ? h('span', { class: (unit() === 'ringe' && SB.calc.avgStufe(c.avg, SB.calc.avgArt([e])) ? 'avg-' + SB.calc.avgStufe(c.avg, SB.calc.avgArt([e])) : '') }, 'Ø ' + SB.calc.fmtPerShot(SB.calc.perShot(c.rings, c.scored, unit()), unit()) + ' ' + t('je Schuss')) : null));
      drawInfo();
    }
    function drawVerlauf() {
      if (isGesamt()) { verlaufBox.replaceChildren(); return; }
      const vals = SB.calc.serienWerte(e);
      if (vals.length < 3) { verlaufBox.replaceChildren(h('div', { class: 'hinweis' }, t('Ab drei gewerteten Serien erscheint hier der Leistungsverlauf (Ermüdung).'))); return; }
      const v = vals.map((x) => x.v), half = Math.floor(v.length / 2);
      const m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      const a = m(v.slice(0, half)), b = m(v.slice(half)), dlt = b - a;
      const fu = unit() === 'treffer' ? 100 : 1, dd = fu === 100 ? 1 : 2, sfx = fu === 100 ? ' %' : '';
      verlaufBox.replaceChildren(h('div', { class: 'verlauf' }, fatigueSvg(vals, unit()),
        h('div', { class: 'legende' }, t('Ø je Schuss: erste Hälfte {a} · zweite Hälfte {b} · Differenz {d}', { a: SB.fmtNum(a * fu, dd) + sfx, b: SB.fmtNum(b * fu, dd) + sfx, d: (dlt > 0 ? '+' : '') + SB.fmtNum(dlt * fu, dd) + sfx }))));
    }
    function drawFotos() {
      const items = e.fotos.map((src, i) => h('div', { class: 'foto' },
        h('img', { src, alt: t('Scheibe {n}', { n: i + 1 }), onclick: () => viewFoto(src) }),
        ro() ? null : h('button', { type: 'button', 'aria-label': t('Foto entfernen'), onclick: () => { e.fotos.splice(i, 1); mark(); drawFotos(); } }, '×')));
      const fileCam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: (ev) => add(ev.target) });
      const filePick = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (ev) => add(ev.target) });
      async function add(inp) {
        const files = Array.from(inp.files || []);
        inp.value = '';
        for (const f of files) {
          if (e.fotos.length >= 6) { ui.toast(t('Maximal 6 Fotos je Eintrag.'), true); break; }
          try {
            const data = await SB.compressImage(f, 800, 0.7);
            const st = SB.storageInfo();
            if (st.used + data.length * 2 > st.limit * 0.92) { ui.toast(t('Der Browser-Speicher ist fast voll. Bitte erst ein Backup erstellen und Fotos aus alten Einträgen entfernen.'), true); break; }
            e.fotos.push(data); mark();
          } catch (err) { ui.toast(t('Das Bild konnte nicht gelesen werden.'), true); }
        }
        drawFotos();
      }
      fotoBox.replaceChildren(
        h('div', { class: 'fotos' }, items),
        ro() ? null : h('div', { class: 'btnzeile' },
          h('button', { class: 'btn sek klein', type: 'button', onclick: () => fileCam.click() }, SB.icon('kamera'), t('Foto aufnehmen')),
          h('button', { class: 'btn sek klein', type: 'button', onclick: () => filePick.click() }, t('Bild wählen'))),
        fileCam, filePick,
        e.fotos.length ? h('div', { class: 'hilfe muted', style: { fontSize: '12.5px' } }, t('Fotos werden automatisch auf max. 800 × 800 Pixel verkleinert (JPEG 70 %).')) : null);
    }
    function viewFoto(src) {
      const s2 = ui.sheet({ title: t('Trefferbild') });
      s2.body.append(h('img', { src, alt: t('Trefferbild'), style: { width: '100%', height: 'auto', borderRadius: '8px', display: 'block' } }));
    }
    function drawSig() {
      if (ro()) {
        sigBox.replaceChildren(h('div', { class: 'sigbild' }, e.signatur ? h('img', { src: e.signatur, alt: t('Unterschrift') }) : null),
          h('div', { class: 'muted', style: { marginTop: '6px', fontSize: '14px' } }, e.aufsicht ? t('Standaufsicht: {n}', { n: e.aufsicht }) : ''));
        return;
      }
      if (e.signatur) {
        sigBox.replaceChildren(h('div', { class: 'sigbild' }, h('img', { src: e.signatur, alt: t('Unterschrift') })),
          h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => { e.signatur = ''; mark(); drawSig(); } }, t('Neu unterschreiben'))));
        return;
      }
      const pad = sigPad((d) => { e.signatur = d; mark(); if (d) drawSig(); });
      sigBox.replaceChildren(pad.el, h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => pad.clear() }, t('Löschen'))));
    }
    function drawLock() {
      if (!e.locked) { lockBanner.replaceChildren(); return; }
      const st = h('span', { class: 'muted' }, t('Prüfsumme wird geprüft …'));
      lockBanner.replaceChildren(h('div', { class: 'gesperrt' }, SB.icon('schloss'),
        h('div', null, h('b', null, t('Abgeschlossen und gesperrt')), h('div', { style: { fontSize: '13.5px' } }, t('am {d}', { d: SB.fmtDate((e.lockedAt || '').slice(0, 10)) + ' ' + (e.lockedAt || '').slice(11, 16) + ' UTC' })), st)));
      SB.entries.verifyStatus(e).then((s) => { const ok = s === 'ok'; st.textContent = ok ? t('Prüfsumme gültig ✓') : s === 'zu' ? t('Prüfung nur bei geöffnetem Tresor.') : s === 'fehlt' ? t('Seriennummer fehlt, bitte bei der Waffe nachtragen.') : t('Prüfsumme stimmt nicht – der Eintrag wurde nach dem Sperren verändert!'); st.style.color = ok ? 'var(--gruen)' : (s === 'zu' || s === 'fehlt') ? 'var(--muted)' : 'var(--rot)'; st.style.fontWeight = '600'; });
    }

    const routeBox = h('div');
    function drawRoute() { const n = SB.staetten && SB.staetten.routeNode(e.ort, e.ortKz); routeBox.replaceChildren(...(n ? [n] : [])); }
    // ---------- Formular ----------
    function build() {
      const ws = SB.waffen.list();
      const cur = SB.waffen.get(e.waffeId);
      const wOpts = [['', t('— Waffe wählen —')], ['__KW', t('Ohne Waffe: Kurzwaffe')], ['__LW', t('Ohne Waffe: Langwaffe')]].concat(ws.map((w) => [w.id, SB.waffen.label(w) + ' (' + w.art + ')']));
      if (cur && cur.archiviert) wOpts.push([cur.id, SB.waffen.label(cur) + ' (' + t('archiviert') + ')']);
      if (!cur && e.waffeSnap) wOpts.push([e.waffeId || 'x', (e.waffeSnap.name || '?') + ' (' + t('gelöscht') + ')']);
      const orte = Array.from(new Set(SB.state.eintraege.map((x) => x.ort).filter(Boolean)));
      const staetten = (SB.state.settings.staetten || []).filter((x) => x && x.kuerzel && x.name).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0));
      // Im Feld steht das Kürzel; im Eintrag (e.ort) steht der ausgeschriebene Name zum Zeitpunkt des Eintrags (Ausdruck, Suche, Statistik)
      const ortIn = h('input', { type: 'text', value: e.ortKz || e.ort || '', list: 'orte-vorschlag', disabled: ro(), autocomplete: 'off',
        onchange: (ev) => {
          const v = ev.target.value.trim(), st = staetten.find((x) => x.kuerzel.toLowerCase() === v.toLowerCase());
          if (st) { e.ort = st.name; e.ortKz = st.kuerzel; ev.target.value = st.kuerzel; }
          else { e.ort = v; delete e.ortKz; }
          mark(); drawRoute();
        } });
      const wSel = ui.select(wOpts, e.waffeId || (e.waffeArt ? '__' + e.waffeArt : ''), (v) => {
        const prev = weapon();
        if (v.indexOf('__') === 0) { e.waffeId = ''; e.waffeArt = v.slice(2); v = ''; } else { e.waffeId = v; delete e.waffeArt; }
        mark();
        const w = SB.waffen.get(v);
        if (w && (!e.munition || (prev && (e.munition === prev.kaliber || SB.waffen.kaliberListe(prev).indexOf(e.munition) >= 0)))) e.munition = w.kaliber || '';
        if (isNew && !discManuell) { const d = autoDisc(); if (d && d.id !== e.disziplinId) { setDisc(d); return; } }
        drawDisc(); drawKaliber(); drawInfo();
      }, ro());
      const form = h('div', null,
        lockBanner,
        h('div', { class: 'zwei' },
          ui.field(t('Datum'), h('input', { type: 'date', value: e.datum, disabled: ro(), onchange: (ev) => { e.datum = ev.target.value; mark(); } })),
          ui.field(t('Schießstätte'), ortIn, SB.state.settings.staetten.length ? (e.ortKz && e.ort ? e.ort : t('Kürzel tippen oder auswählen. Im Ausdruck steht der ausgeschriebene Name.')) : null)),
        routeBox,
        h('datalist', { id: 'orte-vorschlag' }, staetten.map((x) => h('option', { value: x.kuerzel }, x.name)), orte.filter((o) => !staetten.some((x) => x.name === o)).map((o) => h('option', { value: o }))),
        h('div', { class: 'zwei wd-zeile' },
        h('div', { class: 'f' }, h('span', null, t('Waffe')), h('div', { class: 'waffe-zeile' }, wSel, ro() ? null : h('button', { class: 'btn sek waffe-neu', type: 'button', 'aria-label': t('Waffe anlegen'), title: t('Waffe anlegen'), onclick: () => SB.openWaffe(null, (w) => { e.waffeId = w.id; delete e.waffeArt; mark(); build(); }) }, SB.icon('waffe'), SB.icon('plus')))),
        h('div', { class: 'f' }, h('span', null, t('Disziplin')), h('div', { class: 'disc-zeile' }, discSel, discSuche), discSub)),
        kalInfo,
        kalBox,
        infoBox,
        ui.field(t('Anlass'), ui.select(SB.ANLAESSE.map((a) => [a[0], t(a[1])]), e.anlass, (v) => {
          const vorher = SB.ablaufOf(e);
          e.anlass = v; mark();
          // Wettkämpfe sind immer vollständige Programme
          if (v !== 'training' && e.ablauf) { delete e.ablauf; if (vorher && !hasData()) { e.phasen = phasenNamen().map((n) => ({ name: n, serien: [] })); if (isGesamt()) ensureGesamtRows(true); } redrawAll(); }
          drawAblauf(); drawInfo();
        }, ro())),
        kastenBox,
        serienHead,
        serienBox,
        ui.field(t('Schüsse ohne Wertung (z. B. Probeschüsse)'), h('input', { type: 'number', min: '0', inputmode: 'numeric', value: e.schussOhne || '', disabled: ro(), oninput: (ev) => { e.schussOhne = Math.max(0, parseInt(ev.target.value, 10) || 0); mark(); drawSumme(); } })),
        summeBox,
        verlaufBox,
        ui.klapp('trefferbild', t('Trefferbild'), [fotoBox]),
        SB.wetter && SB.wetter.sichtbar(e) ? SB.wetter.panel(e, ro, mark) : null,
        h('details', { class: 'notizen', open: !!e.notiz },
          h('summary', null, t('Notizen')),
          h('div', { class: 'f' }, h('textarea', { value: e.notiz || '', disabled: ro(), placeholder: t('Wind, Licht, Auffälligkeiten …'), oninput: (ev) => { e.notiz = ev.target.value; mark(); } }))),
        h('h3', null, t('Standaufsicht')),
        ui.field(t('Name in Klarschrift'), h('input', { type: 'text', value: e.aufsicht || '', disabled: ro(), autocomplete: 'off', oninput: (ev) => { e.aufsicht = ev.target.value; mark(); } })),
        h('div', { class: 'f' }, h('span', null, t('Unterschrift')), sigBox),
        ro() ? null : h('div', { class: 'hinweis' }, t('Die Standaufsicht unterschreibt selbst auf diesem Gerät. Nach dem Abschließen ist der Eintrag gesperrt.')),
        orig && !ro() ? h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr klein', type: 'button', onclick: async () => {
          if (await ui.confirm(t('Diesen Eintrag endgültig löschen?'), { danger: true, ok: t('Löschen') })) { SB.entries.remove(e.id); dirty = false; sh.close(true); ui.refresh(); ui.toast(t('Eintrag gelöscht.')); }
        } }, SB.icon('muell'), t('Eintrag löschen'))) : null
      );
      sh.body.replaceChildren(form);
      discSel.disabled = ro(); discSuche.disabled = ro();
      drawLock(); drawDisc(); drawKaliber(); drawAblauf(); drawErfassung(); drawWertung(); drawInfo(); drawSerien(); drawSumme(); drawVerlauf(); drawFotos(); drawSig();
      sh.setActions(null);
      sh.setTitle(isNew ? t('Neuer Eintrag') : SB.fmtDate(e.datum));
      footer();
    }

    // ---------- Speichern / Sperren ----------
    function missing(forLock) {
      const m = [];
      if (!e.datum) m.push(t('Datum'));
      const dd = SB.disc.get(e.disziplinId);
      if ((!e.waffeId || !SB.waffen.get(e.waffeId)) && !e.waffeArt && !(dd && dd.art === 'SG')) m.push(t('Waffe'));
      if (forLock) {
        if (SB.calc.entry(e).shots <= 0) m.push(t('Schüsse'));
        if (!String(e.aufsicht || '').trim()) m.push(t('Name der Standaufsicht'));
        if (!e.signatur) m.push(t('Unterschrift'));
      }
      return m;
    }
    function save(close) {
      const m = missing(false);
      if (m.length) { ui.toast(t('Bitte ergänzen: {l}', { l: m.join(', ') }), true); return false; }
      e.phasen.forEach((p) => { p.serien = p.serien.filter((s) => s); if (touchedPh.has(p)) p.name = uniquePhaseName(p); });
      SB.entries.upsert(e);
      dirty = false;
      if (close) { sh.close(true); ui.refresh(); ui.toast(t('Eintrag gespeichert.')); }
      return true;
    }
    async function lock() {
      const m = missing(true);
      if (m.length) { ui.toast(t('Zum Abschließen fehlt noch: {l}', { l: m.join(', ') }), true); return; }
      if (!(await ui.confirm(t('Nach dem Abschließen ist der Eintrag gesperrt. Änderungen sind nur über „Entsperren“ möglich – dabei wird die Unterschrift verworfen.'), { ok: t('Abschließen und sperren') }))) return;
      e.phasen.forEach((p) => { p.serien = p.serien.filter((x) => x); if (touchedPh.has(p)) p.name = uniquePhaseName(p); });
      await SB.entries.lock(e);
      SB.entries.upsert(e);
      dirty = false;
      sh.close(true);
      ui.refresh();
      ui.toast(t('Eintrag abgeschlossen und gesperrt.'));
    }
    async function unlock() {
      if (!(await ui.confirm(t('Eintrag entsperren? Die Unterschrift wird verworfen, die Korrektur wird im Verlauf des Eintrags vermerkt.'), { danger: true, ok: t('Entsperren') }))) return;
      SB.entries.unlock(e);
      SB.entries.upsert(e);
      mark();
      build();
      ui.toast(t('Eintrag entsperrt – bitte korrigieren und neu unterschreiben.'));
    }
    function footer() {
      if (ro()) {
        sh.setFooter([h('button', { class: 'btn sek', type: 'button', onclick: unlock }, t('Entsperren (Korrektur)')), h('button', { class: 'btn', type: 'button', onclick: () => sh.close(true) }, t('Schließen'))]);
      } else {
        sh.setFooter([h('button', { class: 'btn sek', type: 'button', onclick: () => save(true) }, t('Speichern')), h('button', { class: 'btn', type: 'button', onclick: lock }, SB.icon('schloss'), t('Abschließen'))]);
      }
    }
    if (e.erfassung === 'gesamt' && !ro()) { SB.calc.toGesamt(e); ensureGesamtRows(isNew); }
    if (isNew) {
      if (e.waffeId && !e.disziplinId) { const d0 = autoDisc(); if (d0) { e.disziplinId = d0.id; if (!wertungManuell) e.wertung = SB.calc.wertungStd(d0); } }
      applyTemplate();
      const w0 = weapon();
      if (w0 && !e.munition) e.munition = w0.kaliber || '';
    }
    build();
    drawRoute();
    if (isNew && !SB.state.settings.heimHinweisAus && !(SB.state.profile.verein.name || '').trim()) {
      let aus = false;
      const dlg = ui.sheet({ title: t('Heimatverein eintragen'), klein: true });
      dlg.body.append(
        h('p', null, t('Dein Heimatverein ist noch nicht eingetragen. Dann kann die Schießstätte nicht vorausgefüllt werden. Du trägst ihn im Menü unter „Profil & Verein“ ein, dort kannst du auch deine Schießstätten mit Kürzel anlegen.')),
        h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
          h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, onchange: (ev) => { aus = ev.target.checked; } }),
          h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Nicht mehr anzeigen'))),
        h('div', { class: 'btnzeile' },
          h('button', { class: 'btn', type: 'button', onclick: () => { if (aus) { SB.state.settings.heimHinweisAus = true; SB.persist(); } dlg.close(true); sh.close(true); ui.go('profil'); } }, t('Zum Profil')),
          h('button', { class: 'btn sek', type: 'button', onclick: () => { if (aus) { SB.state.settings.heimHinweisAus = true; SB.persist(); } dlg.close(true); } }, t('Später'))));
    }
  };
})();
