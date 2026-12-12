# Immersive Fullscreen Edition v2.2

## Bedienung

Beim Beginn einer Partie füllt die 3D-Zugübersicht den Bildschirm. Die
Waggons lassen sich im Modell oder in der Waggonleiste auswählen. Nach
einem bestätigten Wechsel in den Speisewagen fährt die Kamera in den
Innenraum. **Zugübersicht** wechselt zurück. Die Vollbildtaste blendet
auf unterstützten Browsern zusätzlich den Browserrahmen aus. iOS kann
die Ansicht im Querformat auch ohne die native Vollbild-API verwenden.
Die installierbare PWA bleibt verfügbar.

Im Speisewagen mit WASD oder dem Joystick gehen und mit der Maus oder
per Wischen umschauen. Tischlampen, Kristallgläser und Speisekarten lassen
sich direkt anklicken oder über **Objekte** auswählen und dreidimensional
untersuchen. Diese Ausstattungsgegenstände verbrauchen keine Spielzeit.
**Aktionen**, **Karten**, **Notizen** und **Tagebuch** blenden dieselben
Spielpanels über der Zugwelt ein. Wartezeit, aktive Person, Etappe und
Zeitbudget kommen aus dem bestehenden Spielzustand.

Für Waggonwechsel und Aktionen gilt weiterhin die bestehende
Zugberechtigung. Ego-Bewegung ist zusätzlich gesperrt, wenn der Spieler
wartet, seinen Zug verarbeitet oder ein Panel bedient. Umschauen und
private Karten bzw. Notizen bleiben verfügbar. Online-Partien verwenden
die bisherigen Firebase-Regeln und die optionale Figurenwahl aus v2.1.
Es gibt keine neuen Regeln oder Datenpfade in v2.2.

## Speisewagen, Modelle und Materialquellen

| Asset | Herkunft und Lizenz | Nutzung |
| --- | --- | --- |
| Dark Wood · Basisfarbe, OpenGL-Normale, Rauheit | [Poly Haven – Dark Wood](https://polyhaven.com/a/dark_wood), [CC0 laut Poly Haven](https://github.com/Poly-Haven/Public-API#license) | Lokal gespeicherte 512px-WebP-Derivate der 1K-JPG-Maps. Für dunkles, rötliches Holz farblich abgestimmt. Das Foto zeigt eine allgemeine Holzmaserung; es ist kein historisch belegter Mahagonifurnier-Scan. |
| Speisewagen, Polster, Vorhänge, Deckenleuchten, Türbeschläge, Tischwäsche, Kristallglas und Speisekarte | Für dieses Repository erstellte Geometrie unter `cinematic/tools/dining-art.js`, gemeinsam mit dem Waggon als GLB exportiert. Keine importierten Fremdmodelle. | Abgerundete Möbel, gelattete Lampen und Gläser, gefalteter Samt, geschwungene Messingrahmen und eigene vorhangverkleidete Fensterreihen. |
| Messing, Samt, Leder, Glas und Leinen | Eigene PBR-Materialien mit Metall-/Rauheitswerten, prozeduralen Textiloberflächen und transparentem Glas. | Warme Innenbeleuchtung mit kaltem Außenlicht und bewegter Landschaft hinter der Verglasung. |
| Figuren und Ego-Arme, übrige Waggons, Landschaft | **Platzhalter:** bestehende stilisierte Prototyp-Assets. | Detaillierte historische Figuren, feinere Haar- und Bekleidungsmodelle und aufwendigere Szenenumgebung stehen aus. Die vier übrigen Waggons wurden im Grafikschritt v2.2 nicht überarbeitet. |

Der gestaltete und begehbare Bereich ist ein kompakter Ausschnitt eines
Speisewagens mit über zwei Metern lichter Höhe, durchgehendem Gang und
vier Tischgruppen. Kollisionen halten den Spieler an Wänden, Wagenenden,
Tischen und Stühlen. Fotogrammetrie, historisch verifizierte Möbelmaße,
hochaufgelöste Materialscans und realistische Gesichter sind weitere
Asset-Arbeiten. Es werden keine Raumfotos als 3D-Hintergründe verwendet.

## Build und Geräteprüfung

`npm run models` exportiert die Modelle. `npm run build` bündelt den
Client; `npm test` prüft GLBs, Kollisionen und Offline-Assets. Die
Materialdateien bleiben separat und werden vom Service Worker lokal
gespeichert. Auf niedriger Qualität begrenzen eine kleine Pixelobergrenze,
adaptive Auflösung und weniger Licht- und Landschaftsobjekte die Last.
Die Tests emulieren Touch und Querformat mit Chromium. Leistungs- und
Kompatibilitätsmessungen auf physischen iPhones, iPads und Windows-PCs
stehen aus.
