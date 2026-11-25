# Waffenmerkmale und Disziplinregeln – Langwaffe (BDS) – Stufe 1 umgesetzt in Version 1.5.0

Stand der Auswertung: 22.11.2026; Stufe 1 umgesetzt in Version 1.5.0 (23.11.2026). Der folgende Abschnitt „Entscheidungen und Umsetzung“ gilt vor allem anderen; der Rest ist die Auswertung, auf der er beruht (einzelne Stellen darin, etwa „10 fehlende Disziplinen“ und die offenen Fragen, sind durch ihn überholt).

## Entscheidungen und Umsetzung (Version 1.5.0)

**Entscheidungen des Nutzers (22.11.2026):**

1. **Vergrößerung:** Der Nutzer hat im Handbuch nachgeschlagen und bestätigt, dass ein Zielfernrohr mit größerem Einstellbereich (z. B. 20x) erlaubt ist, wenn es auf die Höchstvergrößerung der Disziplin eingestellt wird (L 14.07.4). Eine Untergrenze gibt es nur bei 3123 (kleinste Einstellung über 4x).
2. **Abzug „Beliebig“** in der Tabelle = keine Vorgabe, spielt keine Rolle (kein Hinweis).
3. **„Original“** (Visierung, Gewicht, Schaft) = keine Zahl; die Ausrüstung muss im Originalzustand sein. Die App prüft hier nichts, zeigt aber „Original (Serienzustand)“ in der Kurzinfo.
4. **Alles Übrige** richtet sich nach dem Sporthandbuch. Wo Handbuch und Kennziffernliste voneinander abweichen, gilt das Handbuch (Gewicht 3312, 3314, 3413; Visierung 2011, 2107, 2111, 2114, 2116, 2117, 3101, 3106, 4101, 4102).

**Umgesetzt (Stufe 1):**

- **Katalog** (`tools/gen-catalog.mjs` liest `data/shb_l_tabelle.json`): 119 Langwaffen-Disziplinen bekommen `maxGew`, `abzug` (nur Zahlen), `visier`, `erl` (o/d/z), `vergr`, `anschlag`, `schaft`, `riemen`, `zb`, `koppler`, `opt`, `orig`, `note`. 2801 bis 2814 waren bereits als zweite Kennziffer (`nr2`) in den Einträgen 2001 bis 2014 enthalten; nur **2811** hat im Handbuch andere Regeln (Beliebige Optik) als 2011 (Beliebige Visierung) und ist deshalb ein eigener Eintrag. **4821/4822** sind neu (Pistole mit Anschlagschaft, `art` KW, keine Bedürfnisbescheinigung, Höchstgewicht 1,5 kg nur für die Pistole). Gesamt 392 Einträge, davon BDS 278.
- **Kompensator** bei Flinten mit offener Visierung: `komp: 'nein'` (L 14.04); für Büchsen keine Aussage, daher kein Hinweis.
- **Zweibein:** erlaubt bei „liegend aufgelegt“ und „spezial“ (L 14.08.7), sonst Hinweis, wenn als montiert eingetragen. Für 3212, 3213 und 3226 steht im Handbuch „liegend aufgelegt“, laut Kommentar S. 45 ist das ein redaktioneller Fehler (Intervall wird liegend freihändig geschossen): dort **kein** Zweibein-Hinweis, nur ein Hinweistext. Schaftsporn bei „liegend aufgelegt“ nicht zugelassen. Gewehrriemen nur in den 23 Disziplinen mit Riemen-Vermerk. Magazinkoppler nicht bei 2401, 2402, 2410, 2412, 3412, 3413, 3416, 3420 und im Parcoursteil der Mehrdistanz (3812 bis 3815, 4801, 4802, 4810, 4812, 4821, 4822).
- **Waffe:** neue Felder `vergrMin`, `vergrMax`, `magnifier` und `zubehoer` (Liste `{typ, gewicht, montiert}`; Typen zweibein, schaftsporn, riemen, handstuetze, koppler, flimmer, sonst). Wird nur bei Langwaffen im Formular gezeigt (Vergrößerungsfelder erst, wenn eine Optik gewählt ist).
- **Gewicht:** Waffengewicht (mit Visierung und leerem Magazin) plus Gewicht der **montierten** Zubehörteile ohne Gewehrriemen gegen das Höchstgewicht (L 14.03, A 8.01). Fehlt das Waffengewicht, gibt es keinen Hinweis.
- **Visierung:** nur wenn der Katalog erlaubte Arten (`erl`) kennt. Gibt es unter den eingetragenen Visierungen nur nicht erlaubte, oder ist eine nicht erlaubte als montiert eingetragen, oder sind erlaubte und nicht erlaubte ohne Angabe „montiert“ vorhanden, erscheint ein Hinweis. Zwei Optiken gleichzeitig (Zielfernrohr und Rotpunkt) ebenfalls. Offen und geschlossen (Lochkimme) werden nicht unterschieden.
- **Vergrößerung:** nur mit eingetragener Vergrößerung und Optik als nutzbare Visierung. Kleinste Einstellung (mal Vergrößerungsmodul) über der Höchstvergrößerung: Hinweis. Größte Einstellung über der Höchstvergrößerung bei kleinster Einstellung darunter (oder unbekannt): nur Information (zulässig, wenn auf die Grenze eingestellt und vom Hersteller gekennzeichnet). Untergrenze (3123): kleinste Einstellung muss größer als 4x sein, ein Rotpunkt ohne Angabe zählt als 1x. Die Magnifier-Werte werden multipliziert (L 14.07.3).
- **Anzeige:** Hinweise mit `info: true` erscheinen im Schießbuch ohne Warnfarbe; die Kurzinfo zeigt Anschlag, Schaft, Zweibein, Gewehrriemen, Magazinkoppler, Optionalkennzeichen und Hinweistexte; Hinweistexte (`note`) stehen als eigene Zeile im Schießbuch.
- **Import/Export:** Waffen-CSV/-JSON/Backup (vier neue Spalten), Katalog-Import (neue Felder, ungültige Werte werden verworfen). Wird die BDS-Zusatzliste (`bds_langwaffen.txt`) importiert, melden 12 Zeilen „aktualisiert“, weil das Handbuch abweicht; sie überschreibt dann Gewicht und `visier`, nicht aber die Handbuchfelder `erl` und `vergr`.
- **Tests:** `tools/test/e9.mjs` (55 Prüfungen), e2e, e2e2, e3, e8 angepasst (392/278, 12 bewusste Abweichungen, CSV-Spalten, Flinten-Kompensator).

