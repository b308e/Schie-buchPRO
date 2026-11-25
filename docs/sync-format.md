# Sync-Format „schiessbuch-sync“ (Version 1)

Schnittstelle zwischen der Schießbuch-PWA und einer Vereinssoftware. Die App sendet **abgeschlossene (gesperrte) Einträge** als JSON an eine frei konfigurierbare Adresse (Menü → Vereinssoftware). Dieselbe Struktur lässt sich als Datei exportieren („Sync-Datei exportieren“).

## Aufruf

| | |
|---|---|
| Methode | `POST` (Standard) oder `PUT`, einstellbar |
| URL | frei konfigurierbar; `https://…`, `http://` nur für localhost/lokale Netze |
| Body | JSON (`Content-Type: application/json`), UTF-8 |
| Auth | frei wählbarer Header (Standard `Authorization`); bei `Authorization` ohne Schema wird `Bearer <Token>` gesendet |
| Zusatz-Header | `X-Schiessbuch-Format: schiessbuch-sync/1`, `X-Schiessbuch-Device: <Geräte-ID>` |
| Erfolg | beliebiger HTTP-Status 2xx – dann gilt der Eintrag in dieser Fassung als übertragen |
| Fehler | alles andere → die Einträge bleiben „offen“ und werden beim nächsten Senden (Button, nach dem Sperren oder bei Wiederverbindung) erneut gesendet |

Pakete enthalten bis zu 10 Einträge. Ein Verbindungstest sendet `event: "ping"` mit leerer Eintragsliste.

**CORS:** Die App läuft im Browser. Die Gegenstelle muss `OPTIONS` beantworten und `Access-Control-Allow-Origin`, `Access-Control-Allow-Headers` (inkl. `Content-Type`, dem Auth-Header und `X-Schiessbuch-*`) sowie `Access-Control-Allow-Methods` setzen.

**Idempotenz:** Verarbeite Einträge anhand `eintraege[].id`. Ändert jemand einen Eintrag nach dem Entsperren, kommt dieselbe `id` mit neuer `pruefsumme` erneut an → bestehenden Datensatz ersetzen.

## Umschlag

```json
{
  "format": "schiessbuch-sync",
  "version": 1,
  "event": "entries",
  "deviceId": "d78cbf05-e757-4b3d-b048-3571d05a666a",
  "sentAt": "2026-11-16T19:58:12.345Z",
  "app": "Schießbuch PWA 1.3.0",
  "schuetze": {
    "name": "Mustermann", "vorname": "Max",
    "anschrift": { "strasse": "Hauptstr. 1", "plz": "71093", "ort": "Weil im Schönbuch" },
    "mitgliedschaften": [ { "verband": "WSV", "nr": "W-12345" } ]
  },
  "verein": {
    "name": "Schützenverein Breitenstein",
    "anschrift": { "strasse": "Weiherhalde 3", "plz": "71093", "ort": "Breitenstein" },
    "verbaende": [ { "verband": "WSV", "nr": "5103" }, { "verband": "BDS", "nr": "7320-" } ]
  },
  "eintraege": [ /* siehe unten */ ]
}
```

`event`: `entries` (Versand offener Einträge), `export` (Sync-Datei), `ping` (Test), `batch` (allgemein).

## Eintrag

```json
{
  "id": "3f2c9b0e-…",
  "datum": "2026-05-14",
  "schiessstaette": "Schützenverein Breitenstein",
  "anlass": "rwks",
  "anlassCode": "RWK",
  "programm": "voll",
  "waffe":     { "name": "Walther GSP Expert", "hersteller": "Walther", "kaliber": ".22 lr", "seriennummer": "A123456", "art": "KW" },
  "disziplin": { "quelle": "DSB", "nr": "2.53", "titel": "25 m Pistole 9 mm", "art": "KW", "wbk": "gruen", "schussProgramm": 40 },
  "munition": ".22 lr",
  "wertung": "ganz",
  "phasen": [
    { "name": "Präzision", "serien": [ { "schuss": 10, "ringe": 92 }, { "schuss": 10, "ringe": 95 } ] },
    { "name": "Duell",     "serien": [ { "schuss": 10, "ringe": 88 }, { "schuss": 10, "ringe": 90 } ] }
  ],
  "schussOhneWertung": 0,
  "schussGesamt": 40,
  "ringeGesamt": 365,
  "aufsicht": "Erika Aufsicht",
  "signatur": "data:image/png;base64,…",
  "fotos": null,
  "notiz": "",
  "gesperrt": true,
  "gesperrtAm": "2026-05-14T19:02:11.000Z",
  "pruefsumme": "sha256:9f2b…",
  "geaendertAm": "2026-05-14T19:02:11.000Z"
}
```

