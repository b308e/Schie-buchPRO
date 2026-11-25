/* Dokumentenablage (IndexedDB) – z. B. Kopie des Sachkundenachweises. Große Dateien gehören nicht in localStorage. */
(function () {
  'use strict';
  const SB = window.SB;
  const DB = 'schiessbuch-docs', ST = 'docs';
  const MAX_PDF = 4 * 1024 * 1024;

  function open() {
    return new Promise((res, rej) => {
      let rq;
      try { rq = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      rq.onupgradeneeded = () => rq.result.createObjectStore(ST);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  async function tx(mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(ST, mode);
      const r = fn(t.objectStore(ST));
      t.oncomplete = () => { db.close(); res(r && r.result); };
      t.onerror = t.onabort = () => { db.close(); rej(t.error); };
    });
  }
  const docs = (SB.docs = {
    put: (key, blob) => tx('readwrite', (s) => s.put(blob, key)),
    get: (key) => tx('readonly', (s) => s.get(key)),
    del: (key) => tx('readwrite', (s) => s.delete(key)),
    MAX_PDF,
  });

  // Datei verkleinern: Bilder auf max. 1600 px / JPEG 80 %, PDFs unverändert bis 4 MB
  docs.prepare = async function (file) {
    if (/^image\//.test(file.type)) {
      const url = await SB.compressImage(file, 1600, 0.8);
      const blob = await (await fetch(url)).blob();
      return { blob, type: 'image/jpeg', name: file.name.replace(/\.[^.]+$/, '') + '.jpg', original: file.size };
    }
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      if (file.size > MAX_PDF) throw new Error('pdf-zu-gross');
      return { blob: file, type: 'application/pdf', name: file.name, original: file.size };
    }
    throw new Error('typ');
  };
})();