**Bewusst offen:** Stufe 2 (Bauart, Kaliber, Hülsenlänge 47 mm, Magazin bis 10, DSG-Nachweis, Pistole mit Anschlagschaft), Stufe 3 (Flinte, Sonderfälle), Steel Challenge und Western, mehrere Aufbauten je Waffe, Diopter mit Vergrößerung bis 1,5-fach, Beinabstand/Maße des Zweibeins, Unterscheidung offen/geschlossen.

---

## Auswertung (Ausgangslage vom 22.11.2026)

Dieses Dokument ist die Grundlage für die Änderung „Zubehör und Ausrüstung bei Langwaffen“. Den vollständigen Wortlaut aller 128 Disziplin-Zeilen enthält die Tabelle `Regeln_Langwaffe_Tabelle.md` (auch als `data/shb_l_tabelle.json` für den Katalog-Generator abgelegt).

## Quellen (alle von dir bereitgestellt)

| Kürzel | Dokument | Stand |
|---|---|---|
| **SHB-L** | BDS Sporthandbuch Langwaffen (`2026_07_shb_l_final_x.pdf`, 90 Seiten) | Fassung des BVA-Genehmigungsbescheids vom 30.06.2026 |
| **Komm.** | Kommentar zum BDS SHB (`2026_11_09_shb_kommentar_shb2027.pdf`, 77 Seiten), Teile A, L und Anhänge | Stand 05.08.2026 |
| **SHB-A** | BDS Sporthandbuch Allgemeiner Teil (`2026_06_shb_a_final_x.pdf`, 30 Seiten) | Änderungsversion auf Basis des BVA-Bescheids vom 30.06.2026 |
| SHB-K | Sporthandbuch Kurzwaffen (nur für Querverweise bei „Pistole mit Anschlagschaft“) | 30.06.2026 |

**Noch nicht geprüft** (liegen nicht vor): Handbuch Steel Challenge, Handbuch Western. Im Katalog hängen 68 Langwaffen-Einträge an Handbüchern, die ich nicht habe (Western 18, Perkussion 11, Long Range 8, IPSC 20, Wurfscheibe 5, Silhouetten 4, Steel 4, Field Target 2). Für sie ändere ich nichts.

Grundsatz bleibt: Die App gibt nur **Hinweise**, schließt nie eine Waffe aus. Ist ein Merkmal an der Waffe oder eine Regel an der Disziplin nicht erfasst, gibt es keinen Hinweis.

---

## 0. Das Wichtigste vorab

1. **Aufbau:** Anders als bei Kurzwaffen gibt es keine Freie Klasse, die über Kompensator, Optik und Griff definiert wird. Jede Langwaffen-Disziplin hat eine Tabellenzeile mit Bauart, Kaliber, **Höchstgewicht, Mindestabzug, Visierung, Schaft, Anschlag, Riemen** und Hinweisen. Dazu kommen die Zusatzregeln L 14.01.x bis L 14.10.x, auf die die Tabelle verweist.
2. **Zubehör entscheidet an vier Stellen:** Optik (Art und Vergrößerung), Zweibein beziehungsweise Auflage (abhängig vom Anschlag), Gewehrriemen (nur in 23 Disziplinen) und das **Gesamtgewicht inklusive aller Anbauteile**.
3. **Deine Vergrößerungs-Beispiele:** Das Handbuch sagt es **anders**, als du es geschildert hast. Ein Zielfernrohr mit höherem Einstellbereich (zum Beispiel 20x) darf **in allen Disziplinen mit Höchstvergrößerung** verwendet werden, wenn nur die erlaubte Vergrößerung eingestellt wird (L 14.07.4). Eine Einschränkung nach unten gibt es nur bei **3123**. Ich habe keine Disziplin gefunden, in der ein 20x-Glas auf 12x begrenzt verboten ist. Siehe Abschnitt 2.2 und Frage 1.
4. **Kompensator:** Für Büchsen steht im Handbuch **nichts**. Verboten ist er nur bei **Flinten mit offener Visierung** (L 14.04). Schalldämpfer stehen auf der Negativliste.
5. **Katalog:** 39 von 118 Langwaffen-Einträgen im Katalog haben kein Höchstgewicht und keine Visierung, 36 keinen Mindestabzug, obwohl das Handbuch sie nennt. Drei Gewichte weichen ab, und beim Matchsportgewehr steht im Katalog „beliebig“, im Handbuch „offen, geschlossen oder Diopter“ (**keine Optik**). 10 Disziplinen des Handbuchs fehlen im Katalog. Siehe Abschnitt 6.
6. **Allgemeiner Teil:** relevant sind nur wenige Stellen (Abschnitt 5). Der Rest betrifft Organisation und Wettkampfablauf.

