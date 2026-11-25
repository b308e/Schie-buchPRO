# Arbeitsanweisung: Disziplinkatalog eines Schießsport-Verbands aus dem Sporthandbuch erzeugen

*(Dieser Text ist vollständig eigenständig. Du brauchst keine Vorkenntnisse über die App. Halte dich Wort für Wort an die Anweisung. Wo sie dir eine Entscheidung abnimmt, triffst du keine eigene.)*

---

## 0. Zweck

Eine Smartphone-App („Schießbuch“) führt für Sportschützen ein Schießbuch. Sie hat eine Tabelle aller Schießdisziplinen eines Verbands (Kennziffer, Name, Waffenart, Regeln). Wählt der Schütze eine Disziplin und eine Waffe, zeigt die App einen **Hinweis**, wenn die Waffe nicht zu den Regeln der Disziplin passt (z. B. Waffe zu schwer). Diese Tabelle fehlt für den Verband, dessen Unterlagen dir vorliegen. Du erzeugst sie.

Du lieferst **genau zwei Dateien** (Abschnitt 9): eine JSON-Datei mit allen Disziplinen und einen Prüfbericht.

## 1. Absolute Regeln

1. **Nichts erfinden, nichts schätzen, nichts aus dem Gedächtnis ergänzen.** Jeder Wert in der JSON-Datei muss wörtlich oder durch die Tabellen in Abschnitt 5 eindeutig aus den beigefügten Unterlagen folgen. Du darfst keine Regel des Verbands aus anderen Verbänden, aus allgemeinem Wissen oder aus Ähnlichkeit zu anderen Disziplinen übernehmen.
2. **Im Zweifel weglassen.** Ist ein Wert nicht eindeutig, fehlt, widerspricht sich oder ist mehrdeutig formuliert, **setzt du das Feld nicht** und trägst den Fall im Prüfbericht unter „Unsichere Werte“ ein. Ein fehlendes Feld ist harmlos, ein falsches Feld richtet Schaden an.
3. **Keine Interpretation.** Du entscheidest nicht, was „gemeint“ ist. Steht dort etwas anderes als in Abschnitt 5 vorgesehen, gilt Regel 2.
4. **Nur die beigefügten Unterlagen.** Kannst du ein Dokument nicht lesen oder fehlt ein im Handbuch genannter Anhang, bricht diese Aufgabe für den betroffenen Teil ab: Du nimmst die betroffenen Disziplinen trotzdem mit Grunddaten auf (Abschnitt 4, Pflichtfelder), aber **ohne Regelfelder**, und nennst sie im Prüfbericht unter „Nicht ausgewertet“.
5. **Vollständigkeit.** Jede Disziplin, die das Handbuch (oder die Kennziffernliste) auflistet, kommt in die Datei. Keine überspringen, keine zusammenfassen.
6. **Keine Zusatzantwort.** Deine Antwort besteht aus den beiden Dateien und dem Schlussabsatz nach Abschnitt 9. Kein Vorwort, keine Erklärungen außerhalb des Prüfberichts.
7. **Rangfolge der Quellen** (nur anwenden, wenn zwei Quellen sich widersprechen):
   1. Das Sporthandbuch in der neuesten Fassung (Tabelle der Disziplin und die dort genannten Zusatzregeln).
   2. Der Kommentar zum Handbuch, **nur** wenn er einen Fehler des Handbuchs ausdrücklich als Fehler, Redaktionsversehen oder Korrektur benennt. Dann bleibt das Feld **leer** und der Fall steht im Prüfbericht und in `note`.
   3. Die Kennziffernliste.
   Bei jedem Widerspruch zwischen 1 und 3 gilt 1, und der Fall kommt in den Prüfbericht unter „Abweichungen“.

## 2. Was du bekommst

Eine oder mehrere der folgenden Unterlagen eines **einzigen** Verbands: Sporthandbuch (je Waffengruppe), Allgemeiner Teil, Kommentar, Kennziffernliste. Oben im Prüfbericht nennst du jedes Dokument mit Titel, Fassung/Datum und Seitenzahl. Fehlt ein Dokument, das im Handbuch erwähnt wird (z. B. „Handbuch Western“), nennst du es dort.

