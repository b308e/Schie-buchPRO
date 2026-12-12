/* App-Sperre: Muster (3 × 3 Punkte) und auf Wunsch Fingerabdruck/Gesicht über die Geräteprüfung (WebAuthn).
   Sie sperrt nicht das Erfassen, sondern den Bereich mit den persönlichen Daten (Profil, Backup, Nachweise, Vereinssoftware,
   Clubshot, Einstellungen der Sperre) und verdeckt im Waffenschrank die Seriennummern. Nach 2 Minuten ohne Berührung
   oder nach so langer Zeit im Hintergrund sperrt sie wieder. Wie beim Handy: nach fünf falschen Versuchen eine Wartezeit.
   Ehrlich gesagt ist das eine Sperre der Oberfläche, keine Verschlüsselung der gespeicherten Daten. */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t, ui = SB.ui;
  const GESPERRT = new Set(['profil', 'backup', 'sync', 'clubshot', 'nachweise', 'teilen', 'sperre']);
  const MIN_PUNKTE = 4, ITER = 200000;
  const enc = new TextEncoder();

  const cfg = () => {
    const S = SB.state.settings;
    if (!S.sperre || typeof S.sperre !== 'object') S.sperre = {};
    const c = S.sperre;
    if (typeof c.an !== 'boolean') c.an = false;
    if (![1, 2, 5, 10].includes(c.minuten)) c.minuten = 2;
    ['salt', 'hash', 'bio'].forEach((k) => { if (typeof c[k] !== 'string') c[k] = ''; });
    ['iter', 'fehl', 'bis'].forEach((k) => { if (typeof c[k] !== 'number' || !isFinite(c[k])) c[k] = 0; });
    return c;
  };
  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const unb64 = (s) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const url64 = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unurl64 = (s) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const kann = () => !!(window.crypto && crypto.subtle);

  async function ableiten(seq, salt, iter) {
    const base = await crypto.subtle.importKey('raw', enc.encode(seq.join('-')), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 256));
  }

  // ---------- Zustand ----------
  const st = { offen: false, bis: 0 };
  const aktiv = () => cfg().an && !!cfg().hash;
  const offen = () => !aktiv() || (st.offen && Date.now() < st.bis);
  const entsperren = () => { st.offen = true; st.bis = Date.now() + cfg().minuten * 60000; };

  const S = (SB.sperre = {
    GESPERRT,
    aktiv,
    gesperrt: (route) => aktiv() && GESPERRT.has(route) && !offen(),
    verdeckt: () => aktiv() && !offen(),
    maske: (s) => (s && S.verdeckt() ? '••••' : s),
    sperrenJetzt() { st.offen = false; st.bis = 0; if (SB.tresor) SB.tresor.schliessen(); ui.refresh(); },
    // Prüft ein Muster; Ergebnis: 'ok', 'falsch' oder 'warten' (mit Sekunden in S.warte)
    async pruefen(seq) {
      const c = cfg();
      if (Date.now() < c.bis) { S.warte = Math.ceil((c.bis - Date.now()) / 1000); return 'warten'; }
      let ok = false;
      try { ok = (await ableiten(seq, unb64(c.salt), c.iter)) === c.hash; } catch (e) { ok = false; }
      if (ok) { c.fehl = 0; c.bis = 0; SB.persist(); entsperren(); return 'ok'; }
      c.fehl++;
      if (c.fehl % 5 === 0) {
        const sek = Math.min(900, 30 * Math.pow(2, c.fehl / 5 - 1));
        c.bis = Date.now() + sek * 1000; S.warte = sek;
        SB.persist();
        return 'warten';
      }
      SB.persist();
      return 'falsch';
    },
    // Fingerabdruck/Gesicht
    async bioMoeglich() {
      try { return !!(window.isSecureContext && window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
    },
    async bioEinrichten() {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Schießbuch' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'schiessbuch', displayName: 'Schießbuch' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60000,
      } });
      if (!cred) throw new Error('bio');
      cfg().bio = url64(cred.rawId); SB.persist();
    },
    async bioPruefen() {
      const c = cfg();
      if (!c.bio) return false;
      try {
        const a = await navigator.credentials.get({ publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          allowCredentials: [{ type: 'public-key', id: unurl64(c.bio), transports: ['internal'] }],
          userVerification: 'required', timeout: 60000,
        } });
        if (a) { c.fehl = 0; SB.persist(); entsperren(); return true; }
      } catch (e) { /* abgebrochen oder nicht erkannt */ }
      return false;
    },
    // Neues Muster festlegen (zweimal zeichnen); done(true) bei Erfolg
    musterNeu(box, done) {
      let erst = null;
      const text = h('div', { class: 'sperre-text' });
      const zeige = (msg, fehler) => { text.textContent = msg; text.className = 'sperre-text' + (fehler ? ' fehl' : ''); };
      const p = S.pad({ min: MIN_PUNKTE, onFertig: async (seq) => {
        if (seq.length < MIN_PUNKTE) { p.fehler(); zeige(t('Verbinde mindestens {n} Punkte.', { n: MIN_PUNKTE }), true); return; }
        if (!erst) { erst = seq; zeige(t('Zeichne das Muster zur Bestätigung noch einmal.')); return; }
        if (erst.join('-') !== seq.join('-')) { erst = null; p.fehler(); zeige(t('Die Muster waren nicht gleich. Bitte von vorn beginnen.'), true); return; }
        const c = cfg();
        const salt = crypto.getRandomValues(new Uint8Array(16));
        c.salt = b64(salt); c.iter = ITER; c.hash = await ableiten(seq, salt, ITER); c.an = true; c.fehl = 0; c.bis = 0;
        SB.persist(); entsperren(); done(true);
      } });
      zeige(t('Zeichne ein Muster. Verbinde mindestens {n} Punkte.', { n: MIN_PUNKTE }));
      box.replaceChildren(text, p.el);
    },
    // Muster-Feld: 3 × 3 Punkte, mit Finger oder Maus ziehen
    pad(o) {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 300 300'); svg.setAttribute('class', 'muster'); svg.setAttribute('role', 'application');
      svg.setAttribute('aria-label', t('Mustereingabe'));
      const lin = document.createElementNS(NS, 'polyline'); lin.setAttribute('class', 'm-lin'); lin.setAttribute('fill', 'none');
      svg.appendChild(lin);
      const pt = (i) => ({ x: 50 + 100 * (i % 3), y: 50 + 100 * Math.floor(i / 3) });
      const punkte = [];
      for (let i = 0; i < 9; i++) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', pt(i).x); c.setAttribute('cy', pt(i).y); c.setAttribute('r', 13); c.setAttribute('class', 'm-pkt'); svg.appendChild(c); punkte.push(c); }
      let seq = [], zieht = false, hand = null, tm = null;
      const zeichne = () => {
        const pts = seq.map(pt); if (zieht && hand && seq.length) pts.push(hand);
        lin.setAttribute('points', pts.map((q) => q.x + ',' + q.y).join(' '));
        punkte.forEach((c, i) => c.setAttribute('class', 'm-pkt' + (seq.includes(i) ? ' an' : '')));
      };
      const lokal = (ev) => { const r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left) * 300 / r.width, y: (ev.clientY - r.top) * 300 / r.height }; };
      const treffer = (q) => { for (let i = 0; i < 9; i++) { const p = pt(i); if (Math.hypot(p.x - q.x, p.y - q.y) < 36) return i; } return -1; };
      const add = (i) => {
        if (i < 0 || seq.includes(i)) return;
        if (seq.length) { // wie beim Handy: ein Punkt in der Mitte der Strecke wird mitgenommen
          const a = seq[seq.length - 1], ax = a % 3, ay = Math.floor(a / 3), bx = i % 3, by = Math.floor(i / 3);
          if ((ax + bx) % 2 === 0 && (ay + by) % 2 === 0) { const m = ((ay + by) / 2) * 3 + (ax + bx) / 2; if (m !== a && m !== i && !seq.includes(m)) seq.push(m); }
        }
        seq.push(i);
      };
      const leer = () => { seq = []; svg.classList.remove('fehl'); zeichne(); };
      svg.addEventListener('pointerdown', (ev) => { ev.preventDefault(); clearTimeout(tm); leer(); zieht = true; try { svg.setPointerCapture(ev.pointerId); } catch (e) {} hand = lokal(ev); add(treffer(hand)); zeichne(); });
      svg.addEventListener('pointermove', (ev) => { if (!zieht) return; hand = lokal(ev); add(treffer(hand)); zeichne(); });
      const ende = () => { if (!zieht) return; zieht = false; zeichne(); const s = seq.slice(); if (s.length) o.onFertig(s); tm = setTimeout(leer, 900); };
      svg.addEventListener('pointerup', ende); svg.addEventListener('pointercancel', ende);
      zeichne();
      return { el: svg, fehler() { svg.classList.add('fehl'); }, leer };
    },
    // Sperrbild im Hauptbereich
    zeige(main, onOk) {
      const c = cfg();
      const weiter = () => { if (onOk) onOk(); else ui.refresh(); };
      const text = h('div', { class: 'sperre-text', role: 'status' }, t('Zeichne dein Muster, um diesen Bereich zu öffnen.'));
      let timer = null;
      const wartezeit = () => {
        clearInterval(timer);
        const rest = () => Math.ceil((c.bis - Date.now()) / 1000);
        const tick = () => {
          if (rest() <= 0) { clearInterval(timer); text.textContent = t('Zeichne dein Muster, um diesen Bereich zu öffnen.'); text.className = 'sperre-text'; return; }
          text.textContent = t('Zu viele Versuche. Bitte warte {s} Sekunden.', { s: rest() }); text.className = 'sperre-text fehl';
        };
        tick(); timer = setInterval(() => { if (!document.body.contains(text)) { clearInterval(timer); return; } tick(); }, 1000);
      };
      const p = S.pad({ min: MIN_PUNKTE, onFertig: async (seq) => {
        const r = await S.pruefen(seq);
        if (r === 'ok') { clearInterval(timer); weiter(); return; }
        p.fehler();
        if (r === 'warten') wartezeit(); else { text.textContent = t('Falsches Muster.'); text.className = 'sperre-text fehl'; }
      } });
      const bio = c.bio ? h('button', { class: 'btn sek', type: 'button', onclick: async () => { if (await S.bioPruefen()) weiter(); else { text.textContent = t('Nicht erkannt. Zeichne dein Muster.'); text.className = 'sperre-text fehl'; } } }, SB.icon('schloss'), t('Fingerabdruck oder Gesicht')) : null;
      main.append(h('div', { class: 'sperre' },
        h('div', { class: 'sperre-kopf' }, SB.icon('schloss'), h('h2', null, t('Gesperrt'))),
        text, p.el, bio,
        h('button', { class: 'link', type: 'button', onclick: S.vergessen }, t('Muster vergessen?'))));
      if (Date.now() < c.bis) wartezeit();
    },
    // Entsperren in einem Fenster (z. B. für die Seriennummer im Waffenschrank); liefert true oder false
    fragen() {
      return new Promise((resolve) => {
        if (!aktiv() || offen()) { resolve(true); return; }
        const main = h('div');
        let fertig = false;
        const sh = ui.sheet({ title: t('Entsperren'), klein: true, body: main, onClose: () => { if (!fertig) resolve(false); } });
        S.zeige(main, () => { fertig = true; sh.close(true); resolve(true); });
      });
    },
    // Wenn das Muster vergessen wurde: alles löschen und das Backup einspielen
    async vergessen() {
      const ja = await ui.confirm(t('Wenn du das Muster vergessen hast, kannst du die App nur zurücksetzen. Dabei werden ALLE Daten auf diesem Gerät gelöscht. Spiele danach dein Backup ein. Jetzt alle Daten löschen?'), { danger: true, ok: t('Alles löschen') });
      if (!ja) return;
      if (SB.tresor) SB.tresor.neuLaden();
      SB.state = SB.defaults();
      try { await SB.docs.del('sachkunde'); } catch (e) {}
      st.offen = false; st.bis = 0;
      SB.persist(); ui.toast(t('Alle Daten gelöscht.')); ui.refresh();
    },
  });

  // ---------- Ablauf: Berührungen verlängern die Zeit, Ablauf und Hintergrund sperren ----------
  const verlaengern = () => { if (st.offen && Date.now() < st.bis) st.bis = Date.now() + cfg().minuten * 60000; };
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) => document.addEventListener(e, verlaengern, { passive: true, capture: true }));
  const pruefeAblauf = () => {
    if (!aktiv() || !st.offen || Date.now() < st.bis) return;
    st.offen = false;
    if (SB.tresor) SB.tresor.schliessen();
    const r = ui.current();
    if (GESPERRT.has(r) || r === 'waffen') ui.refresh();
  };
  setInterval(pruefeAblauf, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefeAblauf(); });

  // ---------- Einstellungsseite ----------
  SB.views.sperre = function (main) {
    const c = cfg();
    const inhalt = h('div');
    const neu = () => { main.replaceChildren(); SB.views.sperre(main); };
    main.append(
      h('p', null, t('Die Sperre schützt Adresse, WBK-Nummern, Backup, Nachweise und die Zugänge zur Vereinssoftware. Das Erfassen von Einträgen bleibt frei. Im Waffenschrank sind die Seriennummern verdeckt, bis du entsperrst.')),
      inhalt);
    if (!kann()) { inhalt.append(h('div', { class: 'hinweis warn' }, t('Dieser Browser bietet die nötige Verschlüsselungsfunktion nicht, die Sperre ist nicht verfügbar.'))); return; }
    if (!aktiv()) {
      const box = h('div');
      inhalt.append(h('h3', null, t('Sperre einrichten')), box);
      S.musterNeu(box, () => { ui.toast(t('Die App-Sperre ist eingeschaltet.')); ui.refresh(); });
      return;
    }
    const bioBox = h('div');
    const zeichneBio = async () => {
      const moeglich = await S.bioMoeglich();
      if (!moeglich) { bioBox.replaceChildren(h('div', { class: 'hilfe' }, t('Fingerabdruck oder Gesicht ist auf diesem Gerät oder in dieser Auslieferung nicht verfügbar.'))); return; }
      bioBox.replaceChildren(h('div', { class: 'f' }, h('span', null, t('Fingerabdruck oder Gesicht')),
        ui.seg([[false, t('Aus')], [true, t('Ein')]], !!c.bio, async (v) => {
          if (!v) { c.bio = ''; SB.persist(); return; }
          try { await S.bioEinrichten(); ui.toast(t('Fingerabdruck oder Gesicht ist eingerichtet.')); } catch (e) { c.bio = ''; SB.persist(); ui.toast(t('Das hat nicht geklappt.'), true); zeichneBio(); }
        }),
        h('div', { class: 'hilfe' }, t('Das Muster bleibt immer als zweiter Weg erhalten, wie beim Handy.'))));
    };
    const aendern = h('div');
    inhalt.append(
      h('div', { class: 'hinweis' }, SB.icon('schloss'), ' ', t('Die App-Sperre ist eingeschaltet.')),
      ui.field(t('Automatisch sperren nach'), ui.select([[1, t('1 Minute')], [2, t('2 Minuten')], [5, t('5 Minuten')], [10, t('10 Minuten')]], c.minuten, (v) => { c.minuten = parseInt(v, 10); SB.persist(); verlaengern(); }),
        t('Gemeint ist die Zeit ohne Berührung der App oder im Hintergrund.')),
      bioBox,
      h('div', { class: 'btnzeile' },
        h('button', { class: 'btn', type: 'button', onclick: () => S.sperrenJetzt() }, SB.icon('schloss'), t('Jetzt sperren')),
        h('button', { class: 'btn sek', type: 'button', onclick: () => { S.musterNeu(aendern, () => { ui.toast(t('Das Muster wurde geändert.')); ui.refresh(); }); } }, t('Muster ändern'))),
      aendern,
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn gefahr', type: 'button', onclick: async () => {
        if (!(await ui.confirm(t('Die App-Sperre ausschalten?'), { danger: true, ok: t('Ausschalten') }))) return;
        c.an = false; c.hash = ''; c.salt = ''; c.bio = ''; c.fehl = 0; c.bis = 0; SB.persist(); ui.toast(t('Die App-Sperre ist ausgeschaltet.')); ui.refresh();
      } }, t('Sperre ausschalten'))),
      h('p', { class: 'hilfe' }, t('Die Sperre schützt vor neugierigen Blicken, wenn jemand dein entsperrtes Handy in die Hand nimmt. Sie verschlüsselt die gespeicherten Daten nicht. Wer das Muster vergisst, kann die App nur zurücksetzen und danach ein Backup einspielen. Das Muster steht nicht im Backup.')));
    zeichneBio();
  };
})();
