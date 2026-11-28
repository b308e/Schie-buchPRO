/* Katalogteile: Die Disziplinlisten liegen je Verband bzw. Programm in einer eigenen Datei (data/katalog/*.js).
   Geladen und für die Offline-Nutzung gespeichert wird nur, was der Nutzer in den Einstellungen gewählt hat.
   Ein weiterer Teil entsteht allein durch eine zusätzliche Datei; die vorhandenen Dateien bleiben unverändert. */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;
  const T = (SB.teile = {});
  const CACHE = 'schiessbuch-dateien'; // Zwischenspeicher des Service Workers (src/sw.js)
  const pfad = (x) => (x.datei || '').split('?')[0];
  const vorrat = {}; // key -> Teil, sobald seine Datei ausgeführt wurde
  T.fehler = {}; // key -> true, wenn das Nachladen scheiterte
  T.bereit = false;
  // Disziplinen aller gewählten und geladenen Teile. Dasselbe Array bleibt bestehen und wird bei jeder Änderung neu gefüllt.
  window.SB_CATALOG = [];

  // Verzeichnis der verfügbaren Teile (erzeugt beim Build: teile-index.js)
  T.index = () => window.SB_TEILE_INDEX || [];
  T.info = (key) => T.index().find((x) => x.key === key) || null;
  T.standard = () => T.index().filter((x) => x.standard || x.fest).map((x) => x.key);
  // Feste Teile (Basisliste): immer geladen, nicht abwählbar
  T.fest = () => T.index().filter((x) => x.fest).map((x) => x.key);
  T.istFest = (key) => !!(T.info(key) || {}).fest;
  // Gewählte Teile. Ohne eigene Auswahl gilt die Vorbelegung (Teile mit „standard“). Feste Teile sind immer dabei.
  T.gewaehlt = () => {
    const s = SB.state.settings.teile;
    const out = T.fest();
    (Array.isArray(s) ? s : T.standard()).forEach((k) => { if (T.info(k) && out.indexOf(k) < 0) out.push(k); });
    return out;
  };
  T.istGewaehlt = (key) => T.gewaehlt().indexOf(key) >= 0;
  T.geladen = (key) => !!vorrat[key];
  T.teil = (key) => vorrat[key] || null;

  // Aufruf aus der Teil-Datei
  T.add = (p) => {
    if (!p || !p.key || !Array.isArray(p.daten)) return;
    vorrat[p.key] = p;
    if (T.bereit) T.anwenden();
  };

  // Aktiven Katalog neu zusammensetzen (Reihenfolge wie im Verzeichnis)
  T.anwenden = () => {
    const sel = new Set(T.gewaehlt());
    const out = window.SB_CATALOG;
    out.length = 0;
    // Dieselbe Disziplin kann in mehreren Teilen stehen (Basisliste und Gesamtliste): der erste Teil im Verzeichnis gilt
    const schon = new Set();
    T.index().forEach((x) => { if (sel.has(x.key) && vorrat[x.key]) vorrat[x.key].daten.forEach((d) => { if (schon.has(d.id)) return; schon.add(d.id); out.push(d); }); });
    // Kopien gebrauchter Disziplinen abgewählter Teile werden überflüssig, sobald der Teil wieder geladen ist
    const imp = SB.state.disz.imp || {};
    Object.keys(imp).forEach((id) => { const k = imp[id] && imp[id]._teil; if (k && sel.has(k) && vorrat[k]) delete imp[id]; });
  };

  const skript = (url) => new Promise((res) => {
    const s = document.createElement('script');
    const ende = (ok) => { clearTimeout(to); if (!ok) s.remove(); res(ok); };
    const to = setTimeout(() => ende(false), 20000);
    s.onload = () => ende(true);
    s.onerror = () => ende(false);
    s.async = true;
    s.src = url;
    document.head.appendChild(s);
  });

  // Geladenen Teil im Offline-Speicher ablegen. Die erste Seite nach der Installation läuft noch ohne Service Worker und
  // würde ihn sonst nicht speichern – dann fehlte der Katalog beim ersten Start ohne Netz.
  const merken = (x) => {
    if (!window.caches || !x || !x.datei) return Promise.resolve();
    return caches.open(CACHE)
      .then((c) => c.match(x.datei).then((hit) => (hit ? null : fetch(x.datei).then((r) => (r && r.ok ? c.put(x.datei, r) : null)))))
      .catch(() => {});
  };

  // Gewählte (oder angegebene) Teile nachladen. Rückgabe: Schlüssel der Teile, die nicht geladen werden konnten.
  T.laden = async (keys) => {
    keys = keys || T.gewaehlt();
    await Promise.all(keys.map(async (k) => {
      const x = T.info(k);
      if (!x) return;
      if (!vorrat[k]) {
        const ok = await skript(x.datei);
        if (!(ok && vorrat[k])) { T.fehler[k] = true; return; }
      }
      delete T.fehler[k];
      await merken(x); // auch bei schon geladenen Teilen: nach einem Abwählen ist die Datei aus dem Offline-Speicher entfernt
    }));
    T.bereit = true;
    T.anwenden();
    return keys.filter((k) => T.fehler[k]);
  };

  // Teile, die nicht gewählt sind, deren Disziplinen aber noch gebraucht werden (Einträge, Favoriten, Waffen) – z. B. nach einem Update
  // oder nach dem Einspielen eines Backups von einem anderen Gerät. Ohne sie wären diese Einträge ohne Disziplin.
  T.benoetigt = () => {
    const sel = new Set(T.gewaehlt());
    const brauch = new Set();
    SB.state.eintraege.forEach((e) => { if (e.disziplinId) brauch.add(e.disziplinId); });
    SB.state.waffen.forEach((w) => { if (w.favDisz) brauch.add(w.favDisz); });
    (SB.state.disz.fav || []).forEach((id) => brauch.add(id));
    const bekannt = new Set(Object.keys(SB.state.disz.imp || {}));
    (SB.state.disz.custom || []).forEach((c) => bekannt.add(c.id));
    T.index().forEach((x) => { if (sel.has(x.key)) (x.ids || []).forEach((id) => bekannt.add(id)); });
    const fehlt = new Set(Array.from(brauch).filter((id) => !bekannt.has(id)));
    if (!fehlt.size) return [];
    return T.index().filter((x) => !sel.has(x.key) && (x.ids || []).some((id) => fehlt.has(id))).map((x) => x.key);
  };

  // Auswahl ergänzen, was noch gebraucht wird, und alles Gewählte laden. Rückgabe: { neu: zugeschaltete Teile, fehl: nicht ladbare Teile }
  T.pruefen = async () => {
    const neu = T.benoetigt();
    if (neu.length) { SB.state.settings.teile = T.gewaehlt().concat(neu); SB.persist(); }
    const fehl = await T.laden();
    return { neu, fehl };
  };

  // Disziplinen eines Teils, die noch gebraucht werden: Einträge im Schießbuch, Favoriten, zuletzt benutzt, Favoriten-Disziplin einer Waffe
  T.verwendet = (key) => {
    const p = vorrat[key];
    if (!p) return { ids: [], eintraege: 0 };
    // Disziplinen, die ein anderer gewählter Teil ebenfalls liefert (z. B. die Basisliste), gelten nicht als gebraucht
    const andere = new Set();
    T.gewaehlt().filter((k) => k !== key).forEach((k) => { const x = T.info(k); if (x) (x.ids || []).forEach((id) => andere.add(id)); });
    const ids = new Set(p.daten.map((d) => d.id).filter((id) => !andere.has(id)));
    const used = new Set();
    let n = 0;
    SB.state.eintraege.forEach((e) => { if (ids.has(e.disziplinId)) { used.add(e.disziplinId); n++; } });
    SB.state.waffen.forEach((w) => { if (ids.has(w.favDisz)) used.add(w.favDisz); });
    (SB.state.disz.fav || []).concat(SB.state.disz.recent || []).forEach((id) => { if (ids.has(id)) used.add(id); });
    return { ids: Array.from(used), eintraege: n };
  };

  // Neue Auswahl übernehmen. Abgewählte Teile werden aus dem Zwischenspeicher entfernt; gebrauchte Disziplinen bleiben als Kopie erhalten.
  T.setzen = async (keys) => {
    keys = T.fest().concat(keys.filter((k) => !T.istFest(k)));
    const alt = T.gewaehlt();
    const weg = alt.filter((k) => keys.indexOf(k) < 0);
    const imp = SB.state.disz.imp;
    const bleibt = new Set();
    keys.forEach((k) => { const x = T.info(k); if (x) (x.ids || []).forEach((id) => bleibt.add(id)); });
    weg.forEach((k) => {
      const p = vorrat[k];
      if (!p) return;
      T.verwendet(k).ids.filter((id) => !bleibt.has(id)).forEach((id) => { const d = p.daten.find((x) => x.id === id); if (d && !imp[id]) imp[id] = Object.assign({}, d, { _teil: k }); });
    });
    SB.state.settings.teile = keys.slice();
    const fehl = await T.laden(keys);
    weg.forEach(T.cacheLoeschen);
    SB.persist();
    return fehl;
  };

  // Datei eines Teils aus dem Offline-Speicher des Service Workers entfernen
  T.cacheLoeschen = (key) => {
    const x = T.info(key);
    if (!x || !window.caches) return Promise.resolve();
    return caches.open(CACHE).then((c) => c.keys().then((ks) => Promise.all(ks.filter((r) => new URL(r.url).pathname.endsWith('/' + pfad(x))).map((r) => c.delete(r))))).catch(() => {});
  };
  // Welche Teile liegen im Offline-Speicher? Rückgabe: Menge von Schlüsseln
  T.gespeichert = () => {
    if (!window.caches) return Promise.resolve(new Set());
    return caches.open(CACHE).then((c) => c.keys()).then((ks) => {
      const paths = ks.map((r) => new URL(r.url).pathname);
      return new Set(T.index().filter((x) => paths.some((p) => p.endsWith('/' + pfad(x)))).map((x) => x.key));
    }).catch(() => new Set());
  };
})();
