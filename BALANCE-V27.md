# v2.7 Game Balance & Rule Optimization

## Regelvergleich

Quelle ist die bereitgestellte deutsche Mystery-Express-Anleitung,
insbesondere S. 2–8. Der [historische Vergleich](RULEBOOK.md) hält zusätzlich
den ursprünglichen Stand fest. Die folgende Tabelle beschreibt den aktuellen
v2.6/v2.7-Regelstand. Aktionskosten, Spezialgebiete, Karten und Etappen
wurden für v2.7 beibehalten.

| Bereich | Referenz | Kunnel |
| --- | --- | --- |
| Vorbereitung und Kartenverteilung, S. 2 | Drei bis fünf Personen. Sieben verdeckte Handkarten aus den vier Sachkategorien. Bei weniger Spielern werden komplette Paare entfernt. Zeitkarten und drei Depots sind getrennt. Startwagen frei wählbar. | Zwei bis fünf Gesamtplätze, Solo mit insgesamt drei bis fünf. Start im Salon. 45 Karten reihum ohne Entfernen von Paaren. Neue Zweierpartien erhalten je neun Karten und 27 neutrale Depotkarten. Zeitkarten gehören zu den Handkarten. |
| Geheime Fallgenerierung, S. 2 | Je eine verdeckte Karte aus jeder der fünf Kategorien. | Der Zufall bestimmt unabhängig je einen Lösungswert. Seine B-Karte fehlt. Bis zur letzten gültigen Anklage bleibt die Lösung privat im Spielzustand oder im Gastgeberzweig. |
| Doppelte Karten und Ablage, S. 2–4 | Sechs mögliche Sachwerte je Kategorie bei voller Besetzung. Zwei gleich aussehende Exemplare, Ablagen pro Abschnitt. Derselbe Wert in verschiedenen Abschnitten beweist kein Paar. | Fünf Werte je Kategorie. A und B sind unterscheidbar. Das bekannte B-Exemplar schließt im Kunnel-Stapel einen Wert aus. Der optionale Notizassistent zeigt Paare dennoch nur je Etappe an. Persönliche Ablagestapel sind weiterhin offen. |
| Tatzeit, S. 4–5 | Acht Zeitwerte mit je drei Exemplaren. Drei gemeinsame Gedächtnisereignisse in Straßburg, Wien und Budapest. | Fünf Zeitwerte mit A/B. Eine private Aktion zeigt bis zu drei Karten für 3,5 s. Das passende Solo-Spezialgebiet erlaubt bis zu vier. Nur die gewählte korrekt erinnerte Tatzeit wird als Beobachtung übernommen. Das menschliche Notizbuch lässt keine automatische Zeitaufzeichnung zu. |
| Zeitbudget und Reihenfolge, S. 2–4 | Fünf Abschnitte mit abschnittsbezogenem Budget. Das Beispiel Paris–Straßburg nennt vier Stunden. Die übrigen Budgets stehen laut Anleitung auf dem physischen Spielplan. Die zuletzt handelnde Person beginnt den folgenden Abschnitt. | Sechs Abschnitte mit 4/5/4/5/4/4 Zeitpunkten und fester Startperson. Restzeit verfällt. Mensch und KI verwenden dieselben Budgets. |
| Waggons und Aktionen, S. 6–7 | Abteil-, Club-, Raucher-, Salon-, Schlaf- und Speisewagen. Unter anderem Kartenkette, Ablagerückholung, Tausch mit zwei Mitspielern, öffentliche Befragung, verdecktes Ratespiel und Einladungen im Speisewagen. | Fünf begehbare Waggons plus Lok. Salon prüft Verdächtige (1), Speisewagen Tatwaffen (2), Schlafabteil Motive (1), Gepäckwagen Tatorte (2), Bibliothek Tatzeiten (2). Hinzu kommen Nachbarbefragung (1) und Direktkartentausch (2). |
| Bewegung, S. 4 und 6 | Bewegung kostenlos. Stehenbleiben für eine Aktion setzt genügend Zeit und gegebenenfalls geeignete Karten voraus. | Kostenloser direkter Wechsel zwischen Waggons, auch bei null Restzeit. Aktionskosten und Beschränkungen werden separat geprüft. |
| Spezialfähigkeiten, S. 7–8 | Vier Figuren dürfen je Abschnitt in einem fremden Zug eine frisch abgelegte Karte ihrer Kategorie ansehen. Eine Figur erhält eine zusätzliche Stunde je Abschnitt. | Eigene Spezialgebiete nur im Solo-Modus. Einmal pro Reise bis zu eine zusätzliche Karte bei der passenden Hauptaktion, ohne Zusatzkosten. Die Online-Regeln verwenden keine Spezialgebiete. |
| Schaffner, S. 2, 4 und 7 | Wechselnder Standort und kostenloser Pflichttausch nach passender Waggonaktion. | Schaffneraktion fehlt. |
| Passagiere, S. 4–6 | Zwei Zustiege öffnen Kartenaktionen im Clubwagen. | Zustiegsereignisse und Passagierdepots fehlen. |
| Tunnel, S. 5 | Je eine private Karte aus der Hand beider Sitznachbarn in München, ohne Besitzwechsel. | Entsprechender privater Zufallshinweis in Solo und neuen Online-Partien ab drei Gesamtplätzen. Das Event fehlt im Hotseat und bei zwei Gesamtplätzen. |
| Telegramm und Enthüllung, S. 5 | Privates, teilweise ausfüllbares Telegramm in Budapest. Danach legt jeder eine Karte offen ab. | Telegramm in Solo und aktuellen Online-Partien ab drei Gesamtplätzen. Die öffentliche Kartenenthüllung während der Reise fehlt. |
| Fallauflösung, S. 5 | Ankunft in Istanbul. Geheime Schlussvermutungen vor der gemeinsamen Enthüllung. | Finale nach Budapest. Die fünf Anklagewerte werden bestätigt, bis zur letzten Abgabe verdeckt gehalten und danach filmisch aufgelöst. |
| Wertung und Gleichstand, S. 5 | Ein Punkt je korrekter Kategorie. Bei Gleichstand zuerst Telegrammwert (+1/−1/0), dann weniger falsche Telegrammeinträge, sonst geteilter Sieg. | Dieselbe Wertungsreihenfolge in Varianten mit Telegramm. Varianten ohne Telegramm teilen bei gleichen Hauptpunkten den Sieg. |

