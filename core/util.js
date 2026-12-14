/* Hilfsfunktionen: Sprache, Datum, Zahlen, DOM, Hash */
(function () {
  'use strict';
  const SB = (window.SB = window.SB || {});
  SB.VERSION = '0.33.1';
  SB.lang = 'de';
  SB.EN = SB.EN || {};

  // Übersetzung: deutsche Texte sind die Schlüssel, Englisch kommt aus SB.EN
  SB.t = function (key, vars) {
    let s = key;
    if (SB.lang === 'en' && Object.prototype.hasOwnProperty.call(SB.EN, key)) s = SB.EN[key];
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? '' : vars[k]));
    return s;
  };
  const t = SB.t;
  // Code kurz in einer anderen Sprache ausführen (z. B. amtliche Formulare immer auf Deutsch)
  SB.withLang = function (l, fn) {
    const prev = SB.lang;
    SB.lang = l;
    try { return fn(); } finally { SB.lang = prev; }
  };

  let uidFolge = 0;
  SB.uid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    if (window.crypto && crypto.getRandomValues) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      return 'id-' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    }
    // Letzte Notlösung ohne Web-Crypto (z. B. uralte Browser): Zeit und Zähler, kein vorhersagbarer Zufall
    return 'id-' + Date.now().toString(36) + '-' + (++uidFolge).toString(36);
  };
  SB.nowIso = () => new Date().toISOString();
  SB.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Bild-Daten (Unterschrift, Trefferbilder) nur in der erwarteten Form zulassen: Data-URL mit PNG, JPEG oder WebP in Base64.
  // Alles andere wird nie in eine Seite eingesetzt, auch nicht als Attributwert.
  SB.bildOk = (v) => typeof v === 'string' && v.length < 12000000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
  SB.bild = (v) => (SB.bildOk(v) ? v : '');
  const p2 = (n) => String(n).padStart(2, '0');
  SB.isoDate = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  SB.today = () => SB.isoDate(new Date());
  SB.parseDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  SB.fmtDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    if (!m) return '';
    return SB.lang === 'en' ? m[1] + '-' + m[2] + '-' + m[3] : m[3] + '.' + m[2] + '.' + m[1];
  };
  SB.monthNames = () =>
    SB.lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  SB.monthLong = (iso) => {
    const d = SB.parseDate(iso);
    if (!d) return '';
    const l = SB.lang === 'en' ? 'en-GB' : 'de-DE';
    return d.toLocaleDateString(l, { month: 'long', year: 'numeric' });
  };
  SB.addMonths = (d, n) => {
    const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
    r.setDate(Math.min(d.getDate(), last));
    return r;
  };
  SB.fmtNum = (v, dec) => {
    if (v == null || isNaN(v)) return '–';
    const d = dec == null ? (Math.round(v) === v ? 0 : 1) : dec;
    return Number(v).toLocaleString(SB.lang === 'en' ? 'en-GB' : 'de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  SB.parseNum = (s) => {
    if (s == null) return null;
    const x = String(s).trim().replace(',', '.');
    if (x === '') return null;
    const n = parseFloat(x);
    return isNaN(n) ? null : n;
  };
  SB.digits = (s) => String(s || '').replace(/\D/g, '');
  SB.clone = (o) => JSON.parse(JSON.stringify(o));
  SB.debounce = (fn, ms) => {
    let id;
    return (...a) => {
      clearTimeout(id);
      id = setTimeout(() => fn(...a), ms);
    };
  };

  // append/prepend/replaceChildren: null, false und verschachtelte Listen wie in SB.h behandeln
  ['append', 'prepend', 'replaceChildren'].forEach((m) => {
    const orig = Element.prototype[m];
    Element.prototype[m] = function (...args) {
      const flat = [];
      const add = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(add); else flat.push(c); };
      args.forEach(add);
      return orig.apply(this, flat);
    };
  });

  // Mini-Hyperscript
  SB.h = function (tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else if (c instanceof Node) el.appendChild(c);
      else el.appendChild(document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };
  SB.svg = (inner, vb) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', vb || '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = inner;
    return s;
  };
  SB.ICONS = {
    schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    wolke: '<path d="M7 18a4 4 0 0 1-.7-7.94A5.5 5.5 0 0 1 17.2 9.6 4.2 4.2 0 0 1 17 18z"/>',
    buch: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z"/><path d="M8 4v13a3 3 0 0 0 3 3"/><path d="M11 8h5M11 12h5"/>',
    waffe: '<path d="M3 11h13l2-2h3v4h-4l-1 3h-3l-.5-2H8l-1 4H4l1-5"/><path d="M3 11v2"/>',
    ziel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    stat: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7 15l4-5 3 3 5-7"/>',
    druck: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    stern: '<path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.8l6-.8z"/>',
    suche: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    schloss: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    haken: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    zurueck: '<path d="M15 5l-7 7 7 7"/>',
    kamera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    profil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sync: '<path d="M20 7a8 8 0 0 0-14-1M4 17a8 8 0 0 0 14 1"/><path d="M5 3v4h4M19 21v-4h-4"/>',
    backup: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 20h16"/>',
    sprache: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    mond: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    teilen: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    install: '<path d="M12 3v11M8 10l4 4 4-4"/><rect x="4" y="16" width="16" height="5" rx="1.5"/>',
    kopie: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    stift: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>',
    muell: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  };
  SB.icon = (name) => SB.svg(SB.ICONS[name] || '');

  // Prüfsumme (SHA-256, Fallback cyrb53)
  SB.hash = async function (str) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return 'sha256:' + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {}
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 'cyrb53:' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  };

  // Datei herunterladen (oder teilen, falls gewünscht)
  SB.download = function (filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
  };
  SB.readFile = (file) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.readAsText(file, 'utf-8');
    });

  // Bildkompression: max. 800x800 px, JPEG 70 %
  SB.compressImage = async function (file, maxPx, quality) {
    maxPx = maxPx || 800;
    quality = quality || 0.7;
    let bmp = null;
    try {
      if (window.createImageBitmap) bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (e) {
      bmp = null;
    }
    if (!bmp) {
      bmp = await new Promise((res, rej) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); res(img); };
        img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bild nicht lesbar')); };
        img.src = url;
      });
    }
    const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    const k = Math.min(1, maxPx / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(bmp, 0, 0, cw, ch);
    if (bmp.close) bmp.close();
    return c.toDataURL('image/jpeg', quality);
  };
})();
