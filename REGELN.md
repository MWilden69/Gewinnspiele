# Regeln für die Bewertung

Ein Fund wird nur übernommen, wenn **alle** Punkte unter „Muss“ erfüllt sind und **kein** Punkt unter „Ausschluss“ zutrifft. Im Zweifel weglassen. Die Teilnahmebedingungen immer lesen, nicht nur die Werbeseite.

## Muss

- [ ] Gewinn gehört zu einer dieser Kategorien:
  - **Reisen** (Reisen, Hotelaufenthalte, Flüge, Reisegutscheine)
  - **Technik** (Elektronik, Computer, Smartphones, Audio, Smart Home)
  - **Fahrrad** (Räder, E-Bikes, Komponenten, Bekleidung, Zubehör)
  - **Tennis** (Ausrüstung, Turniertickets)
  - **Sport** (Sportausrüstung, Outdoor, Event-Tickets, Sportreisen)
- [ ] Teilnahme aus Deutschland möglich (Wohnsitz Deutschland zugelassen).
- [ ] Frist ist bekannt und liegt in der Zukunft.
- [ ] Veranstalter ist mit Impressum/Teilnahmebedingungen klar erkennbar.
- [ ] Teilnahme ist kostenlos.

## Ausschluss

- Telefonnummer ist Pflichtangabe (auch indirekt, z. B. WhatsApp-Newsletter)
- Adresshandel: Daten werden an Dritte/„Partner“ zu Werbezwecken weitergegeben, oder Werbeeinwilligung ist Pflicht
- Kaufpflicht (auch Kassenbon, Abo, kostenpflichtige Mitgliedschaft, Premium-Zugang)
- Teilnahme nur per Postkarte, Telefon-Hotline oder (Premium-)SMS
- Reine Social-Media-Gewinnspiele (Teilnahme nur per Kommentar/Like/Follow auf Instagram, Facebook, TikTok …)
- Frist abgelaufen
- Teilnahmebedingungen verbieten automatisierte Teilnahme (z. B. „automatisierte Verfahren“, „Gewinnspielroboter“, „Bots/Skripte“, „automatisch auslesen oder einspielen“). Ein Verbot, das sich nur an Gewinnspiel-Agenturen/-Services richtet, die *im fremden Namen* teilnehmen, ist kein Ausschlussgrund.
- Veranstalter steht auf der Schwarzen Liste der Verbraucherzentrale Hamburg

## Erlaubt, aber markieren

- **Registrierung/Kundenkonto Pflicht** → übernehmen mit `"konto_noetig": true`
- **Newsletter-Anmeldung Pflicht** → übernehmen mit `"newsletter_noetig": true` (Marcus nutzt dafür eine eigene Wegwerf-Adresse; diese Adresse wird nirgends im Repo gespeichert). Ausnahme: WhatsApp-/SMS-Newsletter → ausschließen (Telefonnummer).

## Rätsel

- Für Online-Kreuzworträtsel und Rätsel mit Gewinn gelten dieselben Regeln wie oben, auch die Kategorien-Regel. Reine Geldgewinne fallen also raus.
- Lösungswort ermitteln, Sicherheit angeben (siehe CLAUDE.md).