## 3. Ablauf (in dieser Reihenfolge, keine Schritte überspringen)

1. **Inventar:** Lies alle Unterlagen vollständig. Erstelle eine Liste aller Kennziffern mit Disziplinname. Zähle sie. Diese Zahl ist **Soll**.
2. **Gruppieren:** Ordne die Kennziffern nach Waffengruppe (Abschnitt 4, Feld `art`).
3. **Pflichtfelder** (Abschnitt 4.1) für jede Disziplin eintragen.
4. **Regelfelder** (Abschnitt 4.2 bis 4.4) je Disziplin einzeln aus der Tabelle des Handbuchs und den dort genannten Zusatzregeln eintragen, strikt nach Abschnitt 5. Stehen Zusatzregeln, auf die die Tabelle verweist („siehe L 14.07“), in den Unterlagen, **lies sie und wende sie an**.
5. **JSON bauen** (Abschnitt 8) und **parsen** (wirklich ausführen, wenn du Code ausführen kannst; sonst Zeichen für Zeichen auf Syntax prüfen).
6. **Selbstprüfung** (Abschnitt 10) durchführen und Ergebnis in den Prüfbericht schreiben.
7. **Ausgabe** (Abschnitt 9).

## 4. Felder einer Disziplin

Jede Disziplin ist ein JSON-Objekt. **Nur die hier genannten Feldnamen** (exakt so geschrieben, klein, ohne Leerzeichen). Felder ohne Wert **weglassen**, nie `null`, `""`, `0` oder `"-"` eintragen.

### 4.1 Pflichtfelder (immer, wenn aus den Unterlagen zu ermitteln)

| Feld | Typ | Inhalt und Regel |
|---|---|---|
| `nr` | Text | Kennziffer exakt wie im Dokument, inklusive Punkt oder führender Null (z. B. `"1101"`, `"2.53"`). Immer als Text in Anführungszeichen. **Pflicht.** |
| `nr2` | Text | Zweite Kennziffer derselben Disziplin, **nur** wenn beide Kennziffern im Handbuch **dieselbe** Zeile oder dieselben Regeln haben. Haben zwei Kennziffern verschiedene Regeln (Gewicht, Visierung, Anschlag, Riemen usw.), sind es **zwei Einträge**. |
| `titel` | Text | Name der Disziplin wie im Dokument, ohne Silbentrennung und ohne Zeilenumbruch. |
| `waffe` | Text | Waffenbeschreibung wie im Dokument (z. B. „Pistole bis 9 mm“). Steht keine, weglassen. |
| `art` | Text | Genau einer von: `KW` (Kurzwaffe: Pistole, Revolver), `LW` (Langwaffe: Büchse, Gewehr, Flinte, Vorderlader-Langwaffe), `SG` (Sportgerät ohne Schusswaffe: Armbrust, Bogen). Ordnet das Handbuch die Waffe nicht eindeutig zu, nach Abschnitt 5.6. |
| `wbk` | Text | Welche Waffenbesitzkarte die Waffe braucht: `gruen`, `gelb`, `beide`, `frei` (erlaubnisfrei, z. B. Luftdruck unter 7,5 J). **Nur setzen, wenn das Dokument die Zuordnung ausdrücklich nennt.** Sonst weglassen (die App leitet sie dann selbst ab). |
| `einheit` | Text | Wie gewertet wird: `ringe` (Ringe), `treffer` (Treffer/Fallscheiben/Zielanzahl), `punkte` (Punkte/Zeit). Steht es nicht im Dokument, weglassen. |
| `schuss` | Zahl | Schusszahl des Wettkampfs, ganze Zahl, nur wenn im Dokument genannt. |
| `phasen` | Liste von Texten | Programmteile der Disziplin in der Reihenfolge des Dokuments, z. B. `["Präzision","Duell"]`. Nur wenn das Dokument mehrere Teile ausdrücklich nennt. |

