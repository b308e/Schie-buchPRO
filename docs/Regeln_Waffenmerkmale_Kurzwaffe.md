# Waffenmerkmale und Disziplinregeln – Kurzwaffe (BDS) – umgesetzt in Version 1.4.0

Stand der Auswertung: 21.11.2026; umgesetzt in Version 1.4.0 (22.11.2026). Der Abschnitt „Entscheidungen und Umsetzung“ gilt vor allem anderen; der Rest ist die Regelauswertung mit Fundstellen.

## Entscheidungen und Umsetzung (Version 1.4.0)

**Entscheidungen des Nutzers**

1. **Visierung:** Eine Waffe darf offene Visierung und höchstens eine Optik (Zielfernrohr oder Rotpunkt, nicht beides) tragen. Es darf immer nur eine Visierung nutzbar sein. Der Schütze darf die Optik vor dem Wettkampf abmontieren oder unbrauchbar machen; die App weist darauf hin.
2. **Kompensator:** nur in der Freien Klasse; sonst entfernen. Lässt er sich nicht entfernen, ist die Waffe Freie Klasse.
3. **Formgriff:** ein Griff, der nicht richtig mit der schwachen Hand geführt werden kann. Bei Mehrdistanz genügt ein annähernd gleich geformter Griff mit sicherem Handling. Für Freie Klasse Mehrdistanz gilt dasselbe als Auslegung (das Handbuch ist dort nicht eindeutig).
4. **Freie Klasse mind. .30 (K 2.07):** mindestens eines der Merkmale Optik, Kompensator, Formgriff oder für die Standardklasse zu hohes Gewicht muss vorliegen.
5. **Katalog:** die fünf fehlenden Disziplinen ergänzen und abweichende Werte nach Handbuch korrigieren (erledigt, 389 Einträge).
6. **Später:** Lauflängen und Visierlänge als Hinweise (Frage 4, offen), Langwaffen, Steel Challenge, Western.

**Umsetzung:** Waffe mit Feldern `kompensator` (nicht angegeben, nein, abnehmbar, fest) und `griff` (nicht angegeben, Standard, einseitig, Formgriff); Disziplin mit optionalen Regelfeldern `fk`, `fk30`, `komp`, `griff`, `keinBed` und Visier-Info; Hinweislogik in `SB.disc.check`, Gewichtsgrenze der Standardklasse in `SB.disc.fkGewicht`. Tests: `tools/test/e8.mjs`.

**Bekannte Grenzen:** Die Gewichtsgrenze der Standardklasse ist als niedrigster Standardwert der Gruppe angenähert (Dienst-, Anschlagschaft-, Single-Action-Disziplinen und Werte unter 4 ausgenommen). Diopter zählt als offene Visierung. Der Hinweis zu offener Visierung neben Optik folgt der Regel „nur eine nutzbar“ und steht so nicht wörtlich im Handbuch. Fehlt eine Angabe an der Waffe, gibt es keinen Hinweis.

## Quellen (alle von dir bereitgestellt)

| Kürzel | Dokument | Stand |
|---|---|---|
| **SHB-K** | BDS Sporthandbuch Kurzwaffen (`2026_07_shb_k_final_x.pdf`, 40 Seiten) | Fassung des BVA-Genehmigungsbescheids vom 30.06.2026 |
| **Komm.** | Kommentar zum BDS SHB (`2026_11_09_shb_kommentar_shb2027.pdf`, 77 Seiten, Kurz- und Langwaffen) | Stand 05.08.2026 |

**Noch nicht geprüft** (liegen nicht vor): SHB Langwaffen, Handbuch Steel Challenge, Handbuch Western. Der Kommentar enthält einzelne Langwaffen-Antworten, die ich dort noch nicht ausgewertet habe.

Grundsatz bleibt: Die App gibt nur **Hinweise**, schließt nie eine Waffe aus. Ist ein Merkmal an der Waffe oder eine Regel an der Disziplin nicht erfasst, gibt es keinen Hinweis.

---

## 1. Visierung

### Regeln

