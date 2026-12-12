/* Verschlüsseltes Backup: Passwort → PBKDF2 (SHA-256) → AES-256-GCM, optional gzip. Alles lokal (Web Crypto). */
(function () {
  'use strict';
  const SB = window.SB;
  const FORMAT = 'schiessbuch-backup-enc';
  const ITER = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();

  const b64 = (buf) => {
    const u = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const unb64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };

  async function pipe(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function key(pw, salt, iter, usage) {
    const base = await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, usage);
  }

  const C = (SB.cbackup = {
    FORMAT,
    available: () => !!(window.crypto && crypto.subtle),
    isEncrypted(text) { return /"format"\s*:\s*"schiessbuch-backup-enc"/.test(String(text).slice(0, 300)); },

    async encrypt(plain, pw) {
      if (!C.available()) throw new Error('crypto');
      let bytes = enc.encode(plain), zip = false;
      if (window.CompressionStream) { try { bytes = await pipe(bytes, new CompressionStream('gzip')); zip = true; } catch (e) { bytes = enc.encode(plain); } }
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const k = await key(pw, salt, ITER, ['encrypt']);
      const head = { format: FORMAT, version: 1, app: 'Schießbuch PWA ' + SB.VERSION, created: SB.nowIso(), kdf: 'PBKDF2-SHA256', iter: ITER, cipher: 'AES-256-GCM', gzip: zip, salt: b64(salt), iv: b64(iv) };
      // Kopfdaten werden als zusätzlich authentifizierte Daten mitgeprüft
      const ad = enc.encode(JSON.stringify([head.format, head.version, head.kdf, head.iter, head.cipher, head.gzip]));
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ad }, k, bytes);
      head.data = b64(ct);
      return JSON.stringify(head);
    },

    async decrypt(text, pw) {
      let j;
      try { j = JSON.parse(text); } catch (e) { throw new Error('format'); }
      if (!j || j.format !== FORMAT || !j.data) throw new Error('format');
      if (j.version > 1) throw new Error('version');
      // Die Rundenzahl steht in der Datei: eine absurd hohe Zahl würde die App einfrieren
      if (!Number.isInteger(j.iter) || j.iter < 100000 || j.iter > 5000000) throw new Error('format');
      if (!C.available()) throw new Error('crypto');
      let pt;
      try {
        const k = await key(pw, unb64(j.salt), j.iter, ['decrypt']);
        const ad = enc.encode(JSON.stringify([j.format, j.version, j.kdf, j.iter, j.cipher, j.gzip]));
        pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(j.iv), additionalData: ad }, k, unb64(j.data)));
      } catch (e) { throw new Error('passwort'); }
      if (j.gzip) pt = await pipe(pt, new DecompressionStream('gzip'));
      return dec.decode(pt);
    },

    // Sichern + sofortige Gegenprobe: die erzeugte Datei muss sich mit dem Passwort wieder öffnen lassen
    async create(pw, opt) {
      await SB.backup.vorbereiten();
      const plain = SB.backup.toJSON(Object.assign({}, opt, { verschluesselt: true }));
      const file = await C.encrypt(plain, pw);
      const back = await C.decrypt(file, pw);
      if (back !== plain) throw new Error('probe');
      return file;
    },
  });

  // ---------- Oberfläche & Anmeldung bei der Registry ----------
  const h = (...a) => SB.h(...a), t = (...a) => SB.t(...a);
  const ui = new Proxy({}, { get: (_, k) => SB.ui[k] });

  // Backup verschlüsselt erzeugen und teilen/speichern
  function verschluesselt(getFotos) {
    const pw1 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', 'aria-label': t('Passwort') });
    const pw2 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', 'aria-label': t('Passwort wiederholen') });
    const msg = h('div');
    const btn = h('button', { class: 'btn', type: 'button', onclick: async () => {
      if (!SB.cbackup.available()) { msg.replaceChildren(h('div', { class: 'hinweis warn' }, t('Dieser Browser unterstützt keine Verschlüsselung (benötigt HTTPS oder localhost).'))); return; }
      if (pw1.value.length < 8) { msg.replaceChildren(h('div', { class: 'hinweis warn' }, t('Das Passwort braucht mindestens 8 Zeichen.'))); return; }
      if (pw1.value !== pw2.value) { msg.replaceChildren(h('div', { class: 'hinweis warn' }, t('Die beiden Passwörter stimmen nicht überein.'))); return; }
      btn.disabled = true;
      msg.replaceChildren(h('div', { class: 'status' }, t('Verschlüssele …')));
      try {
        const file = await SB.cbackup.create(pw1.value, { fotos: getFotos() });
        const name = 'schiessbuch-backup_' + SB.today() + '.sbenc.json';
        const blob = new Blob([file], { type: 'application/json' });
        let shareable = false;
        try { const f = new File([blob], name, { type: 'application/json' }); shareable = !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) {}
        const done = () => { SB.state.meta.lastBackup = SB.nowIso(); SB.persist(); };
        msg.replaceChildren(
          h('div', { class: 'hinweis ok' }, t('Geprüft: Die Datei lässt sich mit deinem Passwort wieder öffnen.') + ' (' + SB.fmtNum(blob.size / 1048576, 2) + ' MB)'),
          h('div', { class: 'btnzeile voll' },
            shareable ? h('button', { class: 'btn', type: 'button', onclick: async () => {
              try { await navigator.share({ files: [new File([blob], name, { type: 'application/json' })], title: 'Schießbuch-Backup' }); done(); ui.toast(t('Backup geteilt.')); } catch (e) { if (e && e.name !== 'AbortError') ui.toast(t('Teilen nicht möglich.'), true); }
            } }, t('Backup teilen …')) : null,
            h('button', { class: shareable ? 'btn sek' : 'btn', type: 'button', onclick: () => { SB.download(name, blob); done(); ui.toast(t('Backup gespeichert.')); } }, t('Als Datei speichern'))),
          shareable ? h('div', { class: 'hilfe' }, t('Teilen öffnet die Auswahl deines Geräts (z. B. E-Mail, Signal, WhatsApp, Drive). Geteilt wird nur die verschlüsselte Datei. Ein Chat ist kein verlässliches Archiv – lege das Backup zusätzlich an einem sicheren Ort ab.')) : null,
          h('div', { class: 'hinweis' }, t('Das Passwort wird nirgends gespeichert. Wer es vergisst, kann das Backup nicht mehr öffnen.')));
        pw1.value = ''; pw2.value = '';
      } catch (e) {
        msg.replaceChildren(h('div', { class: 'hinweis warn' }, t('Verschlüsseln fehlgeschlagen.')));
      }
      btn.disabled = false;
    } }, SB.icon('backup'), t('Verschlüsselt sichern'));
    return h('div', null, ui.field(t('Passwort'), pw1), ui.field(t('Passwort wiederholen'), pw2), h('div', { class: 'btnzeile voll' }, btn), msg);
  }

  // Passwort abfragen und verschlüsselte Datei öffnen
  function askPassword(text) {
    return new Promise((resolve) => {
      const sh = ui.sheet({ title: t('Passwort eingeben'), klein: true, onClose: () => resolve(null) });
      const pw = h('input', { class: 'inp', type: 'password', autocomplete: 'current-password', 'aria-label': t('Passwort') });
      const msg = h('div');
      const go = async () => {
        msg.replaceChildren(h('div', { class: 'status' }, t('Entschlüssele …')));
        try { const plain = await SB.cbackup.decrypt(text, pw.value); resolve(plain); sh.close(true); }
        catch (e) { msg.replaceChildren(h('div', { class: 'hinweis warn' }, e.message === 'passwort' ? t('Falsches Passwort oder beschädigte Datei.') : e.message === 'version' ? t('Das Backup stammt aus einer neueren Version.') : t('Die Datei ist kein Schießbuch-Backup.'))); }
      };
      pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      sh.body.append(h('p', { class: 'muted', style: { marginTop: 0 } }, t('Dieses Backup ist verschlüsselt.')), ui.field(t('Passwort'), pw), msg,
        h('div', { class: 'btnzeile voll' }, h('button', { class: 'btn', type: 'button', onclick: go }, t('Öffnen'))));
      setTimeout(() => pw.focus(), 50);
    });
  }

  SB.io.register({
    id: 'enc',
    section: {
      order: 20,
      title: () => t('Verschlüsselt sichern'),
      intro: () => t('Die Datei wird mit deinem Passwort verschlüsselt und lässt sich über das Teilen-Menü in Google Drive, OneDrive, iCloud oder per Mail ablegen. Ohne das Passwort kann sie niemand öffnen – auch nicht wir.'),
      build: (getFotos) => verschluesselt(getFotos),
    },
    import: {
      order: 10,
      detect: (text) => SB.cbackup.isEncrypted(text),
      async run(text) { const plain = await askPassword(text); return plain === null ? null : { text: plain }; },
    },
  });
})();