### 4.2 Regelfelder für alle Disziplinen

| Feld | Typ | Regel |
|---|---|---|
| `maxGew` | Zahl | Höchstgewicht der Waffe in **Gramm**. 1,4 kg → `1400`. Nur eine Zahl. Steht „beliebig“, „frei“, „Original“ oder nichts → weglassen. |
| `abzug` | Zahl | **Mindest**-Abzugswiderstand in Gramm. Steht „beliebig“, „frei“ oder nichts → weglassen. Gilt die Zahl nur unter einer Bedingung, weglassen und in `note` erklären. |
| `minImpuls` | Text | Mindestimpuls/-leistung genau wie im Dokument, z. B. `"125"` oder `"125/112,5"` (Zeichen unverändert). Nur wenn genannt. |
| `lauf` | Objekt | Lauflänge in **Zentimetern**: `{ "min": 10 }`, `{ "max": 15.3 }` oder `{ "min": 10, "max": 15.3 }`. Dezimalpunkt. Zoll mal 2,54 (auf eine Nachkommastelle runden), Millimeter durch 10. Nur genannte Grenzen eintragen. |
| `visier` | Text | **Grobwert**, genau einer von `offen`, `optik`, `beliebig`. Ableitung nur nach Tabelle 5.1. Passt keine Zeile, weglassen. |
| `note` | Text | Ein kurzer deutscher Satz, wenn eine Regel gilt, die in **kein** Feld passt, aber ein Schütze wissen muss, oder wenn du ein Feld wegen Regel 1.2 oder 1.7.2 weggelassen hast. Mit Fundstelle am Ende in Klammern (z. B. „(L 14.07.4)“). Höchstens 250 Zeichen. |

### 4.3 Regelfelder nur für Kurzwaffen (`art` = `KW`)

| Feld | Typ | Werte und Regel |
|---|---|---|
| `komp` | Text | `ja` = Kompensator/Mündungsbremse erlaubt, `nein` = nicht erlaubt. Nur setzen, wenn das Dokument die Erlaubnis für diese Disziplin oder Klasse ausdrücklich regelt. |
| `griff` | Text | Höchstens zulässiger Griff: `standard` (nur normaler Griff), `einseitig` (auch einseitig geformter Griff, z. B. mit Daumenauflage nur an einer Seite), `frei` (auch Formgriff mit Handballenauflage). Nur wenn ausdrücklich geregelt. |
| `fk` | Wahrheitswert | `true` nur, wenn die Disziplin laut Dokument eine „Freie Klasse“ ist. Sonst weglassen (nicht `false`). |
| `fk30` | Wahrheitswert | `true` nur bei Freier Klasse **mit Mindestkaliber .30** (laut Dokument). Sonst weglassen. |
| `keinBed` | Wahrheitswert | `true` nur, wenn das Dokument sagt, dass für diese Waffe keine Bedürfnisbescheinigung ausgestellt wird. Sonst weglassen. |

### 4.4 Regelfelder nur für Langwaffen (`art` = `LW`)

