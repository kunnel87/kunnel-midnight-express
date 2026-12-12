# v2.2.1 Rulebook Update

Vergleich der beigefügten deutschen Mystery-Express-Anleitung mit Kunnel
v2.2 Gameplay Update (Git-Stand `d06dfb8`). Die Seitenzahlen beziehen sich
auf die acht PDF-Seiten. Kunnel verwendet einen eigenen Fall, eigene
Figuren und eine eigene Gestaltung. Die Tabelle erfasst auch Originalregeln,
die in diesem PR lediglich untersucht wurden.

| Bereich | Referenz | Kunnel v2.2 und verbleibende Abweichung |
| --- | --- | --- |
| Spielvorbereitung und Kartenverteilung | S. 2. Startwagen frei wählbar. Aus fünf getrennten Kategorien wird die Lösung gezogen. Sieben Karten pro Person aus den vier Sachkategorien. Rest auf drei Depots, Zeitkarten separat. | `game-rules.js`, `index.html`, `online-game.js`. Alle starten im Salon. Alle 45 Karten einschließlich Uhrzeiten werden reihum verteilt. Keine Depots. |
| Spieleranzahl | S. 2. Bei vier bzw. drei Spielern werden aus jeder Sachkategorie ein bzw. zwei Werte mit beiden Karten entfernt. Schaffner erhält drei Karten, Passagiere je zwei oder drei gemäß Spielplan. | Die Kategorien und Kartenzahl bleiben konstant. Online gibt es bei 2/3/4/5 Personen 23–22/15/12–11/9 Handkarten. Solo verwendet drei bis fünf Plätze inklusive KI. Keine entsprechenden Filter oder Depots. |
| Doppelte Verbrechenskarten | S. 2–3. Sechs Werte je Sachkategorie bei voller Besetzung, mit zwei Exemplaren je Wert. Zeit separat, dreifach. Die Ablage macht Duplikate im jeweiligen Abschnitt nachvollziehbar. | Fünf Werte in allen fünf Kategorien, ausdrücklich gekennzeichnete Exemplare A und B, abzüglich B bei jedem Lösungswert. Die digitale Exemplarkennung erlaubt Vergleiche über Abschnitte hinweg. |
| Geheime Falllösung | S. 2 und 5. Ein verdecktes Exemplar pro Kategorie bis zur Endphase. | Zufälliger Lösungswert je Kategorie. Offline im lokalen Spielstand, online im nur dem Gastgeber zugänglichen Zweig. Freigabe an Teilnehmer nach der letzten Anklage. |
| Handkarten und persönliche Ablagen | S. 3–4. Gezeigte bzw. erhaltene Karten kommen grundsätzlich auf die verdeckte Ablage des jeweiligen Besitzers und am Abschnittsende zurück auf dessen Hand. | Handkarten und Beobachtungen getrennt. Beobachtungen sind Wissen und haben keinen Einfluss auf die Verfügbarkeit einer Karte. Kein persönlicher Ablagestapel oder Rückholschritt. |
| Alle sechs Waggons | S. 6–7. Abteilwagen: Kartenkette nach Kategorie (1 h). Clubwagen: Karten aus privater Ablage zurückholen (1 h) oder einen zugestiegenen Passagier konsultieren (3 h). Raucherwagen: Austausch mit zwei Spielern (3 h). Salonwagen: gemeinsames Zeigen einer Kategorie (2 h). Schlafwagen: verdecktes Ratespiel (1 oder 2 h). Speisewagen: je ein Hinweis aus unterschiedlichen Kategorien von ausgewählten Gästen (1 h pro Gast). | Fünf Waggons. Salon befragt Verdächtige (1), Speisewagen vergleicht Tatwaffen (2), Schlafabteil prüft Motive (1), Gepäckwagen prüft Tatorte (2), Bibliothek beobachtet Uhren (2). Gemeinsame Nebenaktionen sind Befragung des folgenden Sitzplatzes (1), Direktkartentausch mit diesem Platz (2) und Uhrenbeobachtung (2). Die Zuordnung und Auswahlmechanik unterscheiden sich durchgehend. |
| Zeitbudget | S. 3–4. Fünf Reiseabschnitte zwischen Paris, Straßburg, München, Wien, Budapest und Istanbul. Zeit pro Abschnitt gemäß Spielplan. Paris–Straßburg ist im PDF ausdrücklich mit 4 h belegt. Die Dauer der übrigen Strecken ist in der Anleitung nicht vollständig beziffert. Zeit verfällt am Abschnittsende. | Sechs Abschnitte mit zusätzlichen bzw. verschobenen Stationen und eigenem Budget 4/5/4/5/4/4. Restzeit verfällt. Die Solo-KI hat bei Leicht ein Budget von 2 und bei Schwer einen zusätzlichen Punkt. |
| Kostenlose Waggonwechsel | S. 4 und 6. Vorwärts und rückwärts kostenlos, auch mehrfach. Stehenbleiben für eine Aktion setzt genügend Zeit und gegebenenfalls geeignete Handkarten voraus. Jede Waggonaktion höchstens einmal pro Runde. | Aktive Person kann kostenlos zwischen allen fünf Wagen wechseln, auch mit Restzeit null. Standard- und Nachbarermittlung je Kategorie einmal pro Zug, Tausch mehrfach bei ausreichender Zeit. |
| Reihenfolge | S. 2 und 4. Im Uhrzeigersinn ab der Startperson, zunächst die zuletzt Zug gefahrene Person. | Sitzreihenfolge, online Gastgeber zuerst. Reguläre Aktionen nur im aktiven Zug. Aktionsanfragen mit fremdem Platz oder veralteter Revision werden abgewiesen. |
| Wechsel des Startspielers | S. 2. Die letzte Person des Abschnitts beginnt den nächsten. | Sitzplatz 0 beginnt jeden Abschnitt. |
| Schaffner und Bonusaktionen | S. 2, 4 und 7. Zufällige Wagenfolge. Ein kostenloser Pflichttausch mit einem aus drei verdeckten Fächern nach der ersten passenden Waggonaktion. | Kein Schaffnerzustand und kein Bonuszug. |
| Neue Passagiere | S. 4–6. Zustieg nach den Zeitereignissen in Straßburg und Wien. Ab dann kann man per Clubaktion eine Karte aus dem gewählten Passagierdepot aufnehmen. | Kein Passagierdepot oder Zustandsübergang. |
| Spezialfähigkeiten | S. 7–8. Vier Figuren können je einmal pro Abschnitt eine gerade abgelegte Karte ihrer Kategorie im fremden Zug ansehen. Die fünfte erhält eine zusätzliche Stunde je Abschnitt. | Kunnel-Figuren beeinflussen Porträt und 3D-Darstellung. Keine personenabhängigen Regeln oder Reaktionsfenster. |
| Tatzeit | S. 4–5. Drei Exemplare je acht Zeitwerten, ein Exemplar verdeckt in der Lösung. Drei gemeinsame Gedächtnisereignisse mit unterschiedlicher Präsentation. Zeitkarten liegen außerhalb der Hände. | Fünf Uhrzeiten in den Händen. Private Aktion zeigt bis zu drei Karten für 3,5 s. Eine passende Antwort speichert die gesehenen Exemplare des gewählten Werts. Kein gemeinsames Ereignis. |
| Tunnel in München | S. 5. Jede Person sieht privat je eine Karte beider Sitznachbarn, ohne Besitzwechsel. | München erscheint im Reiseverlauf. Kein Tunnelereignis. |
| Telegramm in Budapest | S. 5. Geheime, teilweise ausfüllbare Zwischenvermutung nach der Zeitermittlung. | Keine Zwischenabgabe. |
| Öffentliche Kartenenthüllung | S. 5. Nach den Telegrammen deckt jede Person eine Handkarte auf, die bis zum Ende öffentlich bleibt. | Kein entsprechender Vorgang. Kartenerkenntnisse aus Ermittlungsaktionen bleiben privat. |
| Fallauflösung | S. 5. Nach Ankunft in Istanbul geben alle ihre Vermutungen ab. Danach wird die Lösung offengelegt, mit empfohlener Auflösung Kategorie für Kategorie. | Schlussphase in Budapest. Private Anklagen reihum, gemeinsame Lösung nach der letzten Abgabe. |
| Punkte und Gleichstand | S. 5. Je ein Punkt pro korrekter Kategorie. Bei Gleichstand zählt das Telegramm (+1 richtig, −1 falsch, 0 leer), danach weniger falsche Telegrammeinträge, zuletzt geteilter Sieg. | Je ein Punkt pro korrekter Kategorie. Punktgleiche Ermittler teilen die Platzierung direkt. |