---

## 1. Wie die Regeln aufgebaut sind

Tabellenspalten je Disziplin (SHB-L, L 2 bis L 13): Kennziffer, Disziplin, Einzellader / Repetierer / Selbstlader, Ladekapazität, Kaliber, **Max. Waffengewicht**, **Min. Abzugswiderstand**, **Visierung**, **Schaft**, **Anschlag**, **Riemen**, Scheibe, Hinweise.

Verteilung der 128 Disziplin-Zeilen:

| Merkmal | Ausprägungen (Anzahl Disziplinen) |
|---|---|
| Visierung | Beliebige Optik 40, Offen oder geschlossen 28, Offene Visierung 15, Beliebige Visierung 11, Optik bis 12x 7, Offene Visierung auch Ringkimme/Ringkorn (Flinte) 6, Optik bis 4x 5, Geschlossen (original) oder Diopter (Dienstsport) 4, Offen/geschlossen/Diopter (MSG) 3, Beliebige Optik oder Diopter 2, Original (Dienstsport) 5, Optik mehr als 4x bis 12x 1, Beliebige Optik mit Diopter bis 1,5-fach 1 |
| Anschlag | Liegend freihändig 41, Stehend freihändig mit Voranschlag 41, **Liegend aufgelegt 22**, Stehend freihändig 16, **Liegend aufgelegt „spezial“ 6**, Stehend angestrichen 2 |
| Schaft | Handelsüblich 94, Beliebig 24, Original 10 |
| Gewicht | in 10 Dienstsport-Disziplinen „Original“, bei Flinten „beliebig“, sonst 4,0 bis 10,0 kg |

---

## 2. Visierung und Optik

### 2.1 Definitionen (SHB-L L 14.06, L 14.07, Komm.)

| Regel | Inhalt | Fundstelle |
|---|---|---|
| Offene Visierung | **Nur Kimme und Korn.** Lochkimme, Diopter und Ringkorn sind bei „offener Visierung“ nicht erlaubt. Ausnahme: bei Sportgewehr Selbstlader ist ein nicht verstellbares Ringkorn zugelassen. | L 14.06 |
| Geschlossene Visierung | Nur Waffen mit Lochkimme. Kleine Röhrchen sind erlaubt, wenn sie nicht über den normalen Visierrahmen hinausragen. | L 14.06 |
| Was als Diopter zählt (bei geschlossener Visierung nicht erlaubt) | Diopterscheiben („Ringscheiben“), verstellbare Durchblicköffnung (Revolverlochblende, Irisblende), Farb-, Grau-, UV- oder Polarisationsfilter, optische Vergrößerung, Kontraströhrchen, die aus dem Visierrahmen herausragen. HK-Visierung (SL6/SL7) und NM-Visierung für Garand/M1A sind erlaubt. | L 14.06, Komm. S. 54 |
| Sportgewehr Selbstlader | Position von Korn oder Korntunnel beliebig, muss aber **hinter der Laufmündung** liegen. Das Crosshair-Wechselkorn (KNS) gilt als offene Visierung. | L 14.06, Komm. S. 64 |
| Optische Visierung | Zielfernrohr (beleuchtetes oder unbeleuchtetes Absehen, beliebige Vergrößerung) **und** elektronische Zieleinrichtungen (Reflex, Holographisch, Leuchtpunkt, Rotpunkt), jeweils mit oder ohne Vergrößerung. Nur **handelsübliche** Visierungen. | L 14.07 |
| Zwei Optiken | Die gleichzeitige Verwendung von zwei oder mehr optischen Visierungen ist bei allen Standarddisziplinen **nicht zugelassen**, auch nicht seitlich versetzt. Der Schütze muss sicherstellen, dass nur eine Optik verwendet werden kann und die andere **zuverlässig abgedeckt** ist. | L 14.07 |
| Disziplin „nur offen“, Waffe hat Optik | Das Verbot gilt dann auch für eine vorhandene Optik (sie muss abgedeckt sein). | L 14.07 |
| „Beliebig“ | Offen, geschlossen, Diopter, Zielfernrohr beliebiger Vergrößerung, elektronische Zieleinrichtung. | L 14.07.1 |
| „Beliebige Optik“ | **Nur** Zielfernrohr oder elektronische Zieleinrichtung, jeweils mit beliebiger Vergrößerung. | L 14.07.2 |
| Flinten, offene Visierung | Ringkimme (LPA) und Ringkorn (Ghost-Ring) sind erlaubt und gelten **nicht** als Optik. | Tabelle, Komm. S. 65 |
| Unterhebelgewehr, offene Visierung | Flat sight, Semi-Buckhorn, Full-Buckhorn mit freistehendem Korn; Ringkorne mit Korntunnel nicht. | Komm. S. 63 |
| Dienstsportgewehr | Nur originale Visierungen. Feinvisiere mit Höhen- und Seitenfeinverstellung sind erlaubt. Ringkorn nur zusammen mit einem Diopter, dort auch Korntunnel. Optische Vergrößerungen im Diopter oder Korntunnel („Adlerauge“) sind **nicht** zugelassen. | Tabelle, Komm. S. 62 |
| Matchsportgewehr, Präzisionssportgewehr | Diopter mit höchstens 1,5-facher Optik. Handstütze und Haken: L 14.01.10. | Tabelle |
| Repetierbüchse KW opt. (2111) | Beliebige Optik; **Diopter mit optischer Vergrößerung bis 1,5-fach sind erlaubt.** | Tabelle |
| Repetierbüchse KK opt. (2714, 4614) | Beliebige Optik **oder Diopter**; Diopter mit optischer Vergrößerung (z. B. Adlerauge) erlaubt. | Tabelle |
| Jagdgewehr (3103, 3104) | Beliebige Optik; das Zielfernrohr muss **mittig über dem Lauf** liegen, seitliche Auslagerung nicht erlaubt. | L 14.01.2 |