| Feld | Typ | Werte und Regel |
|---|---|---|
| `erl` | Text | Erlaubte Visierungsarten als Buchstabenfolge in der Reihenfolge `o`, `d`, `z`, ohne Leerzeichen: `o` = offene oder geschlossene Visierung (Kimme und Korn, Lochkimme), `d` = Diopter, `z` = Optik (Zielfernrohr, Rotpunkt, Reflexvisier). Erlaubt sind nur: `o`, `od`, `z`, `zd`, `odz`. Ableitung nur nach Tabelle 5.2. |
| `vergr` | Objekt | Vergrößerungsgrenze der Optik. `{ "max": 12 }` = bis 12-fach. `{ "min": 4, "max": 12 }` = mehr als 4-fach bis 12-fach (die **kleinste einstellbare** Vergrößerung muss über `min` liegen). Nur wenn das Dokument eine Grenze nennt. Ableitung nach Tabelle 5.2. |
| `anschlag` | Text | Einer von: `liegend`, `voranschlag`, `aufgelegt`, `spezial`, `stehend`, `angestrichen`. Ableitung nur nach Tabelle 5.3. |
| `schaft` | Text | Einer von `handel`, `beliebig`, `original`. Nach Tabelle 5.4. |
| `riemen` | Wahrheitswert | `true` = Gewehrriemen erlaubt, `false` = nicht erlaubt. Nach Tabelle 5.5. |
| `zb` | Zahl | Zweibein: `1` erlaubt, `0` nicht erlaubt. **Nur** setzen, wenn das Dokument es für diese Disziplin eindeutig regelt (Tabelle 5.6). Bei Widerspruch im Dokument (auch zwischen Handbuch und Kommentar) weglassen und in `note` erklären. |
| `koppler` | Zahl | Magazinkoppler (zusammengebundene Magazine): `0` = in der Disziplin nicht erlaubt, `2` = nur im Parcours-/Mehrdistanzteil nicht erlaubt. Nur wenn genannt. |
| `opt` | Wahrheitswert | `true`, wenn das Dokument die Disziplin als optional, nicht auf Meisterschaften oder ähnlich kennzeichnet. Sonst weglassen. |
| `orig` | Liste | Merkmale, die im Originalzustand sein müssen: `"g"` Gewicht, `"v"` Visierung, `"s"` Schaft. Nach Tabelle 5.7. Bei `orig` mit `"g"` bleibt `maxGew` leer. |

### 4.5 Regelfelder für Kurz- und Langwaffen

| Feld | Typ | Werte und Regel |
|---|---|---|
| `bauart` | Liste von Texten | Zulässige Bauarten der Waffe, nur Werte aus Tabelle 5.10: `pistole`, `revolver`, `revolver-sa`, `pistole-as`, `selbstlader`, `repetierer`, `einzellader`, `sonst`. Nur wenn das Dokument die Bauart der Waffen dieser Disziplin ausdrücklich nennt. Werden mehrere Bauarten genannt, alle als Liste, z. B. `["pistole","revolver"]`. |
| `mag` | Objekt | Magazin- bzw. Trommelkapazität in Patronen: `{ "min": 5 }`, `{ "max": 20 }` oder `{ "min": 5, "max": 20 }`. Ganze Zahlen größer als 0. Nur genannte Grenzen eintragen. |
| `artAuch` | Liste von Texten | Zusätzlich zulässige Waffenart: `["KW"]` bei `art` = `LW` oder `["LW"]` bei `art` = `KW`. **Nur**, wenn das Dokument ausdrücklich beide Waffenarten für die Disziplin zulässt (z. B. „halbautomatische Büchsen und Pistolen mit Anschlagschaft“). Die Hauptart ist die zuerst genannte Waffe. |

## 5. Entscheidungstabellen (Wortlaut im Dokument → Wert)

Maßgeblich ist der Wortlaut der Tabellenzelle der Disziplin. Passt ein Wortlaut zu **keiner** Zeile: Feld weglassen, Eintrag im Prüfbericht unter „Unsichere Werte“ mit dem Originalwortlaut.

### 5.1 `visier` (Grobwert)

| Dokument sagt | `visier` |
|---|---|
| nur offene Visierung / Kimme und Korn / offen / offen oder geschlossen / offen, geschlossen oder Diopter | `offen` |
| nur Optik / Zielfernrohr / optische Visierung / beliebige Optik / Optik bis x-fach | `optik` |
| beliebige Visierung / frei / offen oder Optik | `beliebig` |
| „Original“ (ohne weitere Angabe) | weglassen (stattdessen `orig` nach 5.7) |
| Dokument nennt nichts | weglassen |

### 5.2 `erl` und `vergr` (Langwaffen)