## Bestätigte Regeln für Solo und zwei Spieler

- **Solo.** Standard sind ein Mensch und zwei KI-Ermittler. Alle erhalten
  dasselbe Zeitbudget je Etappe. Auf Leicht wählt die KI zufällig unter den
  sinnvollen Ermittlungen, auf Normal bevorzugt sie Erkenntnisgewinn pro
  Zeitpunkt, auf Schwer priorisiert sie zusätzlich bestätigbare Paare und
  neue Uhrkarten. Der Spielablauf zieht Karten wie bei einem Menschen.
- **Zwei Spieler.** Neue lokale und Online-Partien haben je neun Handkarten
  und ein verdecktes Depot mit 27 Karten. Für einen Zeitpunkt kann der
  aktive Spieler im aktuellen Waggon jeweils bis zu eine passende Karte
  vom anderen Spieler und aus dem Depot ansehen. Allgemeine Ermittlungen
  und Tatzeitsuche beziehen das Depot in die Stichprobe ein. Karten im
  Depot verbleiben dort. Der Kartentausch findet zwischen den beiden
  Spielern statt. Online liegen die Depotkarten im geschützten
  Gastgeberzweig. Neue Beobachtungen erscheinen nur in der privaten
  Spieleransicht. Bereits laufende Zweierpartien behalten ihre Verteilung.