| Regel | Inhalt | Fundstelle |
|---|---|---|
| Offene Visierung | Nur Kimme und Korn, zweiteilig, ohne Linse; Korn hinter der Laufmündung. Kimme fest oder verstellbar. | SHB-K K 2.04 |
| Ghostring, „Snake-Eye“ | zählen bei Kurzwaffen als **offene** Visierung | Komm. FAQ S. 28 |
| „See-All-Open-Sight“ | zählt **nicht** als offene Visierung | Komm. FAQ S. 28 |
| „beliebig“ | Zielfernrohr beliebiger Vergrößerung und Leuchtpunktgerät (elektronisch) sind erlaubt, offene Visierung auch | SHB-K K 2.05 |
| „beliebige Optik“ | **nur** Zielfernrohr oder elektronische Zielvorrichtung, keine offene Visierung | SHB-K K 2.05 |
| Freie Klasse .22 mit Optik | Waffe **muss** optische oder elektronische Visierung haben | SHB-K K 2.06 |
| Mehrere Optiken | zwei oder mehr optische Visierungen gleichzeitig (z. B. Rotpunkt plus Zielfernrohr) sind bei allen Standarddisziplinen nicht zugelassen, auch nicht seitlich versetzt | Komm. FAQ S. 28 |
| Optik an der Waffe, Disziplin „nur offen“ | Der Schütze muss **sicherstellen, dass die Optik zuverlässig abgedeckt ist**. Abmontieren ist nicht verlangt. | Komm. FAQ S. 28 |
| Mindestvisierlänge | 145 mm bei Pistolen des Standardprogramms, **nicht** bei Optik, Dienstsportpistole (\*14) und Dienstpistole 2 (\*24) | SHB-K K 2.03 |

### Zuordnung zu den Disziplinen (Tabellen „Art des Visiers“)

| Gruppe | Kennziffern | Visierung laut Handbuch |
|---|---|---|
| Standard | 1001–1009 / 1101–1109, 1201–1209, 1301, 1306, 1401, 1403, 1406, 1408 | offen |
| Freie Klasse .22 / .32 offene Visierung | 1010/1110, 1015/1115, 1210, 1410, 1418, 1510, 1518 | offen |
| Freie Klasse .22 **mit Optik** | 1012/1112, 1212, 1419, 1420, 1519, 1520, 1523 | beliebige Optik (K 2.05) / optisch oder elektronisch (K 2.06) |
| Freie Klasse mind. .30 / 7,62 | 1011/1111, 1211, 1316, 1317, 1416, 1417 | **beliebig** (K 2.07) |
| Pistole mit Anschlagschaft | 1321, 1421 offen; 1322, 1422 beliebig | siehe Tabelle; **keine Bedürfnisbescheinigungen** (K 2.01.5) |
| Dienstsport | 1014/1114, 1214 | offen, **keine Mikrometervisierung**, nur serienmäßige Visiere |
| Dienstpistole 2 | 1224, 1324 | offen, **keine Höhenverstellung** (nur feste Kimme oder Seitenverstellung) |
| Mehrdistanz Revolver unter 4 Zoll | 1205 | offen, **höhen- und seitenverstellbar** vorgeschrieben |
| Speed Single Action-Revolver | 1413 | offen, **nicht verstellbar**, kein nachträgliches Anbringen einer starren Visierung |

### Zu deinen Annahmen

- „Optik ist BDS Freie Klasse“: **stimmt im Kern.** Dazu kommen die Anschlagschaft-Disziplinen 1322 und 1422 mit optischer Visierung.
- „Der Schütze nimmt die Visierung ab“: Das Handbuch verlangt das **nicht**. Es reicht, wenn die Optik zuverlässig abgedeckt ist. Der Hinweis sollte deshalb „abmontieren **oder** zuverlässig abdecken“ lauten.
- „Im DSB ist Optik ausgeschlossen“: **für alle 28 DSB-Kurzwaffendisziplinen im Katalog stimmt das** (Kimme/Korn). Bei DSB-**Langwaffen** gilt es nicht allgemein: 1.36, 1.41, 1.42, 1.43 und 1.44 erlauben Zielfernrohr.

---

## 2. Kompensator / Mündungsbremse