| Dokument sagt | `erl` | `vergr` |
|---|---|---|
| Offene Visierung / Offen oder geschlossen | `o` | – |
| Offen, geschlossen oder Diopter | `od` | – |
| Beliebige Optik | `z` | – |
| Beliebige Optik oder Diopter | `zd` | – |
| Beliebige Visierung | `odz` | – |
| Optik bis 12x Vergrößerung | `z` | `{ "max": 12 }` |
| Optik mehr als 4x und bis 12x Vergrößerung | `z` | `{ "min": 4, "max": 12 }` |
| Original / Dienstsport original | weglassen | – (`orig` nach 5.7) |
| Offene Visierung (Original) | `o` | – (und `orig` `"v"`) |
| Geschlossene Visierung (original) oder beliebiges Diopter | `od` | – (und `orig` `"v"`) |
| Offene Visierung, auch Ringkimme/Ringkorn (Flinte) | `o` | – |
| sonst | weglassen | weglassen |

**Zusatzzeilen im Dokument über Diopter mit Vergrößerung** (z. B. „Diopter bis 1,5-fach erlaubt“) bilden **kein** Feld. Sie stehen in `note`.

### 5.3 `anschlag`

| Dokument sagt | Wert |
|---|---|
| Liegend freihändig | `liegend` |
| Stehend freihändig mit Voranschlag (auch „Voranschlag“) | `voranschlag` |
| Liegend aufgelegt | `aufgelegt` |
| Liegend aufgelegt „spezial“ (Benchrest-Auflage) | `spezial` |
| Stehend freihändig (ohne Voranschlag) | `stehend` |
| Stehend angestrichen | `angestrichen` |
| sonst (kniend, sitzend, beliebig, nicht genannt) | weglassen |

### 5.4 `schaft`

| Dokument sagt | Wert |
|---|---|
| handelsüblich | `handel` |
| beliebig | `beliebig` |
| Original / Originalzustand | `original` (und `"s"` in `orig`) |

### 5.5 `riemen`

| Dokument sagt | Wert |
|---|---|
| Haken, ✓, ja, „Riemen erlaubt“ in der Spalte Riemen | `true` |
| Strich, –, nein, leer bei vorhandener Spalte | `false` |
| Spalte Riemen fehlt im Dokument | weglassen |

### 5.6 `zb` (Zweibein) und `art` bei Zweifel

- `zb` = `1` **nur**, wenn das Dokument für die Disziplin ausdrücklich Zweibeine/Auflagen zulässt (z. B. bei Anschlag `aufgelegt` und `spezial`, wenn das Handbuch das so festlegt).
- `zb` = `0` **nur**, wenn das Dokument Zweibeine für den Anschlag der Disziplin ausdrücklich ausschließt oder nur für einen anderen Anschlag erlaubt.
- In allen anderen Fällen `zb` weglassen.
- `art` richtet sich **ausschließlich nach der Waffe**, nicht nach dem Abschnitt des Handbuchs: Pistole oder Revolver → `KW` (auch „Pistole mit Anschlagschaft“); Gewehr, Büchse oder Flinte → `LW`; Armbrust oder Bogen → `SG`. Lässt das Dokument für dieselbe Disziplin ausdrücklich beide Waffenarten zu (z. B. „Büchsen und Pistolen mit Anschlagschaft“), steht in `art` die zuerst genannte und in `artAuch` die andere (Abschnitt 4.5). `art` ist immer zu setzen. Nennt die Disziplin keine Waffe, ist die Waffengruppe des Handbuch-Abschnitts maßgeblich, in dem sie steht; der Fall kommt in den Prüfbericht unter „Unsichere Werte“.

### 5.7 `orig`

| Dokument sagt | Eintrag |
|---|---|
| Gewicht: „Original“ | `"g"` |
| Visierung: Original (auch „original“ in Klammern) | `"v"` |
| Schaft: Original | `"s"` |

Mehrere Einträge in der Reihenfolge `g`, `v`, `s`. Kein Eintrag, wenn nichts davon zutrifft.

### 5.8 `einheit` (Wertung)

| Dokument sagt | Wert |
|---|---|
| Ringe, Ringwertung, Ergebnis in Ringen | `ringe` |
| Treffer, Fallscheiben, Zielanzahl, Trefferanzahl | `treffer` |
| Punkte, Punktwertung, Zeitwertung | `punkte` |

