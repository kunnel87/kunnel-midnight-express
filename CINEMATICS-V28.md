# v2.8 Cinematic Action Sequences

Das Cinematic-System inszeniert bestätigte Spielaktionen. Es verändert keine Aktionskosten, Karten oder Spielzüge. Der Spieler kann die Wiedergabe lokal verkürzen, deaktivieren oder überspringen. Die Videoqualität und die Lautstärke der Cinematic-Effekte werden pro Browser gespeichert. Bei reduzierter Bewegung bleiben die optionalen Szenen aus. Ohne WebGL zeigt das Spiel den animierten Bildersatz.

Die Zuordnung steht in `cinematic/action-sequences.js`. `sequence-player.js` verwaltet Medien und Untertitel. `director.js` nutzt die vorhandenen Figuren und den freien Gang für den kurzen Weg zum Aktionspunkt. Befragung und Kartentausch können den tatsächlichen Mitspieler zeigen. Kartentausch verwendet eine neutrale Kartenrückseite. Der Rückweg zur isometrischen Ansicht läuft über die bestehende Steuerung. Die Ein- und Ausgangssequenzen beim Waggonwechsel bleiben erhalten.

Online leitet der Client die Wiedergabe aus bestehenden bestätigten Ereignissen und öffentlichen Zustandswechseln ab. Es werden keine Videos, Animationsframes oder zusätzlichen privaten Daten über Firebase synchronisiert. Die Tatzeitszene läuft erst nach der Eingabe. Teilnehmer können unabhängig voneinander überspringen. Die bestehende Fallauflösung behält ihren Abgabe- und Enthüllungsablauf.

## Medienbestand

| Dateien | Inhalt und Verwendung |
| --- | --- |
| `salon.jpg` | Vorhandenes Cinematic-Motiv für Reiseübergänge und Finale. |
| `room0.jpg` bis `room4.jpg` | Waggonbilder für Salon, Speisewagen, Schlafabteil, Gepäckwagen und Aussichtswagen. Dienen als Aktionshintergründe ohne WebGL. |
| `portrait0.jpg` bis `portrait4.jpg` | Ermittlerporträts der bestehenden Oberfläche und Fallauflösung. |
| `weapon0.jpg` bis `weapon4.jpg` | Vorhandene Kartenillustrationen. Ihre Anzeige folgt weiterhin den Spielregeln. |
| `express.svg`, `icon.png` | Zugillustration und App-Symbol. |
| `cinematic/assets/materials/wood-*.webp` | Drei Holztexturen für die 3D-Waggons. |
| `music.mp3`, `train.mp3`, `test.mp3` | Vorhandene Musik, Zugton und Testdatei. Neue Szenen nutzen kurze im Browser erzeugte Effekte. |
| `cinematic/assets/*.glb` und Unterordner | Bestehende Waggons, Lok und Figuren. Die Aktionsposen nutzen das vorhandene Rig. |

Die nächtliche Abfahrt aus Paris verwendet den bereitgestellten Clip. Unter `cinematic/assets/video/` liegen zwei stumme H.264-MP4-Varianten mit 1280 × 720 und 854 × 480 Pixeln. Seit v2.8.1 füllt der Clip die Szene in jeder Ausrichtung. Im Hochformat wird der seitliche Bildbereich abgeschnitten. Weitere MP4- oder WebM-Clips sind offen. Die Bildfassung steht zusammen mit dem vorhandenen Bundle im Offline-Cache. Künftige Videos sind optionale Dateien und werden erst während der Wiedergabe angefordert. Fehlt ein Clip oder schlägt die Wiedergabe fehl, bleibt das Bild sichtbar.

## Noch benötigte Assets

Für jedes unten genannte Dateikürzel werden vier Dateien unter `cinematic/assets/video/` empfohlen, etwa `paris-departure-high.mp4`, `paris-departure-high.webm`, `paris-departure-low.mp4` und `paris-departure-low.webm`. Hoch entspricht 1920 × 1080, niedrig 960 × 540. Empfohlen sind 24–30 Bilder pro Sekunde, H.264 in MP4 und VP9 in WebM. Wichtige Motive müssen beim Beschnitt auf Hochformat sichtbar bleiben. Die Videotonspur ist stumm, damit Lautstärke und Stummschaltung getrennt steuerbar bleiben. Geräusche in der Tabelle sind Produktionsbedarf.