## Änderungen und Tests

- `computer-player.js` plant Ermittlungen und Anklagen mit den Beobachtungen
  des handelnden Ermittlers. Der Spielablauf zieht Karten und verwaltet
  die Hände. Zwei gespeicherte Beobachtungen desselben Exemplars schließen
  einen Lösungswert nicht aus. Die Sitzverteilung für drei bis fünf Spieler bleibt erhalten.
- Offline und online verwenden dieselbe Prüfung der Uhrantwort. Vor Ablauf
  der Frist oder bei ungültiger Auswahl wird die Aktion abgewiesen.
  Eine gültige falsche Antwort beendet die Aufgabe ohne neue Erkenntnis.
- Die Etappentexte in Straßburg und Salzburg kündigen keine Zeugenaussage oder
  Tauschaktionen an, für die keine Spiellogik existiert.
- Der vollständige Fünf-Spieler-Test prüft Züge, Kosten, Anfragen, vertrauliche
  Karten, sechs Abschnitte, Anklagen und Ergebnis. Ergänzende Tests prüfen
  jede aktuelle Waggonkategorie, Uhrantworten und KI-Beobachtungen.
- `npm --prefix cinematic test` besteht mit 15 Tests. Der Chromium-Test
  durchlief einen vollständigen Solo-Fall inklusive PWA-Cache und
  Uhr-Aufgabe nach Neuladen und einen lokalen Zweierfall mit zwölf Zügen
  und Geräteübergabe. Der Firebase-Emulator-Test prüfte zwei getrennte
  Browserprofile über alle sechs Abschnitte, inklusive Zugriffsschutz
  für Depot und Hände, Rückkehr zur Uhr-Aufgabe und gemeinsamem Ergebnis.
- Bestehende Grafiken, 3D-Modelle, Musik und Firebase-Regeln werden aus dem
  v2.2-Stand übernommen. Online bleibt der Gastgeber die Vertrauensinstanz.
  Lokale Geräteübergabe schützt die Ansicht, während die Spielstände im
  Browserprofil abgelegt sind.

Die in der Vergleichstabelle als fehlend beschriebenen Mechaniken stehen
noch aus. Automatisierte Tests betreffen die implementierten Kunnel-Regeln.
