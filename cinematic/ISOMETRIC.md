# Isometric 3D Edition

## Spielansicht

Eine Partie startet in der bildschirmfüllenden isometrischen Zugansicht.
Wähle einen erlaubten Waggon in der Szene oder in der Waggonleiste. Sobald
das Spiel den Wechsel bestätigt, läuft die gewählte Figur durch den Zug
und die Kamera folgt. Ist ein Wechsel gerade gesperrt, bleibt die Figur
an ihrem Platz. Die Darstellung benutzt weder eine Ego-Kamera noch eine
manuelle Laufsteuerung.

Befragung, Untersuchung, Kartentausch und der Abschluss des Zeiträtsels
spielen kurze Szenen ab. **Überspringen** und **Esc** beenden die Darstellung
und stellen die Waggonansicht und das vorherige Spielpanel wieder her. Die
Option „Bewegung reduzieren“ des Betriebssystems lässt Szenen direkt enden.
Die Animation ändert keine Karten, Zeitkosten oder Zugrechte.

Online wird eine Szenenreferenz nur in der privaten Bestätigung des
Spielers gespeichert, der eine zulässige Aktion ausgelöst hat. Andere
Spieler erhalten darüber keine privaten Ermittlungsergebnisse, Karten oder
Waggonpositionen. Die bestehenden Firebase-Regeln funktionieren weiterhin.

## Visuelle Vorlage und eigene Modelle

Die mit der Aufgabe bereitgestellte Abbildung war die einzige visuelle
Vorlage. Auf ihr basieren der diagonale Blick, die teilweise erhaltenen
Metalldächer, die niedrige dunkelblaue Außenkante, die warm beleuchteten
Holz- und Samtinterieurs, der verschneite Hintergrund sowie die Auswahlringe
und zurückhaltenden Goldkonturen im HUD. Die Referenzdatei ist weder im
Repository noch im Renderpfad enthalten.

Zuerst wurde der Speisewagen mit Tischreihen, fallenden Tischdecken, rotem
Läufer, Lampen und bestückter Bar aufgebaut und im Browser geprüft. Danach
erhielten die anderen Waggons dieselbe Schnittansicht und eigene Ausstattung.

| Waggon | Modellierte Einrichtung |
| --- | --- |
| Salon | Sesselnischen, Lesetische und ein in Messing gerahmtes Sideboard |
| Speisewagen | Gedeckte Tische auf beiden Seiten, Samtsitze, barbestücktes Kabinett |
| Schlafabteil | Kojen, Kissen, Decken, Trennwände und Leselampen |
| Gepäckwagen | Messinggestelle, gestapelte Koffer und Beschläge |
| Bibliothek | Eigene Bücherregale, Einbände, Lesesessel und Schreibtisch |

Die GLBs sind eigens für das Repository anhand parametrischer Modellierung
exportiert. Die Holz-PBR-Maps sind 512-Pixel-Derivate der CC0-Textur
[Dark Wood von Poly Haven](https://polyhaven.com/a/dark_wood).
[Quellen und Lizenz](assets/materials/SOURCES.md). Messing, Textil,
Glas, Schneeboden und Teppichmuster verwenden eigene Materialien und
prozedural erzeugte Maps. Die UI-Porträts stammen aus dem bestehenden Spiel.

**Asset-Stand:** Die Raumgestaltung ist noch stilisiert. Anatomisch
detaillierte Ermittler, individuelle Gesichts- und Kleidungsmeshes und
fotorealistische Figurenanimationen fehlen. Die animierten Ermittler verwenden
die vorhandenen vereinfachten GLB-Figuren und sind Platzhalter. Für eine
Annäherung an die Fotorealistik des Vorbildes fehlen außerdem detailliertere
Vegetation, feinere Oberflächen und dichteres, physikalisch abgestimmtes Licht.

## Build und Geräteprüfung

`npm run models` exportiert die Modelle. `npm run build` bündelt den
Client, `npm test` prüft GLB-Struktur, Ausstattung, Offline-Cache und
sichere private Szenenbestätigungen. Die vorhandenen Grafikstufen und die
adaptive Renderauflösung bleiben verfügbar. Die Desktop- und Touch-Prüfungen
verwenden Chromium. Hardwaretests und FPS-Messungen auf iPhone, iPad und
Windows stehen aus.