| Regel | Fundstelle |
|---|---|
| **Erlaubt nur in den Disziplinen der Freien Klasse**, in allen anderen Disziplinen nicht erlaubt. | SHB-K K 2.08 |
| Dienstsport (\*14): „Mündungsbremsen: nicht erlaubt“. | Komm. Anhang 2 S. 37 |
| Dienstpistole 2 (\*24): keine Anbauteile wie Laufgewichte. | SHB-K K 2.01.2 |
| Zulässige, einfach entfernbare Kompensatoren werden bei der Lauflänge nicht mitgemessen. | SHB-K K 2.02 |
| Im Wettkampf darf die Mündungsbremse nur bei Waffenstörung und mit Zustimmung der Aufsicht getauscht werden. | SHB-K K 1.16 |
| Wechselchokes für Flinten gelten als Kompensator (Langwaffe, nur der Vollständigkeit halber). | Komm. FAQ S. 68 |

„Freie Klasse“ umfasst: 1010–1012 / 1015, 1110–1112 / 1115, 1210–1212, 1316, 1317, 1410, 1416–1420, 1510–1520, 1523. Die Anschlagschaft-Disziplinen 1321/1322/1421/1422 tragen „Freie Klasse“ nicht im Namen. Für sie gilt K 2.08 daher im Wortlaut **nicht** (Kompensator nicht erlaubt).

---

## 3. Griff

Drei Griffarten nach Handbuch und Kommentar:

| Griffart | Beschreibung | Wo erlaubt |
|---|---|---|
| **Standardgriff** | Original oder Griffschalen mit Fingerrillen, **beidseitig gleich oder fast gleich** gestaltet | alle Kurzwaffen-Disziplinen **inkl. Mehrdistanz** |
| **Einseitig geformter Griff** | z. B. mit Daumenauflage, erkennbar Rechts- oder Linksgriff; gilt **nicht** als Formgriff | alle Disziplinen **außer Mehrdistanz** (Komm. S. 20) |
| **Formgriff mit Handballen- oder Handgelenkauflage** | verstellbare oder orthopädisch geformte Griffschalen | nur **Freie Klasse** (K 2.13, K 5.12), **nicht** bei Mehrdistanz (siehe Frage 2) |

Weitere Griffregeln: Zusatzgriffe für die unterstützende Hand sind nicht zulässig (Ausnahme: Vorderschaftgriff bei Pistolen mit Anschlagschaft, max. 150 mm). Daumenauflagen für die unterstützende Hand und Sicherungsflügel mit Kanten sind zulässig. Ein handelsüblicher Magazintrichter gilt nicht als Handballenauflage. Dienstsport (\*14): Griffschalen wie das Original. KK-Fallscheibe: „in allen Disziplinen beliebige Griffe, auch Formgriffe“ (K 5.12).

---

## 4. Besonderheit Freie Klasse mind. .30 / 7,62 (K 2.07)

Eingesetzt werden dürfen nur Waffen, die mindestens eines davon haben: **Optik**, **Kompensator**, **Optik plus Kompensator**, **Formgriff**, oder die wegen anderer technischer Daten (z. B. zu hohes Gewicht) in keiner anderen Disziplin der Gruppe einsetzbar sind. Zusätzlich montierte Gewichte nur, wenn sie nicht mit handelsüblichem Werkzeug schnell abnehmbar sind (Siegel- oder Nagellack genügt, Komm. S. 16).

Das ist genau der Zusammenhang, den du beschrieben hast: Optik, Kompensator und Formgriff sind die Merkmale, die eine Waffe zur Freien Klasse machen.

---

## 5. Vorschlag Datenmodell und Hinweise (Teil 2 und 3)

### Waffe (alle Felder optional, leer = nicht angegeben = kein Hinweis)

- **Visierung:** offene Visierung (ja/nein) und **eine** Optik (keine / Zielfernrohr / Rotpunkt) – höchstens eine Optik. Bisherige Mehrfachauswahl wird migriert; „aktuell montiert“ bleibt.
- **Kompensator / Mündungsbremse:** nicht angegeben / nein / ja.
- **Griff:** nicht angegeben / Standard (beidseitig gleich) / einseitig geformt (Daumenauflage) / Formgriff mit Handballenauflage.

### Disziplin (aus dem Katalog)

Je Disziplin die Regeln **Visierung** (vorhanden), **Kompensator** (erlaubt/nicht) und **Griff** (bis Standard / bis einseitig / frei). Sie stehen als optionale Felder im Katalog, sodass Importdateien anderer Verbände eigene Regeln mitbringen können.

### Beispiele für Hinweistexte