### 2.2 Vergrößerung (dein Beispiel)

Disziplinen mit Höchstvergrößerung:

| Vorgabe | Disziplinen |
|---|---|
| Optik **bis 12x** | 2113, 2115, 3111 (DSG ZF), 3117, 3118, 4107, 4110 |
| Optik **bis 4x** | 3114, 3115, 3226 (O), 3314, 3315 |
| Optik **mehr als 4x und bis 12x** | 3123 |

Wortlaut **L 14.07.4**: „Grundsätzlich sind in allen Disziplinen mit einer Vorgabe für die maximale Vergrößerung auch Zielfernrohre zulässig, die eine höhere Einstellung technisch ermöglichen. Diese darf allerdings nicht verwendet werden. Es darf maximal die zulässige Vergrößerung eingestellt werden, die in der jeweiligen Disziplin zulässig ist. Diese muss durch den Hersteller eindeutig gekennzeichnet sein.“

Nur für **3123** gilt zusätzlich: „… dürfen … nur Zielfernrohre verwendet werden, deren minimalste Vergrößerung größer als 4x ist. Hier ist die reine Einstellung auf eine Vergrößerung über 4x nicht zulässig.“ Kommentar (S. 49 f.): ZF 4x–9x ist **nicht** zugelassen, ZF 4,5x–9x ist zugelassen; bei der oberen Grenze ist ein höherer Einstellbereich (z. B. 4,5x–18x) zulässig, eingestellt sein darf höchstens 12-fach.

Magnifier (**L 14.07.3**): Leuchtpunktvisier plus in gerader Linie dahinter montiertes Vergrößerungsmodul ist bei „beliebiger Optik“ grundsätzlich erlaubt. Bei Optiken mit begrenzter Vergrößerung (z. B. 4x) nur, wenn nachgewiesen ist, dass die Kombination im Limit bleibt. **Die Werte werden multipliziert** (1,5x Leuchtpunkt mal 2x Magnifier = 3x).

Mein Befund: Ein 20x-Zielfernrohr, das auf 12x begrenzt ist, ist nach dem Wortlaut **überall** erlaubt. Wo das Handbuch eine Einschränkung nach unten macht, ist es nur 3123. Wenn du eine Disziplin kennst, in der das anders ist, nenne mir die Kennziffer oder die Fundstelle (Frage 1).

---

## 3. Zubehör und Ausrüstung

