/* Disziplinen: Liste, Suche, Favoriten, Detail, Editor, Auswahl-Dialog */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;

  const WBK_OPTS = () => [['gruen', t('Grüne WBK')], ['gelb', t('Gelbe WBK')], ['beide', t('Grün oder Gelb')], ['offen', t('unklar – prüfen')], ['frei', t('erlaubnisfrei')]];
  const EINHEIT_OPTS = () => [['ringe', t('Ringe')], ['treffer', t('Treffer')], ['punkte', t('Punkte')]];
  SB.einheitLabel = (e) => ({ ringe: t('Ringe'), treffer: t('Treffer'), punkte: t('Punkte') }[e] || t('Ringe'));

  function row(d, o) {
    const fav = SB.disc.isFav(d.id);
    return h('div', { class: 'dz' },
      h('div', { class: 'nr' }, d.nr),
      h('button', { class: 'tx', type: 'button', onclick: () => o.onOpen(d) },
        h('b', null, d.titel),
        d.waffe ? h('span', null, d.waffe) : null,
        h('span', { class: 'badges', style: { marginTop: '4px' } }, ui.srcBadge(d), h('span', { class: 'b' }, d.art), ui.wbkBadge(d),
          d.schuss ? h('span', { class: 'b' }, d.schuss + ' ' + t('Schuss')) : null)),
      h('button', { class: 'stern', type: 'button', 'aria-pressed': String(fav), 'aria-label': t('Favorit'), onclick: (ev) => { SB.disc.toggleFav(d.id); ev.currentTarget.setAttribute('aria-pressed', String(!fav)); o.onStar && o.onStar(d); } }, SB.icon('stern')));
  }
  function starFill(root) {
    root.querySelectorAll('.stern[aria-pressed="true"] svg').forEach((s) => s.setAttribute('fill', 'currentColor'));
  }

  // ---- Detail ----
  function detail(d0) {
    const d = SB.disc.get(d0.id) || d0;
    const isCustom = d.src === 'Eigene';
    const sh = ui.sheet({ title: SB.disc.label(d) });
    const kv = (k, v) => (v == null || v === '' ? null : h('tr', null, h('td', { class: 'muted' }, k), h('td', null, v)));
    const p = SB.calc.programmShots(d);
    const i = d.info || {};
    sh.body.append(
      h('div', { class: 'badges', style: { marginBottom: '10px' } }, ui.srcBadge(d), h('span', { class: 'b' }, d.art === 'KW' ? t('Kurzwaffe') : d.art === 'SG' ? t('Sportgerät') : t('Langwaffe')), ui.wbkBadge(d), d._over ? h('span', { class: 'b eigen' }, t('angepasst')) : null),
      h('h3', { style: { marginTop: 0 } }, d.titel),
      h('table', { class: 'tab' },
        kv(t('Nummer'), d.nr + (d.nr2 ? ' / ' + d.nr2 : '')),
        kv(t('Waffe / Geräteklasse'), d.waffe),
        kv(t('Wertung'), SB.einheitLabel(d.einheit) + ((d.einheit || 'ringe') === 'ringe' ? ' (' + (d.wertungStd === 'zehntel' ? t('Zehntelringe') : t('Ganzringe')) + ')' : '')),
        SB.disc.quick(d).filter((x) => x[0] !== t('Schusszahl')).map((x) => kv(x[0] + ' (' + t('laut Liste') + ')', x[1])),
        kv(t('Vollprogramm'), p ? p.voll + ' ' + t('Schuss') : t('nicht hinterlegt')),
        kv(t('Halbprogramm'), p ? p.halb + ' ' + t('Schuss') + (p.halbListe ? '' : ' (' + t('abgeleitet') + ')') : null),
        kv(t('Kinderprogramm'), p && p.kinder ? p.kinder + ' ' + t('Schuss') : null),
        kv(t('Weitere Programme'), d.varianten),
        kv(t('Höchstwert laut Liste'), d.maxWert),
        kv(t('Wettkampfschüsse laut Liste'), i.schuesse),
        kv(t('Phasen'), (d.phasen || []).join(' · ')),
        kv(t('Distanz (m)'), i.distanz), kv(t('Anschlag'), i.anschlag), kv(t('Visierung'), i.visier), kv(t('Lauflänge (cm)'), i.lauf),
        kv(t('Kaliber / Geschoss'), i.kaliber), kv(t('Zeitvorgabe (min)'), i.zeit), kv(t('Scheibe Nr.'), i.scheibe),
        kv(t('Abzug (Text)'), i.abzugText), kv(t('Systemlänge'), i.systemlaenge), kv(t('Schäftung'), i.schaeftung), kv(t('Visierhilfe / Optik'), i.optik), kv(t('Laufbeschwerung / Zubehör'), i.beschwerung),
        kv(t('Munition'), i.munition), kv(t('Sonstige Regeln'), i.regel), kv(t('Schießzeit (Zuganlagen)'), i.schiesszeit), kv(t('Schießzeit (andere Systeme)'), i.schiesszeitAndere), kv(t('Vorbereitungszeit'), i.vorbereitung),
        kv(t('Programm'), i.programm), kv(t('Quelle'), i.quelle), kv(t('Status'), i.status)),
      d.wbkAbgeleitet ? h('div', { class: 'hinweis' }, t('Die Zuordnung zur grünen/gelben WBK ist aus dem Listentext abgeleitet. Bitte vor dem Antrag mit der Originalliste abgleichen.')) : null,
      h('div', { class: 'btnzeile voll' },
        h('button', { class: 'btn sek', type: 'button', onclick: () => { sh.close(true); edit(d); } }, SB.icon('stift'), t('Bearbeiten')),
        h('button', { class: 'btn sek', type: 'button', onclick: () => { const c = SB.disc.duplicate(d); sh.close(true); ui.toast(t('Kopie angelegt.')); edit(c); } }, SB.icon('kopie'), t('Duplizieren'))),
      d._over ? h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => { SB.disc.resetOverride(d.id); sh.close(true); ui.refresh(); ui.toast(t('Auf Listenwerte zurückgesetzt.')); } }, t('Auf Listenwerte zurücksetzen'))) : null,
      isCustom ? h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr klein', type: 'button', onclick: async () => {
        const used = SB.state.eintraege.some((e) => e.disziplinId === d.id);
        if (used) { ui.toast(t('Diese Disziplin wird in Einträgen verwendet und kann nicht gelöscht werden.'), true); return; }
        if (await ui.confirm(t('Eigene Disziplin löschen?'), { danger: true, ok: t('Löschen') })) { SB.disc.removeCustom(d.id); sh.close(true); ui.refresh(); }
      } }, SB.icon('muell'), t('Löschen'))) : null
    );
  }

  // ---- Editor ----
  function edit(d0, isNew) {
    const isCustom = d0.src === 'Eigene' || String(d0.id).indexOf('c-') === 0;
    const d = SB.clone(d0);
    delete d._over;
    const sh = ui.sheet({ title: isNew ? t('Neue Disziplin') : t('Disziplin bearbeiten') });
    const form = h('div');
    const set = (k, v) => { d[k] = v; };
    form.append(
      h('div', { class: 'zwei' },
        ui.field(t('Quelle'), ui.select([['Eigene', t('Eigene')], ['DSB', 'DSB'], ['BDS', 'BDS']], d.src, (v) => set('src', v), !isCustom)),
        ui.field(t('Nummer'), ui.text(d.nr, (v) => set('nr', v), { placeholder: 'z. B. 2.53', inputmode: 'text' }))),
      ui.field(t('Zweite Nummer (optional)'), ui.text(d.nr2 || '', (v) => set('nr2', v || undefined))),
      ui.field(t('Bezeichnung'), ui.text(d.titel, (v) => set('titel', v))),
      ui.field(t('Waffe / Geräteklasse'), ui.text(d.waffe, (v) => set('waffe', v))),
      h('div', { class: 'f' }, h('span', null, t('Waffenart')), ui.seg([['KW', t('Kurzwaffe')], ['LW', t('Langwaffe')], ['SG', t('Sportgerät')]], d.art, (v) => set('art', v))),
      h('div', { class: 'zwei' },
        ui.field(t('WBK-Klasse'), ui.select(WBK_OPTS(), d.wbk, (v) => { set('wbk', v); delete d.wbkAbgeleitet; })),
        ui.field(t('Wertung'), ui.select(EINHEIT_OPTS(), d.einheit || 'ringe', (v) => set('einheit', v)))),
      h('div', { class: 'f' }, h('span', null, t('Voreinstellung bei Ringen')),
        ui.seg([['ganz', t('Ganzringe')], ['zehntel', t('Zehntelringe')]], d.wertungStd === 'zehntel' ? 'zehntel' : 'ganz', (v) => set('wertungStd', v === 'zehntel' ? 'zehntel' : undefined)),
        h('div', { class: 'hilfe' }, t('Gilt für neue Einträge in dieser Disziplin und lässt sich im Eintrag ändern. Bei Ganzringen sind je Serie höchstens Schüsse × 10 Ringe möglich, bei Zehntelringen Schüsse × 10,9.'))),
      ui.field(t('Vollprogramm (Schuss)'), h('input', { type: 'number', min: '1', inputmode: 'numeric', value: d.schuss || '', oninput: (e) => set('schuss', e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : null) }),
        t('Leer lassen, wenn unbekannt.')),
      ui.field(t('Halbprogramm (Schuss)'), h('input', { type: 'number', min: '1', inputmode: 'numeric', value: d.halb || '', oninput: (e) => set('halb', e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : undefined) }),
        t('Leer lassen: Das Halbprogramm wird als Hälfte des Vollprogramms berechnet.')),
      ui.field(t('Phasen (durch Komma getrennt)'), ui.text((d.phasen || []).join(', '), (v) => set('phasen', v.split(/[,;]/).map((s) => s.trim()).filter(Boolean)), { placeholder: 'Präzision, Duell' }),
        t('Beim Erfassen werden die Serien in diese Phasen aufgeteilt.'))
    );
    // ---- Regeln und Hinweise (wie im Katalog): alles optional, leer = kein Hinweis ----
    let eh = d.laengeEinheit === 'zoll' ? 'zoll' : 'mm';
    const clean = (k) => { const v = d[k]; if (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).some((x) => v[x] != null)) delete d[k]; };
    const num = (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); return isFinite(v) && v > 0 ? v : null; };
    const nIn = (key, dec) => h('input', { type: 'number', min: '0', step: dec ? '0.1' : '1', inputmode: dec ? 'decimal' : 'numeric', value: d[key] == null ? '' : d[key], oninput: (e) => { const v = num(e); if (v == null) delete d[key]; else d[key] = v; } });
    const rIn = (key, part, len) => h('input', { type: 'number', min: '0', step: len ? (eh === 'zoll' ? '0.01' : '0.1') : '1', inputmode: 'decimal', placeholder: part === 'min' ? t('von') : t('bis'),
      value: d[key] && d[key][part] != null ? (len ? SB.laenge.anzeige(d[key][part], eh) : d[key][part]) : '',
      oninput: (e) => { const v = num(e); const o = d[key] || (d[key] = {}); if (v == null) delete o[part]; else o[part] = len ? SB.laenge.ausEingabe(v, eh) : v; clean(key); } });
    const sel = (key, opts) => ui.select([['', '—']].concat(opts), d[key] == null ? '' : String(d[key]), (v) => { if (v === '') delete d[key]; else d[key] = v; });
    const info = (k) => ui.text((d.info && d.info[k]) || '', (v) => { d.info = d.info || {}; if (v) d.info[k] = v; else delete d.info[k]; });
    const lenBox = h('div');
    const drawLen = () => lenBox.replaceChildren(
      h('div', { class: 'f' }, h('span', null, t('Längen in')), ui.seg([['mm', t('mm (metrisch)')], ['zoll', t('Zoll')]], eh, (v) => { eh = v; drawLen(); })),
      h('div', { class: 'f' }, h('span', null, t('Lauflänge')), h('div', { class: 'zwei' }, rIn('lauf', 'min', true), rIn('lauf', 'max', true))),
      h('div', { class: 'f' }, h('span', null, t('Lauflänge Revolver (falls abweichend)')), h('div', { class: 'zwei' }, rIn('laufRevolver', 'min', true), rIn('laufRevolver', 'max', true))),
      h('div', { class: 'zwei' },
        ui.field(t('Visierlinie höchstens'), rIn('visierLinie', 'max', true)),
        ui.field(t('Visierlänge mindestens'), rIn('visierLaenge', 'min', true))));
    drawLen();
    const chips = (key, opts) => { const box = h('div', { class: 'chips' }); const draw = () => box.replaceChildren(...opts.map(([k, lab]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String((d[key] || []).indexOf(k) >= 0), onclick: () => { const a = (d[key] || []).slice(); const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); if (a.length) d[key] = a; else delete d[key]; draw(); } }, lab))); draw(); return box; };
    const erlBox = h('div', { class: 'chips' });
    const drawErl = () => erlBox.replaceChildren(...[['o', t('offene Visierung')], ['d', t('Diopter')], ['z', t('Optik/Rotpunkt')]].map(([k, lab]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String((d.erl || '').indexOf(k) >= 0), onclick: () => { let a = (d.erl || '').split('').filter(Boolean); const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); else a.push(k); a = ['o', 'd', 'z'].filter((x) => a.indexOf(x) >= 0); if (a.length) d.erl = a.join(''); else delete d.erl; drawErl(); } }, lab)));
    drawErl();
    const lw = h('div');
    const drawLw = () => lw.replaceChildren(...(d.art === 'LW' ? [
      h('div', { class: 'f' }, h('span', null, t('Erlaubte Visierungen (Langwaffe)')), erlBox),
      h('div', { class: 'f' }, h('span', null, t('Vergrößerung (Optik)')), h('div', { class: 'zwei' }, rIn('vergr', 'min'), rIn('vergr', 'max'))),
      h('div', { class: 'zwei' },
        ui.field(t('Anschlag'), sel('anschlag', [['stehend', t('stehend')], ['liegend', t('liegend')], ['voranschlag', t('Voranschlag')], ['aufgelegt', t('aufgelegt')], ['angestrichen', t('angestrichen')], ['spezial', t('Spezial')]])),
        ui.field(t('Schaft'), sel('schaft', [['handel', t('handelsüblich')], ['beliebig', t('beliebig')], ['original', t('Original')]]))),
      h('div', { class: 'zwei' },
        ui.field(t('Zweibein'), ui.select([['', '—'], ['1', t('erlaubt')], ['0', t('nicht erlaubt')]], d.zb == null ? '' : String(d.zb), (v) => { if (v === '') delete d.zb; else d.zb = +v; })),
        ui.field(t('Gewehrriemen'), ui.select([['', '—'], ['1', t('erlaubt')], ['0', t('nicht erlaubt')]], d.riemen == null ? '' : d.riemen ? '1' : '0', (v) => { if (v === '') delete d.riemen; else d.riemen = v === '1'; }))),
      ui.field(t('Magazinkoppler'), ui.select([['', '—'], ['0', t('nicht erlaubt')], ['2', t('im Parcoursteil nicht erlaubt')]], d.koppler == null ? '' : String(d.koppler), (v) => { if (v === '') delete d.koppler; else d.koppler = +v; }))] : []));
    drawLw();
    const artSeg = form.querySelector('.seg');
    if (artSeg) artSeg.addEventListener('click', () => setTimeout(drawLw, 0));
    form.append(h('details', { class: 'doku', open: isNew ? null : '' },
      h('summary', null, t('Regeln und Hinweise (optional)')),
      h('div', { class: 'muted', style: { fontSize: '12px', margin: '6px 0' } }, t('Wie bei den Listen-Disziplinen: Die Werte erzeugen Hinweise beim Erfassen, schließen aber nie eine Waffe aus. Leer lassen, wenn unbekannt.')),
      h('div', { class: 'zwei' }, ui.field(t('Kinderprogramm (Schuss)'), nIn('kinder')), ui.field(t('Höchstwert (Ringe)'), nIn('maxWert'))),
      h('div', { class: 'zwei' }, ui.field(t('Mindest-Abzugsgewicht (g)'), nIn('abzug')), ui.field(t('Höchstgewicht Waffe (g)'), nIn('maxGew'))),
      h('div', { class: 'zwei' }, ui.field(t('Mindestimpuls'), ui.text(d.minImpuls || '', (v) => { if (v) d.minImpuls = v; else delete d.minImpuls; })), ui.field(t('Visierung'), sel('visier', [['offen', t('offen')], ['optik', t('Optik')], ['beliebig', t('beliebig')]]))),
      lenBox,
      h('div', { class: 'zwei' }, ui.field(t('Kompensator'), sel('komp', [['ja', t('erlaubt')], ['nein', t('nicht erlaubt')]])), ui.field(t('Griff'), sel('griff', [['standard', t('beidseitig gleich')], ['einseitig', t('auch einseitig')], ['frei', t('beliebig')]]))),
      h('div', { class: 'f' }, h('span', null, t('Erlaubte Bauart')), chips('bauart', ['pistole', 'revolver', 'revolver-sa', 'pistole-as', 'selbstlader', 'repetierer', 'einzellader', 'sonst'].map((k) => [k, SB.waffen.bauartName(k)]))),
      h('div', { class: 'f' }, h('span', null, t('Magazin / Trommel (Patronen)')), h('div', { class: 'zwei' }, rIn('mag', 'min'), rIn('mag', 'max'))),
      lw,
      h('div', { class: 'zwei' }, ui.field(t('Distanz (m)'), info('distanz')), ui.field(t('Scheibe'), info('scheibe'))),
      h('div', { class: 'zwei' }, ui.field(t('Kaliber / Geschoss'), info('kaliber')), ui.field(t('Zeitvorgabe'), info('zeit'))),
      ui.field(t('Hinweistext'), h('textarea', { value: d.note || '', oninput: (e) => { if (e.target.value.trim()) d.note = e.target.value; else delete d.note; } }), t('Erscheint beim Erfassen als Hinweis.'))));
    sh.body.append(form);
    const check = () => {
      if (!String(d.nr || '').trim() || !String(d.titel || '').trim()) { ui.toast(t('Nummer und Bezeichnung sind nötig.'), true); return false; }
      if (d.schuss != null && !(d.schuss > 0)) d.schuss = null;
      return true;
    };
    const save = () => {
      if (!check()) return;
      if (isCustom) SB.disc.saveCustom(d); else SB.disc.saveOverride(d);
      sh.close(true); ui.refresh(); ui.toast(t('Gespeichert.'));
    };
    const saveNew = () => {
      if (!check()) return;
      const c = Object.assign(SB.clone(d), { id: 'c-' + SB.uid(), src: 'Eigene', kopieVon: d.id });
      delete c.wbkAbgeleitet;
      SB.disc.saveCustom(c);
      sh.close(true); ui.refresh(); ui.toast(t('Als eigene Disziplin gespeichert.'));
    };
    sh.setFooter(isCustom
      ? [h('button', { class: 'btn', type: 'button', onclick: save }, t('Speichern'))]
      : [h('button', { class: 'btn sek', type: 'button', onclick: saveNew }, t('Als eigene Disziplin speichern')), h('button', { class: 'btn', type: 'button', onclick: save }, t('Änderung speichern'))]);
  }
  SB.editDisc = edit;
  SB.newDisc = () => edit(SB.disc.blank(), true);

  // ---- Liste ----
  // Hinweis auf nicht gewählte Katalogteile (z. B. Steel Challenge, Western)
  const mehrHinweis = () => (SB.teile.index().some((x) => !SB.teile.istGewaehlt(x.key))
    ? h('div', { class: 'hilfe muted', style: { fontSize: '13px', marginTop: '8px' } }, t('Weitere Listen (DSB, BDS-SP, Steel Challenge, Western) lädst du oben über „Listen nachladen“ oder unter Menü › Verbände & Kataloge.'))
    : null);
  // Leiste „Listen nachladen“: noch nicht geladene Katalogteile mit einem Tipp dazuschalten (danach offline verfügbar)
  SB.ladeLeiste = function (onDone) {
    const offen = SB.teile.index().filter((x) => !SB.teile.istGewaehlt(x.key));
    if (!offen.length) return null;
    const box = h('div', { class: 'ladeleiste' });
    let busy = false;
    const draw = (laedt) => box.replaceChildren(
      h('span', { class: 'muted' }, t('Listen nachladen:')),
      ...offen.map((x) => h('button', { class: 'chip', type: 'button', disabled: busy, 'data-teil': x.key, title: t(x.name), onclick: async () => {
        if (busy) return;
        busy = true; draw(x.key);
        const fehl = await SB.teile.setzen(SB.teile.gewaehlt().concat(x.key));
        busy = false;
        if (fehl.length) ui.toast(t('Katalogteil {k} konnte nicht geladen werden. Bitte Verbindung prüfen und erneut versuchen.', { k: fehl.join(', ') }), true);
        else ui.toast(t('{k} geladen: {n} Disziplinen, jetzt auch offline verfügbar.', { k: x.kurz, n: x.n }));
        if (onDone) onDone();
      } }, laedt === x.key ? t('{k} wird geladen …', { k: x.kurz }) : '+ ' + x.kurz)));
    draw('');
    return box;
  };
  const keineListe = () => (SB.teile.gewaehlt().length
    ? null
    : h('div', { class: 'hinweis warn' }, t('Keine Disziplinliste gewählt. Wähle unter Menü › Verbände & Kataloge, welche Listen geladen werden.'), ' ',
      h('a', { href: '#/teile' }, t('Jetzt wählen'))));

  SB.views.disz = function (main) {
    const f = ui.filters.disz;
    const listBox = h('div');
    const suche = h('div', { class: 'suche' }, SB.icon('suche'),
      h('input', { type: 'search', class: 'inp', placeholder: t('Nummer oder Name, z. B. 253'), value: f.q, 'aria-label': t('Suche'), inputmode: 'search', oninput: (e) => { f.q = e.target.value; f.limit = 60; draw(); } }));
    const chip = (label, pressed, fn) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick: fn }, label);
    const chips = h('div', { class: 'chips' });
    const grpSel = h('select', { class: 'inp', 'aria-label': t('Gruppe'), onchange: (e) => { f.grp = e.target.value; f.limit = 60; draw(); } });
    const drawChips = () => {
      chips.replaceChildren(
        chip(t('Alle'), !f.src, () => { f.src = ''; f.grp = ''; drawChips(); draw(); }),
        chip('DSB', f.src === 'DSB', () => { f.src = 'DSB'; f.grp = ''; drawChips(); draw(); }),
        chip('BDS', f.src === 'BDS', () => { f.src = 'BDS'; f.grp = ''; drawChips(); draw(); }),
        chip(t('Eigene'), f.src === 'Eigene', () => { f.src = 'Eigene'; f.grp = ''; drawChips(); draw(); }),
        chip(t('Kurzwaffe'), f.art === 'KW', () => { f.art = f.art === 'KW' ? '' : 'KW'; drawChips(); draw(); }),
        chip(t('Langwaffe'), f.art === 'LW', () => { f.art = f.art === 'LW' ? '' : 'LW'; drawChips(); draw(); }),
        chip('★ ' + t('Favoriten'), f.fav, () => { f.fav = !f.fav; drawChips(); draw(); }));
      const groups = SB.disc.gruppen().filter((g) => !f.src || g.indexOf(f.src + '|') === 0).sort();
      grpSel.replaceChildren(h('option', { value: '' }, t('Alle Gruppen')), ...groups.map((g) => h('option', { value: g }, g.replace('|', ' · '))));
      grpSel.value = f.grp;
      grpSel.hidden = f.src === 'DSB' || f.src === 'Eigene' || groups.length < 2;
    };
    const draw = () => {
      const res = SB.disc.search({ q: f.q, src: f.src, art: f.art, favOnly: f.fav, grp: f.grp });
      const shown = res.slice(0, f.limit);
      listBox.replaceChildren(
        h('div', { class: 'muted', style: { fontSize: '13px', margin: '4px 2px 6px' } }, t('{n} Disziplinen', { n: res.length })),
        res.length
          ? h('div', { class: 'liste' }, shown.map((d) => row(d, { onOpen: detail, onStar: () => { if (f.fav) draw(); } })))
          : h('div', { class: 'leer' }, h('b', null, t('Nichts gefunden')), t('Andere Nummer oder Suchbegriff versuchen – oder eine eigene Disziplin anlegen.'), mehrHinweis()),
        res.length > shown.length ? h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: () => { f.limit += 80; draw(); } }, t('Weitere anzeigen ({n})', { n: res.length - shown.length }))) : null);
      starFill(listBox);
    };
    main.append(
      h('div', { class: 'titelzeile' }, h('h2', null, t('Disziplinen')), h('span', { class: 'btnzeile', style: { margin: 0 } }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => SB.openKatalogImport() }, SB.icon('install'), t('Listen')), h('button', { class: 'btn klein', type: 'button', onclick: SB.newDisc }, SB.icon('plus'), t('Neu')))),
      keineListe(),
      h('div', { class: 'status', style: { margin: '2px 2px 6px' } }, t('Geladene Listen') + ': ' + (SB.teile.gewaehlt().map((k) => (SB.teile.info(k) || {}).kurz).join(', ') || '–') + ' · ', h('a', { href: '#/teile' }, t('ändern'))),
      SB.ladeLeiste(() => ui.refresh()),
      suche, chips, grpSel, listBox);
    drawChips();
    draw();
  };

  // ---- Auswahl-Dialog (Schießbuch-Eintrag) ----
  SB.pickDisc = function (o) {
    const st = { q: '', art: o.art || '', src: '', fav: false, limit: 50 };
    const sh = ui.sheet({ title: t('Disziplin wählen') });
    const results = h('div');
    const input = h('input', { type: 'search', class: 'inp', placeholder: t('Nummer oder Name, z. B. 253'), inputmode: 'search', 'aria-label': t('Suche'), oninput: (e) => { st.q = e.target.value; st.limit = 50; draw(); } });
    const chips = h('div', { class: 'chips' });
    const chip = (label, pressed, fn) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick: fn }, label);
    const drawChips = () => chips.replaceChildren(
      o.art ? chip(o.art === 'KW' ? t('passend: Kurzwaffe') : t('passend: Langwaffe'), !!st.art, () => { st.art = st.art ? '' : o.art; drawChips(); draw(); }) : null,
      chip('★ ' + t('Favoriten'), st.fav, () => { st.fav = !st.fav; drawChips(); draw(); }),
      chip('DSB', st.src === 'DSB', () => { st.src = st.src === 'DSB' ? '' : 'DSB'; drawChips(); draw(); }),
      chip('BDS', st.src === 'BDS', () => { st.src = st.src === 'BDS' ? '' : 'BDS'; drawChips(); draw(); }),
      chip(t('Eigene'), st.src === 'Eigene', () => { st.src = st.src === 'Eigene' ? '' : 'Eigene'; drawChips(); draw(); }));
    const pick = (d) => { sh.close(true); o.onPick(d); };
    const list = (arr) => h('div', { class: 'liste' }, arr.map((d) => row(d, { onOpen: pick })));
    const draw = () => {
      const base = { q: st.q, art: st.art, src: st.src, favOnly: st.fav };
      const res = SB.disc.search(base);
      const blocks = [];
      if (!st.q && !st.fav && !st.src) {
        const favs = res.filter((d) => SB.disc.isFav(d.id));
        const rec = SB.state.disz.recent.map((id) => res.find((d) => d.id === id)).filter(Boolean).filter((d) => favs.indexOf(d) < 0);
        if (favs.length) blocks.push(h('h3', null, '★ ' + t('Favoriten')), list(favs));
        if (rec.length) blocks.push(h('h3', null, t('Zuletzt verwendet')), list(rec));
        blocks.push(h('h3', null, t('Alle Disziplinen')));
      }
      blocks.push(h('div', { class: 'muted', style: { fontSize: '13px', margin: '2px 2px 6px' } }, t('{n} Treffer', { n: res.length })));
      blocks.push(res.length ? list(res.slice(0, st.limit)) : h('div', { class: 'leer' }, h('b', null, t('Nichts gefunden')), t('Filter lockern oder in „Disziplinen“ eine eigene anlegen.'), mehrHinweis()));
      if (res.length > st.limit) blocks.push(h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: () => { st.limit += 80; draw(); } }, t('Weitere anzeigen ({n})', { n: res.length - st.limit }))));
      results.replaceChildren(...blocks);
      starFill(results);
    };
    const leiste = h('div');
    const drawLeiste = () => leiste.replaceChildren(SB.ladeLeiste(() => { drawLeiste(); draw(); if (o.onLoad) o.onLoad(); }));
    sh.body.append(h('div', { class: 'suche' }, SB.icon('suche'), input), chips, leiste, results);
    drawLeiste();
    drawChips();
    draw();
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
  };
})();
