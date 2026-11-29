# Gewinnspiel-Scout

Halbautomatischer Scout für Gewinnspiele und Online-Kreuzworträtsel. Claude durchsucht auf „Durchlauf“ die Quellen aus `QUELLEN.md`, bewertet nach `REGELN.md` und pflegt `eintraege.json` auf dem Branch `daten`. `index.html` zeigt die Liste an.

**Anzeigen:** Über GitHub Pages (Settings → Pages → Source „GitHub Actions“). Die Action `seite.yml` baut die Seite aus dem Code von `main` und den Daten vom Branch `daten`. Wird index.html als lokale Datei geöffnet, kann sie eintraege.json nicht laden.

**Teilnehmen:** immer selbst und manuell. Claude nimmt nie teil.

**Ausfüllhilfe:** In der Seite unter „Ausfüllhilfe (Lesezeichen)“ einmal die eigenen Daten eintragen und daraus ein Lesezeichen erzeugen. Auf der Gewinnspielseite füllt es die Felder vor (ohne Telefon, ohne Häkchen, ohne Abschicken). Die Daten bleiben nur auf dem eigenen Gerät. Zum Üben: `testformular.html`.