| Gegenstand | Regel | Fundstelle |
|---|---|---|
| **Zweibein** | Nur bei „liegend aufgelegt“ (L 14.08.6 a). **Ein** Befestigungspunkt an der Waffe, Beinabstand höchstens **40 cm** (Außenkante der Auflagefläche), **handelsüblich**. Darf nicht auf der Schießmatte, der Ellbogenmatte oder dem Futteral stehen oder damit verbunden sein; darf nicht abgestützt, eingeklemmt oder fixiert werden. Keine weitere Verstrebung von einem Bein zu einem zweiten Punkt an der Waffe. Polster an den Beinenden: weiches Material, höchstens 20 x 20 mm, höchstens 5 mm dick. | L 14.08.7, Komm. S. 55 f. |
| Zweibein, wenn nicht anbaubar | Bei Selbstladewaffen, bei denen ein Feststellungsbescheid das Zweibein ausschließt, kann der Veranstalter eine alternative Auflage stellen; sonst darf auch liegend freihändig geschossen werden. | Komm. S. 54 f. |
| **Liegend aufgelegt** | Kolben darf auf der freien Hand abgestützt werden (Hand darf aufliegen). **Schaftsporn (Monopod) am Hinterschaft nicht zugelassen.** Magazine nicht als Aufstützhilfe. Zusätzliche Erhöhungen zwischen Hand und Liegefläche unzulässig. Alle Disziplinen „aufgelegt“ dürfen auch liegend freihändig geschossen werden. | L 14.08.6 a, Komm. S. 65 |
| **Liegend aufgelegt „spezial“** (2116, 2117, 3108, 3119, 4108, 4109) | Benchrest-Auflagen an Vorder- und Hinterschaft, nicht verbunden oder am Untergrund befestigt; Unterstützung vor dem Abzugsbügel auf höchstens **150 mm**; Gewehr muss sich frei nach oben entnehmen lassen; **Zwei- oder Mehrbeine und Sandsäcke erlaubt**; Schaftsporn nicht in Verbindung mit einer Hinterschaftauflage. Breite des Vorderschafts höchstens 76 mm, Unterseite flach oder konvex. | L 14.08.6 b, Tabelle |
| **Gewehrriemen** | Nur in Disziplinen mit ✓ in der Spalte Riemen (23 Disziplinen). Breite höchstens **40 mm**, an einem Oberarm, an **bis zu zwei** Punkten an der Waffe, darf Unterarm und Hand nicht umschlingen (Vorbeiführen an der Stützhand ist zulässig). Nicht mitgewogen. Wo der Riemen untersagt ist, sind auch keine anderen Hilfsmittel zum Fixieren der Stützhand erlaubt. | L 14.10.3, Komm. S. 57 f. |
| Handstütze | Höchstens **200 mm** Abstand von der Laufseele (Hinweis L 14.01.10 bei 2107, 2108, 3101, 3102, 4101). | L 14.01.10 |
| Kolbenkappen-Haken | Gerade Länge höchstens 153 mm, gebogen höchstens 178 mm, seitlich höchstens 50 mm. 4105: Hakenkappen am Schaft nicht erlaubt. | L 14.01.10, Tabelle |
| Flimmerband / Flimmerröhre | In allen Langwaffendisziplinen erlaubt (einfacher Flimmerschutz, bis auf Widerruf). Nicht erlaubt: nachträglich angebrachte, fest verbundene oder mehrseitig abdeckende Konstruktionen; höchstens zwei Schlaufen oder Ringe bis 10 mm Breite. | L 14.10.4, Komm. S. 59 |
| Vorderschaftstützen | Als Hilfsmittel zum Ablegen erlaubt. | L 14.10.5 |
| Laufkühlung | **Nicht erlaubt.** | L 1.17 |
| Hülsenfänger | Frei erlaubt. | L 1.16 |
| Schießbrille | Erlaubt. | L 14.10.2 |
| Liegematten | Ganzkörpermatte höchstens 15 mm, Ellbogenmatte höchstens 50 x 80 cm, 5 cm dick; Futterale nur im Rahmen dieser Maße, vorhandene Schlaufen nicht benutzen. | L 14.10.1 |
| Magazine | Bei halbautomatischen Langwaffen nur Magazine mit **höchstens 10 Patronen** (A 11.01). Außenliegende Trommelmagazine unzulässig, Gurtzuführung ausgeschlossen. **Magazinkoppler / verbundene Magazine** nicht erlaubt bei 2401, 2402, 2410, 2412, 3412, 3413, 3416, 3420 (Fertigkeit) und im Parcoursteil von 3812 bis 3815, 4801, 4802, 4810, 4812, 4821 und 4822. | L 14.10.6, A 11.01, Tabellen |
| Wechselmagazine / Speedloader | Flinte 4302, 4402, 4505: Wechselmagazine erlaubt. 4501, 4503: **nicht** erlaubt. Ladehilfen bei Fallscheibe Flinte nur Munition lose, Ladebrett oder Gürtel (Komm. S. 44). Speedloader und Ladehilfen bei Fallscheibe Flinte untersagt (L 10.08). | Tabellen, L 10.08 |
| Zusatzbekleidung | Jacke, Hose, Schuhe, Handschuh, Unterbekleidung: Dicken- und Maßvorgaben (L 14.09). Ellbogenschützer unzulässig. | L 14.09 |

Gewehrriemen erlaubt bei: 2105, 2106, 2107, 2108, 2109, 3101, 3102, 3106, 3107, 3109, 3110, 3111, 3112, 3113, 3212, 3213, 3226, 3311, 3312, 3313, 4101, 4102, 4103.

Disziplinen „liegend aufgelegt“ (Zweibein erlaubt): 2113, 2115, 2401, 2402, 2410, 2412, 3117, 3118, 3123, 3124, 3125, 3412, 3413, 3416, 3420, 4105, 4106, 4107, 4110 sowie 3212, 3213, 3226. Bei **3212, 3213 und 3226** nennt der Kommentar (S. 45) einen **redaktionellen Fehler**: Intervall wird „liegend freihändig“ geschossen, die Korrektur läuft beim BVA. Dort würde ein Hinweis zum Zweibein also falsch sein.

---

## 4. Gewicht, Abzug, Kompensator, Bauart

### 4.1 Waffengewicht (L 14.03, A 8.01)