### 5.9 Zahlenumrechnung

- Gewichte: kg mal 1000; Dezimalkomma wird Dezimalpunkt; Ergebnis ganze Zahl. „4,762 kg“ → `4762`.
- Alle Zahlen im JSON ohne Tausenderpunkt, mit Dezimalpunkt.

### 5.10 `bauart` und `mag`

| Dokument sagt | Eintrag |
|---|---|
| halbautomatische Pistole, Selbstladepistole | `pistole` |
| Double-Action-Revolver | `revolver` |
| Revolver, der nur im Single-Action-Betrieb geschossen wird (z. B. „nur Single Action“) | `revolver-sa` |
| Pistole mit Anschlagschaft | `pistole-as` |
| halbautomatische Büchse, Selbstladebüchse, Selbstladeflinte | `selbstlader` |
| Repetierbüchse, Repetierer, Unterhebelrepetierer, Vorderschaftrepetierflinte | `repetierer` |
| Einzellader, Kipplaufwaffe | `einzellader` |
| eine andere Bauart, die ausdrücklich genannt wird | `sonst` |
| „Waffen“, „Pistolen und Revolver“ ohne weitere Angabe der Bauart | weglassen |
| „Magazinkapazität von mindestens 5 Patronen“, „Trommelkapazität mindestens 5“ | `"mag": { "min": 5 }` |
| „maximale Magazinkapazität: 20 Patronen“ | `"mag": { "max": 20 }` (mit dem Mindestwert derselben Disziplin zu einem Objekt zusammenfassen) |
| Grenze steht in einem anderen Abschnitt („siehe SC 3.02“) | **lies sie dort** und trage sie ein; Fundstelle in den Bericht |
| Ladegrenze statt Kapazität („höchstens 10 Patronen laden“) | `max` nur, wenn das Dokument die Kapazität meint; sonst weglassen und `note` |

Nennt das Dokument für die Disziplin zwei Bauarten (z. B. „halbautomatische Pistolen und Double-Action-Revolver“), beide als Liste eintragen. Widersprechen sich zwei Stellen des Dokuments (z. B. ein doppelter oder fehlerhafter Verweis), das Feld weglassen oder nach der erkennbar gemeinten Lesart setzen und die Stelle unter „Unsichere Werte“ nennen.

## 6. Zwei Kennziffern, eine Disziplin

Zwei Kennziffern (z. B. „2001 / 2801“) bilden **einen** Eintrag mit `nr` und `nr2`, wenn alle Regelfelder (Abschnitt 4) für beide Kennziffern **identisch** sind. Unterscheiden sie sich in mindestens einem Feld, zwei Einträge. Notiere im Prüfbericht jede Kennziffer, die du gesplittet hast, mit dem abweichenden Feld.

## 7. Sonderfälle (feste Behandlung)

| Fall | Behandlung |
|---|---|
| Regel gilt nur für einen Teil der Disziplin (z. B. nur Parcours) | Feld nur setzen, wenn es dafür einen ausdrücklichen Wert in Abschnitt 4 gibt (z. B. `koppler: 2`). Sonst `note`. |
| Handbuch und Kommentar widersprechen sich | Feld weglassen, `note` schreiben, Prüfbericht. |
| Tabellenzelle leer | Feld weglassen. |
| Gewicht mit Zusatz („nur Pistole“, „ohne Zubehör“) | Zahl nur eintragen, wenn der Zusatz die Zahl nicht auf einen Teil der Waffe beschränkt. Sonst weglassen und `note`. |
| Disziplin ist ausgelaufen/gestrichen laut Dokument | Eintrag trotzdem aufnehmen, `note` „ausgelaufen“ mit Fundstelle. |
| Zwei Dokumente nennen verschiedene Fassungen derselben Regel | Die neuere Fassung, Eintrag im Prüfbericht. |
| Regel betrifft ein Merkmal, für das es in Abschnitt 4 kein Feld gibt (Kaliber, Hülsenlänge, Abzugsart) | Nichts in die JSON-Datei. Im Prüfbericht unter „Regeln ohne Feld“ sammeln. |

