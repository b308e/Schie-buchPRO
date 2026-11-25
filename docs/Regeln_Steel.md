# Steel Challenge (BDS-SC) – Regeln und Umsetzung – Version 1.6.0

Stand der Auswertung: 25.11.2026; umgesetzt in Version 1.6.0. Der Abschnitt „Entscheidungen und Umsetzung“ gilt vor allem anderen; der Rest ist die Regelauswertung mit Fundstellen. Die Steel Challenge ist der erste Teil des BDS, der als eigener Katalogteil (BDS-SC) geführt wird.

## Entscheidungen und Umsetzung (Version 1.6.0)

**Entscheidungen des Nutzers**

1. **Steel und Western sind wie ein eigener Verband zu behandeln.** Beide gehören zum BDS, sind aber nicht standardmäßig geladen. In der App wählt man sie unter Menü › Verbände & Kataloge dazu.
2. **Abkürzungen:** Was bisher aus dem BDS bekannt war, ist das BDS-Standardprogramm, abgekürzt **BDS-SP**. Steel Challenge heißt **BDS-SC**, Western **BDS-W**.
3. **Reihenfolge:** zuerst Steel, danach Western (dafür fehlt noch das Handbuch).
4. **Grundsätze wie bei Kurz- und Langwaffen:** Das Sporthandbuch geht der Kennziffernliste vor. Die App gibt nur **Hinweise** und sperrt nie eine Waffe. Ist ein Wert an der Waffe oder in der Regel nicht erfasst, gibt es keinen Hinweis.

**Umsetzung:** Die zwölf Divisions stehen als eigener Katalogteil `src/data/katalog/bds-sc.js` (erzeugt aus der Tabelle in `tools/gen-steel.mjs`). Jede Disziplin trägt zusätzlich zu den bekannten Regelfeldern die neuen Felder `bauart`, `mag` (Magazin- bzw. Trommelkapazität), `kal` (Kaliberregel, nur eingebaut) und bei vier Gewehr-Divisions `artAuch: ["KW"]`. Die Waffe hat neu *Bauart*, *Magazin-/Trommelkapazität* und bei Kurzwaffen das Zubehör *Anschlagschaft*. Hinweislogik in `SB.disc.check`, Kurzinfo in `SB.disc.quick`. Tests: `tools/test/e11.mjs` (Regeln), `tools/test/e10.mjs` (Katalogteile).

## Quelle

| Kürzel | Dokument | Stand |
|---|---|---|
| **SHB-SC** | BDS Sporthandbuch Steel Challenge (`shb_sc_15-10-2025.pdf`, 24 Seiten) | Fassung des BVA-Genehmigungsbescheids vom 25.09.2025, Red. 15.10.2025 |
| **Liste** | BDS Kennziffernliste (07/2026) | enthält zehn der zwölf Steel-Kennziffern (10008 und 10010 fehlen dort) |

Die Werte der Liste für Steel sind durch die Werte des Handbuchs ersetzt. Ein Kommentar zum Sporthandbuch Steel liegt nicht vor.

---

## 1. Die zwölf Divisions im Handbuch (SC 3.01)

**Open** heißt: alles, was nicht die Voraussetzungen der zugehörigen Standard-Division erfüllt (z. B. Optik, Kompensator). **Standard** verlangt offene Visierung (nur Kimme und Korn) und verbietet Mündungsbremsen, Kompensatoren und Porting. In allen Divisions gilt „Abzugswiderstand: beliebig“ und „kein Mindestfaktor“ (siehe Punkt 2 bei den offenen Fragen). Das Kaliber richtet sich nach Anhang SC B.

