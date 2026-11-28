# Quellen

Diese Seiten durchsucht der Scout bei jedem Durchlauf. Die Kategorien sind gleich gewichtet (Reisen, Technik, Mobilfunk, Fahrrad, Tennis, Sport, Fahrzeuge, Haushalt, Werkzeug). Stand der Liste: 28.11.2026.

| # | Quelle | URL | Art | Schwerpunkt |
|---|--------|-----|-----|-------------|
| 1 | MyStipendium – Gewinnspiele | https://www.mystipendium.de/geld/kostenlose-gewinnspiele | Verzeichnis | alle; Unterseiten: `/geld/reise-gewinnen`, `/geld/e-bike-gewinnen`, `/geld/iphone-gewinnen`, `/geld/auto-gewinnen`, `/geld/wohnmobil-gewinnen`, `/geld/tickets-gewinnen`, `/geld/adventskalender-gewinnspiele` |
| 2 | Schnäppchenfuchs – Gewinnspiele | https://schnaeppchenfuchs.com/gewinnspiele | Verzeichnis | alle (Werte per JavaScript, oft nicht abrufbar) |
| 3 | schauinsland-reisen – Gewinnspiele | https://www.schauinsland-reisen.de/gewinnspiele | Veranstalter | Reisen |
| 4 | inside digital – Adventskalender/Gewinnspiele | https://www.inside-digital.de/adventskalender | Magazin | Mobilfunk, Technik |
| 5 | teltarif.de – Gewinnspiele | https://www.teltarif.de/gewinnspiel/ | Magazin | Mobilfunk (Adventskalender nur für Newsletter-Abonnenten) |
| 6 | Allround-PC – Aktionen | https://www.allround-pc.com/aktionen | Magazin | Technik (XXL-Adventskalender) |
| 7 | HiFi-Journal – Adventskalender | https://www.hifi-journal.de/adventskalender-2026 | Magazin | Technik (Audio/TV, Community-Konto nötig) |
| 8 | TOUR/BIKE (Delius Klasing) – Adventskalender | https://www.tour-magazin.de/adventskalender/ | Magazin | Fahrrad |
| 9 | MTB-News – Gewinnspiele | https://www.mtb-news.de/news/tag/gewinnspiel/ | Magazin | Fahrrad (viele alte Artikel – Datum prüfen) |
| 10 | tennis MAGAZIN – Gewinnspiele | https://www.tennismagazin.de/gewinnspiele/ | Magazin | Tennis |
| 11 | tennis.de (DTB) | https://www.tennis.de/ | Verband | Tennis (manche Aktionen nur mit Premium-Abo → Ausschluss) |
| 12 | Runner's World – Gewinnspiele | https://www.runnersworld.de/gewinnspiele/ | Magazin | Sport |
| 13 | outdoor-magazin.com | https://www.outdoor-magazin.com/outdoor-szene/ | Magazin | Sport/Outdoor (Adventskalender im Dez.) |
| 14 | prisma – Gewinnspiele & Rätsel | https://www.prisma.de/magazin/gewinnspiele | Magazin | Rätsel (blockiert Abrufe) |
| 15 | dm alverde – Kreuzworträtsel | https://www.dm.de/unternehmen/alverde-magazin/gewinnspiele/ | Kundenmagazin | Rätsel (lädt per JavaScript) |
| 16 | Supergewinne – Kategorien | https://www.supergewinne.de/gewinnspiele/werkzeug | Verzeichnis | Werkzeug, Haushalt; weitere Unterseiten: `/kaffeevollautomat`, `/kuechenmaschine`, `/saugroboter`, `/akkuschrauber`. Achtung: Links über `/out/…` führen oft zu Lead-Portalen → ausschließen |
| 17 | winkler – Adventskalender | https://winkler.com/de/weihnachten/adventskalender/ | Händler | Werkzeug (Dezember, Registrierung nötig) |
| 18 | KÖMPF24 – Adventskalender | https://www.koempf24.de/adventskalender | Händler | Werkzeug (Dezember, Newsletter nötig) |
| 19 | connect – Adventskalender | https://spiele.connect.de/adventskalender/ | Magazin | Technik, Haushalt (Dezember) |
| 20 | auto motor und sport / AUTO BILD | https://www.auto-motor-und-sport.de/ | Magazin | Fahrzeuge (Leserwahlen mit Auto-Gewinnen) |