## Analyse der Simulation

Je **1.500 vollständige Partien** für den aktuellen und den v2.6-Planer.
Pro Lauf wurden 375 Partien je Platzanzahl von zwei bis fünf gespielt.
1.200 Partien verwenden eine gemeinsame Schwierigkeit, 300 verteilen die
drei Stufen auf die Sitze. Startfiguren und Plätze werden rotiert. Das
Basismodell und die Start-Decks sind pro Versuch gleich. Andere Aktionen
verbrauchen danach andere Zufallsziehungen. Alle Plätze sind simuliert.
Die Zweierrunde verwendet das vorhandene Depot und keine Spezialgebiete.
Ab drei Plätzen wird die Solo-Regelvariante mit Tunnel, Telegramm und
Spezialgebieten verwendet. Das sind keine gemessenen Gewinnchancen
menschlicher Spieler oder eine echte Online-Latenzsimulation.

| Schwierigkeit | Richtige Antworten v2.6 | Richtige Antworten v2.7 | Sieganteil je Sitz im v2.7-Mischlauf |
| --- | ---: | ---: | ---: |
| Leicht | 2,45 | 2,53 | 19,8 % |
| Normal | 2,86 | 2,92 | 27,3 % |
| Schwer | 2,83 | 3,15 | 38,6 % |

Ein geteilter Sieg zählt anteilig. Im v2.7-Mischlauf wurden pro Stufe 350
Sitze ausgewertet. Unter 4.200 Sitzen der gleichstufigen Partien erzielten
276 (6,6 %) alle fünf Punkte. Bei 2/3/4/5 Plätzen lagen die Mittelwerte
bei 2,81/3,36/2,87/2,61. Die Unterschiede umfassen die verschiedenen
Depot- und Ereignisregeln. 278 Partien endeten mit geteiltem Sieg.

| Ermittler | Richtige Antworten | Sieganteil je Sitz | Spezialgebiet bei berechtigten Sitzen genutzt |
| --- | ---: | ---: | ---: |
| Dr. Adler | 2,93 | 29,2 % | 882 von 900 |
| Madame Moreau | 2,90 | 32,1 % | 851 von 900 |
| Graf Voss | 2,81 | 26,6 % | 881 von 900 |
| Clara Stein | 2,88 | 27,1 % | 853 von 900 |
| Herr Bell | 2,86 | 27,8 % | 855 von 900 |

