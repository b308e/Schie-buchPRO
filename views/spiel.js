/* Versteckte Mini-Spiele (ohne Hinweis in der App): Dreimal auf das Symbol oben links tippen. Rekorde in state.meta.spiel */
(function () {
  'use strict';
  const SB = window.SB, h = SB.h, t = SB.t;
  const GEWICHT = [['scheibenjagd', 50], ['stahl', 30], ['abzug', 20]];
  const fmt = (v, d) => (+v).toFixed(d).replace('.', ',');

  function pick() {
    let r = Math.random() * GEWICHT.reduce((s, g) => s + g[1], 0);
    for (const g of GEWICHT) { if ((r -= g[1]) < 0) return g[0]; }
    return GEWICHT[0][0];
  }
  const rekord = (name) => { const m = SB.state.meta && SB.state.meta.spiel; return m && m[name] ? m[name].v : null; };
  function setRekord(name, v, besser) {
    const meta = SB.state.meta;
    const m = meta.spiel || (meta.spiel = {});
    if (!m[name] || besser(v, m[name].v)) { m[name] = { v: v, d: SB.isoDate(new Date()) }; SB.persist(); }
  }

  // ---------- Löcher im Papier ----------
  function jag(r) {
    const a = [], n = 11 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) { const w = (i / n) * 6.2832, q = i % 2 ? r * (0.55 + Math.random() * 0.35) : r * (1 + Math.random() * 0.9); a.push([Math.cos(w) * q, Math.sin(w) * q]); }
    return a;
  }
  function loch(x, s) {
    x.save(); x.translate(s.x, s.y);
    x.beginPath(); s.o.forEach((p, i) => (i ? x.lineTo(p[0] * 1.6, p[1] * 1.6) : x.moveTo(p[0] * 1.6, p[1] * 1.6))); x.closePath(); x.fillStyle = '#f4f1e8cc'; x.fill();
    x.beginPath(); s.o.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = '#050505'; x.fill();
    x.restore();
  }
  function ringe(x, cx, cy, r) {
    for (let i = 10; i >= 1; i--) {
      x.beginPath(); x.arc(cx, cy, (r * i) / 10, 0, 7);
      x.fillStyle = i >= 7 ? '#111' : '#f4f1e8'; x.fill(); x.strokeStyle = i >= 7 ? '#f4f1e8' : '#111'; x.lineWidth = 1; x.stroke();
    }
  }
  const zehntel = (d, r) => Math.max(0, Math.floor((10.9 - d / (r / 10)) * 10) / 10);

  // ---------- Scheibenjagd ----------
  function scheibenjagd(k) {
    const x = k.x; let n = 0, sum = 0, tg = null, last = null, state = 'ende';
    const RAD = () => Math.min(k.W(), k.H()) * 0.17;
    const neu = () => { const r = RAD(); tg = { x: r + Math.random() * (k.W() - 2 * r), y: r + Math.random() * (k.H() - 2 * r), t: performance.now(), life: 1500 - n * 70 }; };
    const naechste = () => { last = null; if (n >= 10) ende(); else { state = 'spiel'; neu(); } };
    function ende() {
      state = 'ende'; setRekord('scheibenjagd', sum, (a, b) => a > b);
      k.msg(fmt(sum, 1) + ' ' + t('Ringe'), t('10 Schuss, höchstens 109,0'), t('Nochmal'));
    }
    return {
      name: 'scheibenjagd', fmtRek: (v) => fmt(v, 1),
      intro: () => k.msg(t('Scheibenjagd'), t('Tippe die Scheibe möglichst genau in der Mitte, bevor sie verschwindet.'), t('Start')),
      start() { n = 0; sum = 0; last = null; state = 'spiel'; k.hide(); neu(); },
      down(px, py) {
        if (state !== 'spiel') return;
        const v = zehntel(Math.hypot(px - tg.x, py - tg.y), RAD());
        sum += v; n++; last = { tg: tg, o: jag(5), x: px, y: py, t: performance.now() }; state = 'pause';
      },
      draw(now) {
        x.clearRect(0, 0, k.W(), k.H());
        if (state === 'pause' && last) { ringe(x, last.tg.x, last.tg.y, RAD()); loch(x, last); if (now - last.t > 450) naechste(); }
        else if (state === 'spiel') {
          const age = now - tg.t;
          if (age > tg.life) { n++; naechste(); }
          else { ringe(x, tg.x, tg.y, RAD()); x.fillStyle = '#c9a24a'; x.fillRect(0, k.H() - 6, k.W() * (1 - age / tg.life), 6); }
        }
        k.l.textContent = t('Schuss') + ' ' + Math.min(n + 1, 10) + '/10';
        k.r.textContent = fmt(sum, 1);
      },
    };
  }

  // ---------- Abzug ----------
  function abzug(k) {
    const x = k.x; let n = 0, sum = 0, hold = false, air = 1, tt = 0, shots = [], last = null, state = 'ende';
    const RAD = () => Math.min(k.W(), k.H()) * 0.42;
    function pos() {
      const amp = RAD() * (hold && air > 0 ? 0.12 : 0.55) * (air <= 0 ? 1.4 : 1);
      return { x: k.W() / 2 + Math.sin(tt * 1.3) * amp + Math.sin(tt * 2.9) * amp * 0.4, y: k.H() / 2 + Math.cos(tt * 1.7) * amp * 0.8 + Math.sin(tt * 3.3) * amp * 0.35 };
    }
    function ende() {
      state = 'ende'; setRekord('abzug', sum, (a, b) => a > b);
      k.msg(fmt(sum, 1) + ' ' + t('Ringe'), t('10 Schuss, höchstens 109,0'), t('Nochmal'));
    }
    return {
      name: 'abzug', fmtRek: (v) => fmt(v, 1),
      intro: () => k.msg(t('Abzug'), t('Finger halten = Atem anhalten, das Bild wird ruhig (der Atem reicht nur kurz). Loslassen = Schuss.'), t('Start')),
      start() { n = 0; sum = 0; shots = []; last = null; air = 1; hold = false; state = 'spiel'; k.hide(); },
      down() { if (state === 'spiel') hold = true; },
      up() {
        if (state !== 'spiel' || !hold) return;
        hold = false;
        const p = pos(), v = zehntel(Math.hypot(p.x - k.W() / 2, p.y - k.H() / 2), RAD());
        sum += v; shots.push({ x: p.x, y: p.y, o: jag(4.5) }); last = v; n++;
        if (n >= 10) ende();
      },
      draw(now, dt) {
        tt += dt;
        if (hold && air > 0) air = Math.max(0, air - dt / 4); else if (!hold) air = Math.min(1, air + dt / 2.5);
        const W = k.W(), H = k.H();
        x.clearRect(0, 0, W, H); ringe(x, W / 2, H / 2, RAD()); shots.forEach((s) => loch(x, s));
        if (state === 'spiel') { const p = pos(); x.strokeStyle = '#e0533d'; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x - 26, p.y); x.lineTo(p.x + 26, p.y); x.moveTo(p.x, p.y - 26); x.lineTo(p.x, p.y + 26); x.stroke(); x.beginPath(); x.arc(p.x, p.y, 10, 0, 7); x.stroke(); }
        x.fillStyle = '#2a313c'; x.fillRect(10, H - 14, W - 20, 6); x.fillStyle = air > 0.25 ? '#c9a24a' : '#e0533d'; x.fillRect(10, H - 14, (W - 20) * air, 6);
        if (last !== null) { x.fillStyle = '#f4f1e8'; x.font = '700 22px system-ui'; x.textAlign = 'left'; x.fillText(fmt(last, 1), 14, H - 26); }
        k.l.textContent = t('Schuss') + ' ' + Math.min(n + 1, 10) + '/10';
        k.r.textContent = fmt(sum, 1);
      },
    };
  }

  // ---------- Stahlplatten ----------
  function stahl(k) {
    const x = k.x; let pl = [], hit = [], str = 0, times = [], pen = 0, t0 = 0, state = 'ende', goAt = 0;
    function chip(r) {
      const a = [], n = 14 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) { const w = (i / n) * 6.2832, q = r * (i % 2 ? 0.28 + Math.random() * 0.25 : 0.5 + Math.random() * 0.45); a.push([Math.cos(w) * q, Math.sin(w) * q]); }
      return a;
    }
    function layout() {
      const W = k.W(), H = k.H(), r = Math.min(W, H) * 0.09, s = [];
      for (let i = 0; i < 5; i++) {
        let p, c = 0;
        do { p = { x: r * 1.4 + Math.random() * (W - r * 2.8), y: r * 1.4 + Math.random() * (H - r * 2.8), r: r }; c++; } while (s.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < r * 2.6) && c < 200);
        p.stop = false; p.ch = null; s.push(p);
      }
      s[Math.floor(Math.random() * 5)].stop = true;
      return s;
    }
    function durchgang() { pl = layout(); hit = pl.map(() => false); pen = 0; state = 'warte'; goAt = performance.now() + 1000 + Math.random() * 2000; }
    function ende() {
      state = 'ende';
      const tot = times.reduce((a, b) => a + b, 0);
      setRekord('stahl', tot, (a, b) => a < b);
      k.msg(fmt(tot, 2) + ' s', times.map((v) => fmt(v, 2)).join(' · '), t('Nochmal'));
    }
    return {
      name: 'stahl', fmtRek: (v) => fmt(v, 2) + ' s',
      intro: () => k.msg(t('Stahlplatten'), t('Fünf Platten so schnell wie möglich antippen, die rote (S) zuletzt. Fehler und zu frühes Stoppen: +3 s. Drei Durchgänge, die kürzeste Zeit zählt.'), t('Start')),
      start() { str = 0; times = []; k.hide(); durchgang(); },
      down(px, py) {
        if (state === 'warte') { goAt = performance.now() + 1500 + Math.random() * 1500; return; }
        if (state !== 'los') return;
        const i = pl.findIndex((p) => Math.hypot(p.x - px, p.y - py) < p.r);
        if (i < 0 || hit[i]) { pen += 3; return; }
        if (pl[i].stop && hit.filter(Boolean).length < 4) { pen += 3; return; }
        hit[i] = true;
        pl[i].ch = { x: px - pl[i].x, y: py - pl[i].y, o: chip(pl[i].r), f: Array.from({ length: 7 }, () => { const w = Math.random() * 6.28, d = pl[i].r * (0.4 + Math.random() * 0.5); return [Math.cos(w) * d, Math.sin(w) * d, 1.5 + Math.random() * 2.5]; }) };
        if (hit.every(Boolean)) { times.push((performance.now() - t0) / 1000 + pen); str++; if (str >= 3) ende(); else durchgang(); }
      },
      draw(now) {
        const W = k.W(), H = k.H();
        if (state === 'warte' && now >= goAt) { state = 'los'; t0 = now; }
        x.clearRect(0, 0, W, H);
        if (state === 'warte' || state === 'los') {
          pl.forEach((p) => {
            x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fillStyle = '#f2c200'; x.fill(); x.strokeStyle = p.stop ? '#e0533d' : '#8a6d00'; x.lineWidth = p.stop ? 5 : 2; x.stroke();
            if (p.stop) { x.fillStyle = '#111'; x.font = '700 ' + p.r + 'px system-ui'; x.textAlign = 'center'; x.fillText('S', p.x, p.y + p.r * 0.35); }
            if (p.ch) {
              const c = p.ch; x.save(); x.translate(p.x + c.x, p.y + c.y);
              x.beginPath(); c.o.forEach((q, j) => (j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fillStyle = '#7d858e'; x.fill(); x.strokeStyle = '#3a4048'; x.lineWidth = 1.5; x.stroke();
              x.beginPath(); x.arc(0, 0, p.r * 0.1, 0, 7); x.fillStyle = '#2b3036'; x.fill();
              x.fillStyle = '#d9a800'; c.f.forEach((q) => { x.beginPath(); x.arc(q[0], q[1], q[2], 0, 7); x.fill(); });
              x.restore();
            }
          });
        }
        x.textAlign = 'center'; x.fillStyle = '#f4f1e8'; x.font = '700 28px system-ui';
        if (state === 'warte') x.fillText(t('Achtung …'), W / 2, H - 24);
        k.l.textContent = t('Durchgang') + ' ' + Math.min(str + 1, 3) + '/3' + (pen ? ' · +' + pen + ' s' : '');
        k.r.textContent = (state === 'los' ? fmt((now - t0) / 1000 + pen, 2) : '0,00') + ' s';
      },
    };
  }

  const SPIELE = { scheibenjagd: scheibenjagd, abzug: abzug, stahl: stahl };

  function open(name) {
    if (document.querySelector('.spiel-ov')) return;
    name = SPIELE[name] ? name : pick();
    const l = h('span'), r = h('span'), rec = h('small', { class: 'spiel-rec' });
    const schliessen = h('button', { type: 'button', class: 'spiel-x', 'aria-label': t('Schließen') }, '×');
    const c = h('canvas');
    const mt = h('b'), mx = h('div'), mb = h('button', { type: 'button' }), mc = h('button', { type: 'button', class: 'sek' }, t('Schließen'));
    const msg = h('div', { class: 'spiel-msg' }, mt, mx, mb, mc);
    const ov = h('div', { class: 'spiel-ov' }, h('div', { class: 'spiel-top' }, l, h('span', null, r, rec, schliessen)), c, msg);
    document.body.append(ov);
    const x = c.getContext('2d');
    let W = 0, H = 0, alive = true, g;
    const fit = () => { const d = window.devicePixelRatio || 1, b = c.getBoundingClientRect(); W = b.width; H = b.height; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
    const k = {
      x: x, l: l, r: r, W: () => W, H: () => H,
      msg(titel, text, knopf) { mt.textContent = titel; mx.textContent = text; mb.textContent = knopf; msg.style.display = 'flex'; rek(); },
      hide() { msg.style.display = 'none'; },
    };
    const rek = () => { const v = rekord(name); rec.textContent = v == null ? '' : ' · ' + t('Rekord') + ' ' + g.fmtRek(v); };
    fit(); g = SPIELE[name](k);
    const ende = () => { alive = false; window.removeEventListener('resize', fit); window.removeEventListener('pointerup', hoch); window.removeEventListener('pointercancel', hoch); document.removeEventListener('keydown', taste); ov.remove(); if (SB.ui && SB.ui.current && SB.ui.current() === 'stat') SB.ui.refresh(); };
    const hoch = () => { if (g.up) g.up(); };
    const taste = (ev) => { if (ev.key === 'Escape') ende(); };
    c.addEventListener('pointerdown', (ev) => { ev.preventDefault(); const b = c.getBoundingClientRect(); g.down(ev.clientX - b.left, ev.clientY - b.top); });
    window.addEventListener('pointerup', hoch); window.addEventListener('pointercancel', hoch); window.addEventListener('resize', fit); document.addEventListener('keydown', taste);
    mb.onclick = () => g.start(); mc.onclick = ende; schliessen.onclick = ende;
    g.intro();
    (function loop() { if (!alive) return; g.draw(performance.now(), 1 / 60); rek(); window.requestAnimationFrame(loop); })();
  }

  // Rekorde für die Statistik: nur Spiele, die schon gespielt wurden; sehr kleine Zeile
  const NAMEN = { scheibenjagd: 'Scheibenjagd', abzug: 'Abzug', stahl: 'Stahlplatten' };
  const FMT = { scheibenjagd: (v) => fmt(v, 1), abzug: (v) => fmt(v, 1), stahl: (v) => fmt(v, 2) + ' s' };
  function rekordZeile() {
    const teile = Object.keys(NAMEN).filter((n) => rekord(n) != null).map((n) => t(NAMEN[n]) + ' ' + FMT[n](rekord(n)));
    return teile.length ? h('div', { class: 'spiel-hi' }, teile.join(' · ')) : null;
  }

  SB.spiel = { open: open, rekordZeile: rekordZeile };
})();
