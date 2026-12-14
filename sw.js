/* Service Worker: macht die App offline nutzbar.
   Ein einziger Cache; bei einem Update werden nur neue/geänderte Dateien geladen (URL enthält ?v=Hash),
   nicht mehr benötigte Einträge werden entfernt.
   Katalogteile (OPT, eine Datei je Verband) werden nicht vorab geladen: Die App lädt nur die vom Nutzer gewählten Teile,
   der Service Worker speichert sie beim ersten Abruf und hält sie bei einem Update aktuell. */
const BUILD = 'd6d5221ef1';
const CACHE = 'schiessbuch-dateien';
const ASSETS = ["./","index.html","manifest.webmanifest","core/util.js?v=490e10c343","data/i18n-en.js?v=6ceab35418","data/versionen.js?v=10284bd7cc","core/store.js?v=e7f16749d5","core/teile.js?v=477486638f","io/registry.js?v=91a4cc347a","io/backup-json.js?v=3b6f704add","io/backup-csv.js?v=2413d2d628","io/katalog-import.js?v=9a3b93cafe","io/docs.js?v=0b909e817e","io/backup-verschluesselt.js?v=2b9d65a657","io/cloud.js?v=498e7ac0cc","core/ui.js?v=14b94c8bda","views/disz.js?v=592e54d461","views/katalog.js?v=8822580792","views/teile.js?v=5090600615","views/cloud.js?v=f4eb975475","views/waffen.js?v=e5d1e79cfd","io/waffen-io.js?v=088bf8a73c","views/buch.js?v=712b8b3f49","views/stat.js?v=095f6223b5","print/print.js?v=72893a2dec","views/nachweise.js?v=4b4cf448d9","io/sync.js?v=4ed453f2b5","views/staette.js?v=e6da0d966b","views/profil.js?v=1bb3a74622","views/backup.js?v=340d8c37cc","views/info.js?v=76c8a689ea","views/versionen.js?v=cf0052e738","core/app.js?v=c866017d68","data/katalog/basis.js?v=97961b8dd7","css/app.css?v=7afd8c7506","icons/apple-touch-icon.png?v=17f9e7c705","icons/favicon-32.png?v=67e666c684","icons/icon-192.png?v=e60280d72c","icons/icon-512.png?v=a8794af7fc","icons/icon-maskable-512.png?v=a77780157a","icons/icon.svg?v=301d066888","anleitung/google-drive.html?v=6aadbdc4e9","anleitung/onedrive.html?v=6e06b088dc","teile-index.js?v=0551b62c39","data/kaliber.js?v=00b9a08d3a","views/recht.js?v=55d6f662f6","io/clubshot.js?v=0cbd742e1e","views/clubshot.js?v=777fad1868","views/spiel.js?v=db96dafb53","io/wetter.js?v=d404bff0b8","views/wetter.js?v=28c195eb65","io/tresor.js?v=080a12bdcd","views/sperre.js?v=817667d7d1","io/update.js?v=7d233a0cd4"];
const OPT = ["data/katalog/dsb.js?v=ba8235f805","data/katalog/bds-sp.js?v=1a40986b32","data/katalog/bds-sc.js?v=177d5e4d8c","data/katalog/bds-w.js?v=69062ca552"];
const SHELL = ['./', 'index.html'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const a of ASSETS) {
      if (SHELL.indexOf(a) >= 0) continue;
      if (!(await c.match(a))) await c.put(a, await fetchOk(a));
    }
    // Katalogteile: nur die erneuern, die schon im Speicher liegen (also vom Nutzer gewählt wurden)
    const vorhanden = (await c.keys()).map((r) => new URL(r.url));
    for (const a of OPT) {
      const u = new URL(a, self.location);
      if (await c.match(a)) continue;
      if (vorhanden.some((v) => v.pathname === u.pathname)) { try { await c.put(a, await fetchOk(a)); } catch (err) { /* alte Fassung bleibt vorerst */ } }
    }
    // Einstiegsseite zuletzt und immer frisch, damit sie nur auf vollständig geladene Dateien zeigt
    for (const a of SHELL) await c.put(a, await fetchOk(a));
    await self.skipWaiting();
  })());
});

function fetchOk(a) {
  return fetch(new Request(a, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(a + ' ' + r.status); return r; });
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.indexOf('schiessbuch-') === 0 && k !== CACHE) await caches.delete(k);
    const c = await caches.open(CACHE);
    const ok = new Set(ASSETS.concat(OPT).map((a) => new URL(a, self.location).href));
    // Eine ältere Fassung eines Katalogteils bleibt, solange die neue noch nicht geladen ist (z. B. Update ohne Netz)
    for (const r of await c.keys()) {
      if (ok.has(r.url)) continue;
      if (/\/data\/katalog\//.test(r.url)) {
        const gleich = [...ok].filter((h) => new URL(h).pathname === new URL(r.url).pathname);
        if (gleich.length && !(await c.match(gleich[0]))) continue; // neue Fassung fehlt noch: alte behalten
      }
      await c.delete(r);
    }
    await self.clients.claim();
  })());
});

// Teilen-Funktion des Handys („Teilen mit › Schießbuch“): die empfangene Datei wird kurz zwischengespeichert und danach in der App
// zum Einspielen angeboten. Nichts verlässt das Gerät. Eigener Speicher, damit das Aufräumen oben ihn nicht erfasst.
const TEILEN = 'sb-teilen';
const TEILEN_MAX = 25 * 1024 * 1024;
async function teilenAnnehmen(req) {
  try {
    const fd = await req.formData();
    const c = await caches.open(TEILEN);
    for (const k of await c.keys()) await c.delete(k);
    let n = 0, zu = false;
    for (const v of fd.getAll('datei')) {
      if (!v || typeof v === 'string' || !v.size) continue;
      if (v.size > TEILEN_MAX) { zu = true; continue; }
      await c.put('teilen/' + n, new Response(v, { headers: { 'X-Name': encodeURIComponent(v.name || 'datei'), 'X-Zeit': String(Date.now()), 'Content-Type': v.type || 'application/octet-stream' } }));
      n++;
    }
    return Response.redirect(new URL('./index.html#/teilen' + (n ? '' : (zu ? '?fehler=gross' : '?fehler=leer')), self.location).href, 303);
  } catch (err) {
    return Response.redirect(new URL('./index.html#/teilen?fehler=lesen', self.location).href, 303);
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).origin === self.location.origin && /\/index\.html$/.test(new URL(req.url).pathname) && new URL(req.url).searchParams.has('teilen')) {
    e.respondWith(teilenAnnehmen(req));
    return;
  }
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Fremdadressen (Sync) nie abfangen
  // Anleitungen (auch im eingebetteten Fenster der App) kommen aus dem Speicher; die Prüfnummer ?v= und Parameter zählen dabei nicht
  if (req.mode === 'navigate' && /\/anleitung\/[^/]+\.html$/.test(url.pathname)) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)).catch(() => new Response('Offline', { status: 503 })));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then((r) => r || fetch(req).catch(() => new Response('Offline', { status: 503 }))));
    return;
  }
  const teil = /\/data\/katalog\//.test(url.pathname);
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch((err) => (teil ? caches.match(req, { ignoreSearch: true }).then((r) => { if (r) return r; throw err; }) : Promise.reject(err))))
  );
});
