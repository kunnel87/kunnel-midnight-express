# Immersive 3D Prototype – Speisewagen

## Spielen

1. Im Einzelspieler-Menü oder in der Online-Lobby eine Ermittlerfigur
   wählen und eine Partie starten.
2. **3D-Zug** öffnen und den **Speisewagen** wählen. Der Wechsel benutzt den
   normalen Waggonwechsel des Spiels. Die Übersicht verwendet eine
   orthografische Kamera mit isometrischem Ausgangswinkel.
3. **Ego-Perspektive** wählen. Windows: mit WASD oder den Pfeiltasten gehen.
   Zum Umschauen die Maus über der 3D-Ansicht ziehen. Touch: links unten mit dem virtuellen
   Joystick gehen und den übrigen Bildbereich zum Umschauen ziehen.
4. Über **Zugübersicht** zurückkehren. Die Aktionsleiste führt die bestehenden
   Ermittlungsaktionen aus. Über **Schließen** gelangt man zu den privaten
   Karten und Notizen.

Nur der aktive Spieler kann seinen Waggon wechseln, durch den Speisewagen
gehen und reguläre Aktionen auswählen. Wartende Spieler können die Kamera
drehen sowie Karten und Notizen weiterhin nutzen. Die bestehenden
regelbedingten Reaktionen laufen über dieselben Handler wie zuvor.
Die Ego-Position innerhalb des Speisewagens wird lokal gehalten. Firebase
synchronisiert weiterhin den spielrelevanten Waggonwechsel und die Spielzüge.
Die übrigen gewählten Ermittler erscheinen als sitzende Mitspieler; ihre
Sitzplätze visualisieren die Besetzung und geben keine privaten Positionen preis.

## Auslieferung

Bestehende PWA und statischer GitHub-Pages-Build. Über **Audio & Einstellungen**
stehen vier Grafikstufen und die getrennt zuschaltbare Zugumgebung zur Verfügung.
Touch-Geräte starten standardmäßig auf **Niedrig**. Die bestehende adaptive
Renderauflösung begrenzt die Pixellast.

Für die **Online-Figurenwahl der Gäste** den neuen Block
`roomsV13/$code/avatars` aus `database.rules.json` in die vorhandenen
Realtime-Database-Regeln übernehmen. Die alte Lobby und andere Pfade dabei
beibehalten. Die Wahl ist nur im eigenen Lobby-Sitz und nur für eine der fünf
Figuren zulässig. Der Gastgeber veröffentlicht die Auswahlliste beim Spielstart.
Vor der Veröffentlichung der Regel bleiben Online-Partien mit automatisch
zugewiesenen Figuren möglich. Es sind keine neuen Firebase-Dienste nötig.

`npm test` im Ordner `cinematic` prüft GLB-Struktur, Offline-Cache und
Kollisionen. `npm run models` exportiert die Modelle; `npm run build`
bündelt die Darstellung.

## Asset- und Plattformstand

- Der Speisewagen verwendet modellierte Geometrie, prozedurale Materialmaps
  und PBR-Beleuchtung. Die aktuelle Optik ist stilisiert. Historische
  Materialscans, detaillierte Unterflächen, Fototexturen und gescannte
  Gesichter fehlen. Fünf individuelle Figuren und farblich passende
  Ego-Hände und Ärmel sind mit einfachen Formen umgesetzt.
- Programmatische Figurenposen, Türbewegung, Landschaft und Web-Audio
  liefern die Zugatmosphäre. Professionelle Körper- und Gesichtsanimation,
  aufgenommenes räumliches Audio und synchronisierte Laufanimation anderer
  Spieler stehen aus.
- Die Kollisionen des begehbaren Waggons umfassen Wände, Wagenenden, Tische
  und Sitze. Der Übergang in andere Wagen erfolgt über die Zugübersicht.
- Tests auf echten älteren iPhones, iPads und Windows-Geräten sowie
  Leistungswerte für diese Geräte stehen aus. Die Browserprüfung verwendet
  Chromium, emulierte Touch-Eingaben und den Firebase-Emulator.
