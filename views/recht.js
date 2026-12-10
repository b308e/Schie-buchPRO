/* Ansicht Rechtsgrundlagen: Gesetze, Vorschriften und die vom BVA genehmigten Sportordnungen (Links, Stand je Eintrag) */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t;
  const BVA = 'https://www.bva.bund.de/SharedDocs/Downloads/DE/Buerger/Ausweis-Dokumente-Recht/Waffenrecht/Schiesssport/';
  // Stand der Angaben: BVA-Seite „Schießsport“, abgerufen am 05.12.2026. Bei jeder neuen Version prüfen und das Datum anpassen.
  const STAND = '2026-12-05';
  const GESETZE = [
    ['Waffengesetz (WaffG)', 'https://www.gesetze-im-internet.de/waffg_2002/', 'gesetze-im-internet.de'],
    ['Allgemeine Waffengesetz-Verordnung (AWaffV)', 'https://www.gesetze-im-internet.de/awaffv/', 'gesetze-im-internet.de'],
    ['Allgemeine Verwaltungsvorschrift zum Waffengesetz (WaffVwV)', 'https://www.Innenministerium.Bayern.de/assets/stmi/sus/inneresicherheit/ie_waffenrecht_waffvwv_20120322.pdf', 'Fassung vom 22.03.2012, Bayerisches Staatsministerium des Innern'],
    ['Schießstandrichtlinien', 'https://www.dsb.de/fileadmin/dsb/migration_assets/recht_schiessstandrichtlinie.pdf', 'Deutscher Schützenbund'],
    ['Sachkundeprüfung – Fragenkatalog (§ 7 WaffG)', 'https://www.bva.bund.de/DE/Services/Buerger/Ausweis-Dokumente-Recht/Waffenrecht/Sachkundepruefung/sachkunde_node.html', 'Bundesverwaltungsamt'],
    ['XWaffe-Dolmetscher (Waffendaten und Codes für das Nationale Waffenregister)', 'https://xwaffe.de/', 'xwaffe.de'],
  ];
  // [Verband, Titel, Datum (Genehmigung bzw. Veröffentlichung beim BVA), Datei]
  const DSB = [
    ['DSB', 'Sportordnung (Fassung vom 01.01.2026)', '2026-02-09', 'dsb_sportordnung.pdf'],
    ['DSB', 'Liste B – Abweichende Disziplinen der Landesverbände', '2026-08-06', 'dsb_liste_b.pdf'],
  ];
  const BDS = [
    ['Allgemeiner Teil', '2026-06-30', 'bds_allgemeiner_teil.pdf'],
    ['Teil K – Kurzwaffen (Standardprogramm)', '2026-06-30', 'bds_kurzwaffen.pdf'],
    ['Teil L – Langwaffen (Standardprogramm)', '2025-12-04', 'bds_langwaffen.pdf'],
    ['Teil SC – German Steel Challenge', '2025-10-15', 'bds_Steel_Challenge.pdf'],
    ['Teil WS – Wurfscheibe', '2025-10-15', 'bds_Wurfscheiben_WS.pdf'],
    ['Teil W – Western', '2023-10-12', 'bds_western.pdf'],
    ['Teil LR – Long Range', '2024-10-09', 'bds_long_range.pdf'],
    ['Teil P – Percussion / Schwarzpulver', '2023-10-12', 'bds_percussion.pdf'],
    ['Teil S – Metallsilhouetten', '2019-03-09', 'bds_silhouette.pdf'],
    ['Teil S – Metallsilhouetten, Anhang', '2025-07-01', 'bds_silhouette_anhang.pdf'],
    ['Teil SP – Speed Steel', '2023-10-12', 'bds_Speed_Steel.pdf'],
    ['Teil Z – Zielscheiben', '2025-07-01', 'bds_Zielscheiben.pdf'],
    ['Teil F – Field Target mit Luftgewehr', '2021-03-11', 'bds_luftgewehr.pdf'],
    ['Teil J – Jugendwettbewerbe', '2023-10-12', 'bds_jugend.pdf'],
    ['Teil 3F – 3GUN-Fertigkeit', '2025-07-01', 'bds_3GUN-Fertigkeit.pdf'],
    ['Teil 3P – 3GUN-Parcours', '2025-07-01', 'bds_3GUN-Parcours.pdf'],
    ['IPSC – Büchse', '2025-06-30', 'bds_ipsc_buechse.pdf'],
    ['IPSC – Flinte', '2025-07-01', 'bds_ipsc_flinte.pdf'],
    ['IPSC – Kurzwaffe', '2025-07-01', 'bds_ipsc_kurzwaffe.pdf'],
    ['IPSC – Kurzwaffe KK', '2025-07-01', 'bds_ipsc_kurzwaffe_kk.pdf'],
    ['IPSC – Pistol Caliber Carbine (PCC)', '2025-07-01', 'bds_ipsc_pistol_calibre_carbine_pcc.pdf'],
    ['IPSC – Mini Rifle', '2025-07-01', 'bds_ipsc_Mini_Rifle.pdf'],
    ['Ausbildungsordnung', '2019-11-26', 'bds_AU.pdf'],
  ];
  const ANDERE = [
    ['Bund der Militär- und Polizeischützen', '2026-02-24', 'bdmp_sportordnung.pdf'],
    ['Bayerischer Soldatenbund 1874', '2026-07-01', null],
    ['Verband der Reservisten der Deutschen Bundeswehr', '2023-12-19', 'vdrbw_sportordnung.pdf'],
    ['Kyffhäuserbund', '2023-06-13', 'kyffhaeuserbund.pdf'],
    ['Bund der Historischen Deutschen Schützenbruderschaften', '2023-08-28', null],
    ['Bayerische Kameraden- und Soldatenvereinigung', '2021-12-07', 'bkv_schiesssportordnung.pdf'],
    ['Deutsche Schießsportunion', '2018-05-04', 'dsu-sporthandbuch.pdf'],
  ];
  const BVA_SEITE = 'https://www.bva.bund.de/DE/Services/Buerger/Ausweis-Dokumente-Recht/Waffenrecht/Schiesssport/schiesssport_node.html';
  const link = (href, text, extra) => h('a', { href, target: '_blank', rel: 'noopener' }, text, extra || null);
  const zeile = (titel, href, datum, sub) => h('li', null, href ? link(href, t(titel)) : t(titel),
    datum ? h('span', { class: 'muted' }, ' · ' + t('Stand') + ' ' + SB.fmtDate(datum)) : null, sub ? h('div', { class: 'muted', style: { fontSize: '13px' } }, sub) : null);

  SB.views.recht = function (main) {
    main.append(h('div', { class: 'info-text' },
      h('p', null, t('Links zu den Rechtsgrundlagen und zu den Sportordnungen, die das Bundesverwaltungsamt (BVA) genehmigt hat. Die Links öffnen sich im Browser und brauchen eine Internetverbindung.')),
      h('h3', null, t('Gesetze und Vorschriften')),
      h('ul', null, GESETZE.map((g) => zeile(g[0], g[1], null, t(g[2])))),
      h('h3', null, t('Sportordnungen beim BVA')),
      h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Das Datum ist die Genehmigung bzw. Veröffentlichung beim BVA. Stand der Angaben: {d}. Bei jeder neuen Version der App wird die Liste geprüft; die aktuelle Fassung steht immer auf der BVA-Seite.', { d: SB.fmtDate(STAND) }), ' ', link(BVA_SEITE, t('BVA-Seite Schießsport'))),
      h('h3', null, 'DSB'),
      h('ul', null, DSB.map((x) => zeile(x[1], BVA + x[3], x[2]))),
      h('h3', null, 'BDS'),
      h('ul', null, BDS.map((x) => zeile(x[0], BVA + x[2], x[1]))),
      h('h3', null, t('Weitere Verbände')),
      h('ul', null, ANDERE.map((x) => zeile(x[0], x[2] ? BVA + x[2] : BVA_SEITE, x[1])))));
  };
})();
