/* Cloud-Backup-Bereich (Google Drive / OneDrive) in der Backup-Ansicht */
(function () {
  'use strict';
  const SB = window.SB, ui = SB.ui, h = SB.h, t = SB.t;
  const K = SB.cloud;
  const kb = (n) => (n >= 1048576 ? SB.fmtNum(n / 1048576, 2) + ' MB' : SB.fmtNum(Math.max(1, Math.round(n / 1024)), 0) + ' KB');
  const code = (s) => h('code', { style: { display: 'block', padding: '8px 10px', background: 'var(--card2, rgba(127,127,127,.12))', borderRadius: '8px', wordBreak: 'break-all', fontSize: '13px', userSelect: 'all' } }, s);

  function steps(pid) {
    if (pid === 'google') {
      return h('ol', { style: { paddingLeft: '20px', margin: '6px 0', fontSize: '14px', lineHeight: 1.5 } },
        h('li', null, t('Auf console.cloud.google.com ein Projekt anlegen und die „Google Drive API“ aktivieren.')),
        h('li', null, t('Den OAuth-Zustimmungsbildschirm einrichten (Nutzertyp „Extern“). Im Testmodus dein Google-Konto als Testnutzer eintragen. Bereich: drive.file')),
        h('li', null, t('Unter „Anmeldedaten“ eine OAuth-Client-ID vom Typ „Webanwendung“ erstellen und diese Adresse als „Autorisierte JavaScript-Quelle“ eintragen:'), code(location.origin)),
        h('li', null, t('Die Client-ID unten einfügen.')));
    }
    return h('ol', { style: { paddingLeft: '20px', margin: '6px 0', fontSize: '14px', lineHeight: 1.5 } },
      h('li', null, t('Im Azure-Portal (portal.azure.com) unter „Microsoft Entra ID → App-Registrierungen“ eine neue Registrierung anlegen. Kontotypen: „… und persönliche Microsoft-Konten“.')),
      h('li', null, t('Unter „Authentifizierung“ die Plattform „Single-Page-Anwendung“ hinzufügen und diese Weiterleitungs-URI eintragen:'), code(K.redirectUri())),
      h('li', null, t('Unter „API-Berechtigungen“ Microsoft Graph → Delegiert → Files.ReadWrite.AppFolder hinzufügen.')),
      h('li', null, t('Die „Anwendungs-ID (Client)“ unten einfügen.')));
  }

  // Ausführliche Anleitung (eigene HTML-Seite, offline verfügbar) im Fenster der App anzeigen
  const ANLEITUNG = { google: 'anleitung/google-drive.html', onedrive: 'anleitung/onedrive.html' };
  SB.anleitungUrl = function (pid) {
    const q = new URLSearchParams();
    if (pid === 'onedrive') q.set('ru', K.redirectUri()); else q.set('o', location.origin);
    const th = SB.state.settings.theme;
    if (th === 'light' || th === 'dark') q.set('theme', th);
    return ANLEITUNG[pid === 'onedrive' ? 'onedrive' : 'google'] + '?' + q.toString();
  };
  SB.openAnleitung = function (pid) {
    const url = SB.anleitungUrl(pid);
    const sh = ui.sheet({ title: pid === 'onedrive' ? t('Anleitung OneDrive') : t('Anleitung Google Drive'),
      actions: h('a', { class: 'btn sek klein', href: url, target: '_blank', rel: 'noopener' }, t('Im Browser öffnen')) });
    sh.el.classList.add('anleitung');
    sh.body.append(h('iframe', { class: 'anleitung-frame', src: url, title: pid === 'onedrive' ? t('Anleitung OneDrive') : t('Anleitung Google Drive') }));
    return sh;
  };

  SB.cloudSection = function (getFotos) {
    const C = SB.state.settings.cloud;
    const box = h('div');
    const msg = h('div');
    const say = (node) => msg.replaceChildren(node || '');
    const warn = (text) => say(h('div', { class: 'hinweis warn' }, text));

    function draw() {
      const pid = C.provider in K.providers ? C.provider : 'google';
      const prov = K.providers[pid];
      const ok = K.configured(pid);
      const pw1 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', 'aria-label': t('Passwort') });
      const pw2 = h('input', { class: 'inp', type: 'password', autocomplete: 'new-password', 'aria-label': t('Passwort wiederholen') });
      const last = C.last;
      const days = last ? Math.floor((Date.now() - new Date(last.at).getTime()) / 86400000) : null;

      const doBackup = async () => {
        if (pw1.value.length < 8) return warn(t('Das Passwort braucht mindestens 8 Zeichen.'));
        if (pw1.value !== pw2.value) return warn(t('Die beiden Passwörter stimmen nicht überein.'));
        try {
          const tok = await K.login(pid); // zuerst anmelden (Fenster braucht die Tipp-Geste)
          say(h('div', { class: 'status' }, t('Verschlüssele und lade hoch …')));
          const r = await K.backup(pid, tok, pw1.value, { fotos: getFotos() });
          pw1.value = ''; pw2.value = '';
          draw();
          say(h('div', null,
            h('div', { class: 'hinweis ok' }, t('Gesichert in {p}: {n} ({s}). Geprüft: Die Datei wurde zurückgeladen und stimmt überein.', { p: prov.label, n: r.name, s: kb(r.size) }) + (r.removed ? ' ' + t('{n} ältere Backups wurden gelöscht.', { n: r.removed }) : '')),
            h('div', { class: 'hinweis' }, t('Das Passwort wird nirgends gespeichert. Wer es vergisst, kann das Backup nicht mehr öffnen.'))));
        } catch (e) { warn(K.errorText(e)); }
      };

      const doList = async () => {
        let tok, files;
        try { tok = await K.login(pid); say(h('div', { class: 'status' }, t('Lade Liste …'))); files = await K.list(pid, tok); say(''); }
        catch (e) { return warn(K.errorText(e)); }
        const sh = ui.sheet({ title: t('Backups in {p}', { p: prov.label }) });
        const render = () => {
          sh.body.replaceChildren(files.length ? h('div', { class: 'liste' }, files.map((f) => h('div', { class: 'eintrag', style: { cursor: 'default', alignItems: 'center' } },
            h('div', null, h('div', { class: 't1', style: { wordBreak: 'break-all' } }, f.name), h('div', { class: 't2' }, SB.fmtDate((f.at || '').slice(0, 10)) + ' · ' + kb(f.size))),
            h('div', { class: 'btnzeile', style: { margin: 0 } },
              h('button', { class: 'btn klein', type: 'button', onclick: async () => {
                try { const text = await K.fetch(pid, tok, f.id); sh.close(true); await SB.importBackupText(text); }
                catch (e) { ui.toast(K.errorText(e), true); }
              } }, t('Wiederherstellen')),
              h('button', { class: 'btn sek klein gefahr', type: 'button', 'aria-label': t('Löschen'), onclick: async () => {
                if (!(await ui.confirm(t('Dieses Backup in {p} endgültig löschen?', { p: prov.label }), { danger: true, ok: t('Löschen') }))) return;
                try { await K.remove(pid, tok, f.id); files = files.filter((x) => x.id !== f.id); render(); } catch (e) { ui.toast(K.errorText(e), true); }
              } }, SB.icon('muell')))))) : h('div', { class: 'muted' }, t('Noch keine Backups vorhanden.')));
        };
        render();
      };

      box.replaceChildren(
        ui.seg([['google', 'Google Drive'], ['onedrive', 'OneDrive']], pid, (v) => { C.provider = v; SB.save(); draw(); say(''); }),
        !K.secureContext() ? h('div', { class: 'hinweis warn' }, t('Die Cloud-Anbindung funktioniert nur, wenn die App über https (oder localhost) geöffnet wurde, nicht aus einer einzelnen Datei.')) : null,
        h('details', { class: 'doku', open: !ok },
          h('summary', null, ok ? t('Einrichtung ändern') : t('Einrichtung (einmalig)')),
          h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', 'data-anleitung': pid, onclick: () => SB.openAnleitung(pid) }, SB.icon('info'), t('Ausführliche Anleitung mit Links und Fehlermeldungen'))),
          h('div', { class: 'muted', style: { fontSize: '13px', margin: '6px 0 2px' } }, t('Kurzfassung:')),
          steps(pid),
          ui.field(pid === 'google' ? t('Google Client-ID') : t('Anwendungs-ID (Client)'), ui.text(C[pid].clientId || '', (v) => { C[pid].clientId = v.trim(); SB.save(); }, { autocomplete: 'off', placeholder: pid === 'google' ? '123456-abc.apps.googleusercontent.com' : '00000000-0000-0000-0000-000000000000' }), t('Die Client-ID ist kein Geheimnis, sondern nur die Kennung deiner App-Registrierung. Ein Client-Geheimnis wird nicht benötigt.')),
          pid === 'onedrive' ? ui.field(t('Verzeichnis (optional)'), ui.text(C.onedrive.tenant || 'common', (v) => { C.onedrive.tenant = v.trim() || 'common'; SB.save(); }, { autocomplete: 'off' }), t('„common“ lässt private und Arbeitskonten zu.')) : null,
          h('div', { class: 'btnzeile' }, h('button', { class: 'btn sek klein', type: 'button', onclick: () => { draw(); } }, t('Speichern')))),
        ok ? h('div', null,
          last && last.provider === pid ? h('div', { class: 'status' }, t('Letzte Cloud-Sicherung: {d}', { d: SB.fmtDate(last.at.slice(0, 10)) })) : h('div', { class: 'status' }, t('Noch keine Cloud-Sicherung.')),
          days !== null && days > 30 && last.provider === pid ? h('div', { class: 'hinweis warn' }, t('Die letzte Cloud-Sicherung ist {n} Tage her.', { n: days })) : null,
          ui.field(t('Passwort'), pw1), ui.field(t('Passwort wiederholen'), pw2),
          ui.field(t('Alte Backups'), ui.select([['0', t('alle behalten')], ['5', t('nur die letzten 5 behalten')], ['10', t('nur die letzten 10 behalten')]], String(C.keep || 0), (v) => { C.keep = +v; SB.save(); }), t('Nur Dateien, die diese App angelegt hat, werden gelöscht.')),
          h('div', { class: 'btnzeile voll' },
            h('button', { class: 'btn', type: 'button', onclick: doBackup }, SB.icon('backup'), t('Jetzt in {p} sichern', { p: prov.label })),
            h('button', { class: 'btn sek', type: 'button', onclick: doList }, t('Backups anzeigen / wiederherstellen')))) : h('div', { class: 'muted', style: { fontSize: '14px' } }, t('Nach der Einrichtung kannst du hier sichern und wiederherstellen.')),
        msg);
    }
    draw();
    return box;
  };

  SB.io.register({
    id: 'cloud',
    section: {
      order: 30,
      title: () => t('Cloud-Backup'),
      intro: () => t('Sichert direkt in dein Google-Drive- oder OneDrive-Konto. Hochgeladen wird immer die verschlüsselte Datei; die App sieht nur ihre eigenen Dateien.'),
      build: (getFotos) => SB.cloudSection(getFotos),
    },
  });
})();