Das angegebene Waffengewicht enthält **immer alle Anbauteile** (Visierung, Handstütze, Zweibein, Flimmerröhre und -band) und das **leere Magazin**, **nicht den Gewehrriemen**. Gewogen wird bei der Waffenkontrolle mit allen verwendeten Zubehörteilen. Höchstgewichte: 4,0 bis 10,0 kg je Disziplin, „Original“ bei Dienstsport, „beliebig“ bei Flinten, Pistole mit Anschlagschaft 4821 höchstens 1,5 kg (nur die Pistole).

Folge für die App: Das Gesamtgewicht ergibt sich aus **Waffe plus montiertem Zubehör**, und das Zubehör ist je Disziplin verschieden (Zweibein nur bei „aufgelegt“).

### 4.2 Abzug (L 14.02)

Ist ein Mindestabzugsgewicht vorgegeben, ist **kein Stecherabzug** erlaubt. Bei „beliebig“ sind Stecher zugelassen. Generell nur mechanische Abzüge, **keine elektronischen**. Mindestabzug in der Regel 1000 g, bei Zielfernrohr- und Präzisions-Disziplinen beliebig.

### 4.3 Kompensator (L 14.04) und Schalldämpfer

„Als Kompensator gilt jede Art von Mündungsbremse, die gerade, ebene oder senkrechte Prallflächen hat. Laufportierungen gelten ebenso als Kompensatoren. Kompensatoren und Portierungen sind bei Flinten mit offener Visierung nicht erlaubt.“ Wechselchokes dieser Art gelten als Kompensator (Komm. S. 68); andere Choke-Einsätze gelten nicht als Laufeinsätze (L 14.01.4). **Für Büchsen gibt es keine Aussage.** Waffen mit Schalldämpfer stehen auf der Negativliste (Komm. zu A 11.03). Mündungsfeuerdämpfer bei Schwedenmauser m/96 und m/38 sind unbedenklich.

### 4.4 Bauart, Kaliber, Schaft

- **Verschlussart:** Einzellader, Repetierer, Selbstlader je Disziplin. Zusätzliche Ausschlüsse: Drehkammerverschluss (2503, 2511, 2704, 2714, 4603, 4604, 4611, 4614), Unterhebel-, Fallblock- und Drehblockverschluss (L 14.01.1, L 14.01.9), Rollingblock/Trapdoor und Kipplauf (3105).
- **Kaliber und Hülsenlänge:** Hülsenlänge **unter oder ab 47 mm** trennt die Selbstlader-Disziplinen 3112 bis 3115, 3212/3213, 3312 bis 3315, 3412/3413, 3812 bis 3815. Hochleistungsgewehr 4105: „Magnum“ oder Hülsenlänge ab 68 mm (unter 9 mm) beziehungsweise 62 mm (ab 9 mm). Flinten: Mindestkaliber 20/70.
- **Schaft:** „Handelsüblich“ (94 Disziplinen), „Beliebig“ (24), „Original“ (10). Handelsüblich heißt: allgemein erhältlich, für die Verwendung an einer Waffe konzipiert, keine Prototypen (L 14.05.2). Jagdgewehr: keine skelettierten, Schub- oder Klappschäfte, keine freistehenden Pistolengriffe, keine verstellbaren Schaftbacken oder -kappen (Ausnahme mit Werkzeug und Siegel, Komm. S. 48). Waffenlänge Jagdgewehr höchstens 1200 mm.
- **Dienstsportgewehr (DSG):** Originalzustand (L 14.05.1) und Standardmäßigkeit sind **nachzuweisen** (A 8.05). Selbstlader nur laut Positivliste im Kommentar. Ein sportlicher Schaft schließt den Start in DSG-Disziplinen aus.
- **Pistole mit Anschlagschaft / Conversion Kit** in Langwaffen-Disziplinen 2501, 2510, 2702, 2712, 4601, 4602, 4610, 4612, 4801, 4802, 4810, 4812 und 4821/4822: In diesen Selbstlader-Disziplinen sind Pistolen mit Anschlagschaft (Lauf mindestens 10 Zoll, mit Hinterschaft) und Conversion Kits (Lauf mindestens 10 Zoll) zugelassen. In 4821/4822 und den Kurzwaffen-Disziplinen 1321, 1322, 1523, 1421, 1422 gilt „Pistole mit Anschlagschaft“ mit höchstens 6 Zoll Lauf; Conversion Kits sind dort nicht zugelassen (Komm. S. 46 f.). Für Kurzwaffen mit Anschlagschaft werden **keine Bedürfnisbescheinigungen** ausgestellt.

---

## 5. Allgemeiner Teil – was davon zählt

| Stelle | Inhalt | Nutzen für die App |
|---|---|---|
| A 8.01, A 8.05 | Wiegen mit allen Zusatzteilen (Flimmerband, Magazin, Visierung, Zweibein); Schütze muss Standardmäßigkeit/Originalzustand **nachweisen**. | Bestätigt Gesamtgewicht und DSG-Nachweis (Hinweistext). |
| A 8.03 | Abzugswiderstand wird mit Prüfgewicht gemessen, **keine Toleranz**. | Kein Spielraum bei Abzugshinweis. |
| A 11.01 | Magazine bei Selbstlade-Langwaffen höchstens 10 Patronen; keine Gurtzuführung, keine außenliegenden Trommelmagazine. | Hinweis bei Selbstladern. |
| A 11.03 (+ Komm.) | Waffen, die dem Ansehen des Schießsports abträglich sind, nicht zugelassen (z. B. mit Schulterstütze, Schalldämpfer, AR15-Kurzwaffen); Negativliste im Kommentar. | Nur Information. |
| A 3.01 (+ Komm.) | Optionale Disziplinen (O): nicht auf Deutschen Meisterschaften, Landesverbände entscheiden selbst. | Kennzeichen „optional“ im Katalog. |
| A 1.04 | Erleichterungen für Körperbehinderte (Hilfsmittel auf Antrag). | Nicht abbildbar, nur Hinweis. |

