# Schießbuch-PWA – Anforderungen Runde 3 (umgesetzt in Version 1.3.0)

Quelle: Rückmeldungen aus der Nutzung auf dem Handy (18.11.2026). Stand der Analyse: aktuelle Version mit Katalog-Import, verschlüsseltem Backup und Cloud-Backup.

## A. Fehler und Unklarheiten in der Erfassung

### A1 Ringgrenzen pro Serie (Ganzring / Zehntel)
**Befund:** Der Höchstwert einer Serie ist heute `Schüsse × 10,9`. Bei 10 Schuss sind also bis 109 Ringe eingebbar, obwohl bei Ganzringwertung 100 das Maximum ist. Gibt man in einer 10er-Serie ein größeres Ergebnis ein (z. B. 360 statt 90), wird es automatisch auf 109 gekürzt.

**Soll:**
- Neues Feld je Eintrag: **Wertung** = „Ganzringe“ (Standard) oder „Zehntelringe“. Die Voreinstellung kann je Disziplin hinterlegt werden (z. B. Luftdruck-Finale = Zehntel).
- Höchstwert je Serie: Ganzringe `Schüsse × 10`, nur ganze Zahlen; Zehntel `Schüsse × 10,9`, eine Nachkommastelle.
- Bei Überschreitung bleibt es bei Meldung und Begrenzung, aber der Text nennt den Grund („Maximum bei 10 Schuss Ganzring: 100“).
- Gilt auch für „Treffer“ (Maximum = Schusszahl) wie bisher.
- Bestehende, gesperrte Einträge werden nicht verändert: fehlt das Feld, gilt die bisherige Prüfung; die Prüfsumme bleibt gleich.

### A2 Phasen löschen und neu anlegen
**Befund (Screenshot):** Nach Löschen und erneutem Hinzufügen erscheinen doppelte Namen („Phase 3, Phase 3, Phase 4, Phase 4“), weil der neue Name aus der Anzahl der Phasen gebildet wird.

**Soll:**
- Neue Phase bekommt den nächsten freien Namen. Stammen die Phasen aus der Disziplinvorlage (z. B. Präzision/Duell, Kniend/Liegend/Stehend), wird zuerst ein fehlender Vorlagenname angeboten, danach „Phase n“ mit dem kleinsten unbenutzten n.
- Namen innerhalb eines Eintrags bleiben eindeutig, auch bei Umbenennen (bei Doppelung wird „ (2)“ angehängt).
- Beim Löschen einer Phase mit Werten kommt eine Rückfrage.
- Bereits gespeicherte Namen werden nicht umgeschrieben.

### A3 Feld „Munition“
**Bedeutung heute:** freies Textfeld für die verschossene Munition, vorbelegt mit dem Kaliber der Waffe. Es ist für § 14 WaffG nicht erforderlich und dient der eigenen Dokumentation (Sorte, Hersteller, Los).

**Soll:**
- Beschriftung „Munition (Sorte / Kaliber)“ mit einer kurzen Erklärung unter dem Feld.
- Vorschlagsliste aus den zuletzt verwendeten Munitionseinträgen der gewählten Waffe.
- Feld ist optional und bleibt aus Druck-Nachweisen B/C heraus (in A wie bisher).

### A4 Nur Gesamtergebnis eintragen
**Befund:** Es gibt keinen Weg, nur die Gesamtringzahl zu erfassen (z. B. 360 bei 40 Schuss), ohne Serien anzulegen. Das erklärt auch Beobachtung A1.