| Feld | Werte / Bedeutung |
|---|---|
| `anlass` | `training`, `vm`, `km`, `bm`, `lm`, `dm`, `rwks` (Sommerrunde), `rwkw` (Winterrunde), `liga`, `sonst` |
| `anlassCode` | Kürzel wie im WSV-Wettkampfnachweis: `VM`, `WüM`, `DM`, `RWK`, `Liga`, `Sonst.` (leer bei Training) |
| `programm` | `voll`, `halb`, `frei` |
| `waffe.art` / `disziplin.art` | `KW` Kurzwaffe, `LW` Langwaffe |
| `disziplin.wbk` | `gruen`, `gelb`, `beide`, `offen` (unklar), `frei` |
| `disziplin.quelle` | `DSB`, `BDS` oder `Eigene` |
| `phasen[].serien[].ringe` | Ringe (Zehntel möglich) oder Treffer/Punkte je nach Disziplin; `null` = ohne Wertung |
| `ringeGesamt` | Summe der gewerteten Serien, `null` wenn nichts gewertet |
| `wertung` | *optional, ab Runde 3:* `ganz` (Ganzringe, höchstens Schüsse × 10 je Serie) oder `zehntel` (Zehntelringe, höchstens Schüsse × 10,9). Fehlt das Feld (ältere Einträge), gilt die frühere Grenze Schüsse × 10,9 ohne Vorgabe zur Nachkommastelle. Nur bei Ringen sinnvoll. |
| `erfassung` | *optional, ab Runde 3:* `gesamt` = Eintrag wurde als „Nur Gesamtergebnis“ erfasst; je Phase genau eine Serie, deren `schuss` und `ringe` das Gesamtergebnis der Phase sind. Fehlt das Feld, wurden die Serien einzeln erfasst. |
| `signatur` | PNG als Data-URL der Standaufsicht; `null`, wenn in den Einstellungen abgeschaltet |
| `fotos` | JPEG-Data-URLs (max. 800 × 800 px); `null`, wenn abgeschaltet (Standard) |
| `pruefsumme` | SHA-256 über den kanonischen JSON-Inhalt des gesperrten Eintrags (Trefferbilder werden einzeln gehasht und separat geprüft); ändert sich bei jeder neuen Fassung |

Die Felder `wertung` und `erfassung` sind **additiv**: Das Austauschformat bleibt Version 1, ältere Empfänger dürfen sie ignorieren. Die Summen (`schussGesamt`, `ringeGesamt`) gelten unverändert.

Die in `waffe` und `disziplin` gesendeten Werte stammen aus dem **Schnappschuss zum Zeitpunkt des Sperrens** – spätere Änderungen am Waffenschrank oder Disziplinen-Katalog verändern bereits gesperrte Einträge nicht.

## Minimaler Empfänger (Node.js)

```js
import http from 'node:http';
http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST,PUT,OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = ''; req.on('data', (d) => (body += d));
  req.on('end', () => {
    const env = JSON.parse(body);
    if (env.format !== 'schiessbuch-sync') { res.writeHead(400, cors); return res.end(); }
    for (const e of env.eintraege) console.log(e.datum, e.waffe.name, e.disziplin.nr, e.schussGesamt, e.pruefsumme);
    res.writeHead(200, cors); res.end('{"ok":true}');
  });
}).listen(8080);
```

Produktiv sollte `Access-Control-Allow-Origin` auf die Adresse beschränkt werden, unter der die App ausgeliefert wird.
