/* Cloud-Backup: Google Drive und OneDrive.
   - Es werden ausschließlich verschlüsselte Backup-Dateien (siehe crypto-backup.js) hochgeladen.
   - Zugriff nur auf eigene Dateien: Google "drive.file" (Ordner "Schießbuch-Backup"), Microsoft "Files.ReadWrite.AppFolder" (App-Ordner).
   - Zugriffstoken liegen nur im Arbeitsspeicher, nie in localStorage oder im Backup.
   - Die Client-ID (Registrierung bei Google bzw. Microsoft) trägt der Nutzer in der App ein oder sie wird unten fest hinterlegt. */
(function () {
  'use strict';
  const SB = window.SB;
  const t = SB.t;

  // Optional: feste Client-IDs für eine Vereins-/Eigenbau-Auslieferung eintragen
  const DEFAULT_IDS = { google: '', onedrive: '' };

  const K = (SB.cloud = {});
  K.ep = {
    gsi: 'https://accounts.google.com/gsi/client',
    gapi: 'https://www.googleapis.com',
    gup: 'https://www.googleapis.com/upload/drive/v3/files',
    msAuth: 'https://login.microsoftonline.com',
    graph: 'https://graph.microsoft.com/v1.0',
  };
  K.FOLDER = 'Schießbuch-Backup';
  K.PREFIX = 'schiessbuch-backup';
  K.tokenOverride = null; // nur für Tests

  const cfg = () => SB.state.settings.cloud;
  const clientId = (p) => ((cfg()[p] && cfg()[p].clientId) || '').trim() || DEFAULT_IDS[p];
  const cache = {}; // provider → { token, exp }

  const err = (code, extra) => { const e = new Error(code); e.code = code; e.extra = extra; return e; };

  // ---------- Hilfen ----------
  K.secureContext = () => /^https:$/.test(location.protocol) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  K.redirectUri = () => location.origin + location.pathname;

  const b64url = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rand = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));

  async function api(url, opt, tok, provider) {
    opt = Object.assign({}, opt);
    opt.headers = Object.assign({}, opt.headers, tok ? { Authorization: 'Bearer ' + tok } : {});
    let r;
    try { r = await fetch(url, opt); } catch (e) { throw err('netz'); }
    if (r.status === 401) { if (provider) delete cache[provider]; throw err('auth'); }
    if (r.status === 403) { const b = await r.text().catch(() => ''); throw err(/quota|storage/i.test(b) ? 'voll' : 'verweigert', b.slice(0, 200)); }
    if (r.status === 507) throw err('voll');
    if (!r.ok) throw err('http', r.status);
    return r;
  }
  const json = async (url, opt, tok, provider) => (await api(url, opt, tok, provider)).json();
  const fresh = (p) => cache[p] && cache[p].exp - 60000 > Date.now();

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.google && window.google.accounts && window.google.accounts.oauth2) return res();
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(err('netz'));
      document.head.appendChild(s);
    });
  }

  // ---------- Google Drive ----------
  const G = {
    id: 'google',
    label: 'Google Drive',
    scope: 'https://www.googleapis.com/auth/drive.file',
    async token() {
      if (K.tokenOverride) return K.tokenOverride('google');
      if (fresh('google')) return cache.google.token;
      const id = clientId('google');
      if (!id) throw err('config');
      if (!K.secureContext()) throw err('https');
      await loadScript(K.ep.gsi);
      return new Promise((res, rej) => {
        const tc = window.google.accounts.oauth2.initTokenClient({
          client_id: id, scope: G.scope,
          callback: (r) => {
            if (r.error || !r.access_token) return rej(err('auth', r.error));
            cache.google = { token: r.access_token, exp: Date.now() + (+r.expires_in || 3600) * 1000 };
            res(r.access_token);
          },
          error_callback: (e) => rej(err(e && e.type === 'popup_closed' ? 'abbruch' : 'popup', e && e.type)),
        });
        tc.requestAccessToken({ prompt: '' });
      });
    },
    async folder(tok, create) {
      const q = encodeURIComponent("name='" + K.FOLDER + "' and mimeType='application/vnd.google-apps.folder' and trashed=false");
      const r = await json(K.ep.gapi + '/drive/v3/files?q=' + q + '&fields=files(id,name)&spaces=drive', {}, tok, 'google');
      if (r.files && r.files.length) return r.files[0].id;
      if (!create) return null;
      const c = await json(K.ep.gapi + '/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: K.FOLDER, mimeType: 'application/vnd.google-apps.folder' }) }, tok, 'google');
      return c.id;
    },
    async list(tok) {
      const f = await G.folder(tok, false);
      if (!f) return [];
      const q = encodeURIComponent("'" + f + "' in parents and trashed=false");
      const r = await json(K.ep.gapi + '/drive/v3/files?q=' + q + '&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name,size,createdTime)', {}, tok, 'google');
      return (r.files || []).map((x) => ({ id: x.id, name: x.name, size: +x.size || 0, at: x.createdTime }));
    },
    async upload(tok, name, text) {
      const folder = await G.folder(tok, true);
      const meta = { name, parents: [folder], mimeType: 'application/json' };
      if (text.length <= 4500000) {
        const b = 'sb' + rand(12);
        const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b + '\r\nContent-Type: application/json\r\n\r\n' + text + '\r\n--' + b + '--';
        const r = await json(K.ep.gup + '?uploadType=multipart&fields=id,name,size', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body }, tok, 'google');
        return { id: r.id, name: r.name };
      }
      const s = await api(K.ep.gup + '?uploadType=resumable&fields=id,name', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta) }, tok, 'google');
      const loc = s.headers.get('Location');
      if (!loc) throw err('http', 'Location');
      const r = await json(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text }, null, 'google');
      return { id: r.id, name: r.name };
    },
    async download(tok, id) { return (await api(K.ep.gapi + '/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', {}, tok, 'google')).text(); },
    async remove(tok, id) { await api(K.ep.gapi + '/drive/v3/files/' + encodeURIComponent(id), { method: 'DELETE' }, tok, 'google'); },
  };

  // ---------- OneDrive (Microsoft Graph, Anmeldung per Autorisierungscode + PKCE) ----------
  const M = {
    id: 'onedrive',
    label: 'OneDrive',
    scope: 'Files.ReadWrite.AppFolder',
    async token() {
      if (K.tokenOverride) return K.tokenOverride('onedrive');
      if (fresh('onedrive')) return cache.onedrive.token;
      const id = clientId('onedrive');
      if (!id) throw err('config');
      if (!K.secureContext()) throw err('https');
      const tenant = (cfg().onedrive.tenant || 'common').trim() || 'common';
      const verifier = rand(48);
      const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const state = 'sbcloud.' + rand(12);
      const redirect = K.redirectUri();
      const url = K.ep.msAuth + '/' + encodeURIComponent(tenant) + '/oauth2/v2.0/authorize?' + new URLSearchParams({
        client_id: id, response_type: 'code', redirect_uri: redirect, response_mode: 'query', scope: M.scope, state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
      });
      const w = window.open(url, 'sbcloud', 'width=520,height=720');
      if (!w) throw err('popup');
      const code = await new Promise((res, rej) => {
        let timer, poll;
        const done = (fn, v) => { window.removeEventListener('message', on); clearInterval(poll); clearTimeout(timer); try { w.close(); } catch (e) {} fn(v); };
        const on = (ev) => {
          const d = ev.data;
          if (ev.origin !== location.origin || !d || d.type !== 'sbcloud-oauth' || d.state !== state) return;
          if (d.error || !d.code) done(rej, err('auth', d.error)); else done(res, d.code);
        };
        window.addEventListener('message', on);
        poll = setInterval(() => { if (w.closed) done(rej, err('abbruch')); }, 600);
        timer = setTimeout(() => done(rej, err('abbruch')), 5 * 60 * 1000);
      });
      const r = await json(K.ep.msAuth + '/' + encodeURIComponent(tenant) + '/oauth2/v2.0/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: id, grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: verifier, scope: M.scope }).toString(),
      }, null, 'onedrive');
      cache.onedrive = { token: r.access_token, exp: Date.now() + (+r.expires_in || 3600) * 1000 };
      return r.access_token;
    },
    root: () => K.ep.graph + '/me/drive/special/approot',
    async list(tok) {
      let r;
      try { r = await json(M.root() + '/children?$top=100&$select=id,name,size,lastModifiedDateTime&$orderby=lastModifiedDateTime%20desc', {}, tok, 'onedrive'); }
      catch (e) { if (e.code === 'http' && e.extra === 404) return []; throw e; }
      return (r.value || []).map((x) => ({ id: x.id, name: x.name, size: +x.size || 0, at: x.lastModifiedDateTime }));
    },
    async upload(tok, name, text) {
      const bytes = new TextEncoder().encode(text);
      const path = M.root() + ':/' + encodeURIComponent(name);
      if (bytes.length <= 4000000) {
        const r = await json(path + ':/content', { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes }, tok, 'onedrive');
        return { id: r.id, name: r.name };
      }
      const s = await json(path + ':/createUploadSession', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }) }, tok, 'onedrive');
      const CH = 3604480; // Vielfaches von 320 KiB
      let last = null;
      for (let s0 = 0; s0 < bytes.length; s0 += CH) {
        const e0 = Math.min(s0 + CH, bytes.length) - 1;
        const r = await api(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': 'bytes ' + s0 + '-' + e0 + '/' + bytes.length }, body: bytes.slice(s0, e0 + 1) }, null, 'onedrive');
        if (e0 === bytes.length - 1) last = await r.json();
      }
      return { id: last.id, name: last.name };
    },
    async download(tok, id) { return (await api(K.ep.graph + '/me/drive/items/' + encodeURIComponent(id) + '/content', {}, tok, 'onedrive')).text(); },
    async remove(tok, id) { await api(K.ep.graph + '/me/drive/items/' + encodeURIComponent(id), { method: 'DELETE' }, tok, 'onedrive'); },
  };

  K.providers = { google: G, onedrive: M };
  K.configured = (p) => !!clientId(p);
  K.errorText = function (e) {
    const c = e && e.code;
    if (c === 'config') return t('Noch keine Client-ID eingetragen.');
    if (c === 'https') return t('Die Anmeldung funktioniert nur, wenn die App über https (oder localhost) geöffnet wurde, nicht aus einer Datei.');
    if (c === 'netz') return t('Keine Verbindung zum Anbieter. Bitte Internetverbindung prüfen.');
    if (c === 'popup') return t('Das Anmeldefenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.');
    if (c === 'abbruch') return t('Anmeldung abgebrochen.');
    if (c === 'auth') return t('Anmeldung fehlgeschlagen oder abgelaufen. Bitte erneut versuchen.');
    if (c === 'voll') return t('Der Speicher beim Anbieter ist voll.');
    if (c === 'verweigert') return t('Zugriff verweigert. Prüfe die Einrichtung (Client-ID, erlaubte Adresse, Zugriffsrechte).');
    if (c === 'verify') return t('Die hochgeladene Datei stimmt nicht mit der lokalen überein. Das Backup wurde nicht als gesichert gezählt.');
    if (c === 'http') return t('Der Anbieter hat mit einem Fehler geantwortet ({s}).', { s: e.extra });
    return t('Unbekannter Fehler.');
  };

  // ---------- Abläufe ----------
  const stamp = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };
  const isBackup = (f) => f.name.indexOf(K.PREFIX) === 0;

  // Anmelden (muss durch eine Tipp-Geste ausgelöst werden, sonst blockiert der Browser das Fenster)
  K.login = (pid) => K.providers[pid].token();

  // Verschlüsseltes Backup erzeugen, hochladen, Gegenprobe durch erneutes Laden, optional alte aufräumen
  K.backup = async function (pid, tok, password, opt) {
    const p = K.providers[pid];
    const file = await SB.cbackup.create(password, opt);
    const name = K.PREFIX + '_' + stamp() + '.sbenc.json';
    const up = await p.upload(tok, name, file);
    const back = await p.download(tok, up.id);
    if (back !== file) throw err('verify');
    let removed = 0;
    const keep = +cfg().keep || 0;
    if (keep > 0) {
      try {
        const all = (await p.list(tok)).filter(isBackup).sort((a, b) => String(b.at).localeCompare(String(a.at)));
        for (const f of all.slice(keep)) { if (f.id !== up.id) { await p.remove(tok, f.id); removed++; } }
      } catch (e) { /* Aufräumen ist optional */ }
    }
    cfg().last = { provider: pid, at: SB.nowIso(), name: up.name, size: file.length };
    SB.state.meta.lastBackup = SB.nowIso();
    SB.persist();
    return { name: up.name, size: file.length, removed };
  };
  K.list = async (pid, tok) => (await K.providers[pid].list(tok)).filter(isBackup).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  K.fetch = (pid, tok, id) => K.providers[pid].download(tok, id);
  K.remove = (pid, tok, id) => K.providers[pid].remove(tok, id);

  // Rücksprung-Seite der Microsoft-Anmeldung (läuft im Popup): Ergebnis an das Hauptfenster melden
  K.handlePopup = function () {
    try {
      const q = new URLSearchParams(location.search);
      const state = q.get('state') || '';
      if (!window.opener || state.indexOf('sbcloud.') !== 0) return false;
      window.opener.postMessage({ type: 'sbcloud-oauth', state, code: q.get('code'), error: q.get('error_description') || q.get('error') }, location.origin);
      document.body.textContent = t('Anmeldung abgeschlossen. Du kannst dieses Fenster schließen.');
      setTimeout(() => window.close(), 300);
      return true;
    } catch (e) { return false; }
  };
})();
