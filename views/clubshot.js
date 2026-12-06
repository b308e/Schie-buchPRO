/* Ansicht Clubshot: Einträge prüfen, zuordnen und an die Clubshot-API übertragen */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  SB.views.clubshot = function (main) {
    const o = SB.state.settings.clubshot;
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

    main.append(
      h('p', { class: 'muted' }, t('Überträgt Trainingsergebnisse (Ringe und Schusszahl je Eintrag) in dein Clubshot-Konto. Das Schießbuch bleibt maßgeblich: Unterschrift und einzelne Serien bleiben hier. Wettkämpfe und kombinierte Disziplinen werden noch nicht übertragen.')),
      ui.field(t('Adresse deiner Clubshot-Instanz'), ui.text(o.url, (v) => { o.url = v.trim(); SB.clubshot.reset(); SB.save(); chkUrl(); }, { type: 'url', placeholder: 'https://verein.myclubshot.de', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' })),
      urlWarn,
      h('div', { class: 'zwei' },
        ui.field(t('Benutzername oder E-Mail'), ui.text(o.user, (v) => { o.user = v; SB.save(); }, { autocomplete: 'username', autocapitalize: 'none' })),
        h('label', { class: 'f' }, h('span', null, t('Passwort (wird nicht gespeichert)')), pass)),
      h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '6px 0' } },
        h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!o.alle, onchange: (e) => { o.alle = e.target.checked; SB.save(); } }),
        h('span', { style: { margin: 0, color: 'var(--ink)' } }, t('Auch noch nicht unterschriebene Einträge anbieten'))),
      status,
      h('div', { class: 'btnzeile voll' }, h('button', { class: 'btn sek', type: 'button', onclick: pruefen }, t('Anmelden und Einträge prüfen')), sendBtn),
      liste,
      h('div', { class: 'hilfe muted', style: { fontSize: '13px' } }, t('Das Passwort wird nur für die Anmeldung gesendet und nicht gespeichert; das Zugangs-Token bleibt im Arbeitsspeicher. Zwei-Faktor-Anmeldung wird nicht unterstützt. Gesendete Einträge werden markiert und nicht doppelt übertragen. Verbindung nur zu deiner eigenen Clubshot-Adresse.')));
  };
})();
