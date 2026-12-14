/* Waffenschrank */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;

  const VISIER = () => [['offen', t('Offene Visierung (Kimme/Korn)')], ['diopter', t('Diopter')], ['optik', t('Optik / Zielfernrohr')], ['rotpunkt', t('Rotpunkt / Leuchtpunkt')]];
  const HALTE = () => [['fleck', t('Fleck')], ['spiegel', t('Spiegel aufgesetzt')]];
  const label = (list, k) => (list.find((x) => x[0] === k) || [k, k || ''])[1];

  SB.views.waffen = function (main) {
    const ws = SB.waffen.list(true).sort((a, b) => (a.archiviert ? 1 : 0) - (b.archiviert ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));
    const total = ws.reduce((s, w) => s + SB.calc.waffeShots(w.id).total, 0);
    main.append(h('div', { class: 'titelzeile' }, h('h2', null, t('Waffenschrank')),
      h('span', { class: 'btnzeile', style: { margin: 0, alignItems: 'center' } }, h('span', { class: 'muted num' }, t('{n} Schuss gesamt', { n: SB.fmtNum(total, 0) })), h('button', { class: 'btn sek klein', type: 'button', onclick: () => SB.openWaffenIO() }, SB.icon('install'), t('Import/Export')))));
    if (!ws.length) {
      main.append(h('div', { class: 'leer' }, h('b', null, t('Noch keine Waffe')), t('Lege deine Sportgeräte an, damit sie im Schießbuch auswählbar sind und der Schusszähler mitzählt.'),
        h('div', { class: 'btnzeile', style: { justifyContent: 'center' } }, h('button', { class: 'btn', type: 'button', onclick: () => SB.openWaffe(null) }, SB.icon('plus'), t('Waffe anlegen')), h('button', { class: 'btn sek', type: 'button', onclick: () => SB.openWaffenIO() }, SB.icon('install'), t('Import/Export')))));
      return;
    }
    main.append(h('div', { class: 'liste' }, ws.map((w) => {
      const c = SB.calc.waffeShots(w.id);
      return h('button', { class: 'eintrag', type: 'button', onclick: () => SB.openWaffe(w.id), style: w.archiviert ? { opacity: '.6' } : null },
        h('div', null,
          h('div', { class: 't1' }, (w.hersteller && w.name && w.name.toLowerCase().indexOf(w.hersteller.toLowerCase()) !== 0 ? w.hersteller + ' ' : '') + (w.name || t('(ohne Name)')), ' ', h('span', { class: 'b' }, w.art)),
          h('div', { class: 't2' }, [w.kaliber, w.serial ? 'SN ' + SB.sperre.maske(w.serial) : '', w.gewicht ? SB.fmtNum(w.gewicht) + ' g' : '', w.abzug ? t('Abzug') + ' ' + SB.fmtNum(w.abzug) + ' g' : ''].filter(Boolean).join(' · ')),
          h('div', { class: 'badges', style: { marginTop: '5px' } },
            (() => { const k = SB.wbk.ofWaffe(w); return h('span', { class: 'b' + (k && k.art ? ' ' + k.art : ''), title: k ? SB.wbk.label(k) : '' }, w.erlaubnis === 'frei' ? t('erlaubnisfrei') : k && k.art ? SB.wbk.artName(k.art) : t('WBK')); })(),
            w.ueberkontingent ? h('span', { class: 'b rot' }, t('Überkontingent')) : null,
            SB.hinweise.faellig(w).length ? h('span', { class: 'b rot', title: SB.hinweise.faellig(w).map((x) => x.text).join(' · ') }, t('Wartung fällig')) : null,
            w.archiviert ? h('span', { class: 'b' }, t('archiviert')) : null)),
        h('div', { class: 'zahl' }, h('b', { class: 'num' }, SB.fmtNum(c.total, 0)), h('span', null, t('Schuss'))));
    })));
  };

  SB.openWaffe = function (id, onSaved) {
    const orig = id ? SB.waffen.get(id) : null;
    const w = orig ? SB.clone(orig) : SB.waffen.blank();
    const sh = ui.sheet({ title: orig ? t('Waffe bearbeiten') : t('Neue Waffe') });
    const set = (k, v) => { w[k] = v; };
    const c = orig ? SB.calc.waffeShots(w.id) : null;
    if (!Array.isArray(w.visierungen) || !w.visierungen.length) w.visierungen = SB.waffen.sights(w).slice();
    const numIn = (k, dec) => h('input', { type: 'number', min: '0', step: dec ? '0.1' : '1', inputmode: dec ? 'decimal' : 'numeric', value: w[k] == null ? '' : w[k], oninput: (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); w[k] = isFinite(v) && v > 0 ? v : null; } });
    // Lauf- und Visierlänge: Eingabe in mm oder Zoll, gespeichert in cm (wie die Katalogwerte)
    const lenBox = { lauf: h('div'), visierLaenge: h('div') };
    const drawLen = () => Object.keys(lenBox).forEach((k) => {
      const z = w.laengeEinheit === 'zoll';
      const v = SB.laenge.anzeige(w[k], w.laengeEinheit);
      lenBox[k].replaceChildren(h('input', { type: 'number', min: '0', step: z ? '0.01' : '0.1', inputmode: 'decimal', placeholder: z ? '″' : 'mm', 'aria-label': k, value: v == null ? '' : v,
        oninput: (e) => { w[k] = SB.laenge.ausEingabe(parseFloat(String(e.target.value).replace(',', '.')), w.laengeEinheit); } }));
    });
    drawLen();
    const hinBox = h('div');
    const drawHin = () => hinBox.replaceChildren(...(w.hinweise || []).map((x) => {
      const seit = SB.hinweise.seit(w, x);
      const fertig = !!x.fertig;
      return h('div', { class: 'karte', style: { margin: '6px 0', padding: '8px', opacity: fertig ? '.6' : '1' } },
        ui.field(t('Hinweis'), ui.text(x.text || '', (v) => { x.text = v; }, { placeholder: t('z. B. Reinigen') })),
        h('div', { class: 'zwei' },
          ui.field(t('nach … Schuss'), h('input', { type: 'number', min: '1', inputmode: 'numeric', value: x.schuss || '', oninput: (e) => { x.schuss = e.target.value ? Math.max(1, parseInt(e.target.value, 10)) : null; } })),
          h('label', { class: 'f', style: { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '22px' } }, h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!x.wiederholen, onchange: (e) => { x.wiederholen = e.target.checked; } }), h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('wiederkehrend')))),
        h('div', { class: 'muted', style: { fontSize: '13px' } }, fertig ? t('Erledigt am {d}.', { d: SB.fmtDate(x.erledigt) }) : (x.schuss ? t('Seit dem Stand: {a} von {n} Schuss', { a: SB.fmtNum(seit, 0), n: SB.fmtNum(x.schuss, 0) }) : '') + (x.erledigt ? ' · ' + t('zuletzt erledigt am {d}', { d: SB.fmtDate(x.erledigt) }) : '')),
        h('div', { class: 'btnzeile' },
          fertig ? null : h('button', { class: 'btn sek klein', type: 'button', onclick: () => { SB.hinweise.erledigt(w, x); drawHin(); ui.toast(t('Als erledigt vermerkt. Mit „Speichern“ übernehmen.')); } }, t('Erledigt')),
          h('button', { class: 'btn sek klein', type: 'button', onclick: () => { w.hinweise = w.hinweise.filter((y) => y !== x); drawHin(); } }, SB.icon('muell'), t('Entfernen'))));
    }));
    drawHin();
    const montBox = h('div');
    const drawMont = () => {
      if (w.visierungen.length < 2) { w.montiert = ''; montBox.replaceChildren(); return; }
      if (w.montiert && w.visierungen.indexOf(w.montiert) < 0) w.montiert = '';
      montBox.replaceChildren(ui.field(t('Aktuell montiert'), ui.select([['', t('— nicht festgelegt —')]].concat(VISIER().filter((x) => w.visierungen.indexOf(x[0]) >= 0)), w.montiert || '', (v) => set('montiert', v)), t('Optional – Optik abmontiert oder unbrauchbar gemacht? Dann hier die genutzte Visierung wählen, die Hinweise berücksichtigen nur diese.')));
    };
    const sightBox = h('div', { class: 'chips' });
    const sightChips = () => {
      const draw = () => {
        sightBox.replaceChildren(...VISIER().map(([k, lab]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(w.visierungen.indexOf(k) >= 0), onclick: () => {
          const i = w.visierungen.indexOf(k);
          if (i >= 0) { if (w.visierungen.length > 1) w.visierungen.splice(i, 1); } else {
            // höchstens eine Optik: Zielfernrohr und Rotpunkt schließen sich aus
            const other = k === 'optik' ? 'rotpunkt' : k === 'rotpunkt' ? 'optik' : '';
            if (other && w.visierungen.indexOf(other) >= 0) w.visierungen.splice(w.visierungen.indexOf(other), 1);
            w.visierungen.push(k);
          }
          w.visierung = w.visierungen[0];
          draw(); drawMont(); drawLw();
        } }, lab)));
      };
      draw();
      return sightBox;
    };
    drawMont();
    // Langwaffen: Vergrößerung der Optik und Zubehör (Sporthandbuch L 14.07, L 14.08, L 14.10)
    const lwBox = h('div');
    const zubRows = h('div');
    const drawZub = () => {
      if (!Array.isArray(w.zubehoer)) w.zubehoer = [];
      zubRows.replaceChildren(...w.zubehoer.map((z, i) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '8px' } },
        ui.select(SB.waffen.zubArten(), z.typ, (v) => { z.typ = v; }),
        h('input', { type: 'number', min: '0', inputmode: 'numeric', placeholder: 'g', 'aria-label': t('Gewicht (g)'), style: { width: '90px' }, value: z.gewicht == null ? '' : z.gewicht, oninput: (e) => { const n = parseFloat(String(e.target.value).replace(',', '.')); z.gewicht = isFinite(n) && n > 0 ? n : null; } }),
        h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
          h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: z.montiert !== false, onchange: (e) => { z.montiert = e.target.checked; } }), t('montiert')),
        h('button', { class: 'btn sek klein', type: 'button', 'aria-label': t('Entfernen'), onclick: () => { w.zubehoer.splice(i, 1); drawZub(); } }, '×'))));
    };
    const drawLw = () => {
      if (w.art !== 'LW') { lwBox.replaceChildren(); return; }
      const optics = SB.waffen.optics(w);
      const nodes = [];
      if (optics.length) {
        nodes.push(h('div', { class: 'f' }, h('span', null, t('Vergrößerung der Optik')),
          h('div', { class: 'zwei' },
            ui.field(t('kleinste Einstellung (x)'), numIn('vergrMin', true)),
            ui.field(t('größte Einstellung (x)'), numIn('vergrMax', true))),
          h('div', { class: 'hilfe' }, t('Feste Vergrößerung: beide Felder gleich ausfüllen. Manche Disziplinen begrenzen die Vergrößerung (z. B. bis 12x). Ein stärkeres Zielfernrohr ist dort erlaubt, wenn es auf die Grenze eingestellt wird. Leer lassen, wenn unbekannt.'))));
        if (w.visierungen.indexOf('rotpunkt') >= 0) nodes.push(ui.field(t('Vergrößerungsmodul (Magnifier), Faktor'), numIn('magnifier', true), t('Hinter dem Rotpunkt montiert. Die Vergrößerungen werden multipliziert (1,5x mal 2x = 3x).')));
      }
      nodes.push(h('div', { class: 'f' }, h('span', null, t('Zubehör')), zubRows,
        h('button', { class: 'btn sek klein', type: 'button', onclick: () => { if (!Array.isArray(w.zubehoer)) w.zubehoer = []; w.zubehoer.push({ typ: 'zweibein', gewicht: null, montiert: true }); drawZub(); } }, '+ ' + t('Zubehör hinzufügen')),
        h('div', { class: 'hilfe' }, t('„Montiert“ = am Wettkampftag an der Waffe. Das Gewicht montierter Teile (ohne Gewehrriemen) wird zum Waffengewicht addiert. Abgenommene Teile lösen keinen Hinweis aus.'))));
      lwBox.replaceChildren(...nodes);
    };
    drawZub();
    drawLw();
    // Kurzwaffen: Pistole mit Anschlagschaft (gilt als Langwaffe, z. B. Steel Challenge)
    let erlSel = null;
    const asBox = h('div');
    const drawAs = () => {
      if (w.art !== 'KW') { asBox.replaceChildren(); return; }
      asBox.replaceChildren(h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: SB.waffen.zubHat(w, 'anschlagschaft'), onchange: (e) => {
          w.zubehoer = (Array.isArray(w.zubehoer) ? w.zubehoer : []).filter((z) => z.typ !== 'anschlagschaft');
          if (e.target.checked) w.zubehoer.push({ typ: 'anschlagschaft', gewicht: null, montiert: true });
        } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Anschlagschaft montiert (Pistole mit Anschlagschaft gilt als Langwaffe)'))));
    };
    drawAs();
    // WBK: Auswahl aus den Karten im Profil (nur bei erlaubnispflichtigen Waffen)
    const wbkBox = h('div');
    const drawWbk = () => {
      if (w.erlaubnis === 'frei') { wbkBox.replaceChildren(); return; }
      const L = SB.wbk.list();
      if (!L.length) {
        wbkBox.replaceChildren(h('div', { class: 'f' }, h('span', null, t('WBK')), h('div', { class: 'hinweis' }, t('Noch keine WBK angelegt.'), ' ', h('a', { href: '#/profil', onclick: () => ui.closeAll() }, t('Im Profil anlegen')))));
        return;
      }
      if (SB.tresor.zu()) { wbkBox.replaceChildren(ui.field(t('WBK'), h('button', { class: 'btn sek', type: 'button', onclick: async () => { if ((await SB.sperre.fragen()) && (await SB.tresor.fragen())) drawWbk(); } }, SB.icon('schloss'), t('Tresor öffnen, um die WBK zu wählen')))); return; }
      const opts = [['', t('— keine Zuordnung —')]].concat(L.filter((k) => k.nr).map((k) => [k.id, SB.wbk.label(k)]));
      const cur = SB.wbk.ofWaffe(w);
      wbkBox.replaceChildren(ui.field(t('WBK'), ui.select(opts, cur ? cur.id : '', (v) => { set('wbkId', v); set('wbkNr', ''); }), t('Karten mit Art, Nummer und Behörde verwaltest du im Profil.')));
    };
    drawWbk();
    // Favoriten-Disziplin: wird bei neuen Einträgen mit dieser Waffe vorausgewählt
    const favBox = h('div');
    const drawFav = () => {
      const d = w.favDisz ? SB.disc.get(w.favDisz) : null;
      favBox.replaceChildren(h('div', { class: 'f' }, h('span', null, t('Favoriten-Disziplin')),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'stretch' } },
          h('button', { class: 'inp', type: 'button', style: { textAlign: 'left', minHeight: '52px', flex: '1' }, onclick: () => SB.pickDisc({ art: w.art, onPick: (x) => { w.favDisz = x.id; drawFav(); } }) },
            d ? h('span', null, h('b', null, SB.disc.label(d)), h('span', { class: 'muted', style: { display: 'block', fontSize: '13px' } }, d.waffe || '')) : h('span', { class: 'muted' }, t('Keine – Disziplin wählen …'))),
          d ? h('button', { class: 'btn sek klein', type: 'button', 'aria-label': t('Favoriten-Disziplin entfernen'), onclick: () => { w.favDisz = ''; drawFav(); } }, '×') : null),
        h('div', { class: 'hilfe' }, t('Optional. Bei einem neuen Eintrag mit dieser Waffe wird diese Disziplin automatisch eingetragen. Ohne Angabe wird die zuletzt mit dieser Waffe geschossene Disziplin vorgeschlagen.'))));
    };
    drawFav();
    const bauartBox = h('div');
    const drawBauart = () => {
      if (w.bauart && SB.waffen.bauartArten(w.art).every((x) => x[0] !== w.bauart)) w.bauart = '';
      bauartBox.replaceChildren(ui.field(t('Bauart'), ui.select(SB.waffen.bauartArten(w.art), w.bauart || '', (v) => { set('bauart', v); if (v && w.erlaubnis !== 'wbk') { set('erlaubnis', 'wbk'); if (erlSel) erlSel.value = 'wbk'; drawWbk(); } }), t('Optional. Manche Disziplinen schreiben die Bauart vor (z. B. Steel Challenge: Pistole, Revolver, Selbstlader, Repetierer). Leer lassen, wenn unbekannt – dann gibt es keinen Hinweis.')));
    };
    drawBauart();
    const kalFeld = SB.kaliberFeld(w, (v) => set('kaliber', v));
    sh.body.append(
      c ? h('div', { class: 'summe' }, h('b', { class: 'num' }, SB.fmtNum(c.total, 0)), h('span', null, t('Schuss gesamt'), ' · ', t('{a} im Schießbuch', { a: SB.fmtNum(c.app, 0) }), c.start ? ' + ' + t('{s} Startstand', { s: SB.fmtNum(c.start, 0) }) : '')) : null,
      ui.field(t('Name / Modell'), ui.text(w.name, (v) => set('name', v), { placeholder: 'z. B. Walther GSP Expert' })),
      h('div', { class: 'f' }, h('span', null, t('Waffenart')), ui.seg([['KW', t('Kurzwaffe')], ['LW', t('Langwaffe')]], w.art, (v) => { set('art', v); drawLw(); drawAs(); drawBauart(); kalFeld.neu(); })),
      h('div', { class: 'zwei' },
        ui.field(t('Hersteller'), ui.text(w.hersteller, (v) => set('hersteller', v))),
        ui.field(t('Seriennummer'), (() => {
          const box = h('div');
          const draw = () => box.replaceChildren(SB.sperre.verdeckt() || SB.tresor.zu()
            ? h('button', { class: 'btn sek', type: 'button', onclick: async () => { if ((await SB.sperre.fragen()) && (await SB.tresor.fragen())) draw(); } }, SB.icon('schloss'), t('Seriennummer anzeigen'))
            : ui.text(w.serial, (v) => set('serial', v), { autocapitalize: 'characters' }));
          draw();
          return box;
        })())),
      h('div', { class: 'f' }, h('span', null, t('Kaliber')), kalFeld),
      bauartBox,
      asBox,
      ui.field(t('Erlaubnispflicht'), erlSel = ui.select([['wbk', t('WBK-relevant (erlaubnispflichtig)')], ['frei', t('erlaubnisfrei (z. B. Luftdruck < 7,5 J)')]], w.erlaubnis, (v) => { set('erlaubnis', v); drawWbk(); })),
      h('div', { class: 'f' }, h('span', null, t('Visierung')), sightChips(),
        h('div', { class: 'hilfe' }, t('Offene Visierung und höchstens eine Optik (Zielfernrohr oder Rotpunkt). Im BDS ist Optik nur in der Freien Klasse erlaubt, im DSB bei Kurzwaffen nicht.'))),
      montBox,
      lwBox,
      h('div', { class: 'zwei lbl2' },
  ui.field(t('Kompensator / Mündungsbremse'), ui.select([['', t('— nicht angegeben —')], ['nein', t('keiner')], ['abnehmbar', t('vorhanden, abnehmbar')], ['fest', t('vorhanden, nicht entfernbar')]], w.kompensator || '', (v) => set('kompensator', v)), t('Nur in der Freien Klasse erlaubt, sonst muss er vor dem Wettkampf entfernt werden. Lässt er sich nicht entfernen, ist die Waffe Freie Klasse.')),
  ui.field(t('Griff'), ui.select([['', t('— nicht angegeben —')], ['standard', t('Standard')], ['einseitig', t('einseitig geformt')], ['form', t('Formgriff')]], w.griff || '', (v) => set('griff', v)), t('Standard: beidseitig annähernd gleich, mit der schwachen Hand sicher haltbar. Einseitig z. B. mit Daumenauflage, Formgriff mit Handballen-/Handgelenkauflage. Formgriffe sind nur in der Freien Klasse erlaubt, bei Mehrdistanz nur beidseitig gleiche Griffe.'))),
      ui.field(t('Haltepunkt'), ui.select(HALTE(), w.haltepunkt, (v) => set('haltepunkt', v))),
      favBox,
      h('div', { class: 'f' }, h('span', null, t('Technische Daten (optional)')),
        h('div', { class: 'zwei' },
          ui.field(t('Gewicht (g)'), numIn('gewicht')),
          ui.field(t('Abzug (g)'), numIn('abzug'))),
        h('div', { class: 'zwei' },
          ui.field(t('Magazinkapazität'), numIn('magazin')),
          ui.field(t('Lauflänge'), lenBox.lauf)),
        h('div', { class: 'zwei' },
          ui.field(t('Visierlänge'), lenBox.visierLaenge, t('Abstand Kimme–Korn, nur Kurzwaffe.')),
          h('div', { class: 'f' }, h('span', null, t('Längen in')), ui.seg([['mm', t('mm (metrisch)')], ['zoll', t('Zoll')]], w.laengeEinheit === 'zoll' ? 'zoll' : 'mm', (v) => { set('laengeEinheit', v); drawLen(); }))),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, t('Nur für Hinweise zur Disziplin. Leer lassen, wenn unbekannt – dann gibt es keinen Hinweis.')),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, t('Gewicht: Waffe mit Visierung und leerem Magazin. Bei Langwaffen das Zubehör (Zweibein, Handstütze …) getrennt unter „Zubehör“ eintragen.'))),
      wbkBox,
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!w.ueberkontingent, onchange: (e) => set('ueberkontingent', e.target.checked) }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Überkontingentwaffe (§ 14 Abs. 5 WaffG, Wettkampfnachweis)'))),
      ui.field(t('Schüsse vor der App (Startstand)'), h('input', { type: 'number', min: '0', inputmode: 'numeric', value: w.startZaehler || '', oninput: (e) => set('startZaehler', Math.max(0, parseInt(e.target.value, 10) || 0)) }), t('Optional – der Zähler addiert die Schüsse aus dem Schießbuch dazu.')),
      h('h4', { style: { margin: '14px 0 4px' } }, t('Hinweise (z. B. Wartung)')),
      h('div', { class: 'muted', style: { fontSize: '12px' } }, t('Beispiel: „Reinigen“ nach 5000 Schuss. Die Schüsse werden ab dem Anlegen bzw. ab „Erledigt“ gezählt. Fällige Hinweise erscheinen am Waffenschrank und im Eintrag.')),
      hinBox,
      h('button', { class: 'btn sek klein', type: 'button', onclick: () => { (w.hinweise = w.hinweise || []).push(SB.hinweise.neu(w)); drawHin(); } }, SB.icon('plus'), t('Hinweis hinzufügen')),
      ui.field(t('Notizen'), h('textarea', { value: w.notiz || '', oninput: (e) => set('notiz', e.target.value) }))
    );
    const save = () => {
      if (!String(w.name).trim()) { ui.toast(t('Bitte einen Namen eintragen.'), true); return; }
      SB.waffen.upsert(w);
      sh.close(true);
      ui.toast(t('Waffe gespeichert.'));
      if (onSaved) onSaved(w); else ui.refresh();
    };
    const foot = [h('button', { class: 'btn', type: 'button', onclick: save }, t('Speichern'))];
    if (orig) {
      const used = SB.waffen.usedBy(orig.id);
      if (used) foot.unshift(h('button', { class: 'btn sek', type: 'button', onclick: async () => {
        const arch = !w.archiviert;
        if (arch && !(await ui.confirm(t('Archivierte Waffen erscheinen nicht mehr in der Auswahl; bestehende Einträge bleiben erhalten.'), { ok: t('Archivieren') }))) return;
        w.archiviert = arch; SB.waffen.upsert(w); sh.close(true); ui.refresh();
      } }, w.archiviert ? t('Wieder aktivieren') : t('Archivieren')));
      else foot.unshift(h('button', { class: 'btn gefahr', type: 'button', onclick: async () => {
        if (await ui.confirm(t('Waffe endgültig löschen?'), { danger: true, ok: t('Löschen') })) { SB.waffen.remove(orig.id); sh.close(true); ui.refresh(); }
      } }, t('Löschen')));
    }
    sh.setFooter(foot);
  };
})();