**Soll:**
- Schalter im Eintrag: **Erfassung: Serien | Nur Gesamtergebnis** (Voreinstellung wählbar in den Einstellungen).
- „Nur Gesamtergebnis“: Felder Schusszahl (vorbelegt aus der Disziplin) und Ringe gesamt; Prüfung gegen `Schusszahl × Maximum je Schuss` (siehe A1).
- Intern als eine Serie je Phase bzw. eine Gesamtserie gespeichert, dadurch laufen Statistik, Bestleistung, Besitz-/Wettkampfnachweis und Sync unverändert.
- Serienverlauf und Ermüdungskurve entfallen für diese Einträge. Wechsel zwischen den Modi ist möglich: Serien → Gesamt summiert, Gesamt → Serien legt eine Serie mit dem Gesamtwert an.
- Der Eintrag trägt die Kennung `erfassung: "gesamt"` (Sync-Format additiv ergänzt, Version bleibt 1).

## B. Statistik

### B1 Durchschnitt je Schuss statt je 10 Schuss
- Kennzahl **Ø Ringe je Schuss** = Gesamtringe ÷ Schusszahl der gewerteten Serien, zwei Nachkommastellen (360 Ringe bei 40 Schuss = 9,00).
- „Ø je 10 Schuss“ entfällt überall (Kennzahl, Diagrammachse, Tabelle „Durchschnitt nach Disziplin“); das Diagramm zeigt Ø Ringe je Schuss pro Termin mit dem gleitenden Mittel.
- Einheit „Treffer“: Trefferquote in Prozent; Einheit „Punkte“: Punkte je Schuss.

### B2 Verstecktes Menü am Durchschnitt
- Langes Drücken auf die Kennzahl öffnet eine **Disziplinauswahl**. Danach gilt die Kennzahl für diese Disziplin, darunter steht klein der Disziplinname. Erneutes langes Drücken → „Alle Disziplinen“.
- Nicht nur versteckt: Ein kleines Symbol an der Kachel weist darauf hin, außerdem Rechtsklick/Tastatur (Enter) für Bedienbarkeit ohne Touch.
- Die Auswahl gilt für die Kennzahl **Ø** und **Bestleistung** (B3; diese wird erst mit gewählter Disziplin angezeigt), die Filterleiste der Statistik bleibt unabhängig. Die Wahl wird gemerkt.

### B3 Bestleistung („High Score“) mit Medaillenfarbe
**Inhalt der Kachel** (entschieden):
- Groß: höchste Gesamtringzahl eines Termins („beste je erzielte Leistung“), absolut gewertet.
- Darunter klein: **Ø Ringe je Schuss**, **Disziplin** (Kennziffer und Name) und Datum.
- **Ohne gewählte Disziplin gibt es keine Bestleistung:** Die Kachel zeigt nur Striche („– – –“) und einen kleinen Hinweis „Disziplin wählen (lange drücken)“. Es gibt also keinen Vergleich über verschiedene Programme.
- Mit gewählter Disziplin (langes Drücken, siehe B2) zeigt die Kachel die beste Leistung in genau dieser Disziplin. Gibt es in ihr noch keinen gewerteten Eintrag, stehen ebenfalls Striche.
- Die Disziplinwahl am Ø (B2) und an der Bestleistung ist dieselbe Auswahl; der Ø darf weiterhin über alle Disziplinen gelten.
- Nur gewertete, abgeschlossene Einträge zählen.

**Farbe nach Anlass** (Gimmick): Die Farbe gilt für den Text der Kachel (Ringzahl, Ø, Disziplin, Datum), nicht für den Hintergrund.

| Anlass im Eintrag | Farbe |
|---|---|
| Training, Sonstiger Wettkampf | keine (normale Textfarbe) |
| Vereinsmeisterschaft, Rundenwettkampf (Sommer/Winter), Ligawettkampf | Bronze |
| Kreismeisterschaft, Bezirksmeisterschaft | Silber |
| Landesmeisterschaft, Deutsche Meisterschaft | Gold |

Ligawettkampf zählt wie Rundenwettkampf (von dir bestätigt).

