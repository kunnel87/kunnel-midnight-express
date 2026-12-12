# v2.5 Online Multiplayer Edition

## Lobby und Partien

Neue Räume verwenden sechs Ziffern. **Einladungslink kopieren** trägt den
Code in den Link ein. Der Gast stellt eine Beitrittsanfrage. Beide Seiten
sehen dieselbe kurze Kennung, damit der Gastgeber die Anfrage zuordnen
und bestätigen kann. Ein bestätigter Spieler kann einen Anzeigenamen
eingeben, eine Ermittlerfigur wählen und sich bereit melden. Der Start
setzt zwei bis fünf anwesende, bereite Menschen und eindeutige explizite
Figurenauswahlen voraus. Der Gastgeber kann bis zu drei KI-Plätze und deren
Schwierigkeit wählen. Insgesamt bleiben höchstens fünf Plätze. Ältere
achtstellige Codes öffnen weiterhin Räume der v1.3-Familie.

Bei genau zwei Gesamtplätzen gilt die vorhandene Regel mit neun Handkarten
pro Person und 27 Depotkarten. Ab drei Gesamtplätzen gelten im neuen
Online-Modus zusätzlich die Kunnel-Varianten für den Tunnel in München und
das Telegramm in Budapest. Das Telegramm bleibt bis zum Ende privat und
kann einen Gleichstand entscheiden. Schaffneraktionen und persönliche
Ablagestapel fehlen weiterhin in Kunnels Spiellogik. Spezialgebiete aus
Solo gelten in Online-Partien für keine der beiden Seiten.

## Synchronisation

Die Clients senden pro Aktion eine Push-ID und die beobachtete Revision.
Der Gastgeber reduziert Anfragen und KI-Züge in RTDB-Transaktionen.
Die Prüfung von Sitz, Phase, Revision, Budget und Aktions-ID findet am
transaktionalen Zustand statt. Akzeptierte IDs verbleiben bis zum Ende im
privaten Spielerzustand. Zwei offene Anfragen desselben Gasts können
nicht denselben Platz im Postfach belegen. Ein Zugwechsel und die daraus
folgende KI können in derselben Transaktion festgeschrieben werden. Bei
einer Wiederholung der Transaktion wird eine bereits verarbeitete
Revision nicht erneut angewendet. Der KI-Planer erhält nur den eigenen
Hand- und Beobachtungsausschnitt und öffentliche Regeln.

Positionen, aktiver Platz, Etappe, Budget, öffentliche Aktionen und die
letzten 16 Animationsereignisse liegen im Mitgliederzustand. Das Spiel
spielt die Animationen im jeweiligen Browser ab, einschließlich der
bestehenden Türanimation. Nach einem Verbindungsabbruch ist der aktuelle
Zustand maßgeblich. Verpasste Animationen werden nicht nachgeholt.
Die Sitzpräsenz verwendet `.info/connected` und pro Verbindung einen
`onDisconnect`-Eintrag. Eine zweite Registerkarte zählt als weitere
Verbindung derselben Person. Die Wiederaufnahme verwendet die anonyme
Identität aus demselben Browserprofil. Bei Ausfall des Gastgebers pausiert
die Verarbeitung, bis sein Profil wieder verbunden ist.

## Prüfungen

- `npm --prefix cinematic test` mit 30 Tests. Darunter ein vollständiger
  gemischter Fall mit mehreren KI-Spielern, einzigartige Figuren,
  Telegramm, Fallauflösung, verworfene doppelte Aktions-IDs und Erhalt
  der Zweispielerregeln.
- [Firebase-Prüfung und Freigabe](FIREBASE-V25.md) beschreibt den automatisierten
  Test mit anonymen Emulator-Konten und die nötigen Live-Schritte.
- Chromium mit unabhängigen Profilen und Auth- sowie RTDB-Emulator. Geprüft
  wurden ein Link-Beitritt mit Zulassung, Figuren, Bereitschaft, ein KI-Platz,
  konkurrierende Anfragen, Zugriff auf das eigene Buch, Sperre fremder
  Informationen, Gast-Wiederaufnahme, Gastgeber-Trennung und vollständige
  Fallauflösung einschließlich Telegramm.
- Eine separate Chromium-WebGL-Sitzung empfing den Waggonwechsel des
  Gastgebers als Ereignis und konnte die Sequenz überspringen.
- Physische iPhones, iPads und Produktions-Firebase wurden nicht getestet.