## 8. JSON-Datei

Dateiname: `katalog-<kürzel in Kleinbuchstaben>.json`. Kodierung UTF-8, ohne BOM, mit Einrückung von 2 Leerzeichen, **ohne Kommentare**.

```json
{
  "format": "schiessbuch-katalog",
  "version": 1,
  "verband": "KÜRZEL",
  "stand": "MM/JJJJ",
  "disziplinen": [ { ... }, { ... } ]
}
```

- `verband`: Kürzel des Verbands (z. B. `BDS`), großgeschrieben, ohne Leerzeichen.
- `stand`: Monat und Jahr der **neuesten** verwendeten Fassung des Handbuchs (z. B. `"07/2026"`).
- `disziplinen`: sortiert nach `nr` (Zahlen numerisch, sonst alphabetisch), jede `nr` und jede `nr2` kommt in der gesamten Datei **genau einmal** vor.
- Wahrheitswerte als `true`/`false` (ohne Anführungszeichen), Zahlen ohne Anführungszeichen, Texte mit Anführungszeichen.

### Beispiel (erfundene Daten, **nicht** übernehmen)

Dokumenttext (Kurzwaffe): „Kennziffer 9101 – Präzision 25 m. Pistole bis 9 mm. Max. Gewicht 1,4 kg. Abzug 1000 g. Offene Visierung. Kompensator nicht erlaubt. Griff: einseitig geformt. 20 Schuss, Ringe.“

```json
{ "nr": "9101", "titel": "Präzision 25 m", "waffe": "Pistole bis 9 mm", "art": "KW", "einheit": "ringe",
  "schuss": 20, "maxGew": 1400, "abzug": 1000, "visier": "offen", "komp": "nein", "griff": "einseitig" }
```

Dokumenttext (Langwaffe): „Kennziffer 9205 – Zielfernrohrgewehr KK. Max. Gewicht 6,5 kg. Abzug beliebig. Visierung: Optik bis 12x Vergrößerung. Schaft handelsüblich. Anschlag liegend aufgelegt. Riemen: –.“

```json
{ "nr": "9205", "titel": "Zielfernrohrgewehr KK", "art": "LW", "maxGew": 6500, "visier": "optik", "erl": "z",
  "vergr": { "max": 12 }, "schaft": "handel", "anschlag": "aufgelegt", "riemen": false, "zb": 1 }
```

(`abzug` fehlt, weil „beliebig“. `zb: 1` nur, weil das Dokument aufgelegt mit Zweibein zulässt.)

Dokumenttext (Parcours, beide Waffenarten): „Kennziffer 9301 – Parcours Standard. Halbautomatische Pistolen mit einer Magazinkapazität von mindestens 5 Patronen, höchstens 20. Lauflänge mindestens 76,2 mm. Offene Visierung. Kompensatoren nicht erlaubt. Wertung nach Zeit.“

```json
{ "nr": "9301", "titel": "Parcours Standard", "art": "KW", "einheit": "punkte", "lauf": { "min": 7.62 },
  "visier": "offen", "komp": "nein", "bauart": ["pistole"], "mag": { "min": 5, "max": 20 } }
```

Dokumenttext (zwei Waffenarten): „Kennziffer 9302 – Parcours Büchse. Halbautomatische Büchsen und Pistolen mit Anschlagschaft, Magazinkapazität mindestens 5 Patronen.“

```json
{ "nr": "9302", "titel": "Parcours Büchse", "art": "LW", "artAuch": ["KW"], "bauart": ["selbstlader", "pistole-as"], "mag": { "min": 5 } }
```

## 9. Prüfbericht und Ausgabe

**Datei 2:** `pruefbericht-<kürzel>.md`, genau mit diesen Überschriften in dieser Reihenfolge:

