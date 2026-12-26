# Lune einrichten (am iPad, Schritt für Schritt)

Lune nutzt dasselbe Konto wie armoire und Lumi. Teil A bis D brauchst du für die App, Teil E für Mitteilungen aufs Handy.

## Teil A: Lune ins Internet stellen (GitHub Pages)
1. Öffne auf github.com das Repository **notify**.
2. Tippe oben auf **Settings** (Zahnrad). Wenn du es nicht siehst: auf das Menü mit den drei Punkten tippen.
3. Links auf **Pages** tippen.
4. Bei **Branch** `claude/gifted-meitner-u1fqnz` wählen (bzw. `main`, falls es den gibt), daneben `/ (root)`, dann **Save**.
5. Ein bis zwei Minuten warten. Lune ist dann unter **https://marv1n120.github.io/notify/** erreichbar.
6. Wichtig: Die Adresse unterscheidet Groß- und Kleinschreibung. Das Repository muss **notify** heißen (alles klein). Steht oben **Notify** mit großem N: **Settings** öffnen, ganz oben bei **Repository name** `notify` eintragen, **Rename** tippen. Danach wieder ein bis zwei Minuten warten.

## Teil B: Datenbank vorbereiten (Supabase)
1. Öffne supabase.com, melde dich an und öffne dasselbe Projekt wie bei armoire.
2. Links auf **SQL Editor** tippen, dann auf **New query**.
3. Öffne im Repository die Datei `supabase/setup.sql`, tippe auf **Raw**, markiere alles und kopiere es.
4. Im SQL Editor alles einfügen und auf **Run** tippen. Unten muss "Success" stehen. Hinweise wie "does not exist, skipping" sind normal.

armoire und Lumi werden dabei nicht verändert (alles von Lune heißt `kal_…`).

## Teil C: Mails von Lune führen zurück zu Lune
1. In Supabase links auf **Authentication**, dann **URL Configuration**.
2. Die **Site URL** bleibt die von armoire, nicht ändern.
3. Bei **Redirect URLs** auf **Add URL** tippen und `https://marv1n120.github.io/notify/` eintragen, speichern.

## Teil D: Auf den Home-Bildschirm
1. Öffne https://marv1n120.github.io/notify/ in **Safari**.
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen, dann **Zum Home-Bildschirm**.
3. Lune vom Home-Bildschirm öffnen, Namen und Bundesland eintragen, mit dem Konto aus armoire oder Lumi anmelden.

## Teil E: Mitteilungen aufs Handy (einmalig)
Damit Erinnerungen auch kommen, wenn Lune geschlossen ist, braucht Supabase eine kleine Funktion, die jede Minute nachschaut, ob etwas fällig ist. Das kostet nichts (Gratis-Tarif reicht).

**1. Die Funktion anlegen**
1. Öffne im Repository die Datei `supabase/functions/push/index.ts`, tippe auf das Symbol mit den zwei Kästchen ("Copy raw file").
2. In Supabase links auf **Edge Functions** tippen.
3. **Deploy a new function** (oder **Create a new function**) antippen, dann **Via Editor**.
4. Im Editor alles löschen, was schon dasteht, und den kopierten Text einsetzen.
5. Als Namen der Funktion genau `push` eintragen (klein geschrieben).
6. Auf **Deploy function** tippen und warten, bis sie fertig ist.
7. In der Funktion den Bereich **Details** (oder **Settings**) öffnen. Dort den Schalter **Enforce JWT Verification** (bzw. **Verify JWT**) **ausschalten** und speichern. Die Funktion verschickt nur, was sowieso fällig ist, daher ist das unbedenklich.

**2. Die Datenbank vorbereiten**
1. Öffne im Repository die Datei `supabase/push.sql` und kopiere den Inhalt (Kästchen-Symbol).
2. In Supabase **SQL Editor** › **New query**, einsetzen, **Run**. Unten muss "Success" stehen.

**3. Auf dem iPhone einschalten**
1. Lune vom Home-Bildschirm öffnen (nicht in Safari, sonst geht es nicht).
2. Zahnrad › Bereich **Mitteilungen** › **Mitteilungen einschalten**. Das iPhone fragt, ob Lune Mitteilungen senden darf: **Erlauben**.
3. **Test-Mitteilung senden** antippen und Lune schließen. Nach höchstens einer Minute kommt "Mitteilungen funktionieren".

Kommt nach zwei Minuten nichts, schick mir ein Bildschirmfoto von Edge Functions › push › **Logs**.

## Gemeinsamer Kalender mit deiner Freundin
1. Sie macht Teil D auf ihrem iPhone und meldet sich mit ihrem Konto an (das gleiche wie in Lumi).
2. Du tippst oben auf das Kalender-Symbol, dann **Neuer Kalender**, gibst ihm einen Namen (z. B. "Wir").
3. **Person einladen** antippen, dann **Code senden** und ihr per Nachricht schicken.
4. Sie tippt auf den Link (oder in Lune auf Kalender-Symbol › **Mit Code beitreten** und gibt den Code ein).
Ab dann seht ihr beide alle Termine in diesem Kalender. Eure persönlichen Kalender, euer Training und ihr Zyklus bleiben privat.

