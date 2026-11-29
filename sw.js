/* Service Worker: macht die App offline nutzbar.
   Ein einziger Cache; bei einem Update werden nur neue/geänderte Dateien geladen (URL enthält ?v=Hash),
   nicht mehr benötigte Einträge werden entfernt.
   Katalogteile (OPT, eine Datei je Verband) werden nicht vorab geladen: Die App lädt nur die vom Nutzer gewählten Teile,
   der Service Worker speichert sie beim ersten Abruf und hält sie bei einem Update aktuell. */
const BUILD = 'f26fc5835e';
const CACHE = 'schiessbuch-dateien';
const ASSETS = ["./","index.html","manifest.webmanifest","core/util.js?v=0ac867fb18","data/i18n-en.js?v=bc97377cba","data/versionen.js?v=70ebe616e0","core/store.js?v=68c8237812","core/teile.js?v=477486638f","io/registry.js?v=70cc8caeb9","io/backup-json.js?v=ee3cf9542e","io/backup-csv.js?v=2413d2d628","io/katalog-import.js?v=03a86455c3","io/docs.js?v=be2a26ca7c","io/backup-verschluesselt.js?v=2aa5277696","io/cloud.js?v=498e7ac0cc","core/ui.js?v=c407c481e0","views/disz.js?v=05f2a18a77","views/katalog.js?v=8822580792","views/teile.js?v=5685b8bd17","views/cloud.js?v=f4eb975475","views/waffen.js?v=6103a3655d","io/waffen-io.js?v=c659b106ff","views/buch.js?v=49d8a6f610","views/stat.js?v=e1b1118bc1","print/print.js?v=bcfebb09fa","views/nachweise.js?v=4b4cf448d9","io/sync.js?v=2b0d825ec2","views/profil.js?v=01469cbe3c","views/backup.js?v=b856a9b7ad","views/sync.js?v=44110d1c49","views/info.js?v=957170ac41","views/versionen.js?v=a85dafdb11","core/app.js?v=d524560757","data/katalog/basis.js?v=969d8738ab","css/app.css?v=c86a72b860","icons/apple-touch-icon.png?v=17f9e7c705","icons/favicon-32.png?v=67e666c684","icons/icon-192.png?v=e60280d72c","icons/icon-512.png?v=a8794af7fc","icons/icon-maskable-512.png?v=a77780157a","icons/icon.svg?v=301d066888","anleitung/google-drive.html?v=6aadbdc4e9","anleitung/onedrive.html?v=6e06b088dc","teile-index.js?v=e2c068b6f2"];
const OPT = ["data/katalog/dsb.js?v=8524f01b56","data/katalog/bds-sp.js?v=13b9f2a9a6","data/katalog/bds-sc.js?v=5c7335417b","data/katalog/bds-w.js?v=877970581d"];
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

self.addEventListener('fetch', (e) => {
  const req = e.request;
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
