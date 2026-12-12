# v2.2 Gameplay Update

## Ausgangslage und geprüfte Regeln

Die Prüfung verglich die Regeln des veröffentlichten Isometric-Stands
mit v2.1 Proto. Die gemeinsamen Regeln sind unverändert. Der PR setzt auf dem
aktuell veröffentlichten Stand auf. Bilder, 3D-Modelle, Musik, Figuren,
Darstellung und Firebase-Konfiguration werden nicht ausgetauscht.

| Bereich | Vor dem Update | Ergebnis des Updates |
| --- | --- | --- |
| Zufallsfall und Austeilen | Offline und online vorhanden, mit getrenntem Code. | Gemeinsames Austeilen. Pro Kategorie enthält der Stapel jedes Exemplar A und jedes Exemplar B bis auf das B des Lösungswerts. 45 eindeutige Karten, gleichmäßig im Uhrzeigersinn verteilt. |
| Bewegung und Zeit | Kostenloser Waggonwechsel und sechs Etappen vorhanden. Der Offline-Handler konnte direkt mit ungültigen Werten oder während einer Geräteübergabe aufgerufen werden. | Offline nur für den freigegebenen laufenden Zug und gültige Waggons. Beide Modi verwenden dieselben Rundenbudgets `4/5/4/5/4/4`. Letzter Spieler der letzten Etappe wechselt in die Anklagephase. |
| Befragung, Motive, Waffen und Tatorte | Vorhanden. Die Nachbarn-Aktion zieht höchstens eine passende Karte vom nächsten Mitspieler. Andere Ermittlungen ziehen bis zur bisherigen Grenze bei den Mitspielern. | Gemeinsame Prüfung für Kosten, Kategorie, Kartenlimit und einmalige Nutzung pro Waggon, Zug und Ermittlungsart. Offline wird im aktuellen Waggon ermittelt. Ein leeres Ergebnis bleibt möglich. |
| Kartentausch | Vorhanden. Eine eigene Karte gegen eine zufällige Karte des nächsten Spielers, für zwei Zeitpunkte. | Gemeinsamer Tausch prüft die Auswahl und aktualisiert die Hände und bekannten Karten erst bei gültiger Auswahl. Beide beteiligten Spieler behalten das Wissen über die jeweils erhaltene Karte. |
| Tatzeit | Vorhanden. 3,5 Sekunden zum Einprägen, dann Auswahl einer Uhrzeit. Offline konnte das Dialogfenster vorzeitig geschlossen werden. Online startete die Anzeige nach Neuladen erneut. | Die bestehende Anzeigezeit wird je Aufgabe gespeichert und nach erneutem Öffnen fortgesetzt. Die Antwort ist erst nach der Anzeigezeit möglich. Der Firebase-Gastgeber prüft die Frist. Die laufende Aufgabe kann nicht durch Ende des Zugs umgangen werden. |
| Spielerwechsel und Abschluss | Offline mit KI und Geräteübergabe sowie online bereits vorhanden. | Gemeinsamer Übergang nach Zug und Etappe. Eingaben aus der falschen Phase beziehungsweise von einem fremden oder veralteten Online-Zug werden abgelehnt. Die fünf Lösungswerte und Punktzahlen erscheinen erst nach der letzten Anklage. Gleichstände bleiben möglich. |
| Private Informationen | Offline im Browserprofil, online private Hand, beobachtete Karten und Anklagen unter der Spieler-ID. Die Lösung liegt bis zum Ende separat. | Beim lokalen Fortsetzen erscheint die Geräteübergabe, bevor Karten oder Notizen dargestellt werden. Bestehende Firebase-Regeln schützen die privaten Daten weiterhin. |

Die Auswertung bleibt bei einem Punkt pro korrekter Kategorie. Die KI behält
ihre bisherigen Schwierigkeitsstrategien. Bestehende Offline-Spielstände und
laufende Firebase-Räume können weiter geöffnet werden. Für vor dem Update
begonnene Online-Uhraufgaben ohne gespeicherte Frist bleibt die bisherige
Anzeige als Kompatibilitätsweg verfügbar. Die PWA speichert auch das neue
Regelmodul für Offline-Partien.

## Testergebnisse

- Chromium, Solo mit KI: neuer Fall, Motive, Nachbarn, Kartentausch,
  Uhrengedächtnis nach Neuladen, sechs Etappen und vollständige Fallauflösung.
- Chromium, lokaler Mehrspieler: 18 Züge mit drei Personen, vollständige
  Geräteübergaben, sechs Zeitbudgets und drei private Anklagen mit Gleichstand.
- Chromium mit Firebase-Emulator: vollständige Partie mit zwei Browserprofilen
  inklusive Waggonwechsel, Ermittlungen, Tausch, Rückkehr in die Uhr-Aufgabe,
  Zugriffsschutz und gemeinsamem Ergebnis.
- `npm --prefix cinematic test`: zusätzlich vollständiger reducer-basierter
  Fünf-Spieler-Fall, 45 Karten für 2–5 Personen, ungültige und veraltete
  Anforderungen, zu frühe Uhrantwort, private Anklagen und Gleichstand.
- Bestehende isometrische WebGL-Ansicht: Waggonwechsel, Motivermittlung,
  korrektes Zeitbudget und Wechsel in die nächste Etappe.

## Grenzen und offene Punkte

Bei den angefragten Spielmechaniken blieb kein Platzhalter offen. Die Grafik
und die dort separat dokumentierten Platzhalter liegen außerhalb dieses
Updates. Die Live-Firebase-Konfiguration wurde nicht verändert. Der
Gastgeber-Browser ist weiterhin die Vertrauensinstanz für Karten und Lösung.
Lokale Geräteübergabe schützt die Anzeige im normalen Spielbetrieb. Wer das
gemeinsam genutzte Browserprofil administrieren kann, kann dessen lokale
Spielstandsdaten einsehen. Die Online-Prüfung wurde im Emulator durchgeführt.