| Dateikürzel | Szene | Länge | Beteiligte | Geräusche |
| --- | --- | --- | --- | --- |
| `salon-interview` | Aussage im Salon prüfen | 4 s | Aktiver Ermittler oder Detailaufnahme ohne Gesicht | Schritte, Stoff |
| `dining-weapons` | Hinweise am Tisch vergleichen | 4 s | Aktiver Ermittler oder Detailaufnahme der Auslage | Papier, Geschirr |
| `sleeper-motive` | Mögliche Motive im Abteil abwägen | 4 s | Aktiver Ermittler oder Detailaufnahme des Notizmaterials | Papier, Wagenknarzen |
| `luggage-location` | Gepäckregal und Spuren inspizieren | 4 s | Aktiver Ermittler oder Detailaufnahme am Regal | Schnalle, Leder |
| `clock-recall` | Nach der Tatzeiteingabe am Fenster nachdenken | 3 s | Aktiver Ermittler oder Uhr ohne lesbare Zeit | Uhrticken |
| `neighbor-interview` | Vertrauliche Frage im jeweiligen Waggon | 4 s | Aktiver Ermittler und befragter Nachbar | Schritte, Stühle |
| `trade` | Verdeckter Kartentausch im jeweiligen Waggon | 4 s | Die beiden tatsächlich beteiligten Ermittler | Karten rascheln |
| `strasbourg` | Einfahrt in Straßburg | 4 s | Zug | Rollen, Bremsen |
| `munich` | Bahnsteig in München | 4 s | Zug | Bremsen, Bahnhofsraum |
| `salzburg` | Nächtliche Einfahrt nach Salzburg | 4 s | Zug | Rollen, Wind |
| `vienna` | Wiener Bahnsteig im Licht der Wagenfenster | 4 s | Zug | Rollen, Bahnhofsraum |
| `budapest` | Ankunft an der letzten Station | 4 s | Zug | Bremsen, Dampf |
| `munich-tunnel` | Dunkelheit beim Durchfahren des Tunnels | 4 s | Zug und Innenraum | Tunnelhall, Räder |
| `budapest-telegram` | Leeres Telegrammformular und Schreiben | 4 s | Detailaufnahme ohne lesbare Einträge | Papier, Stift |
| `finale` | Übergang in die bestehende Kartenenthüllung | 5 s | Zug oder menschenleerer Salon | Leises Signal, kurzer musikalischer Akzent |
| `conductor` | Schaffnerinteraktion, derzeit ohne Spielereignis | 4 s | Schaffner und beteiligter Ermittler | Schritte, Uniformstoff |
| `new-passengers` | Zustieg, derzeit ohne Spielereignis | 5 s | Tatsächlich neu einsteigende Passagiere | Tür, Schritte, Bahnsteig |
| `public-card-reveal` | Öffentliche Karte, derzeit ohne Spielereignis | 3 s | Beteiligter Ermittler oder Kartenrückseite | Karte auf Tisch |
| `istanbul` | Zugankunft, derzeit endet die Route in Budapest | 5 s | Zug | Bremsen, Bahnhof |

Aktionsclips mit erkennbaren Personen benötigen Varianten für die tatsächlich beteiligten Figuren. Detailaufnahmen ohne identifizierbare Personen können universell eingesetzt werden. Die Ermittler-Posen nutzen das vorhandene Rig. Individuelle aufgenommene Reaktionen und zusätzliche Figurenanimationen fehlen. Quellen und Lizenzen zukünftiger Medien sind vor der Aufnahme zu dokumentieren.

Wenn der Browser den automatischen Start blockiert, bietet die Paris-Szene „Video abspielen“ an. Im verkürzten Modus werden bis zu zwei Sekunden des Clips gezeigt. Die Wiedergabezeit beginnt erst, sobald das Video läuft.

Weitere Clips können im Export `videos` unter ihrem Szenenschlüssel eingetragen werden. Die Abfahrt aus Paris zeigt die Zuordnung für zwei Qualitätsstufen. Optional bestimmt `position` im Video-Eintrag den Bildausschnitt, zum Beispiel `position: "60% center"`. Für Standbilder ist `imagePosition` im Szeneneintrag verfügbar. Beide verwenden standardmäßig `center`.

## Verifikation

- `npm --prefix cinematic test` meldete 36 bestandene Tests. Darunter sind Asset-Zuordnung, zugelassene Ereignisse, Codec- und Qualitätsauswahl sowie Wiedergabedauer.
- Chromium mit 390 × 844 Pixeln und deaktiviertem WebGL prüfte die sechs Reiseetappen, Tunnel, Telegramm, Hinweise in vier Waggons, Nachbarbefragung, Kartentausch und Tatzeit. Das Überspringen ließ den Aktionsstand unverändert.
- Chromium mit Software-WebGL prüfte Waggonwechsel, Szenenbeginn am Interaktionspunkt, die Rückkehr in den Waggon und den KI-Ablauf bis zur nächsten Etappe.
- Ein separater Browserlauf mit temporären Testclips prüfte MP4 und WebM, Bildersatz bei fehlerhafter Quelle, Aufräumen des Videoplayers und einmaligen Abschluss nach Überspringen.
- Solo mit KI und Hotseat wurden mit deaktivierten Cinematics vollständig bis zur Fallauflösung gespielt. Dabei wurden Speicherfortsetzung, Tatzeit, Offline-Cache und die Gleichstandsauswertung geprüft.
- Der automatisierte Firebase-Regeltest im Emulator bestätigte die Trennung von Handkarten und Notizen sowie den Schutz gegen fremde Spielzüge. Der vollständige Emulator-Browserlauf mit zwei getrennten Sitzungen prüfte die gemischte Partie, Wiederverbindung und die gemeinsame Auflösung.
- In einem separaten Online-WebGL-Lauf sah der Gast den benannten Waggonwechsel und die bestätigte Untersuchung des Gastgebers.
- Tests liefen in Chromium und gegen Firebase-Emulatoren. Physische iPhones, iPads und Windows-Geräte sowie das produktive Firebase-Projekt wurden für diese Version nicht geprüft.
