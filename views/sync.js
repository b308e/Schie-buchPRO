/* Ansicht Vereinssoftware (Sync) */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  // ---------- Sync ----------
  SB.views.sync = function (main) {
    const o = SB.state.settings.sync;
    const status = h('div', { class: 'status' });
    const pendingN = () => SB.sync.pending().length;
    const draw = () => {
      status.textContent = (SB.state.meta.lastSync ? t('Zuletzt übertragen: {d}', { d: SB.fmtDate(SB.state.meta.lastSync.slice(0, 10)) + ' ' + SB.state.meta.lastSync.slice(11, 16) }) : t('Noch nichts übertragen.')) + ' · ' + t('{n} gesperrte Einträge offen', { n: pendingN() });
    };
    draw();
    const urlWarn = h('div', { class: 'status', style: { color: 'var(--rot)' } });
    const chkUrl = () => { urlWarn.textContent = o.url ? SB.sync.urlProblem(o.url) : ''; };
    chkUrl();
    const sw = (label, key) => h('label', { class: 'f', style: { display: 'flex', gap: '10px', alignItems: 'center', margin: '6px 0' } },
      h('input', { type: 'checkbox', style: { width: '22px', height: '22px', minHeight: 0 }, checked: !!o[key], onchange: (e) => { o[key] = e.target.checked; SB.save(); } }),
      h('span', { style: { margin: 0, color: 'var(--ink)' } }, label));

    main.append(
      h('p', { class: 'muted' }, t('Überträgt abgeschlossene (unterschriebene) Einträge im Format „schiessbuch-sync“ an eine Adresse deiner Vereinssoftware (REST-API oder Webhook). Ohne Verbindung wird später nachgeholt.')),
      ui.field(t('Adresse (URL)'), ui.text(o.url, (v) => { o.url = v.trim(); SB.save(); chkUrl(); }, { type: 'url', placeholder: 'https://verein.example/api/schiessbuch', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false' })),
      urlWarn,
      h('div', { class: 'f' }, h('span', null, t('Methode')), ui.seg([['POST', 'POST'], ['PUT', 'PUT']], o.method, (v) => { o.method = v; SB.save(); })),
      h('div', { class: 'zwei' },
        ui.field(t('Header-Name'), ui.text(o.authHeader, (v) => { o.authHeader = v.trim(); SB.save(); }, { placeholder: 'Authorization', autocapitalize: 'none' })),
        ui.field(t('Token / Schlüssel'), ui.text(o.token, (v) => { o.token = v; SB.save(); }, { type: 'password', autocomplete: 'off', autocapitalize: 'none' }))),
      h('div', { class: 'hilfe muted', style: { fontSize: '13px' } }, t('Bei „Authorization“ wird „Bearer “ automatisch vorangestellt. Das Token wird nicht in Backups gespeichert.')),
      sw(t('Nach dem Unterschreiben automatisch senden'), 'auto'),
      sw(t('Unterschriften mitsenden'), 'signaturen'),
      sw(t('Trefferbilder mitsenden (große Datenmenge)'), 'fotos'),
      h('div', { class: 'f' }, h('span', null, t('Geräte-ID')), h('div', { class: 'status num', style: { wordBreak: 'break-all' } }, o.deviceId)),
      status,
      h('div', { class: 'btnzeile voll' },
        h('button', { class: 'btn sek', type: 'button', onclick: async (ev) => {
          const b = ev.currentTarget; b.disabled = true;
          try { await SB.sync.ping(); ui.toast(t('Verbindung erfolgreich.')); } catch (e) { ui.toast(e.message, true); }
          b.disabled = false;
        } }, t('Verbindung testen')),
        h('button', { class: 'btn', type: 'button', onclick: async (ev) => {
          const b = ev.currentTarget; b.disabled = true;
          const r = await SB.sync.flush();
          if (r.nocfg) ui.toast(t('Bitte zuerst eine Adresse eintragen.'), true);
          else if (r.offline) ui.toast(t('Offline – wird später übertragen.'), true);
          else if (r.error) ui.toast(t('Übertragung fehlgeschlagen: {e}', { e: r.error }), true);
          else ui.toast(r.sent ? t('{n} Einträge übertragen.', { n: r.sent }) : t('Nichts zu übertragen.'));
          b.disabled = false; draw();
        } }, SB.icon('sync'), t('Jetzt senden'))),
      h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek', type: 'button', onclick: () => {
        const list = SB.state.eintraege.filter((e) => e.locked);
        if (!list.length) { ui.toast(t('Noch keine gesperrten Einträge.'), true); return; }
        SB.download('schiessbuch-sync_' + SB.today() + '.json', JSON.stringify(SB.sync.envelope(list, 'export'), null, 1), 'application/json');
      } }, t('Sync-Datei exportieren (ohne Verbindung)'))),
      h('details', { class: 'doku' }, h('summary', null, t('Format & Hinweise für die Vereinssoftware')),
        h('p', { class: 'muted', style: { fontSize: '14px' } }, t('Jeder Aufruf enthält einen JSON-Umschlag mit Schütze, Verein und einer Liste von Einträgen. Die Gegenstelle sollte mit HTTP 2xx antworten und Einträge anhand der „id“ idempotent verarbeiten; „pruefsumme“ ändert sich bei jeder neuen Fassung. Der Browser benötigt eine CORS-Freigabe (Access-Control-Allow-Origin, -Headers und OPTIONS-Antwort) der Gegenstelle.')),
        h('pre', { class: 'code' }, SB.sync.sample())));
  };
})();