Wenn ihr beide Mitteilungen eingeschaltet habt, bekommt die andere Person eine Nachricht, sobald jemand etwas in euren gemeinsamen Kalender einträgt (abschaltbar unter Zahnrad › Mitteilungen).

## Termine per Sprache
Unten rechts neben dem Plus ist ein Mikrofon. Antippen und einfach sagen, zum Beispiel: "Am 11. Februar um 20 Uhr gehe ich mit Lisa ins Kino in Lingen. Morgen um 9 Zahnarzt." Lune zeigt die erkannten Termine, du tippst auf **Alle eintragen**. Klappt das Mikrofon in der App nicht, tippe auf **Mit Tastatur sprechen** und nutze das Mikrofon der iPhone-Tastatur.

## Teil F: Neue Funktionen vom 25.12.2026 freischalten (einmalig)
Schulferien, Geburtstage, Checklisten, Wetter und Fahrzeit gehen sofort. Für Kommentare und Fotos, die eigene Farbe in gemeinsamen Kalendern und die Nachrichten sind zwei kurze Schritte nötig:
1. Supabase öffnen › **SQL Editor** › **New query**. Den kompletten Inhalt von `supabase/setup.sql` aus GitHub hineinkopieren und **Run** tippen. (Darf mehrfach laufen, es geht nichts verloren.)
2. Supabase › **Edge Functions** › **push** öffnen › **Code** (bzw. Bearbeiten). Den alten Code ganz löschen, den kompletten Inhalt von `supabase/functions/push/index.ts` aus GitHub hineinkopieren und **Deploy** tippen. „Verify JWT“ bleibt aus.
3. In Lune oben auf das Zeitungssymbol tippen: Die Nachrichten sollten erscheinen. Unter **Quellen** wählst du aus (Tagesschau, ZDFheute, NPR, New York Times, BBC …).

## Zuhause, Tagesübersicht, Losfahren
- Einstellungen › **Wetter und Fahrzeit** › Zuhause: deinen Ort eintragen (z. B. „Lingen“). Daraus kommen das Wetter in der Tagesübersicht und die Fahrzeit.
- Einstellungen › **Mitteilungen**: „Tagesübersicht am Morgen“ (Uhrzeit wählbar, mit Wetter und den drei wichtigsten Schlagzeilen) und „Losfahr-Hinweis“ (Lune rechnet die Fahrzeit vom Zuhause oder von dort, wo du Lune zuletzt geöffnet hast, und meldet sich rechtzeitig mit 10 Minuten Puffer).

## Termine aus einem anderen Kalender übernehmen
Lune liest Kalenderdateien (.ics). Einstellungen › **Termine importieren (.ics)** › Datei wählen. Termine, die schon da sind, werden nicht doppelt eingetragen.
- **Apple Kalender** (iPhone): Teilen eines Kalenders als Datei geht am iPhone nicht direkt. Am einfachsten über iCloud.com am Computer oder ein Abo-Link.
- **Google Kalender**: calendar.google.com › Einstellungen › Importieren & Exportieren › Exportieren, die ZIP enthält .ics-Dateien.
- **TimeTree**: geht direkt, siehe Teil G.

## Teil G: Termine aus TimeTree übernehmen (einmalig)
Lune holt alle Termine aus deinem TimeTree-Konto auf einmal. Dafür braucht Supabase eine zweite kleine Funktion.

**1. Die Funktion anlegen**
1. Öffne im Repository die Datei `supabase/functions/timetree/index.ts` und tippe auf das Symbol mit den zwei Kästchen ("Copy raw file").
2. In Supabase links auf **Edge Functions** tippen.
3. **Deploy a new function** antippen, dann **Via Editor**.
4. Im Editor alles löschen, was schon dasteht, und den kopierten Text einsetzen.
5. Als Namen genau `timetree` eintragen (klein geschrieben).
6. Auf **Deploy function** tippen und warten, bis sie fertig ist.
7. Diesmal **Verify JWT eingeschaltet lassen** (anders als bei `push`). So kann nur jemand, der in Lune angemeldet ist, die Funktion benutzen.

**2. In TimeTree ein Passwort haben**
Meldest du dich bei TimeTree mit Apple oder Google an, hast du dort noch kein Passwort. Dann in der TimeTree-App: Einstellungen › Konto › E-Mail-Adresse und Passwort festlegen.

**3. In Lune übernehmen**
1. Lune öffnen und angemeldet sein.
2. Zahnrad › ganz unten **Aus TimeTree übernehmen**.
3. E-Mail und Passwort von TimeTree eingeben und **Termine holen** tippen. Das Passwort wird nicht gespeichert.
4. Für jeden TimeTree-Kalender wählen, in welchen Lune-Kalender die Termine kommen (oder „Nicht übernehmen“). Den gemeinsamen Kalender mit deiner Freundin vorher in Lune anlegen und sie einladen, dann dort hinein.
5. **Übernehmen** tippen. Doppelt tippen schadet nicht: Termine, die schon da sind, kommen nicht doppelt.

Geburtstage werden zu Geburtstagen in Lune. Notizen ohne Termin, Kommentare und Fotos aus TimeTree werden nicht übernommen. TimeTree hat keine offizielle Schnittstelle; Lune meldet sich an wie die TimeTree-Webseite. Wenn TimeTree das ändert, kann die Übernahme irgendwann nicht mehr gehen. Dann sag mir Bescheid.