- Visierung: „Die Disziplin verlangt offene Visierung. Die Optik muss abmontiert oder zuverlässig abgedeckt sein (Kommentar zum SHB).“
- Kompensator: „Kompensatoren sind nur in den Disziplinen der Freien Klasse erlaubt (K 2.08).“
- Griff: „Ein Formgriff mit Handballenauflage ist nur in der Freien Klasse erlaubt (K 2.13).“ / „Bei Mehrdistanz sind nur Griffe erlaubt, die beidseitig gleich gestaltet sind (K 2.13).“
- Freie Klasse .30: „Die Waffe zeigt keines der Merkmale Optik, Kompensator oder Formgriff (K 2.07). Ausnahme: wegen anderer technischer Daten in keiner anderen Disziplin einsetzbar.“

---

## 6. Abweichungen zwischen Katalog und Handbuch (beim Prüfen gefunden)

**Fehlende Disziplinen:** 1321, 1322, 1421, 1422, 1523 (Pistole mit Anschlagschaft). Sie stehen im Handbuch, aber nicht im Katalog. Für sie werden **keine Bedürfnisbescheinigungen** erteilt, das wäre für die Nachweise relevant.

**Abweichende Werte** (Katalog = Quelle deiner BDS-Liste; Handbuch = Fassung 30.06.2026):

| Kennziffer | Katalog | Handbuch |
|---|---|---|
| 1401 Speed Pistole Standardkaliber | max. 1400 g | **1500 g** |
| 1410, 1418 Speed Freie Klasse .22 offen | max. 1400 g | **beliebig** |
| 1416 Speed Freie Klasse Pistole mind. .30 | Mindestimpuls 112,5 | **125** |
| 1224, 1324 Dienstpistole 2 | Mindestimpuls „ohne“ | **125** |
| 1224, 1324 Titel | „Dienst-Sportpistole/-revolver 2“ | „Dienstpistole 2“ |

Alle übrigen verglichenen Werte (Gewicht, Mindestimpuls, Art des Visiers der Kennziffern 10xx bis 14xx) stimmen mit dem Handbuch überein.

**Im Katalog noch nicht enthalten, im Handbuch genannt:** Lauflängen (Pistole 76,2–220 mm, Revolver 100–220 mm, Freie Klasse max. 10¾ Zoll, Pistole mit Anschlagschaft max. 6 Zoll, Dienstpistole 2 max. 120 mm, Revolver unter 4 Zoll 76,2–90,0 mm), Mindestvisierlänge 145 mm, maximaler Impuls bei Fallscheibe (200). Daraus ließen sich weitere Hinweise ableiten.

---

## 7. Fragen (Antworten siehe oben)

Beantwortet: 1 (Visierung), 2 (Formgriff Freie Klasse Mehrdistanz), 3 (fehlende Disziplinen, Werte). Offen: 4 (Lauflängen, Visierlänge), 5 (weitere Handbücher).


1. **Optik und Mehrfachauswahl:** Ich lese deinen Satz so: „Optik und Rotpunkt schließen sich aus (höchstens eine Optik), eine offene Visierung kann zusätzlich vorhanden sein.“ Das deckt sich mit dem Kommentar (keine zwei Optiken, offene Visierung bleibt). Stimmt das, oder soll eine Waffe nur **eine** Visierung insgesamt haben?
2. **Formgriff in der Freien Klasse bei Mehrdistanz (1210–1212):** Das Handbuch sagt „Freie Klasse: beliebige Griffe“ **und** „bei Mehrdistanz nur beidseitig gleiche Griffe“. Das ist für die Freie Klasse bei Mehrdistanz nicht eindeutig. Ich setze deine Angabe um (**nicht** zugelassen) und kennzeichne den Hinweis als Auslegung. Passt das?
3. **Fehlende Disziplinen und abweichende Werte (Abschnitt 6):** Soll ich die fünf Anschlagschaft-Disziplinen ergänzen und die Werte nach dem Handbuch korrigieren?
4. **Lauflängen, Visierlänge:** Sollen diese Handbuchwerte als zusätzliche Hinweise mit hinein, oder erst später?
5. **Weitere Handbücher:** Für Langwaffen, Steel und Western brauche ich die PDFs im Projekt. Der Katalog hat für diese Gruppen bisher keine Visier-Angaben.