| Fundstelle | Kennziffer | Division | Waffen laut Handbuch | Lauflänge | Visierung | Magazin / Trommel |
|---|---|---|---|---|---|---|
| SC 3.01.1 | 10001 | Open Pistol | halbautomatische Pistolen, die nicht Standard Pistol entsprechen | min. 76,2 mm | beliebig | min. 5, max. 20 (SC 3.02) |
| SC 3.01.2 | 10002 | Open Revolver | Double-Action-Revolver, die nicht Standard Revolver entsprechen | min. 76,2 mm | beliebig | min. 5 |
| SC 3.01.3 | 10003 | Standard Pistol | halbautomatische Pistolen | min. 76,2 mm | offen, kein Kompensator | min. 5, max. 20 (SC 3.02) |
| SC 3.01.4 | 10004 | Standard Revolver | Double-Action-Revolver | min. 76,2 mm | offen, kein Kompensator | min. 5 |
| SC 3.01.5 | 10005 | Open Rimfire Pistol | halbautomatische Pistolen und Double-Action-Revolver, die nicht Standard Rimfire entsprechen | min. 76,2 mm | beliebig | min. 5 |
| SC 3.01.6 | 10006 | Standard Rimfire Pistol | halbautomatische Pistolen und Double-Action-Revolver | min. 76,2 mm | offen, kein Kompensator | min. 5 |
| SC 3.01.7 | 10007 | Open Semi Auto Rifle | halbautomatische Büchsen und Pistolen mit Anschlagschaft, die nicht Standard Semi Auto entsprechen | min. 76,2 mm | beliebig | min. 5, max. 10 (SC 3.02) |
| SC 3.01.8 | 10008 | Open Manual Rifle | Repetier-Büchsen, die nicht Standard Manual entsprechen | **keine Angabe** | beliebig | min. 5 |
| SC 3.01.9 | 10009 | Standard Semi Auto Rifle | halbautomatische Büchsen und Pistolen mit Anschlagschaft | min. 76,2 mm | offen, kein Kompensator | min. 5, max. 10 (SC 3.02) |
| SC 3.01.10 | 10010 | Standard Manual Rifle | Repetier-Büchsen | **keine Angabe** | offen, kein Kompensator | min. 5 |
| SC 3.01.11 | 10011 | Open Rimfire Rifle | halbautomatische Büchsen und Pistolen mit Anschlagschaft, die nicht Standard Rimfire Rifle entsprechen | min. 76,2 mm | beliebig | min. 5, max. 10 (SC 3.02, siehe Punkt 1) |
| SC 3.01.12 | 10012 | Standard Rimfire Rifle | halbautomatische Büchsen und Pistolen mit Anschlagschaft | min. 76,2 mm | offen, kein Kompensator | min. 5, max. 10 (SC 3.02) |

**Kaliber (Anhang SC B):**

- Zentralfeuer (10001–10004 und 10007–10010): 9x19 (9 mm Para, 9 mm Luger), 9x21, 9x23, .38 Super Auto, .38 Special, .38 S&W, .40 S&W, .44 Special, .45 ACP, .45 Long Colt und „sonstige durch den Range Master einer Veranstaltung überprüften und zugelassenen Kaliber“. Der minimale Faktor wird auf 100 und die maximale Energie auf 1300 Joule begrenzt.
- Rimfire (10005, 10006, 10011, 10012): nur .22 lr / 5,6 mm, Energie mindestens 120 und höchstens 200 Joule. Keine Munition vom Typ .22 Z, .22 short, .22 Win. Mag. (.22 WMR) oder vergleichbarer Magnum-Munition.
- Alle Divisions: massestabile Deformationsgeschosse aus Kupferlegierungen (Vollgeschosse) sind verboten, Ausnahme (Voll-)Bleigeschosse.

**Start und Anschlag (SC 4.02, 4.03):**

| Kennziffern | Start | Anschlag |
|---|---|---|
| 10001–10004 | im Holster, geladen und gesichert, Hände über Schulterniveau | stehend freihändig, ein- oder beidhändig, Schussarm und Handgelenk ohne Hilfsmittel |
| 10005, 10006 | Voranschlag auf den Haltepunkt (3 m vor der Schießbox) | stehend freihändig, ein- oder beidhändig |
| 10007–10012 | Voranschlag auf den Haltepunkt | stehend freihändig im Schulteranschlag, Arme und Waffe ohne Hilfsmittel |

