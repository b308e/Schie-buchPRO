/* Registry für Export-/Import-Formate: jedes Format steht in einer eigenen Datei und meldet sich hier an.
   SB.io.register({
     id: 'json',
     export:  { order, label(), icon?, sek?, run(opts) }          // Schaltfläche unter „Exportieren“ (opts: { fotos })
     import:  { order, detect(text, file) -> bool, run(text, file) } // run darf { text } zurückgeben (z. B. entschlüsselt), dann wird neu erkannt
     section: { order, title(), intro(), build(getFotos) -> Node }   // eigener Abschnitt der Backup-Seite
   }) */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t;
  const defs = [];
  const parts = (key) => defs.filter((d) => d[key]).map((d) => Object.assign({ id: d.id, order: 50 }, d[key])).sort((a, b) => a.order - b.order);

  SB.io = {
    register(def) { const i = defs.findIndex((d) => d.id === def.id); if (i >= 0) defs[i] = def; else defs.push(def); },
    exporters: () => parts('export'),
    importers: () => parts('import'),
    sections: () => parts('section'),

    // Datei einlesen, Format erkennen, passenden Import ausführen
    async importFile(f, preText) {
      let text = preText;
      if (text === undefined) {
        try { text = await SB.readFile(f); } catch (e) { SB.ui.toast(t('Datei konnte nicht gelesen werden.'), true); return; }
      }
      for (let guard = 0; guard < 5; guard++) {
        const imp = SB.io.importers().find((i) => i.detect(text, f));
        if (!imp) return;
        // Importe schreiben Seriennummern und WBK-Nummern: bei geschlossenem Tresor erst öffnen
        if (SB.tresor && SB.tresor.zu() && !(await SB.tresor.fragen())) return;
        let r;
        try { r = await imp.run(text, f); } catch (e) { SB.ui.toast(e.message || String(e), true); return; }
        if (r && typeof r.text === 'string') { text = r.text; continue; }
        return;
      }
    },
  };
  SB.importBackupText = (text) => SB.io.importFile({ name: 'cloud.json' }, text);
})();
