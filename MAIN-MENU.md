# Living Cinematic Main Menu

## Vorhandene Assets

| Szene | Verwendete Dateien | Animation und Menüposition |
| --- | --- | --- |
| Nachtfahrt | `salon.jpg` (845 × 425). Ansicht auf einen beleuchteten Zug durch ein Salonfenster. | Schnee, aufsteigender Dunst und vorbeiziehende Reflexe im Fenster. Menü links. |
| Speisewagen | `room1.jpg` (301 × 506). | Langsame Annäherung und dezenter Lichtschein. Menü rechts. |
| Reisende | `room0.jpg` sowie `portrait1.jpg` und `portrait0.jpg` (je 185 × 158). | Zwei unverformte Porträts vor der Salonkulisse mit Regen und Nebel. Menü links. |

Die Dateien bleiben im bestehenden PWA-Cache. Die Szene deckt das gesamte
Fenster ab. Ihre Überblendung dauert rund 2,6 Sekunden. `side` in
`main-menu.js` setzt die seitliche Platzierung je Szene. Schmale
Hochformate zeigen das Menü unten. Querformat übernimmt die seitliche
Anordnung mit Platz für die iOS-Sicherheitsbereiche.

Die Musik und Zuggeräusche stammen aus `music.mp3` und `train.mp3`.
Die Nachtfahrt kann bei eingeschalteter Zugumgebung zusätzlich das
vorhandene Dampfgeräusch auslösen. Separate Aufnahmen für einen Bahnhof
oder den Regen sind im Repository nicht vorhanden.

## Fehlende Bild- und Video-Assets

Es gibt im Repository kein Bild eines Pariser Bahnhofs und keine Clips.
Die folgenden Dateien sind geplant. Sie werden noch nicht ausgeliefert.

| Erwartete Datei | Inhalt |
| --- | --- |
| `media/menu/paris-station.jpg` | Bahnhof bei Nacht mit Platz für seitliches Menü und geeigneter Hochformat-Bildmitte |
| `media/menu/paris-station.mp4` | Dampf am Bahnsteig und natürlich gehende Reisende |
| `media/menu/night-journey.mp4` | Nächtliche Vorbeifahrt aus dem Salon, Anschlüsse der Landschaft am Schleifenübergang |
| `media/menu/dining-car.mp4` | Speisewagen mit warmem Licht und ruhigen Bewegungen der Gäste |
| `media/menu/travellers.mp4` | Natürliche Bewegungen und Blicke der Ermittler bei ruhiger Kameraposition |

Eine vorhandene Szene kann über `videoEnabled: true` ihre oben genannte
MP4 abspielen. Die Grafik bleibt beim Laden und bei Wiedergabefehlern sichtbar.
Für Safari sind H.264, stummes Inline-Playback und ein auf Nahtlosigkeit
geschnittener kurzer Clip vorgesehen. Fehlende Clips lösen standardmäßig
keine Downloads aus. Ein späterer Bahnhofseintrag benötigt Bild und
Szenenbeschreibung. Reduzierte Bewegung behält das erste Standbild.
Bei gemeldeter geringer Geräteleistung entfallen Kamera-, Partikel- und
Lichteffekte. Beim Verlassen des Hauptmenüs endet die Animation.

## Tests

- Chromium bei 1440 × 900, 820 × 1180, 390 × 844, 844 × 390 und 320 × 568.
  Geprüft wurden Vollbildabdeckung, Schaltflächen, Einstellungen,
  Anleitung, Start einer neuen Reise, Fortsetzen und Zugriff auf das
  Ermittlungsbuch nach dem Start.
- Desktop prüft die Szenenrotation samt Platzierungswechsel. Die Einstellung
  für reduzierte Bewegung prüft den statischen Fallback.
- Der Video-Slot wurde mit einer synthetischen Testdatei und einem simulierten
  Fehlversuch geprüft. Eine vollständige Online-Zweierpartie im
  Firebase-Emulator war über das neue Hauptmenü erreichbar.
- `npm --prefix cinematic test` mit 27 bestandenen Tests.
- Die Bildschirmtests verwenden Browseremulation. Eine Messung auf
  physischer iPhone- oder iPad-Hardware steht aus.

Dieser Branch baut auf dem Ermittlungsbuch aus Pull Request #14 auf.
