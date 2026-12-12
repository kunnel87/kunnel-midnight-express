# Kunnel Midnight Express – Cinematic 3D Edition

## Umfang dieses Entwicklungsstands

Die WebGL-Ansicht rendert den Zug, die Innenräume und die nächtliche Umgebung
aus Geometrie. Die Lok hat beleuchtete Fenster, bewegliche Räder und ein
animiertes Dampfpartikelsystem. Der Salon-Prototyp wurde um Speisewagen,
Schlafabteil, Gepäckwagen und Bibliothek erweitert. Jeder Waggon hat eigene
Einrichtung und einen Schnitt durch die Seitenwand. Mit **3D-Zug** lässt
sich die größere Ansicht öffnen. Ziehen dreht die Kamera, Mausrad oder
Zweifingergeste zoomen. Waggons lassen sich im Modell oder über die
Waggontasten wählen. Die Tasten unter der Ansicht zeigen verfügbare Aktionen.
Ein Klick auf eine Figur öffnet ihr vorhandenes Charakterprofil.

Im Kartenreiter startet ein Klick auf eine Karte die drehbare Kartenansicht.
Für die fünf Tatwaffen stehen außerdem drehbare GLB-Modelle zur Verfügung.
Das Ermittlungsbuch benutzt weiterhin die privaten Notizen des bestehenden
Spiels. Unter **Audio & Einstellungen** sind die vier Grafikstufen und die
synthetischen Umgebungsgeräusche verfügbar. Die vorhandene Musik und
Audio-Regler behalten ihre Funktionen.

## Architektur und Build

- `world.js` verwaltet Renderer, GLB-Modelle, Materialoberflächen, Kamera,
  Animation, Auswahl und Landschaft. `inspect.js` rendert Karten und
  Beweismittel. `sound.js` erzeugt die räumlich verteilten Zuggeräusche.
- `main.js` verbindet die Darstellung mit den vorhandenen Spielansichten.
  Die Waggonauswahl und Aktionsschaltflächen benutzen dieselben Handler wie
  die bisherige Oberfläche. Die Grafik entscheidet weder über Spielregeln
  noch über Firebase-Zugriffe. Offline-Spielstände und Online-Räume behalten
  ihr bisheriges Format.
- Die sieben GLB-Dateien enthalten selbst erstellte Geometrie. Für ihren
  erneuten Export `npm run models` ausführen. Für einen Nur-Salon-Prototyp
  `npm run models -- --prototype` ausführen.
- Im Ordner `cinematic` prüft `npm test` die GLB-Struktur und den Offline-Cache.
  Mit `npm ci` die exakten Paketversionen installieren.
  `npm run build` bündelt Three.js und GSAP. Das eingecheckte Bundle und
  die GLBs werden direkt über GitHub Pages ausgeliefert und vom bestehenden
  Service Worker gespeichert. Ein Build auf GitHub Pages oder ein zusätzlicher
  Dienst ist nicht nötig. Firebase verwendet weiterhin die bestehenden Regeln.
- Three.js ist MIT-lizenziert. Das Bundle enthält die Lizenzhinweise.
  GSAP 3.13 steht unter der [GSAP Standard License](https://gsap.com/standard-license/).

## Fehlende Assets und technische Grenzen

- Der Stand ist ein stilisierter, interaktiver 3D-Prototyp. Für Fotorealismus
  fehlen historisch recherchierte Außen- und Innenmodelle, hochauflösende
  PBR-Texturen, Materialscans, detaillierte Gesichter und Kleidung sowie ein
  vollständiges Licht- und Reflexions-Setup. Die Holz- und
  Textiloberflächen sind prozedural erzeugt. Konzeptbilder waren im
  Projektchat und im Arbeitsverzeichnis nicht verfügbar.
- Die fünf Figuren haben eigene Proportionen, Kleidungsfarben und Accessoires.
  Gehen, Sitzen, Nachdenken und Gesprächsgesten sind prozedurale Posen auf
  hierarchischen Körperteilen. Sie haben kein professionelles Skelett, keine
  Gesichtsanimation und keine Navigation mit Kollisionsprüfung.
- Die fünf Tatwaffen sind exemplarische Objektmodelle. Weitere Gegenstände,
  Kartendecks mit individuellen Illustrationen, Materialdetails am Buch und
  aufgenommene Geräusche wären eigenständige Asset-Arbeiten. Der Buchwechsel
  ist ein animierter Oberflächeneffekt. Das Audio ist Web-Audio-Synthese mit
  Stereo-Panorama, ohne HRTF oder akustische Raumsimulation.
- WebGL 2 ist für den 3D-Modus erforderlich. Bei fehlendem WebGL ist die
  bisherige Spielansicht verfügbar. Die Stufen setzen Obergrenzen von
  30, 45 bzw. 60 FPS. Renderauflösung, Schattenqualität und Anzahl der
  Landschaftsinstanzen sind begrenzt. Die Auflösung sinkt bei anhaltend
  langsamem Rendering und steigt bei freien Reserven. Diese Werte sind
  Zielwerte. Hardwaremessungen in Safari auf iPhone/iPad und Chromium unter
  Windows stehen aus.
- Die native PINCH- und Maussteuerung läuft nur in der 3D-Fläche. Auf kleinen
  Displays kann der bestehende Inhaltsbereich bei Platzmangel scrollen.