**Wertung (SC 4.01):** Eine Stage hat fünf Stahlziele (vier Plates und eine Stopp-Plate) und wird fünfmal geschossen (5 Strings; „Outer Limits“ nur viermal). Der letzte Schuss stoppt die Zeit (Hundertstelsekunde). Die Summe der besten vier Strings („Outer Limits“: der besten drei) ergibt die Stage-Zeit, die Summe der Stage-Zeiten die Gesamtzeit; die niedrigste Gesamtzeit gewinnt. Ein String darf einschließlich Strafzeiten höchstens 30 Sekunden dauern.

---

## 2. Umsetzung in der App

### Werte je Disziplin

| Kennziffer | Art | auch Kurzwaffe | WBK (abgeleitet) | Bauart (zulässig) | Magazin / Trommel | Lauf | Visierung | Kompensator |
|---|---|---|---|---|---|---|---|---|
| 10001 | KW | – | grün | Pistole | 5–20 | min. 7,62 cm | beliebig | erlaubt |
| 10002 | KW | – | grün | Revolver (Double Action) | min. 5 | min. 7,62 cm | beliebig | erlaubt |
| 10003 | KW | – | grün | Pistole | 5–20 | min. 7,62 cm | offen | nicht erlaubt |
| 10004 | KW | – | grün | Revolver (Double Action) | min. 5 | min. 7,62 cm | offen | nicht erlaubt |
| 10005 | KW | – | grün | Pistole, Revolver (Double Action) | min. 5 | min. 7,62 cm | beliebig | erlaubt |
| 10006 | KW | – | grün | Pistole, Revolver (Double Action) | min. 5 | min. 7,62 cm | offen | nicht erlaubt |
| 10007 | LW | ja | grün\* | Selbstlader, Pistole mit Anschlagschaft | 5–10 | min. 7,62 cm | offen, Diopter, Optik | erlaubt |
| 10008 | LW | – | gelb\* | Repetierer | min. 5 | keine Vorgabe | offen, Diopter, Optik | erlaubt |
| 10009 | LW | ja | grün\* | Selbstlader, Pistole mit Anschlagschaft | 5–10 | min. 7,62 cm | nur offen | nicht erlaubt |
| 10010 | LW | – | gelb\* | Repetierer | min. 5 | keine Vorgabe | nur offen | nicht erlaubt |
| 10011 | LW | ja | grün\* | Selbstlader, Pistole mit Anschlagschaft | 5–10 | min. 7,62 cm | offen, Diopter, Optik | erlaubt |
| 10012 | LW | ja | grün\* | Selbstlader, Pistole mit Anschlagschaft | 5–10 | min. 7,62 cm | nur offen | nicht erlaubt |

\* WBK-Einstufung aus der Waffenart abgeleitet (das Handbuch nennt sie nicht), in der Disziplinenliste mit \* markiert. Kaliberregel: Zentralfeuer bei 10001–10004 und 10007–10010, Rimfire bei 10005, 10006, 10011, 10012. Zweibein ist bei allen sechs Gewehr-Divisions (10007–10012) nicht erlaubt. Die Einheit ist als Platzhalter „Punkte“ gesetzt (siehe Punkt 4).

### Hinweise im Schießbuch (nur Hinweise, nie Sperre)

Ein Hinweis erscheint nur, wenn Disziplin und Waffe den Wert haben. Ein leeres Waffenfeld bleibt ohne Hinweis.

