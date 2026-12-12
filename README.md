# kunnel-midnight-express
 Kunnel Midnight Express – Detective Mystery Game

Version v2.7 enthält den [Regelvergleich und Simulationsbericht](BALANCE-V27.md).

Version v2.6 ergänzt die [filmische Fallauflösung](CASE-RESOLUTION.md).

Version v2.5 ergänzt [private Online-Räume und gemischte Partien](ONLINE-V25.md).
Die [Firebase-Freigabe](FIREBASE-V25.md) beschreibt die neuen Datenbankregeln.

Version v2.4 überarbeitet das [private Ermittlungsbuch](NOTEBOOK.md).

Version v2.3 ergänzt [lokale KI-Ermittler und Solo-Reiseereignisse](AI-UPDATE.md).

Der [Regelvergleich für v2.2.1](RULEBOOK.md) dokumentiert den Spielstand,
die Tests und die offenen Regelentscheidungen.

## Online-Modus ab v1.3

Der Gastgeber erstellt einen Raum und teilt den achtstelligen Einladungscode.
Sobald zwei bis fünf Spieler im Raum sind, startet der Gastgeber die Partie.
Die Web-App läuft weiterhin direkt auf GitHub Pages und meldet Online-Spieler
anonym bei Firebase an. Für den Offline-Spielmodus ist Firebase nicht nötig.

Der Gastgeber-Browser verwaltet Kartenverteilung, Spielzüge und Falllösung.
Die Datenbankregeln schützen die privaten Daten vor anderen Mitspielern.
Der Gastgeber hat als Spielleiter Zugriff auf die Hände und die Lösung.
Seit v1.3.1 zeigt der Online-Raum den Verbindungsstatus des Gastgebers an.
Während einer Unterbrechung beim Gastgeber warten neue Züge auf seine Rückkehr.
Die Partie bleibt für alle Teilnehmer im selben Browserprofil unter **Online
spielen → Raum wieder öffnen** verfügbar. Anonyme Identität und eigene
Notizbuchmarkierungen bleiben in diesem Browserprofil. Ermittelte Karten
werden für jeden Spieler privat mit der Partie gespeichert.

### Firebase einrichten

1. Im bestehenden Firebase-Projekt unter **Authentication → Sign-in method**
   die Methode **Anonymous** aktiviert lassen. Falls die Web-Anmeldung den
   GitHub-Pages-Host als nicht autorisiert meldet, unter **Authentication →
   Settings → Authorized domains** den tatsächlichen Host ergänzen.
2. Unter **Realtime Database → Rules** die Regeln aus
   [database.rules.json](database.rules.json) veröffentlichen. Das Repository
   enthält die vollständigen Regeln für ein Projekt, das ausschließlich
   v1.3-Räume betreibt. Bei einer gemeinsam genutzten Datenbank den Eintrag
   `roomsV13` in die vorhandenen Regeln übernehmen und bestehende Regeln
   für andere Pfade erhalten. Übergeordnete globale Lese- oder
   Schreibfreigaben müssen eingeschränkt werden, da tiefere Regeln sie
   nicht zurücknehmen können.
3. `firebase-config.js` enthält die bestehende Web-App-Konfiguration. Der
   kostenlose Spark-Tarif mit Anonymous Auth und Realtime Database genügt
   innerhalb seiner Nutzungslimits. Cloud Functions sind nicht erforderlich.

Die v1.3-Lobby verwendet `/roomsV13`. Einladungscodes aus v1.2.1 gelten
weiterhin nur in der alten Lobby. Sollen beide Versionen übergangsweise
laufen, die Regeln für `/rooms` vorerst beibehalten.

## Bildschirmansicht ab v1.4

Die Zugansicht kombiniert die vorhandenen Waggonbilder mit einem räumlichen
CSS-Zugmodell. Über **Aktionen** und **Abteile & Profile** wechselst du innerhalb
der Ermittlungen. **Notizen**, **Karten** und **Tagebuch** sind eigene Ansichten.
Längere Kartenlisten, Notizen und die Fallauflösung haben Seitentasten.

## Cinematic 3D Edition

[Bedienung, Build und offene 3D-Assets](cinematic/README.md).

[Immersive-Prototyp: Speisewagen, Steuerung und Firebase-Figurenwahl](cinematic/IMMERSIVE.md).

[Fullscreen Edition v2.2: Bedienung, Quellen und Asset-Stand](cinematic/FULLSCREEN.md).

[Isometric 3D Edition: Bedienung, Waggons und Asset-Quellen](cinematic/ISOMETRIC.md).

## v2.2 Gameplay Update

[Regelprüfung, Änderungen und Testergebnisse](GAMEPLAY.md).

- [Cinematic Action Sequences v2.8](CINEMATICS-V28.md) – Medienbestand, Szenen und Testbericht.