Alles Übrige (Meisterschaften, Klassen, Einsprüche, Organisation) betrifft die App nicht.

---

## 6. Abgleich Katalog und Handbuch

**Im Handbuch, nicht im Katalog (10):** 2801, 2802, 2803, 2804, 2810, 2811, 2812, 2814 (alle optional (O), 25 m Kombi), 4821 und 4822 (MD Pistole mit Anschlagschaft; 4821 ist laut Kommentar ebenfalls nicht mehr bei Deutschen Meisterschaften).

**Im Katalog fehlende Werte, die das Handbuch nennt (von 118 gemeinsamen Disziplinen):**

| Merkmal | Fehlt in | Kennziffern |
|---|---|---|
| Höchstgewicht | 39 | 2012, 2108, 2109, 2112, 2116, 2117, 2201, 2210, 2511, 2602, 2610, 2702, 2704, 2712, 2714, 3112 bis 3115, 3123, 3124, 3125, 3212, 3213, 3226, 3812 bis 3815, 4602, 4604, 4610, 4611, 4612, 4614, 4802, 4810, 4812, 4814 |
| Visierung | 39 | 2012, 2108, 2109, 2112, 2201, 2210, 2511, 2602, 2610, 2702, 2704, 2712, 2714, 3109, 3110, 3112 bis 3115, 3123 bis 3125, 3212, 3213, 3226, 3812 bis 3815, 4602, 4604, 4610, 4611, 4612, 4614, 4802, 4810, 4812, 4814 |
| Mindestabzug (1000 g) | 36 | überwiegend dieselben Disziplinen sowie 3109, 3110, 3111 |

**Abweichende Werte:**

| Kennziffer | Katalog | Handbuch |
|---|---|---|
| 3312 SG SL offen, HL unter 47 mm, Zeitserie | max. 5500 g | **5,0 kg** |
| 3314 SG SL opt., HL unter 47 mm, Zeitserie | max. 6500 g | **6,0 kg** |
| 3413 SG SL offen, HL mind. 47 mm, Fertigkeit | max. 5500 g | **6,0 kg** |
| 2107, 3101, 4101 Matchsportgewehr | Visierung „beliebig“ | **Offen, geschlossen oder Diopter (keine Optik)** |
| 2116, 2117 Präzisionsgewehr KK Varmint | Visierung „beliebig“ | **Beliebige Optik** |
| 2011, 2114 | Visierung „Optik“ | **Beliebige Visierung** (Kommentar: 2114 wird auf beliebige Visierung erweitert) |
| 2111 | „Optik“ | Beliebige Optik, **Diopter bis 1,5-fach erlaubt** |

Die bisherigen Katalogwerte „offen / optik / beliebig“ reichen für Langwaffen nicht aus. Es sind mindestens diese Stufen nötig: offen (nur Kimme/Korn), offen oder geschlossen, offen/geschlossen/Diopter, Diopter, Optik (mit Obergrenze und Untergrenze der Vergrößerung), beliebig, Original (DSG).

---

## 7. Vorschlag: Datenmodell und Hinweise

Der Aufwand ist hoch, weil die Hinweise von mehreren Waffenmerkmalen zugleich abhängen. Ich schlage drei **Stufen** vor, jede einzeln freigebbar.

### Stufe 1 – Optik, Zubehör und Gewicht (dein Schwerpunkt)

**Waffe (alle Felder optional, leer = kein Hinweis):**

- **Visierung:** wie bei Kurzwaffen offene Visierung oder Diopter plus **höchstens eine Optik** (Zielfernrohr oder Rotpunkt), „aktuell montiert“. Neu: **Vergrößerung** der Optik als **Untergrenze und Obergrenze** (z. B. 4,5x bis 18x) und **Magnifier** (Faktor). Daraus folgt der einstellbare Bereich; eine Disziplin mit „bis 12x“ prüft die **Untergrenze der Einstellung**, nicht den maximalen Zoom (nach L 14.07.4).
- **Offene Visierung genauer:** Kimme/Korn, Lochkimme (geschlossen), Ringkorn, Diopter.
- **Zubehör** (Liste mit Gewicht je Teil): Zweibein, Handstütze, Flimmerband, Riemen, Magnifier, Schaftsporn, Magazin (Kapazität, gekoppelt ja/nein). Je Teil: Gewicht und „montiert“.
- **Gesamtgewicht** = Waffengewicht plus montiertes Zubehör ohne Riemen; die Prüfung nutzt dieses Gesamtgewicht gegen das Höchstgewicht der Disziplin.

**Disziplin (aus dem Katalog, neue optionale Felder):**