| Merkmal | Hinweis, wenn … | Fundstelle |
|---|---|---|
| Lauflänge | die Waffe unter 7,62 cm Lauflänge hat (nicht bei 10008 und 10010) | SC 3.01 |
| Bauart | die eingetragene Bauart nicht zur Disziplin passt (z. B. Revolver nur Single Action oder Repetierer in einer Pistolen-Division; eine Pistole mit montiertem Anschlagschaft in 10001–10006 als Langwaffe) | SC 3.01 |
| Magazin / Trommel | die Kapazität unter dem Mindestwert oder über dem Höchstwert der Disziplin liegt | SC 3.01, 3.02 |
| Visierung | in den Standard-Divisions Optik oder Rotpunkt eingetragen oder montiert ist (bei Gewehren auch Diopter); wie bei den anderen Disziplinen darf die Optik abgenommen oder unbrauchbar gemacht werden | SC 3.01.3, 3.01.4, 3.01.6, 3.01.9, 3.01.10, 3.01.12 |
| Kompensator | in den Standard-Divisions ein abnehmbarer Kompensator eingetragen ist (muss entfernt werden) oder ein fester (nicht erlaubt; in den Open-Divisions zulässig) | SC 3.01 |
| Kaliber, Zentralfeuer | das Kaliber nicht in der Liste des Anhangs SC B steht – nur als **Information**, weil der Range Master weitere zulassen kann | Anhang SC B |
| Kaliber, Rimfire | nicht .22 lr / 5,6 mm eingetragen ist (auch .22 short, .22 Z, .22 WMR) | Anhang SC B |
| Zweibein | an einer Büchse ein Zweibein als montiert eingetragen ist | SC 4.03 |
| Waffenart | in 10001–10006 eine Langwaffe, in 10008 und 10010 eine Kurzwaffe gewählt ist; in 10007, 10009, 10011, 10012 sind Kurzwaffen zulässig (Pistole mit Anschlagschaft) | SC 3.01.7–12, 3.02 |

**Kurzinfo der Disziplin** (im Eintrag): Bauart, Magazin/Trommel, Kaliber, Faktor/Energie (mit dem Hinweis auf den Widerspruch, Punkt 2), außerdem Start, Anschlag und die Wertung nach Zeit als Notiztext.

**Nicht geprüft** (die App hat dafür kein Feld): Munition, Faktor, Energie, Kupfer-Vollgeschosse, Zustand des Holsters, Stages, Strafzeiten.

---

## 3. Auslegungen und offene Punkte

