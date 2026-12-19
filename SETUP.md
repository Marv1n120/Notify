# Lune einrichten (am iPad, Schritt für Schritt)

Lune nutzt dasselbe Konto wie armoire und Lumi. Du musst nur drei Dinge einmal machen.

## Teil A: Lune ins Internet stellen (GitHub Pages)
1. Öffne auf github.com das Repository **notify**.
2. Tippe oben auf **Settings** (Zahnrad). Wenn du es nicht siehst: auf das Menü mit den drei Punkten tippen.
3. Links auf **Pages** tippen.
4. Bei **Branch** `claude/gifted-meitner-u1fqnz` wählen (bzw. `main`, falls es den gibt), daneben `/ (root)`, dann **Save**.
5. Ein bis zwei Minuten warten. Lune ist dann unter **https://marv1n120.github.io/notify/** erreichbar.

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

## Gemeinsamer Kalender mit deiner Freundin
1. Sie macht Teil D auf ihrem iPhone und meldet sich mit ihrem Konto an (das gleiche wie in Lumi).
2. Du tippst oben auf das Kalender-Symbol, dann **Neuer Kalender**, gibst ihm einen Namen (z. B. "Wir").
3. **Person einladen** antippen, dann **Code senden** und ihr per Nachricht schicken.
4. Sie tippt auf den Link (oder in Lune auf Kalender-Symbol › **Mit Code beitreten** und gibt den Code ein).
Ab dann seht ihr beide alle Termine in diesem Kalender. Eure persönlichen Kalender, euer Training und ihr Zyklus bleiben privat.