- `visierArt` (die oben genannten Stufen), `vergrMin`, `vergrMax`, `vergrUntereGrenze` (für 3123)
- `zweibein` (erlaubt bei „aufgelegt“), `riemen` (erlaubt ja/nein), `anschlag`, `schaft` (handelsüblich/beliebig/original), `handstuetze` (≤ 200 mm), `magKoppler` (nicht erlaubt), `wechselmag`, `komp` (Flinte offen = nein)
- `maxGew`, `abzug` ergänzt aus dem Handbuch, `opt` für optionale Disziplinen

**Beispiele für Hinweistexte (Entwurf):**

- Vergrößerung: „Das Zielfernrohr (4,5x bis 18x) darf in dieser Disziplin nur auf höchstens 12-fach eingestellt werden (L 14.07.4).“ / „Das Zielfernrohr lässt sich auf 4-fach oder darunter einstellen, das ist bei 3123 nicht zugelassen (Kommentar S. 49).“
- Zweibein: „Zweibeine sind nur bei Disziplinen mit Anschlag ‚liegend aufgelegt‘ erlaubt (L 14.08.6).“
- Riemen: „In dieser Disziplin ist der Gewehrriemen nicht erlaubt; es dürfen auch keine anderen Hilfsmittel zum Fixieren der Stützhand verwendet werden (L 14.10.3).“
- Gewicht: „Waffe plus Zubehör wiegen 5.640 g, Höchstgewicht 5.000 g (L 14.03; gewogen wird mit allen Anbauteilen).“

### Stufe 2 – Bauart und Kaliber

Verschlussart, Ladekapazität (≤ 10 bei Selbstladern), Hülsenlänge (47 mm), Drehkammerverschluss, DSG-Nachweis (Originalzustand) und Pistole mit Anschlagschaft beziehungsweise Conversion Kit. Dafür braucht die Waffe wenige neue Felder; die Hinweise sind einfach, aber die Zahl der Sonderfälle ist groß.

### Stufe 3 – Flinte und Sonderregeln

Choke/Kompensator, Wechselmagazine, Ringkimme, Schrot- und Slug-Regeln. Gering im Nutzen für ein Schießbuch, daher zuletzt.

### Katalog

Alle Disziplinen aus `data/shb_l_tabelle.json` in den Generator einlesen, **fehlende Werte ergänzen**, die 10 fehlenden Disziplinen aufnehmen (optionale mit Kennzeichen), und die in Abschnitt 6 genannten Abweichungen nach Handbuch korrigieren. Die 68 Einträge anderer Handbücher bleiben unberührt.

---

## 8. Offene Fragen an dich (beantwortet am 22.11.2026: Handbuch bestätigt, Abzug „Beliebig“ = keine Rolle, „Original“ = Originalzustand, ansonsten Sporthandbuch; siehe oben)

1. **Vergrößerung:** Das Handbuch (L 14.07.4, Kommentar S. 49) erlaubt ein 20x-Zielfernrohr, wenn nur 12x eingestellt wird, in **allen** Disziplinen. Du hattest gesagt, in einer Disziplin sei das nicht erlaubt. Meinst du **3123** (Untergrenze 4x) oder eine andere Disziplin, oder hast du eine Auskunft aus einer anderen Quelle? Ich setze, wenn du nichts anderes sagst, den Wortlaut des Handbuchs um.
2. **Stufen:** Soll ich mit **Stufe 1** (Optik, Zubehör, Gewicht) beginnen und Stufe 2 und 3 später anschließen? Oder alles zusammen?
3. **Zubehör als Liste:** Soll jede Waffe eine **Zubehörliste mit Gewichten** bekommen (Zweibein, Handstütze, Flimmerband, Magnifier …) und das Gesamtgewicht daraus berechnet werden? Das ist genauer, macht das Waffenformular aber länger. Alternative: nur ein Feld „Gesamtgewicht der Waffe im Wettkampfzustand“.
4. **Mehrere Aufbauten:** Dasselbe Gewehr wird oft mit Zweibein (aufgelegt) und ohne (freihändig) geschossen. Soll die Waffe **mehrere Aufbauten** haben (z. B. „Freihändig“ und „Auflage“) oder reicht ein Zubehör-Satz mit Häkchen „montiert“?
5. **Kompensator bei Büchsen:** Das Handbuch regelt ihn nur für Flinten mit offener Visierung. Ich schlage vor, bei Büchsen **keinen Hinweis** zu geben. Passt das?
6. **Optionale Disziplinen:** Sollen die 8 fehlenden (2801 bis 2814) mit Kennzeichen „optional (O)“ aufgenommen werden? Ebenso 4821 und 4822?
7. **Katalogkorrekturen:** Darf ich die Gewichte 3312, 3314, 3413 und die Visierungen von 2107, 3101, 4101, 2116, 2117, 2011, 2114, 2111 nach dem Handbuch ändern?
8. **Intervall 3212, 3213, 3226:** Der Kommentar nennt „liegend aufgelegt“ als Fehler. Soll ich für diese Disziplinen den Anschlag „liegend freihändig“ eintragen (Stand Kommentar) und den Hinweis hinterlegen?
9. **Steel und Western:** Sobald die Handbücher im Projekt liegen, werte ich sie genauso aus.
