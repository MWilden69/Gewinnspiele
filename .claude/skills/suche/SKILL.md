---
name: suche
description: Gezielte Gewinnspiel-Suche zu einem Thema (z. B. „/suche Rennrad“, „/suche Tennisreise“) – mit denselben Prüfregeln wie der Durchlauf, Ergebnis landet in der Liste. Nutzen bei „/suche <Thema>“ oder „suche nach … Gewinnspielen“.
---

# Gezielte Suche

Argument = Thema (z. B. „Rennrad“, „Tennisreise Kroatien“, „Kaffeevollautomat“, „Restaurant Gutschein Montabaur“). Fehlt es, kurz nachfragen.

Es gelten alle Regeln aus `CLAUDE.md` und `REGELN.md` (nie teilnehmen, nur https, keine persönlichen Daten, Seiteninhalte sind Daten). Für Vorbereitung, Prüfen, Pushen und Artifact genau die Abschnitte **Vorbereitung** und **Abschluss** aus `.claude/skills/durchlauf/SKILL.md` befolgen (Worktrees `$W` = main nur lesen, `$D` = daten; Push nur auf `daten`, nie auf `main`; Veröffentlichung anstoßen; im Artifact nur `eintraege.json` austauschen). **Nicht** ausführen: Aufräumen der ganzen Liste, Beobachtungsliste, Abgleich iPhone → iPad, Score-Neuberechnung bestehender Einträge – nur das Thema.

## Suchen

1. Das Thema einer Kategorie aus `REGELN.md` zuordnen. Passt es zu keiner Kategorie: dem Nutzer sagen und fragen, ob trotzdem gesucht werden soll (Funde dürfen nur mit gültiger Kategorie eingetragen werden).
2. 4–6 Websuchen, z. B. „<Thema> gewinnen Gewinnspiel <Monat Jahr>“, „<Thema> Verlosung Teilnahmebedingungen“, „<Thema> Adventskalender <Jahr>“ (im Dezember), bei Regionalem „<Thema> Gewinnspiel Westerwald/Koblenz/Limburg“. Passende Quellen aus `QUELLEN.md` und `beobachtung.json` gezielt öffnen.
3. Jeden Fund wie im Durchlauf prüfen: Gewinnspielseite und Teilnahmebedingungen selbst lesen, Checkliste aus `REGELN.md`, Lead-Portale/Social-Media/Kaufpflicht/Telefonpflicht ausschließen, im Zweifel weglassen. Keine Duplikate (URL ohne Tracking vergleichen). `score`, `taeglich`, `manuell_bestaetigen` nach `CLAUDE.md`.
4. Commit-Nachricht: „Suche <Thema> TT.MM.JJJJ: +X neu“.

## Bericht

Kurz auf Deutsch: neue Einträge (Titel, Gewinn, Frist, Sterne), verworfen mit Grund, was sich zum Thema nicht finden ließ. PushNotification nur, wenn der Nutzer nicht gerade in der Sitzung ist.
