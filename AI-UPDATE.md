# v2.3 Intelligent AI Opponents

## Prüfung des Regelstands

Grundlage sind die deutsche Mystery-Express-Anleitung (S. 2–8) und der
[Regelvergleich](RULEBOOK.md) von v2.2.1. Die veröffentlichten Kunnel-Regeln
enthalten eine vollständige spielbare Partie mit eigenem Kartensatz, fünf
Reisewaggons, sechs Etappen, privaten Erkenntnissen und Fallauflösung. Das
Rulebook Update war ein Teilupdate. Der Vergleich dokumentiert insbesondere
die fehlenden Ablagestapel, Fahrgast- und Schaffnerzustände, den festen
Startplatz und die Unterschiede bei Zeitkarten und Waggonaktionen.

Für Einzelspieler ergänzt v2.3 drei Bausteine:

- Bei Ankunft in München sieht jede Person je eine zufällig ausgewählte
  Karte der beiden Sitznachbarn. Die Karten behalten ihre Besitzer.
- Zu Beginn der Budapest-Etappe werden private Zwischenvermutungen abgegeben.
  Bei gleichen Hauptpunkten entscheiden zuerst die Telegrammpunkte
  (+1 richtig, −1 falsch, 0 leer), dann weniger falsche Einträge.
  Bei weiterem Gleichstand teilen sich die Beteiligten den Sieg.
- Jeder Ermittler hat ein Spezialgebiet, das seiner Figurenwahl zugeordnet
  ist. Einmal pro Reise kann die zugehörige Hauptaktion bei gleichen
  Aktionskosten bis zu eine zusätzliche Karte zeigen. Der Zeit-Spezialist
  sieht eine zusätzliche Uhrkarte in der Anzeige und gibt eine Antwort ab.
  Mensch und KI folgen derselben Regel.

Die neuen Solo-Ereignisse und Spezialgebiete sind Kunnel-Varianten. Die
Zweispielerregeln, das Hinweisdepot sowie die Abläufe für lokale
Mehrspielerpartien und Firebase-Räume gelten wie in v2.2.1.

## KI, Informationen und Darstellung

- Der lokale Spielleiter in `solo-engine.js` verwaltet private Hände und zieht
  Karten mit der gemeinsamen Kunnel-Regellogik. Der Planer erhält nur Kopien
  der eigenen Hand und selbst gesehenen Karten, die Etappe, den Standort,
  die Restzeit und bereits genutzte Aktionen. Das Rundengedächtnis
  speichert die gesehenen Exemplare pro Etappe im eigenen Ermittlungsbuch.
- In Kunnel fehlt das B-Exemplar der Lösung. Ein beobachtetes B schließt
  deshalb diesen Wert aus. Wiederholte A-Sichtungen schließen nichts aus.
  Unter den verbleibenden Werten verwendet die KI eine Gleichverteilung.
  Bei Uhrkarten speichert sie nur die Exemplare ihrer gewählten Uhrzeit.
- Leicht wählt zufällig unter sinnvollen erlaubten Aktionen. Normal
  priorisiert geschätzten Informationsgewinn pro Zeiteinheit. Schwer
  vergleicht zusätzlich Aktionskombinationen im verbleibenden Budget und
  bevorzugt neue Uhrkarten bei der Antwort. Die Schätzung garantiert keine
  optimale Strategie im gesamten Spiel. Alle Stufen haben dasselbe Budget.
- Aus den eigenen Erkenntnissen gibt jeder KI-Ermittler ein eigenes
  Telegramm mit sicheren Werten und eine vollständige Schlussanklage ab.
- Die Wiedergabe erhält nur Name, Figur, Aktion und Waggon. Sie verwendet
  den normalen Ausgang, die Schwarzblende, den Eintritt durch die richtige
  Tür, den Gang und die vorhandene Aktionssequenz. **Normal** spielt in
  Originalgeschwindigkeit, **Schnell** beschleunigt (Standard),
  **Sofort** zeigt direkt den nächsten Spielstand. Die gesamte Wiedergabe
  kann übersprungen werden. Bei reduzierter Bewegung erfolgt keine
  KI-Wiedergabe. Die Spielzüge sind vor der Wiedergabe gespeichert.

## Tests und offene Punkte

- `npm --prefix cinematic test` mit neun vollständigen simulierten
  Solo-Partien für alle Kombinationen aus drei Stufen und drei bis fünf
  Plätzen. Zusätzliche Tests prüfen den Zugriff auf die Falllösung und fremde Informationen,
  abgekoppelte Eingaben, die öffentliche Nutzlast, Ausschlussregeln,
  Spezialgebiet und Telegrammwertung.
- Chromium prüft den vollständigen Solo-Ablauf inklusive Telegramm,
  Wiederaufnahme der Uhr-Aufgabe und Offline-Cache und führt eine
  bestehende lokale Mehrspielerpartie bis zum Ergebnis durch.
- Chromium mit WebGL prüft KI-Wiedergabe, Überspringen und das sofortige
  Fortsetzen. Beide Profile schließen eine Online-Zweierpartie im
  Firebase-Emulator einschließlich Verbindungswiederaufnahme ab.
- Es fehlen weiterhin die vollständigen Originalablagen, der rotierende
  Startplatz, ein sechster begehbarer Waggon, Schaffner und Zustiege, die
  drei gemeinsamen Tatzeitereignisse und die öffentliche Kartenenthüllung.
  Die Spezialgebiete entsprechen den eigenen Kunnel-Figuren. Der Planer
  nutzt zurzeit Ermittlungen, Nachbarbefragungen die Tatzeitsuche und Kartentausch.
- Die Programme laufen vollständig lokal. Technische Browsergrenze:
  Wer sein Browserprofil kontrolliert, kann dessen gespeicherte Spielstände
  einsehen. Die KI-Schnittstelle bildet eine Datenflussgrenze im Programm.
  Firebase-Einstellungen bleiben wie zuvor.
