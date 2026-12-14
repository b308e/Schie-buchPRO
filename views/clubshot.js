/* Ansicht Clubshot: Übertragung mit Token (Schießbuch PRO Sync, ab 0.27.1) und – als Alternative – Anmeldung mit Benutzername und Passwort */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  SB.views.clubshot = function (main) {
    const o = SB.state.settings.clubshot;
    const P = SB.clubshot.pro;
    main.append(h('div', { class: 'hinweis clubwerbung' },
      h('b', null, t('Mit Clubshot mehr aus dem Schießbuch machen.')), ' ',
      t('Mit einem bestehenden Clubshot-Abo stehen dir mehr Disziplinen zur Verfügung.'), ' ',
      h('a', { href: 'https://demo.myclubshot.de', target: '_blank', rel: 'noopener noreferrer' }, t('Clubshot ansehen'))));
    if (!o.proUrl) o.proUrl = P.ENDPOINT;

    // ---------- Übertragung mit Token ----------
    const proStatus = h('div', { class: 'status' });
    const drawPro = () => {
      const last = SB.state.meta.clubshotProLast;
      proStatus.textContent = (last ? t('Zuletzt übertragen: {d}', { d: SB.fmtDate(last.slice(0, 10)) + ' ' + last.slice(11, 16) }) : t('Noch nichts übertragen.')) + ' · ' + t('{n} gesperrte Einträge offen', { n: P.pending().length });
    };
    drawPro();
    const proWarn = h('div', { class: 'status', style: { color: 'var(--rot)' } });
    const chkPro = () => { proWarn.textContent = o.proUrl ? SB.sync.urlProblem(o.proUrl) : ''; };
    chkPro();
    // Benutzername-Feld nur für den Passwortmanager (unsichtbar, fester Wert); das Token ist das „Passwort“
    const userHidden = h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'Clubshot', tabindex: '-1', 'aria-hidden': 'true', readonly: true,
      style: { position: 'absolute', opacity: '0', width: '1px', height: '1px', pointerEvents: 'none' } });
    const tokenIn = h('input', { class: 'inp', type: 'password', name: 'password', autocomplete: 'current-password', autocapitalize: 'none', spellcheck: 'false', value: o.token || '', placeholder: t('Token einfügen'), 'aria-label': t('Token'),
      oninput: (ev) => { o.token = ev.target.value.trim(); SB.save(); zeichneTokenHinweis(); } });
    // OBS-002: Ohne Tresor liegt der Token im Klartext des Browser-Speichers – darauf hinweisen statt still zu verschlüsseln
    const tokenHinweis = h('div', { class: 'hinweis', style: { marginTop: '6px' } });
    const zeichneTokenHinweis = () => {
      const anzeigen = !!o.token && !(SB.tresor && SB.tresor.aktiv());
      tokenHinweis.style.display = anzeigen ? '' : 'none';
      if (anzeigen) tokenHinweis.textContent = t('Ohne Tresor liegt der Token nur im Browser-Speicher dieses Geräts. Mit dem Tresor (Menü › Tresor) wird er verschlüsselt gespeichert.');
    };
    zeichneTokenHinweis();
    const tokenForm = h('form', { onsubmit: (ev) => {
      ev.preventDefault();
      o.token = tokenIn.value.trim(); SB.save(); drawPro(); zeichneTokenHinweis();
      ui.toast(o.token ? t('Token gespeichert.') : t('Token entfernt.'));
    } },
    userHidden,
    ui.field(t('Token'), tokenIn, t('Den Token erzeugst du in Clubshot. Das Passwortfeld erlaubt es Google oder deinem Gerät, ihn zu speichern und später wieder einzufügen.')),
    h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'submit' }, t('Token speichern'))));

    const urlIn = ui.text(o.proUrl, (v) => { o.proUrl = v.trim(); SB.save(); chkPro(); }, { type: 'url', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' });
    const erweitert = h('details', { class: 'doku' },
      h('summary', null, t('Erweitert')),
      ui.field(t('Adresse für die Übertragung'), urlIn),
      proWarn,
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => { o.proUrl = P.ENDPOINT; SB.save(); ui.refresh(); } }, t('Auf Standardadresse zurücksetzen'))));

    const proTest = async (ev) => {
      const b = ev.currentTarget;
      if (!P.token()) { ui.toast(t('Bitte zuerst den Token eintragen.'), true); return; }
      b.disabled = true;
      try { await P.ping(); ui.toast(t('Verbindung erfolgreich.')); } catch (e) { ui.toast(e.message, true); }
      b.disabled = false;
    };
    const proSend = async (ev) => {
      const b = ev.currentTarget; b.disabled = true;
      const r = await P.flush();
      if (r.nocfg) ui.toast(t('Bitte zuerst den Token eintragen.'), true);
      else if (r.offline) ui.toast(t('Offline – wird später übertragen.'), true);
      else if (r.error) ui.toast(t('Übertragung fehlgeschlagen: {e}', { e: r.error }), true);
      else ui.toast(r.sent ? t('{n} Einträge übertragen.', { n: r.sent }) : t('Nichts zu übertragen.'));
      b.disabled = false; drawPro();
    };

    // ---------- Alternative: Anmeldung mit Benutzername und Passwort (wie bisher) ----------
    const urlWarn = h('div', { class: 'status', style: { color: 'var(--rot)' } });
    const chkUrl = () => { urlWarn.textContent = o.url ? SB.clubshot.urlProblem(o.url) : ''; };
    chkUrl();
    const pass = h('input', { type: 'password', autocomplete: 'current-password', autocapitalize: 'none' });
    const liste = h('div', { class: 'cs-liste' });
    const status = h('div', { class: 'status' });
    let plans = [], sel = {}, busy = false;

    const drawList = async () => {
      const cats = SB.clubshot.token ? await SB.clubshot.cats().catch(() => []) : [];
      liste.replaceChildren(...plans.map((p) => {
        const e = p.e, w = p.w;
        const kopf = SB.fmtDate(e.datum) + ' · ' + (p.d ? (p.d.nr || '') + ' ' + (p.d.titel || '') : '—') + ' · ' + (w ? w.name : '—');
        const zeile = [
          h('input', { type: 'checkbox', checked: !!sel[e.id], disabled: !p.ok || busy, style: { width: '22px', height: '22px', minHeight: 0 }, onchange: (ev) => { sel[e.id] = ev.target.checked; count(); } }),
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', null, kopf),
            h('div', { class: 'muted', style: { fontSize: '13px' } }, p.ok ? t('{r} Ringe, {s} Schuss → {k}', { r: p.rings, s: p.shots, k: p.cat.name }) : p.msg),
            w && cats.length && p.katFehlt ? ui.select([['', t('Kategorie wählen …')]].concat(cats.map((c) => [c.id, c.name])), '', async (v) => { if (!v) return; o.wMap = o.wMap || {}; o.wMap[w.id] = v; SB.save(); plans[plans.indexOf(p)] = await SB.clubshot.plan(e); sel[e.id] = plans.find((x) => x.e === e).ok; drawList(); count(); }) : null),
        ];
        return h('div', { style: { display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--linie, #ddd)' } }, ...zeile);
      }));
    };
    const count = () => {
      const n = Object.keys(sel).filter((k) => sel[k]).length;
      sendBtn.disabled = busy || !n;
      sendBtn.lastChild.textContent = t('{n} senden', { n });
    };
    const sendBtn = h('button', { class: 'btn', type: 'button', disabled: true, onclick: async () => {
      busy = true; count();
      const memo = {}; let ok = 0, err = null;
      for (const p of plans) {
        if (!sel[p.e.id] || !p.ok) continue;
        try { await SB.clubshot.send(p, memo); ok++; sel[p.e.id] = false; p.ok = false; p.msg = t('Gesendet.'); } catch (ex) { err = ex.message; p.msg = ex.message; break; }
      }
      busy = false; await drawList(); count();
      if (err) ui.toast(t('Übertragung fehlgeschlagen: {e}', { e: err }), true);
      else ui.toast(t('{n} Einträge an Clubshot übertragen.', { n: ok }));
    } }, SB.icon('sync'), t('0 senden'));

    const pruefen = async (ev) => {
      const b = ev.currentTarget;
      if (!SB.clubshot.configured()) { ui.toast(t('Bitte zuerst die Adresse eintragen.'), true); return; }
      if (!o.user || !pass.value) { ui.toast(t('Bitte Benutzername und Passwort eingeben.'), true); return; }
      b.disabled = true; status.textContent = t('Anmeldung …');
      try {
        await SB.clubshot.login(o.user.trim(), pass.value);
        pass.value = '';
        const list = SB.clubshot.candidates(o.alle);
        status.textContent = t('{n} Einträge werden geprüft …', { n: list.length });
        plans = []; sel = {};
        for (const e of list) { const p = await SB.clubshot.plan(e); plans.push(p); sel[e.id] = p.ok; }
        status.textContent = list.length ? t('{n} Einträge gefunden. Häkchen setzen und senden.', { n: list.length }) : t('Nichts zu übertragen.');
        await drawList(); count();
      } catch (ex) { status.textContent = ''; ui.toast(ex.message, true); }
      b.disabled = false;
    };

    const login = h('details', { class: 'doku', open: o.token ? null : '' },
      h('summary', null, t('Alternativ: Anmeldung mit Benutzername und Passwort')),
      h('p', { class: 'muted' }, t('Überträgt Trainingsergebnisse (Ringe und Schusszahl je Eintrag) in dein Clubshot-Konto. Das Schießbuch bleibt maßgeblich: Unterschrift und einzelne Serien bleiben hier. Wettkämpfe und kombinierte Disziplinen werden noch nicht übertragen.')),
      ui.field(t('Adresse deiner Clubshot-Instanz'), ui.text(o.url, (v) => { o.url = v.trim(); SB.clubshot.reset(); SB.save(); chkUrl(); }, { type: 'url', placeholder: 'https://verein.myclubshot.de', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' })),
      urlWarn,
      h('div', { class: 'zwei' },
        ui.field(t('Benutzername'), ui.text(o.user, (v) => { o.user = v; SB.save(); }, { autocomplete: 'username', autocapitalize: 'none' })),
        h('label', { class: 'f' }, h('span', null, t('Passwort')), pass)),
      h('div', { class: 'muted', style: { fontSize: '13px', margin: '-4px 0 6px' } }, t('Benutzername oder E-Mail. Das Passwort wird nicht gespeichert.')),
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '6px 0' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!o.alle, onchange: (e) => { o.alle = e.target.checked; SB.save(); } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Auch noch nicht unterschriebene Einträge anbieten'))),
      status,
      h('div', { class: 'btnzeile voll' }, h('button', { class: 'btn sek', type: 'button', onclick: pruefen }, t('Anmelden und Einträge prüfen')), sendBtn),
      liste,
      h('div', { class: 'hilfe muted', style: { fontSize: '13px' } }, t('Das Passwort wird nur für die Anmeldung gesendet und nicht gespeichert; das Zugangs-Token bleibt im Arbeitsspeicher. Zwei-Faktor-Anmeldung wird nicht unterstützt. Gesendete Einträge werden markiert und nicht doppelt übertragen. Verbindung nur zu deiner eigenen Clubshot-Adresse.')));

    main.append(
      h('h3', { style: { marginTop: 0 } }, t('Übertragung mit Token (Schießbuch PRO Sync)')),
      h('p', { class: 'muted', style: { marginTop: 0 } }, t('Sendet abgeschlossene (unterschriebene) Einträge mit deinem persönlichen Token an Clubshot. Ohne Verbindung wird später nachgeholt.')),
      tokenForm,
      tokenHinweis,
      erweitert,
      proStatus,
      h('div', { class: 'btnzeile voll' },
        h('button', { class: 'btn sek', type: 'button', onclick: proTest }, t('Verbindung testen')),
        h('button', { class: 'btn', type: 'button', onclick: proSend }, SB.icon('sync'), t('Jetzt senden'))),
      h('div', { class: 'hilfe muted', style: { fontSize: '13px' } }, t('Der Token wird in diesem Browser gespeichert, ist aber nicht Teil des Backups – nach dem Einspielen auf einem neuen Gerät trägst du ihn neu ein. Unterschriften und Trefferbilder werden nicht übertragen. Bei Verdacht auf Missbrauch den Token in Clubshot erneuern.')),
      h('div', { style: { height: '14px' } }),
      login);
  };
})();
