# v2.6 Cinematic Case Resolution

## Abgabe und Wertung

Alle Ermittler geben fünf Schlussfolgerungen ab. Die Kartenauswahl
übernimmt Kategorien und Illustrationen aus dem Spiel. Die Übersicht
vor der endgültigen Abgabe erlaubt Korrekturen. Abschicken sperrt die
Auswahl. Online speichern die Clients Entwürfe im jeweiligen
Browserprofil. Angenommene Anklagen bleiben bis zur gesamten Auswertung
in den privaten Spielerpfaden.

Das deutsche Mystery-Express-Regelbuch (S. 5, Endphase) vergibt einen
Hauptpunkt je korrekter Kategorie. Fehler in der Schlussanklage werden
nicht abgezogen. Bei Gleichstand entscheiden Telegrammpunkte (+1 für
richtig, −1 für falsch, 0 für leer). Bei gleich vielen Telegrammpunkten
entscheiden weniger falsche Telegrammangaben. Bleibt der Gleichstand,
gibt es mehrere Sieger. Kunnel verwendet dieselbe Reihenfolge in
Varianten mit Telegramm. Varianten ohne Telegramm teilen bei gleicher
Hauptpunktzahl weiterhin den Sieg.

Die gemeinsame Auswertung baut auf den bereits festgelegten privaten
Anklagen auf. Die KI verwendet weiterhin nur ihr eigenes Wissen.
Ein vollständiges Ergebnis enthält Lösung, Anklagen, Wertung und die
Identität jedes Siegers. Die Rohwerte privater Telegramme bleiben im
privaten Zweig. Das Ergebnis enthält daraus nur Punkte und Fehlerzahl.

## Filmisches Finale

Vorhandene Salon- und Waggonbilder, Porträts, Waffenillustrationen und
Kartensymbole werden wiederverwendet. Eine langsame Fahrt über das
Hintergrundbild, ein dunkler Vorhang und fünf einzeln umklappende
Karten führen zur Auswertung. Die bestehende Musik und die Klangoption
für die Zugumgebung gelten auch im Finale. Es gibt keine eigene
Finalmusik, aufgezeichneten Kamerasequenzen oder Charakterreaktionen
für die Auflösung in den vorhandenen Assets. Das Update fügt dafür
keine Ersatzmodelle hinzu.

Online beginnt die Enthüllung mit einer gemeinsam (serverzeitkorrigiert)
bestimmten Startzeit aus der letzten atomaren Abgabe. Jede Sitzung stellt
die passende Phase dar. Verspätete Spieler sehen den aktuellen
Enthüllungsschritt oder direkt das Ergebnis. **Enthüllung überspringen**
wirkt nur auf das jeweilige Gerät. Die Systemeinstellung für reduzierte
Bewegung führt direkt zur Auswertung.

## Revanche und Kompatibilität

Solo und Hotseat starten mit derselben Besetzung und denselben
Einstellungen einen neuen Fall. In einem aktuellen Online-Raum öffnet
der Gastgeber die Lobby mit denselben Sitzplätzen, Profilen, Figuren
und KI-Einstellungen erneut. Alle melden sich wieder bereit. Der neue
Fall hat eine höhere Revision und eigene Notebook-Schlüssel. Der
vorige Fall wird aus dem Online-Raum entfernt. Bereits beendete Partien
älterer Versionen können in der Ergebnisübersicht weniger Details
haben. In alten Acht-Zeichen-Räumen ist die gemeinsame Revanche
nicht verfügbar.

Die v2.5-Firebase-Regeln genügen. Die Veröffentlichung dieses Branches
erfordert keine weiteren Firebase-Änderungen.

## Tests

- `npm --prefix cinematic test` mit 32 automatisierten Tests,
  einschließlich Hauptwertung, beider Telegramm-Gleichstandsregeln,
  geteilter Siege, Schutz vor vorzeitiger Freigabe und Revanche mit
  monotoner Zustandsrevision.
- Vollständige Browserpartien im Solo- und Hotseat-Modus sowie eine
  gemischte Online-Partie in unabhängigen Chromium-Profilen mit dem
  Firebase-Emulator. Die Prüfung umfasst Eingabe und Bestätigung aller
  fünf Karten, den Filmablauf sowie die Revanche. Ein Neuladen während
  der Auswahl und nach der Freigabe wurde ebenfalls geprüft.
- Ergebnisansicht bei 980 × 740 und 390 × 844 mit reduzierter Bewegung geprüft.
- Die Firebase-Regelprüfungen laufen separat mit Auth- und
  Realtime-Database-Emulator. Physische iPhones und iPads wurden nicht
  getestet.
