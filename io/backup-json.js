/* Backup als JSON (Format „schiessbuch-backup“, Version 1): Erzeugen, Prüfen, Einspielen */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t, h = SB.h;

  SB.backup = {
    toJSON(opt) {
      opt = opt || {};
      const data = SB.clone(SB.state);
      // Tresor: Klartext der geschützten Felder nie in die Sicherung; der verschlüsselte Behälter bleibt enthalten
      if (SB.tresor) SB.tresor.bereinigtKopie(data);
      // Zugangsdaten gehören nie in eine Sicherung
      data.settings.sync.token = '';
      if (data.settings.clubshot) data.settings.clubshot.token = '';
      // Muster und Gerätezugang der App-Sperre gehören zu diesem Gerät
      data.settings.sperre = SB.defaults().settings.sperre;
      if (data.meta) { delete data.meta.updPruefung; delete data.meta.gesehen; }
      if (data.meta) delete data.meta.synced;
      if (!opt.fotos) data.eintraege.forEach((e) => { e.fotos = []; });
      // Wetter und Standort nur, wenn der Nutzer das so eingestellt hat
      if (SB.wetter && !SB.wetter.fuerBackup()) data.eintraege.forEach((e) => { delete e.wetter; });
      // Sachkundenachweis (Datei im Gerätespeicher) nur auf Wunsch des Nutzers mitsichern
      delete data._docs;
      if (SB.state.settings.backupSachkunde && SB.backup._sk && data.profile && data.profile.sachkunde && !(SB.tresor && SB.tresor.aktiv() && !opt.verschluesselt)) data._docs = { sachkunde: SB.backup._sk };
      return JSON.stringify({ format: 'schiessbuch-backup', version: 1, app: 'Schießbuch PWA ' + SB.VERSION, exportedAt: SB.nowIso(), data }, null, 1);
    },
    // Lädt den Sachkundenachweis als Data-URL vor (toJSON arbeitet synchron)
    async vorbereiten() {
      SB.backup._sk = null;
      if (!SB.state.settings.backupSachkunde || !SB.state.profile.sachkunde || !SB.docs) return;
      if (SB.tresor && SB.tresor.zu()) return;
      try {
        const b = await SB.docs.get('sachkunde');
        if (b) SB.backup._sk = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
      } catch (e) { SB.backup._sk = null; }
    },
    // Sachkundenachweis aus dem Backup zurückschreiben
    async docsEinspielen(docs, meta) {
      if (!docs || !docs.sachkunde || !meta || !SB.docs) return false;
      try {
        const blob = await (await fetch(docs.sachkunde)).blob();
        await SB.docs.put('sachkunde', blob);
        SB.state.profile.sachkunde = meta; SB.persist();
        return true;
      } catch (e) { return false; }
    },
    parse(text) {
      let j;
      try { j = JSON.parse(text); } catch (e) { throw new Error(t('Die Datei ist kein gültiges JSON.')); }
      if (!j || j.format !== 'schiessbuch-backup' || !j.data) throw new Error(t('Die Datei ist kein Schießbuch-Backup.'));
      if (j.version > 1) throw new Error(t('Das Backup stammt aus einer neueren Version.'));
      const d = j.data;
      if (!Array.isArray(d.eintraege) || !Array.isArray(d.waffen)) throw new Error(t('Das Backup ist unvollständig.'));
      // Fremde Dateien nie ungeprüft übernehmen: Bilder, Wetterblock, Kennungen
      return SB.bereinigen(d);
    },
    apply(d, mode) {
      const S = SB.state, r = { added: 0, updated: 0, skipped: 0, waffen: 0 };
      const docs = d._docs, skMeta = d.profile && d.profile.sachkunde;
      delete d._docs;
      // Ohne mitgesicherte Datei keinen Verweis auf einen Nachweis übernehmen, der auf diesem Gerät fehlt
      const skDa = !!(S.profile && S.profile.sachkunde);
      if (docs && docs.sachkunde) SB.backup.docsEinspielen(docs, skMeta).then((ok) => { if (ok && SB.ui && SB.booted) SB.ui.refresh(); });
      // Nach dem Einspielen: Katalogteile zuschalten und laden, deren Disziplinen die übernommenen Einträge brauchen
      const teile = () => { if (SB.teile) SB.teile.pruefen().then(() => { if (SB.ui && SB.booted) SB.ui.refresh(); }); };
      if (mode === 'replace') {
        const keep = S.settings;
        const fresh = SB.merge(SB.defaults(), d);
        fresh.settings = keep;
        if (!(docs && docs.sachkunde)) fresh.profile.sachkunde = skDa ? S.profile.sachkunde : null;
        if (SB.tresor) SB.tresor.neuLaden();
        SB.state = fresh;
        SB.wbk.abgleich();
        r.added = fresh.eintraege.length;
        r.waffen = fresh.waffen.length;
        SB.persist();
        teile();
        return r;
      }
      d.waffen.forEach((w) => { if (!SB.waffen.get(w.id)) { S.waffen.push(w); r.waffen++; } });
      d.eintraege.forEach((e) => {
        const cur = SB.entries.get(e.id);
        if (!cur) { S.eintraege.push(e); r.added++; }
        else if (!cur.locked && (e.updatedAt || '') > (cur.updatedAt || '')) { Object.assign(cur, e); r.updated++; }
        else r.skipped++;
      });
      const dd = d.disz || {};
      (dd.custom || []).forEach((c) => { if (!S.disz.custom.some((x) => x.id === c.id)) S.disz.custom.push(c); });
      Object.keys(dd.over || {}).forEach((k) => { if (!S.disz.over[k]) S.disz.over[k] = dd.over[k]; });
      (dd.fav || []).forEach((f) => { if (S.disz.fav.indexOf(f) < 0) S.disz.fav.push(f); });
      if (!S.profile.name && d.profile && d.profile.name) S.profile = SB.merge(SB.defaults().profile, d.profile);
      // WBKs aus dem Backup ergänzen (gleiche Nummer = gleiche Karte; fehlende Art/Behörde werden ergänzt)
      ((d.profile && d.profile.wbks) || []).forEach((k) => { if (!k || !k.nr) return; const cur = SB.wbk.get(k.nr); if (!cur) SB.wbk.list().push(Object.assign(SB.wbk.blank(), k)); else { if (!cur.art) cur.art = k.art || ''; if (!cur.behoerde) cur.behoerde = k.behoerde || ''; } });
      SB.wbk.abgleich();
      SB.persist();
      teile();
      return r;
    },
  };

  SB.io.register({
    id: 'json',
    export: {
      order: 10, icon: 'backup', label: () => t('Backup (JSON)'),
      async run(opt) {
        await SB.backup.vorbereiten();
        SB.download('schiessbuch-backup_' + SB.today() + '.json', SB.backup.toJSON({ fotos: opt.fotos }), 'application/json');
        SB.state.meta.lastBackup = SB.nowIso(); SB.persist(); SB.ui.toast(t('Backup gespeichert.'));
      },
    },
    import: {
      order: 50,
      detect: (text, f) => /\.json$/i.test(f.name) || /^\s*\{/.test(text),
      run(text) {
        const ui = SB.ui;
        const d = SB.backup.parse(text);
        const sh = ui.sheet({ title: t('Backup einlesen'), klein: true });
        sh.body.append(
          h('p', null, t('Die Datei enthält {a} Einträge und {w} Waffen.', { a: d.eintraege.length, w: d.waffen.length })),
          h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Zusammenführen ergänzt fehlende Einträge und aktualisiert ungesperrte, neuere. Ersetzen überschreibt alle Daten auf diesem Gerät.')),
          h('div', { class: 'btnzeile voll', style: { flexDirection: 'column' } },
            h('button', { class: 'btn', type: 'button', onclick: () => {
              const r = SB.backup.apply(d, 'merge'); sh.close(true);
              ui.toast(t('{a} neu, {u} aktualisiert, {s} übersprungen.', { a: r.added, u: r.updated, s: r.skipped })); ui.refresh();
            } }, t('Zusammenführen')),
            h('button', { class: 'btn gefahr', type: 'button', onclick: async () => {
              if (!(await ui.confirm(t('Alle vorhandenen Daten durch das Backup ersetzen?'), { danger: true, ok: t('Ersetzen') }))) return;
              SB.backup.apply(d, 'replace'); sh.close(true); ui.applyTheme(); ui.toast(t('Backup eingespielt.')); ui.refresh();
            } }, t('Ersetzen')),
            h('button', { class: 'btn sek', type: 'button', onclick: () => sh.close(true) }, t('Abbrechen'))));
      },
    },
  });
})();