1. **Quellen** – jedes Dokument mit Titel, Fassung, Seitenzahl; fehlende Dokumente.
2. **Zahlen** – Soll (Anzahl Disziplinen im Inventar), Ist (Anzahl Einträge in der JSON-Datei), davon `KW`, `LW`, `SG`; wie viele Einträge ohne jedes Regelfeld.
3. **Abweichungen Handbuch zu Kennziffernliste** – Tabelle: Kennziffer, Feld, Liste, Handbuch, Fundstelle.
4. **Gesplittete Kennziffern** – Tabelle: Kennziffer, abweichendes Feld.
5. **Unsichere Werte** – Tabelle: Kennziffer, Feld, Originalwortlaut, Grund, was du getan hast (weggelassen).
6. **Regeln ohne Feld** – Tabelle: Merkmal, Fundstelle, betroffene Kennziffern.
7. **Nicht ausgewertet** – Disziplinen oder Dokumente, bei denen eine Quelle fehlte.
8. **Selbstprüfung** – Tabelle Abschnitt 10 mit Ergebnis je Punkt (bestanden/nicht bestanden).
9. **Fundstellen** – Tabelle aller gesetzten Regelfelder: Kennziffer, Feld, Wert, Abschnitt/Seite des Dokuments.
10. **Entscheidungen für den Nutzer** – Liste aller Punkte, über die der Nutzer entscheiden muss (nur eine Zeile je Punkt).

**Schlussabsatz der Antwort** (nach den zwei Dateien, höchstens drei Sätze): Anzahl Disziplinen, ob alle Selbstprüfungen bestanden sind, Anzahl der Punkte unter „Entscheidungen für den Nutzer“.

## 10. Selbstprüfung (vor der Ausgabe, alle Punkte Pflicht)

| Nr | Prüfung |
|---|---|
| 1 | Die JSON-Datei ist syntaktisch gültig und wurde geparst. |
| 2 | Soll = Ist (Anzahl Kennziffern im Inventar = Einträge plus `nr2`-Kennziffern). Weicht es ab, ist jede fehlende Kennziffer einzeln im Bericht genannt. |
| 3 | Jede `nr` und `nr2` kommt genau einmal vor. |
| 4 | Es gibt keine anderen Feldnamen als in Abschnitt 4, keine `null`-Werte, keine leeren Texte, keine Zahl `0` als „kein Wert“. |
| 5 | Alle `maxGew`, `abzug` sind ganze Zahlen in Gramm, größer als 0. Kein Wert unter 100 für `maxGew` (sonst vermutlich kg statt g). |
| 6 | `erl` ist nur `o`, `od`, `z`, `zd` oder `odz`; `anschlag`, `schaft`, `art`, `wbk`, `einheit`, `visier`, `komp`, `griff` nur aus den erlaubten Werten; `bauart` nur mit Werten aus Abschnitt 4.5, `mag.min` und `mag.max` ganze Zahlen größer als 0 (`min` nicht größer als `max`). |
| 7 | `erl`, `vergr`, `anschlag`, `schaft`, `riemen`, `zb`, `koppler`, `opt`, `orig` stehen nur bei `art` = `LW`; `komp`, `griff`, `fk`, `fk30`, `keinBed` nur bei `art` = `KW`; `bauart`, `mag` und `artAuch` bei beiden Waffenarten, `artAuch` nennt nie dieselbe Art wie `art`. |
| 8 | Stichprobe: mindestens 10 Disziplinen (und alle Disziplinen mit `note`) wurden erneut mit der Dokumenttabelle verglichen, jeder Wert stimmt. |
| 9 | Jedes gesetzte Regelfeld hat eine Zeile in „Fundstellen“. |
| 10 | Jedes weggelassene Feld, das das Dokument eigentlich nennt (Widerspruch, Unklarheit), steht unter „Unsichere Werte“. |

Besteht ein Punkt nicht, behebe den Fehler und prüfe erneut. Geht es nicht, schreibe „nicht bestanden“ mit Begründung in den Bericht und liefere trotzdem beide Dateien.