Umsetzungsregeln:
- Die Farbe richtet sich nach dem Anlass des Eintrags, der die Bestleistung stellt.
- Farben sind als Textfarben in Hell- und Dunkelmodus ausreichend lesbar (Kontrast), zusätzlich steht der Anlass klein im Text („Bezirksmeisterschaft“), damit die Information nicht nur an der Farbe hängt.
- Die Stufenzuordnung liegt als Tabelle im Code, damit sie später angepasst werden kann; neue Anlässe bekommen standardmäßig keine Farbe.

## C. Waffe und Voreinstellungen

### C1 Zuletzt benutzte Waffe vorauswählen
- Neuer Eintrag übernimmt die Waffe des zuletzt gespeicherten Eintrags (nach Datum, bei Gleichstand nach Anlagezeit). Ist sie archiviert oder gelöscht, bleibt die Auswahl leer.
- Armbrust/Bogen-Disziplinen verlangen keine Waffe und werden bei der Vorauswahl nicht berücksichtigt.

### C2 Favoriten-Disziplin je Waffe
- Neues Feld in der Waffe: **Favoriten-Disziplin** (eine Disziplin, Auswahl über den Katalog, vorgefiltert nach Waffenart, löschbar).
- Beim neuen Eintrag wird die Disziplin automatisch gesetzt, sobald die Waffe feststeht (auch bei der Vorauswahl aus C1). Wurde die Disziplin bereits von Hand gewählt, wird sie beim Waffenwechsel nicht überschrieben.
- Ohne hinterlegte Favoritin: zuletzt mit dieser Waffe benutzte Disziplin als Fallback.
- Die Hinweise zu Abzug/Gewicht/Visierung greifen danach wie bisher.

## D. Auswirkungen und Prüfung

| Bereich | Änderung |
|---|---|
| Datenmodell | Eintrag: `wertung`, `erfassung`; Waffe: `favDisz`; Einstellungen: Standard für Erfassung. Alle Felder optional, Altdaten bleiben gültig, Prüfsummen gesperrter Einträge ändern sich nicht. |
| Sync-Format | zusätzliche Felder `wertung`, `erfassung` im Eintrag (additiv, Version 1). |
| Backup/CSV | neue Felder werden mit exportiert und importiert; ältere Backups bleiben lesbar. |
| Druck | Modus A zeigt bei „nur Gesamtergebnis“ die Summe ohne Serienspalten. |
| Übersetzung | alle neuen Texte Deutsch/Englisch. |
| Tests | Ganzring-/Zehntelgrenzen, Medaillenfarbe je Anlass, Phasenbenennung nach Löschen, Gesamtmodus inkl. Wechsel, Ø je Schuss, Disziplinwahl per langem Druck, Bestleistung, Waffen-/Disziplin-Vorauswahl, unveränderte Prüfsumme alter Einträge. |

## E. Reihenfolge-Vorschlag
1. A1, A2 (Fehlerkorrekturen), A3 (Beschriftung).
2. A4 (Gesamtergebnis).
3. C1, C2 (Vorauswahl).
4. B1–B3 (Statistik).

## F. Umsetzungsstand (19.11.2026)

Alle Punkte der Reihenfolge sind umgesetzt und mit `tools/test/e6.mjs` (101 Prüfungen) sowie den älteren Testläufen (e2e 36, e2e2 44, e3 22, e4 9, e5 19, standalone) geprüft.

