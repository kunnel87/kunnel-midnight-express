# v2.4 Interactive Investigation Notebook

## Bedienung

**Notizen** öffnet das persönliche Ermittlungsbuch. Das Register enthält
Verdächtige, Tatwaffen, Motive, Tatorte und Tatzeiten aus dem aktuellen
Kunnel-Kartensatz. Die Tabelle hat je eine Spalte für Paris, Straßburg,
München, Salzburg, Wien und Budapest. Markierungen und Freitext werden
beim Eingeben gespeichert. Frühere Markierungen erscheinen zur Orientierung
ohne nachträglich zugewiesene Etappe.

**Karten** zeigt die eigene Hand nach Kategorie und Kartenwert sortiert.
Antippen vergrößert die vorhandene Illustration oder das bisherige Symbol.
Wo WebGL verfügbar ist, steht weiterhin die drehbare Kartenansicht zur
Verfügung. Das Buch kann eine persönliche Ablage aus dem privaten
Spielerzustand anzeigen. Die aktuelle Kunnel-Variante führt keine
persönlichen Ablagestapel. Die Funktion legt deshalb keine Karten ab.
Das neutrale Hinweisdepot gehört weiterhin keinem Spieler.

Das Buch ist auch während der öffentlichen KI-Wiedergabe und während
fremder Online-Züge verfügbar. Am gemeinsam genutzten Gerät schützt der
Übergabebildschirm das Buch bis zur Freigabe durch den aktiven Spieler.
Die Option **Buchanimationen** ist pro Buch einstellbar. Die
Systemeinstellung für reduzierte Bewegung hat Vorrang. Papier und
Schreibgeräusche nutzen die bestehende Option **Zugumgebung**.

## Beobachtungen und private Daten

Der optionale Assistent startet ausgeschaltet. Er zeigt getrennt von den
manuellen Markierungen ein bekanntes Exemplar oder ein bekanntes Paar an.
Ein Paar erfordert zwei unterschiedliche Exemplare derselben Karte in
derselben Etappe. Doppelte Beobachtungen eines Exemplars und Sichtungen
über mehrere Etappen lösen keine automatische Schlussfolgerung aus.
Alte unzeitgestempelte Beobachtungen werden keiner Etappe zugerechnet.

Die Tatzeit hat eine eigene Seite mit manuellen Markierungen. Das Buch kann
während der eigenen Uhr-Aufgabe nicht geöffnet werden. Vorführkarten,
Uhraufgaben und deren Antworten gelangen nicht in den Assistenten. Eigene
Zeit-Handkarten bleiben als reguläre Handkarten sichtbar.

Lokal gehören Buch, Markierungen und Text zum jeweiligen Spielersitz im
Spielstand. Die KI behält ihr eigenes Ermittlungsbuch und ihre bisherigen
Zugriffsbeschränkungen. Online werden Markierungen, Freitext und Optionen
im Browserprofil unter Raumcode und anonymer Benutzer-ID abgelegt. Das
Fortsetzen im gleichen Profil stellt sie wieder her. Firebase enthält
ausschließlich die regelkonformen Beobachtungen in den vorhandenen
privaten Spielerpfaden. Der Gastgeber bleibt dabei die Vertrauensinstanz
des Mehrspielermodus. Notizen werden nicht zwischen Geräten synchronisiert.

## Tests

- `npm --prefix cinematic test` mit 27 Tests, darunter Serialisierung,
  Markierungen pro Etappe, eindeutige Exemplare, Uhraufgaben und private
  Online-Beobachtungen.
- Chromium mit Touch- und Mobilemulation prüft Notizen, Kartenzoom,
  Hotseat-Abgrenzung, Wiederherstellung, Hoch- und Querformat und Offline-Nutzung.
  Vollständige Solo- und Hotseat-Partien liefen bis zur Fallauflösung.
- Chromium mit WebGL prüft den Notebook-Zugriff während der KI-Wiedergabe.
- Zwei getrennte Profile schließen im Firebase-Emulator eine Partie ab.
  Der Gast kann sein Buch außerhalb seines Zugs öffnen. Der öffentliche
  Raumzustand enthält weder den Notiztext noch die private Beobachtungsliste,
  und fremde Beobachtungen sind für den Gast gesperrt. Nach Neuladen und
  Wiederbeitritt steht die eigene Notiz wieder zur Verfügung.

Safari auf einem physischen iPhone oder iPad wurde nicht separat geprüft.
Für das Update sind keine Änderungen an den Firebase-Einstellungen nötig.