1. **SC 3.02, doppelter Verweis.** Der Text lautet „SC 3.01.07 / SC 3.01.09 / SC 3.01.12 / SC 3.01.12 maximale Magazinkapazität: 10 Patronen“. Die Nummer 3.01.12 steht zweimal; die App liest die erste als **3.01.11**, damit gilt die Grenze von 10 Patronen auch für Open Rimfire Rifle (10011). Für Revolver (10002, 10004), Rimfire-Pistolen (10005, 10006) und Repetierer (10008, 10010) nennt SC 3.02 keine Obergrenze; dort gilt nur der Mindestwert 5.
2. **Mindestfaktor.** SC 3.01 nennt bei allen Divisions mit Zentralfeuer „kein Mindestfaktor“, Anhang SC B dagegen „der minimale Faktor wird auf 100 … begrenzt“. Die App prüft beides nicht (die Waffe hat kein Munitionsfeld) und zeigt in der Kurzinfo den Wert des Anhangs mit dem Hinweis auf den Widerspruch.
3. **Nummerierung im Anhang SC B.** Die Liste der Divisions im Anhang nennt „SC 3.01.2 Standard Pistol“ und „SC 3.01.3 Open Revolver“, in SC 3.01 steht es umgekehrt. Beide Listen umfassen dieselben acht Divisions; die Umsetzung folgt SC 3.01.
4. **Zeitwertung.** Das Ergebnis der Steel Challenge ist eine **Zeit** (Gesamtzeit in Sekunden, niedriger ist besser); die App kennt bisher Ringe, Treffer und Punkte. Als Platzhalter tragen die Divisions die Einheit „Punkte“ und einen Hinweistext. Wer Zeiten einträgt, nimmt die Gesamtzeit je Termin; Durchschnitt, Bestleistung und Diagramm der Statistik gehen dann von „höher ist besser“ aus. **Vorschlag:** eigene Einheit „Zeit (s)“ mit einer Nachkommastelle bis auf die Hundertstelsekunde, bei der der niedrigste Wert die Bestleistung ist; Eingabe je Stage und String (fünf Strings, die vier besten zählen) wäre ein weiterer Ausbauschritt. Entscheidung offen.
5. **Pistole mit Anschlagschaft.** Nach SC 3.02 gelten Pistolen im Anschlagschaft „aus Gründen der Gleichberechtigung als Langwaffen“. Die Gewehr-Divisions 10007, 10009, 10011, 10012 sind deshalb Langwaffen-Disziplinen mit `artAuch: ["KW"]`. In der Waffe zählt eine Pistole mit montiertem Zubehör „Anschlagschaft“ als „Pistole mit Anschlagschaft“ (Bauart `pistole-as`). Eine Pistole ohne montierten Schaft ist in 10007–10012 eine Pistole (Hinweis zur Bauart) und in 10001–10006 passend.
6. **WBK-Einstufung.** Das Handbuch nennt keine Waffenbesitzkarte. Nach der Regel der App: Kurzwaffen grün, Langwaffen nach Verschlussart (Selbstlader grün, Repetierer gelb). Die Langwaffen-Divisions sind mit \* markiert und sollten gegen die Praxis des Vereins geprüft werden.
7. **10008 und 10010.** Beide Divisions stehen im Handbuch, aber nicht in der Kennziffernliste. Sie sind aus dem Handbuch ergänzt. Das Handbuch nennt für Repetier-Büchsen keine Lauflänge; die App gibt dort keinen Lauflängen-Hinweis.
8. **Kaliberliste nicht abschließend.** Anhang SC B lässt „sonstige durch den Range Master … zugelassene Kaliber“ zu. Bei Zentralfeuer gibt die App deshalb nur eine Information. Die Kalibererkennung liest die Schreibweisen aus dem Waffenfeld (z. B. „9 mm Luger“, „9x19“, „.45 ACP“, „.38 Spl“); eine unbekannte Schreibweise erzeugt höchstens diese Information.
9. **„Visierung: beliebig“** wird bei den Gewehr-Divisions als „offen, Diopter und Optik/Rotpunkt erlaubt“ gelesen, **„offene Visierung (nur Kimme und Korn)“** als „nur offen“, also ohne Diopter und ohne Optik; das entspricht der Langwaffen-Logik des BDS-Standardprogramms. Bei den Pistolen- und Revolver-Divisions gilt die Kurzwaffen-Logik der App (nur offen oder beliebig; ein Diopter zählt dort als offene Visierung).
10. **Magazinkapazität.** Das Handbuch spricht von der Kapazität des Magazins bzw. der Trommel (SC 3.01) und für Pistolen im Anschlagschaft von der „Anzahl der zu ladenden Patronen“ (SC 3.02). Die App vergleicht das Waffenfeld *Magazin-/Trommelkapazität* mit der Grenze.
11. **Double Action.** Die Revolver-Divisions verlangen Double-Action-Revolver. Ein Revolver, der in der Waffe als „nur Single Action“ eingetragen ist, löst deshalb in 10002, 10004, 10005 und 10006 einen Hinweis aus.
12. **Nicht umgesetzt:** Stage-Beschreibungen und Zielmedien (Anhang SC A), Match Levels (Anhang SC: Zahl der Stages, Schießleiter oder RO, Range Master), Categories (Junior, Lady, Senior, Super Senior, Grand Senior) und Teamwertung (drei Schützen, Mindestmeldungen), Disqualifikationen und Strafzeiten.
13. **Western** (BDS-W) steht als eigener Teil im Katalog, aber nur mit den Angaben der Kennziffernliste. Für Regeln fehlt das Handbuch Western.

## 4. Fragen an dich

1. **Zeitwertung:** Soll es die Einheit „Zeit (s)“ geben (niedrigste Zeit = Bestleistung, Eingabe der Gesamtzeit oder je Stage und String)? Bis dahin bleibt der Platzhalter „Punkte“.
2. **Handbuch Western:** Sobald es vorliegt, werten wir es wie das Steel-Handbuch aus und ergänzen BDS-W um Regelwerte.