Die Nutzung liegt je Figur zwischen 94,6 % und 98,0 %. Moreau gewinnt
häufiger trotz etwas weniger richtiger Hauptantworten als Adler. Die
Messung erfasst das Zusammenspiel aus Sitz, Ermittlungsstrategie,
verfügbaren Aktionen und Telegramm. Sie isoliert den kausalen Effekt des
Spezialgebiets nicht. Eine Regeländerung folgt daraus nicht.

| Waggon | Hauptaktionen v2.7 | Nachbarbefragungen v2.7 |
| --- | ---: | ---: |
| Salon | 15.480 | 6.634 |
| Speisewagen | 11.250 | 4.568 |
| Schlafabteil | 14.985 | 6.550 |
| Gepäckwagen | 11.430 | 4.590 |
| Bibliothek | 14.143 | 4.945 |

Die Bibliothek zählt Uhrenbeobachtungen als Hauptaktion. Im v2.6-Vergleich
waren es 5.275. Damit deckt die KI ihre Tatzeitsuche wesentlich häufiger
ab. Salon und Schlafabteil bleiben bei den Befragungen am häufigsten,
während der Kartentausch von 6.814 auf 2.490 Aktionen zurückging. Das
ist eine gemessene Planungsentscheidung, keine veränderte Aktionsregel.

In 31.500 v2.7-Zügen wurden keine ungültige Verteilung, kein verlorenes
Exemplar, kein irrtümlich ausgeschlossener wahrer Lösungswert, keine
Endlosschleife und kein Fehler bei der Fallauflösung entdeckt. In fünf
Zügen beendete die KI absichtlich ihre Planung ohne eine Aktion.
Der Spielablauf setzte jeweils ordnungsgemäß fort.

## Reproduktion und Stabilität

```sh
node cinematic/tools/simulate-games.js --seed 27000 --repeats 20
git show fc46b1ed1825e293a99bc811eacded339b1a9ffe:computer-player.js > /tmp/midnight-v26-planner.js
node cinematic/tools/simulate-games.js --seed 27000 --repeats 20 --planner /tmp/midnight-v26-planner.js
```

Der Bericht enthält Rohzähler, verbrauchte und übrige Zeitpunkte sowie bei
Fehlern den reproduzierbaren Seed. Leicht wählt aus einfachen legalen
Optionen mit einer Vorliebe für den aktuellen Waggon. Normal schätzt
Informationsgewinn pro Zeit-Einheit. Schwer modelliert Stichproben ohne
Zurücklegen und bewertet Aktionskombinationen im verbleibenden Budget.
Beide höheren Stufen bevorzugen bei Uhren die erinnerte Uhrzeit mit einem
neuen entscheidenden B-Exemplar. Der Planer erhält nur Kopien der eigenen
Hand und bekannten Karten, öffentliche Regeln und das eigene Spezialgebiet.

Die Wiederaufnahme validiert Etappe, Sitzplatz und Zeitbudget und ergänzt
fehlende optionale Felder älterer Spielstände. Unterbrochene Solo-Züge
lösen beim Etappenwechsel Tunnel und Telegramm wie ein normaler Zug aus.
Identische Beobachtungen werden im Notizbuchzustand nicht erneut angelegt.
Der v2.5-Gastgeber bezieht fünf Lobby-Datenzweige aus seinem ohnehin
benötigten Raumlistener. Zusätzliche Abonnements derselben Daten entfallen.

## Qualitätssicherung und Sicherheitsgrenzen

- 33 automatisierte Tests einschließlich vollständiger Online- und
  Solo-Abläufe, privater Informationen, Warteschlangen, Wiederaufnahme
  älterer Speicherstände, Telegramm und Fallauflösung.
- Unabhängige Chromium-Profile mit Firebase Auth und RTDB im Emulator.
  Geprüft wurden konkurrierende Gastanfragen, private Karten und Notizen,
  Gast-Rejoin, Trennung des Gastgebers, gemischte Partie, verbindliche
  Anklage, gemeinsame Auflösung und Revanche.
- Chromium prüfte auch vollständige Solo- und Hotseat-Partien, laufende
  Uhraufgaben nach Neuladen und den Offline-Neustart mit v2.7-PWA-Cache.
- Separater Firebase-Regeltest für Anmeldungen, fremde Datenzugriffe,
  unzulässige Schreibzugriffe und doppelte Anfragen.
- Der Gastgeber-Browser bleibt die Vertrauensinstanz. Ein manipulierter
  Gastgeber kann Informationen und Zustände des eigenen Raums verändern.
  Synthetische Tests ersetzen keine Prüfung auf physischer iPhone- oder
  iPad-Hardware. [Firebase-Vertrauensgrenzen](FIREBASE-V25.md).