**Prüfwerkzeug (keine Quelle):** Schwarze Liste der Verbraucherzentrale Hamburg – https://www.vzhh.de/gewinnspiel-melden

## Hinweise zum Abruf

- Die Cloud-Umgebung „gewinnspiele“ hat uneingeschränkten Netzwerkzugang, Veranstalterseiten lassen sich also direkt abrufen.
- Manche Seiten laden Inhalte nur per JavaScript oder blockieren Abrufe (z. B. prisma.de, dm.de, fcbayern.com, polizei-dein-partner.de). Solche Einträge bleiben `geprueft: false`.
- MyStipendium liefert die meisten Funde. Die Kategorie-Unterseiten sind strukturiert (Titel, Gewinne, Teilnahme, Teilnahmeschluss, Link).

## Notizen

- 28.11.2026: dm-Gewinnspiele (https://www.dm.de/neu/gewinnspiele) mit echtem Browser lesbar – inkl. alverde-Kreuzworträtsel (PDF). Rhein-Zeitung/Westerwälder Zeitung Weihnachtsgewinnspiel (27.11.–24.12., u. a. E-Bike, Kreuzfahrt) ausgeschlossen: nur 0,50-€-Hotline/Premium-SMS.

- 28.11.2026 (Testlauf): Ungeprüfte Einträge mit echtem Browser (Playwright) gerendert – JavaScript-Seiten werden so lesbar. Marriott Super Bowl entfernt (nur Wohnsitz USA). Urlaubsguru-Adventskalender 2026 angekündigt (https://www.urlaubsguru.de/adventskalender), Bedingungen noch nicht online → im Dezember prüfen. Tennis: weiterhin kaum aktuelle Aktionen.

- 28.11.2026: Durchläufe schreiben ihre Ergebnisse (eintraege.json, Notizen hier) ab jetzt direkt auf `main` – vom Nutzer freigegeben. Code-Änderungen weiterhin per PR.

- 28.11.2026 (4. Lauf): Kategorien Fahrzeuge, Haushalt, Werkzeug ergänzt. Crabstone- und Burda-Direct-Aktionen bei Supergewinne führen zu gewinnspiel-gratis-Lead-Portalen → ausgeschlossen. Viele Auto-Gewinnspiele haben Kaufpflicht (Haribo, Ferrero-Packung, Landskron, Trixie, Valdo) → ausgeschlossen. SZ-Adventskalender lädt nur per JavaScript.

- 28.11.2026 (3. Lauf): Kategorie Mobilfunk ergänzt. Entfernt: netzwelt.de (404), radfahren.de (keine Gewinnspiele), Monsterdealz (nur allgemeine Händler-Kalender). HiFi-Journal und Allround-PC zeigen Preise/Fristen erst ab 01.12. tennis MAGAZIN „Gewinnspiel-Special 2026“ (Tennisreisen, Hotels) ohne erkennbare Frist – Formular lädt per JavaScript. GewinnArena (iPhone) bewusst nicht übernommen: Lead-Portal mit Registrierungspflicht.

- 28.11.2026 (2. Lauf): Teilnahmebedingungen direkt geprüft. radfahren.de und tennis.de lieferten keine aktuellen Gewinnspiele. schauinsland-Adventskalender: Newsletter-Pflicht (seit Regeländerung erlaubt), aber Geburtsdatum Pflicht – bei Bedarf manuell prüfen.

- 28.11.2026: Erster Durchlauf. Direkte Abrufe waren gesperrt (Netzwerk), deshalb lief die Auswertung über die Websuche.