| Punkt | Stand | Anmerkung |
|---|---|---|
| A1 Ganzring/Zehntel | umgesetzt | Meldung nennt den Grund; Voreinstellung je Disziplin („Voreinstellung bei Ringen“ im Disziplin-Editor); ältere Einträge ohne Feld behalten die alte Grenze, ungesperrte alte Einträge leiten die Wertung beim Öffnen aus ihren Werten ab; Prüfsumme alter gesperrter Einträge unverändert (getestet). |
| A2 Phasennamen | umgesetzt | nächster freier Name (Vorlagennamen zuerst), „ (2)“ bei Doppelung, Rückfrage beim Löschen einer Phase mit Werten. |
| A3 Munition | umgesetzt | Beschriftung „Munition (Sorte / Kaliber)“ mit Erklärung, Vorschlagsliste, bei neuem Eintrag mit dem Kaliber der Waffe vorbelegt. **Korrektur zur Spezifikation:** Im Druck erscheint die Munition nur im Wettkampfnachweis (Formular C, Spalte „Bezeichnung der Munition“), nicht in A und B; sie bleibt dort, weil das Formular die Spalte hat. |
| A4 Nur Gesamtergebnis | umgesetzt | je Phase eine Zeile mit Schusszahl und Ringen (bei Disziplinen mit Phasen mehrere Zeilen); Wechsel in beide Richtungen mit Rückfrage; Einstellung „Erfassung bei neuen Einträgen“ im Profil; Druck A ohne Serienwerte; Sync additiv (`erfassung`, `wertung`); CSV mit drei neuen Spalten. |
| B1 Ø je Schuss | umgesetzt | Ø = Summe Ringe ÷ Summe gewerteter Schüsse (nicht Mittel der Termin-Mittel); „je 10 Schuss“ ist überall entfernt, auch in der Ermüdungskurve im Eintrag; Trefferquote bzw. Punkte je Schuss je nach Einheit. |
| B2 Verstecktes Menü | umgesetzt | langes Drücken, Rechtsklick, Enter/Leertaste, kleines Symbol an der Kachel; Wahl wird gemerkt. **Abweichung:** Die Auswahl zeigt „Alle Disziplinen“ und die bereits verwendeten Disziplinen (nicht den ganzen Katalog); langes Drücken öffnet immer die Auswahl, „Alle Disziplinen“ ist deren erste Zeile (kein direktes Zurückspringen). |
| B3 Bestleistung | umgesetzt | ohne Disziplin „– – –“ und Hinweis; zählt nur abgeschlossene, gewertete Einträge der gewählten Disziplin, unabhängig von Zeitraum- und Waffenfilter („beste je“); Textfarbe nach Anlass (Tabelle `SB.ANLASS_STUFE` in `store.js`), Kontrast in Hell und Dunkel geprüft (≥ 4,5:1). |
| C1 Zuletzt benutzte Waffe | umgesetzt | nach Datum, bei Gleichstand nach Anlagezeit; Armbrust/Bogen zählen nicht; archivierte oder gelöschte Waffe → leer. **Änderung:** Ohne bisherigen Eintrag wird nur bei genau einer Waffe vorausgewählt (vorher immer die erste). |
| C2 Favoriten-Disziplin | umgesetzt | Feld in der Waffe (Auswahl nach Waffenart vorgefiltert, löschbar); automatisch bei neuem Eintrag, bei Waffenwechsel nur solange die Disziplin nicht von Hand gewählt wurde; Fallback: zuletzt mit der Waffe geschossene Disziplin. |

**Noch offen / bewusst nicht Teil dieser Runde**
- Langes Drücken ist mit simulierten Touch-Ereignissen geprüft, **nicht auf einem echten Handy** (Android/iOS). Bitte im Alltag testen; falls iOS das Drücken als Textmarkierung abfängt, wird nachgebessert.
- Bestleistung vergleicht die absolute Gesamtzahl; Termine mit Voll- und Halbprogramm sind nicht normiert (Ø je Schuss steht zur Einordnung in der Kachel).
- Die Favoriten-Disziplin der Waffe ist im Backup, aber nicht in der Waffen-Importdatei (CSV/JSON) enthalten.
- Weiterhin offen aus früheren Runden: Anmeldung bei Google Drive/OneDrive mit echtem Konto (bisher nur mit Testservern geprüft), Fingerabdruck nur als Komfort-Entsperrung des Backups, Sachkundenachweis im Backup, weitere Verbandsdateien für den Katalog-Import, Schusszahlen für BDS-Disziplinen, Durchsicht der WBK-Zeilen ohne eindeutige Zuordnung, Quartals-Erinnerung.
