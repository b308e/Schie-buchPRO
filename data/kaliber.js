/* Kaliberliste für die Autovervollständigung (Waffe anlegen).
   Bezeichnungen nach den CIP-Maßtafeln (Handfeuerwaffen, Patronen für Pistolen, Revolver und Büchsen), dazu Luftdruck- und Vorderlader-Kaliber.
   HINWEIS: aus dem Fachwissen zusammengestellt. Stichprobe gegen die CIP-Tafel IV (Pistolen- und Revolverpatronen, Dezember 2026): Namen und Schreibweisen stimmen überein, ein vollständiger Abgleich aller Tafeln steht aus.
   Die Reihenfolge der Vorschläge folgt der Verbreitung (siehe RANG).
   Eintrag: [Bezeichnung, Nennmaß mm, Klasse, Waffenart ('' = beide), Suchbegriffe]
   Klassen: luft, kk (Randfeuer .22), gk (Zentralfeuer), vl (Vorderlader), flinte (Schrot) */
(function () {
  'use strict';
  const SB = window.SB;
  const L = [
    ['4,5 mm (.177) Diabolo', 4.5, 'luft', '', '.177 4.5 diabolo luftgewehr luftpistole'],
    ['5,5 mm (.22) Luftdruck', 5.5, 'luft', '', '.22 5.5 luftdruck'],
    ['4,65 mm Zimmerstutzen (.185)', 4.65, 'gk', 'LW', 'zimmerstutzen 4.65 185 zst'],
    ['.22 lr (5,6 mm)', 5.6, 'kk', '', 'long rifle 22lr 5.6 lfb kleinkaliber'],
    ['.22 Short', 5.6, 'kk', '', '22 short kurz'],
    ['.22 Long', 5.6, 'kk', '', '22 long'],
    ['.22 WMR (.22 Win. Mag.)', 5.6, 'kk', '', '22 wmr winchester magnum'],
    ['.17 HMR', 4.5, 'kk', '', '17 hmr hornady'],
    ['6,35 mm Browning (.25 ACP)', 6.35, 'gk', 'KW', '25 acp 6.35 auto'],
    ['7,65 mm Browning (.32 ACP)', 7.65, 'gk', 'KW', '32 acp 7.65 auto'],
    ['.32 S&W Long', 7.9, 'gk', '', '32 sw long 7.9 smith wesson'],
    ['.32 H&R Magnum', 7.9, 'gk', '', '32 hr magnum'],
    ['.30 Luger (7,65x21)', 7.65, 'gk', 'KW', '30 luger 7.65 parabellum'],
    ['7,62x25 Tokarev', 7.62, 'gk', 'KW', '7.62 tokarev 762x25'],
    ['7,63 mm Mauser (7,63x25)', 7.63, 'gk', 'KW', '7.63 mauser c96'],
    ['5,7x28 mm', 5.7, 'gk', 'KW', '5.7 fn'],
    ['.380 ACP (9 mm kurz, 9x17)', 9, 'gk', 'KW', '380 acp 9 mm kurz browning 9x17 short'],
    ['9x18 Makarov', 9.2, 'gk', 'KW', '9 mm makarov 9x18'],
    ['9 mm Luger (9x19)', 9, 'gk', '', '9x19 parabellum para luger 9 mm 9mm'],
    ['9x21 IMI', 9, 'gk', 'KW', '9x21 9 mm imi'],
    ['9x23 Winchester', 9, 'gk', 'KW', '9x23 9 mm winchester'],
    ['.38 Super Auto', 9, 'gk', 'KW', '38 super auto colt'],
    ['.357 SIG', 9, 'gk', 'KW', '357 sig'],
    ['.38 S&W', 9.5, 'gk', 'KW', '38 sw smith wesson'],
    ['.38 Special', 9.1, 'gk', '', '38 spl special 9.1'],
    ['.357 Magnum', 9.1, 'gk', '', '357 mag magnum 9.1'],
    ['.40 S&W', 10.2, 'gk', 'KW', '40 sw smith wesson 10.2'],
    ['10 mm Auto', 10.2, 'gk', 'KW', '10 mm auto 10mm'],
    ['.41 Remington Magnum', 10.4, 'gk', '', '41 magnum rem'],
    ['.44 S&W Special', 10.9, 'gk', '', '44 special spl'],
    ['.44 Remington Magnum', 10.9, 'gk', '', '44 magnum rem mag'],
    ['.44-40 Winchester', 11, 'gk', '', '44-40 wcf'],
    ['.45 ACP', 11.4, 'gk', '', '45 acp auto 11.43 colt'],
    ['.45 Auto Rim', 11.4, 'gk', 'KW', '45 auto rim'],
    ['.45 GAP', 11.4, 'gk', 'KW', '45 gap'],
    ['.45 Colt', 11.4, 'gk', '', '45 lc long colt'],
    ['.454 Casull', 11.4, 'gk', 'KW', '454 casull'],
    ['.480 Ruger', 12.1, 'gk', 'KW', '480 ruger'],
    ['.50 AE (Action Express)', 12.7, 'gk', 'KW', '50 ae action express'],
    ['.500 S&W Magnum', 12.7, 'gk', 'KW', '500 sw magnum'],
    ['.22 Hornet', 5.7, 'gk', 'LW', '22 hornet'],
    ['.222 Remington', 5.7, 'gk', 'LW', '222 rem'],
    ['.223 Remington (5,56x45)', 5.7, 'gk', 'LW', '223 rem 5.56 nato 5,56x45'],
    ['.22-250 Remington', 5.7, 'gk', 'LW', '22-250'],
    ['.243 Winchester', 6.2, 'gk', 'LW', '243 win'],
    ['6,5x55 SE', 6.5, 'gk', 'LW', '6.5x55 schwedisch swedish mauser'],
    ['6,5x57', 6.5, 'gk', 'LW', '6.5x57'],
    ['6,5 Creedmoor', 6.5, 'gk', 'LW', '6.5 creedmoor'],
    ['.270 Winchester', 6.9, 'gk', 'LW', '270 win'],
    ['7x57', 7, 'gk', 'LW', '7x57 mauser'],
    ['7x64', 7, 'gk', 'LW', '7x64 brenneke'],
    ['7 mm Remington Magnum', 7, 'gk', 'LW', '7 mm rem mag'],
    ['7,5x55 Schmidt-Rubin (GP 11)', 7.5, 'gk', 'LW', '7.5x55 gp11 gp 11 schmidt rubin schweiz'],
    ['.308 Winchester (7,62x51)', 7.62, 'gk', 'LW', '308 win 7.62x51 nato'],
    ['7,62x39', 7.62, 'gk', 'LW', '7.62x39 ak kalaschnikow'],
    ['7,62x54 R', 7.62, 'gk', 'LW', '7.62x54 mosin nagant'],
    ['.30-06 Springfield', 7.62, 'gk', 'LW', '30-06 springfield 7.62x63'],
    ['.30-30 Winchester', 7.62, 'gk', 'LW', '30-30 win'],
    ['.300 Winchester Magnum', 7.62, 'gk', 'LW', '300 win mag'],
    ['.303 British', 7.7, 'gk', 'LW', '303 british enfield'],
    ['8x57 IS (7,92x57)', 8.2, 'gk', 'LW', '8x57 is 7.92 mauser 8 mm'],
    ['8,15x46 R', 8.15, 'gk', 'LW', '8.15x46r 8.38 martini'],
    ['.338 Lapua Magnum', 8.6, 'gk', 'LW', '338 lapua magnum'],
    ['9,3x62', 9.3, 'gk', 'LW', '9.3x62'],
    ['9,3x74 R', 9.3, 'gk', 'LW', '9.3x74r'],
    ['.375 H&H Magnum', 9.5, 'gk', 'LW', '375 hh magnum holland'],
    ['.45-70 Government', 11.6, 'gk', 'LW', '45-70 govt'],
    ['.458 Winchester Magnum', 11.6, 'gk', 'LW', '458 win mag'],
    ['.36 Vorderlader (9,1 mm)', 9.1, 'vl', '', '36 vorderlader perkussion rundkugel 9.1'],
    ['.44 Vorderlader (11,2 mm)', 11.2, 'vl', '', '44 vorderlader perkussion rundkugel 11.2 colt'],
    ['.45 Vorderlader (11,4 mm)', 11.4, 'vl', '', '45 vorderlader perkussion rundkugel 11.4'],
    ['.50 Vorderlader (12,7 mm)', 12.7, 'vl', '', '50 vorderlader perkussion steinschloss rundkugel 12.7'],
    ['.54 Vorderlader (13,7 mm)', 13.7, 'vl', '', '54 vorderlader perkussion steinschloss rundkugel 13.7'],
    ['.58 Vorderlader (14,7 mm)', 14.7, 'vl', '', '58 vorderlader perkussion rundkugel 14.7'],
    ['12/70 (Flinte)', 18.5, 'flinte', 'LW', '12 70 flinte schrot 12/70 kaliber 12'],
    ['12/76 (Flinte)', 18.5, 'flinte', 'LW', '12 76 magnum flinte schrot'],
    ['16/70 (Flinte)', 16.8, 'flinte', 'LW', '16 70 flinte schrot'],
    ['20/70 (Flinte)', 15.6, 'flinte', 'LW', '20 70 flinte schrot'],
    ['.410/76 (Flinte)', 10.4, 'flinte', 'LW', '410 76 flinte schrot'],
  ].map((x) => ({ name: x[0], mm: x[1], klasse: x[2], art: x[3], such: norm(x[0] + ' ' + x[4]) }));

  // Rangfolge nach Verbreitung im deutschen Sportschießen (häufigste zuerst), getrennt für Kurz- und Langwaffen.
  // Grundlage: Kaliberbereiche der Sportordnungen (DSB/BDS), gängige Sportwaffen und Munitionsangebot. Es gibt keine amtliche Statistik; Einschätzung, bitte prüfen.
  // Nicht genannte Kaliber folgen in der Reihenfolge der Liste.
  const RANG = {
    KW: ['.22 lr (5,6 mm)', '4,5 mm (.177) Diabolo', '9 mm Luger (9x19)', '.45 ACP', '.357 Magnum', '.38 Special', '.40 S&W', '.44 Remington Magnum', '.32 S&W Long', '7,65 mm Browning (.32 ACP)',
      '.45 Colt', '.38 Super Auto', '9x21 IMI', '.44 S&W Special', '10 mm Auto', '.357 SIG', '.380 ACP (9 mm kurz, 9x17)', '.22 Short', '9x18 Makarov', '.22 WMR (.22 Win. Mag.)', '5,5 mm (.22) Luftdruck'],
    LW: ['.22 lr (5,6 mm)', '4,5 mm (.177) Diabolo', '.308 Winchester (7,62x51)', '.223 Remington (5,56x45)', '6,5 Creedmoor', '.30-06 Springfield', '8x57 IS (7,92x57)', '7x64', '9 mm Luger (9x19)', '.357 Magnum',
      '.44 Remington Magnum', '.45 Colt', '.38 Special', '7,62x39', '.243 Winchester', '6,5x55 SE', '7x57', '.45-70 Government', '12/70 (Flinte)', '7,5x55 Schmidt-Rubin (GP 11)', '9,3x62', '.300 Winchester Magnum',
      '.338 Lapua Magnum', '7,62x54 R', '4,65 mm Zimmerstutzen (.185)', '5,5 mm (.22) Luftdruck'],
  };
  const rangVon = (k, art) => { const r = RANG[art === 'LW' ? 'LW' : 'KW']; const i = r.indexOf(k.name); return i >= 0 ? i : 100 + L.indexOf(k); };

  function norm(s) { return String(s || '').toLowerCase().replace(/,/g, '.').replace(/[^a-z0-9äöüß.\-/ ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  const kompakt = (s) => norm(s).replace(/[\s.\-/]/g, '');

  const K = (SB.kaliber = { liste: L });

  // Welche Kaliber passen zur Disziplin? Rückgabe { liste, filter: Text | '' }
  K.fuer = function (d, art) {
    let l = L.filter((k) => !k.art || !art || k.art === art);
    if (!d) return { liste: l, filter: '' };
    const dz = SB.disc, v = dz.kalVorgabe(d);
    const txt = norm((d.waffe || '') + ' ' + (d.titel || '') + ' ' + ((d.info && d.info.kaliber) || ''));
    if (d.art === 'SG' || /bolzen|pfeil/.test(txt)) return { liste: [], filter: 'keine' };
    if (/12\/70|schrot/.test(txt)) l = l.filter((k) => k.klasse === 'flinte');
    else if (dz.vorderlader(d) || /rundkugel/.test(txt)) l = l.filter((k) => k.klasse === 'vl' || (k.klasse === 'flinte' && /flinte/.test(txt)));
    else if (v.klasse) {
      l = l.filter((k) => k.klasse === v.klasse);
      if (v.klasse === 'gk') {
        const tol = 0.2;
        if (v.liste && v.liste.length) { const ms = v.liste.map((x) => dz.kalNorm(x).mm).filter(Boolean); if (ms.length) l = l.filter((k) => ms.some((m) => Math.abs(m - k.mm) <= tol)); }
        else if (v.mm) l = l.filter((k) => Math.abs(v.mm - k.mm) <= tol);
        else {
          if (v.min != null) l = l.filter((k) => (v.ueber ? k.mm > v.min + 0.1 : k.mm >= v.min - tol));
          if (v.max != null) l = l.filter((k) => k.mm <= v.max + tol);
        }
      }
    } else l = l.filter((k) => k.klasse !== 'vl' && k.klasse !== 'flinte');
    // Vorgabe der Liste nicht eindeutig auswertbar: lieber alle zeigen als nichts
    if (!l.length) return { liste: L.filter((k) => !k.art || !art || k.art === art), filter: SB.disc.label(d), unklar: true };
    return { liste: l, filter: SB.disc.label(d) };
  };

  // Treffer zu einer Eingabe (letzter Teil nach / ; +)
  K.suche = function (q, liste, art) {
    const a = norm(q), b = kompakt(q);
    if (!a) return liste.slice().sort((x, y) => rangVon(x, art) - rangVon(y, art));
    const treffer = liste.filter((k) => k.such.indexOf(a) >= 0 || kompakt(k.such).indexOf(b) >= 0);
    const anfang = (k) => (norm(k.name).indexOf(a) === 0 || kompakt(k.name).indexOf(b) === 0 ? 0 : 1);
    return treffer.map((k) => [anfang(k), rangVon(k, art), k]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]);
  };

  // Eingabefeld mit Vorschlägen: w = Waffe (kaliber, art, favDisz), set(wert) speichert
  SB.kaliberFeld = function (w, set) {
    const ui = SB.ui, h = SB.h, t = SB.t;
    let alle = false;
    const box = h('div', { class: 'kal-feld' });
    const inp = h('input', { type: 'text', value: w.kaliber || '', autocomplete: 'off', autocapitalize: 'off', placeholder: '.22 lr / 9 mm Luger', 'aria-label': t('Kaliber') });
    const list = h('div', { class: 'kal-liste', role: 'listbox', hidden: true });
    const info = h('div', { class: 'hilfe' });
    const teile = () => { const m = String(inp.value).split(/(\s*[\/;+]\s*)/); return { vor: m.slice(0, -1).join(''), last: m[m.length - 1] }; };
    const zeige = () => {
      const d = w.favDisz && !alle ? SB.disc.get(w.favDisz) : null;
      const r = K.fuer(d, w.art);
      const tf = teile();
      const tr = K.suche(tf.last.trim(), r.liste, w.art);
      list.replaceChildren(...tr.slice(0, 40).map((k) => h('button', { class: 'kal-opt', type: 'button', role: 'option',
        onpointerdown: (ev) => ev.preventDefault(),
        onclick: () => { inp.value = tf.vor + k.name; set(inp.value); list.hidden = true; } }, k.name)));
      list.hidden = !tr.length || document.activeElement !== inp;
      const dd = w.favDisz ? SB.disc.get(w.favDisz) : null;
      info.replaceChildren(
        dd ? (alle ? t('Vorschläge: alle Kaliber (Filter aus).') : (r.filter === 'keine' ? t('Diese Disziplin braucht keine Kaliberangabe.') : r.unklar ? t('Das Kaliber dieser Disziplin ist in der Liste nicht eindeutig – alle Kaliber werden angezeigt.') : t('Vorschläge nur für die Favoriten-Disziplin: {d}', { d: r.filter }))) : t('Vorschläge nach CIP-Maßtafeln (Liste bitte prüfen). Mit einer Favoriten-Disziplin zeigt die Liste nur passende Kaliber.'),
        dd ? ' ' : null,
        dd ? h('button', { class: 'btn klein sek', type: 'button', onclick: () => { alle = !alle; zeige(); } }, alle ? t('Filter an') : t('Alle anzeigen')) : null,
        ' ', t('Eigene Eingabe bleibt möglich.'));
    };
    inp.addEventListener('input', () => { set(inp.value); zeige(); });
    inp.addEventListener('focus', zeige);
    inp.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
    box.append(inp, list);
    const out = h('div', null, box, info);
    zeige();
    out.neu = () => { list.hidden = true; zeige(); };
    return out;
  };
})();
