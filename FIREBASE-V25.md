# Firebase-Freigabe für v2.5

## Regeln im bestehenden Projekt veröffentlichen

1. Im Projekt `midnight-express-eac79` unter **Authentication** prüfen, dass
   **Anonymous** aktiviert und der bestehende GitHub-Pages-Host autorisiert ist.
2. Unter **Realtime Database → Rules** den neuen Zweig `roomsV25` aus
   [database.rules.json](database.rules.json) übernehmen. Bestehende Regeln
   für `roomsV13` und andere Anwendungszweige beibehalten. Die globalen
   Lese- und Schreibregeln müssen geschlossen sein. Eine globale Freigabe
   würde die Schutzregeln der untergeordneten Zweige überstimmen.
3. Regeln veröffentlichen und erst dann den v2.5-Webstand ausrollen.
   Ohne den neuen Zweig funktionieren neue sechsstellige Räume nicht.
   Die vorhandene Firebase-Webkonfiguration bleibt gültig.

Die Regeln wurden im Emulator geprüft. Das Live-Projekt wurde für diesen
PR nicht verändert. Eine kostenpflichtige Komponente ist nicht enthalten.

## Zugriff und Vertrauensgrenzen

- Der sechsstellige Code öffnet nur eine Beitrittsanfrage. Der Gast darf
  davor keine Raum-, Spieler- oder Präsenzdaten lesen. Nach Bestätigung
  liest er den Mitgliederzustand und genau seinen privaten Spielzweig.
- Gäste können nur ihr Profil in der Lobby, ihre Präsenz und ihr
  Aktionspostfach im aktiven Zug schreiben. Handkarten, Beobachtungen,
  KI-Informationen, private Telegramme und Falllösung sind separat.
  Freitext und Markierungen des Ermittlungsbuchs bleiben im Browserprofil.
- Der Gastgeber-Browser ist die Vertrauensinstanz. Er kann den Raum
  einschließlich fremder Karten und Lösung lesen und ändern. Ein
  manipuliertes Gastgeberprofil kann Spielregeln umgehen. Die
  Security Rules schirmen Gäste und Außenstehende voneinander ab.
- Die Gastgeberrolle wird nicht automatisch übertragen. Eine Übergabe
  an einen Mitspieler würde diesem den geheimen Spielzustand zugänglich
  machen. Bei einer Trennung hilft die Wiederaufnahme im ursprünglichen
  Gastgeberprofil. Präsenz allein ist kein Beweis, dass eine Person
  am Gerät sitzt.
- Sechs Ziffern haben begrenzte Entropie. Außenstehende können versuchen,
  einen offenen Code zu erraten und eine Anfrage zu erzeugen. Der
  Gastgeber bestätigt nur die zuvor mitgeteilte Kennung.
  Serverbasierte Ratenlimits und automatische Raumbereinigung fehlen.
- Eine vertrauenswürdige autoritative Instanz müsste den privaten
  Zustandsübergang, Kartenverteilung, Uhrfristen, Revisionen, KI-Züge
  und Wiederaufnahme außerhalb der Teilnehmer-Browser ausführen.
  Cloud Functions oder ein eigener Server wären gesondert zu prüfen.
  Ein möglicher Tarifwechsel oder laufende Kosten benötigen Freigabe.

## Wiederholbarer Emulator-Test

Mit Firebase CLI und lokalem Auth- und RTDB-Emulator im Repository:

```sh
firebase emulators:exec --project demo-midnight-v25 --only auth,database \
  'node --test cinematic/tools/firebase-v25.emulator.js'
```

Der Test prüft unter anderem die anonyme Anmeldung, den gesperrten
Zugriff ohne Zulassung, private Hände und Telegramme, fremde Präsenz-
und Profiländerungen, veraltete oder doppelte Anfragen sowie eine
unerlaubte Änderung der Gastgeberrolle. Das Testprogramm akzeptiert
ausschließlich lokale Emulatorhosts und ein Demo-Projekt.
