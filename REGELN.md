# Regeln für die Bewertung

Ein Fund wird nur übernommen, wenn **alle** Punkte unter „Muss“ erfüllt sind und **kein** Punkt unter „Ausschluss“ zutrifft. Die Teilnahmebedingungen immer lesen, nicht nur die Werbeseite.

**Im Zweifel (seit 12.12.2026 gelockert):** Ausschlussgründe sind hart – trifft einer sicher zu, weglassen. Ist dagegen nur *unklar*, ob alles passt (Bedingungen nicht auffindbar, Frist nicht genannt), bei seriösem Veranstalter **aufnehmen und markieren** (siehe „Erlaubt, aber markieren“) statt verwerfen. Der Nutzer entscheidet dann selbst.

## Muss

- [ ] Gewinn gehört zu einer dieser Kategorien:
  - **Reisen** (Reisen, Hotelaufenthalte, Flüge, Reisegutscheine)
  - **Technik** (Fernseher/Beamer, HiFi und Audio – Lautsprecher, Kopfhörer, Verstärker, Plattenspieler, Soundbars –, Computer, Kameras, Smart Home)
  - **Uhren** (Armbanduhren, Sport- und GPS-Uhren; Smartwatches zählen zu Mobilfunk)
  - **Mobilfunk** (Smartphones, Tablets, Smartwatches, AirPods, Apple-Geräte, Mobilfunk-Tarife)
  - **Fahrzeuge** (Autos, Auto-Abos, Wohnmobile/Camper, Motorräder, Roller, E-Scooter)
  - **Haushalt** (Haushaltsgeräte: Kaffeevollautomaten, Küchenmaschinen, Staubsauger/Saugroboter, Waschmaschinen, Grills)
  - **Werkzeug** (Heimwerker- und Gartengeräte: Akkuschrauber, Bohrmaschinen, Werkzeug-Sets, Rasenmäher)
  - **Radsport-Events** (Startplätze für Jedermann-Rennen und Radmarathons, Trainingslager, Radreisen, Rad-Events, Teamtrikots/Event-Pakete)
  - **Tickets & Events** (Sport-Events wie Bundesliga, Tennisturniere, Radrennen; Konzerte, Festivals, Freizeitparks)
  - **Gutscheine** (frei verwendbare Gutscheine oder für Sport-, Bike-, Outdoor- und Reiseshops; Wert mindestens 25 €; **Restaurant- und Gastronomie-Gutscheine nur in der Region**: Westerwald und Umgebung, Lokal höchstens ca. 50 km entfernt, z. B. Montabaur, Westerburg, Hachenburg, Bad Marienberg, Koblenz, Limburg, Siegen)
  - **Vegane Ernährung** (vegane Lebensmittelpakete, Kochbücher, Kochkurse, Küchengeräte für die vegane Küche)
  - **Sporternährung** (Riegel, Gels, Getränkepulver, Protein- und Recovery-Pakete, gern vegan; Wert egal, wenn es viele Gewinne gibt)
  - **Erlebnisse & Kurse** (Fahrtechnik- und Fahrsicherheitstraining, Bikefitting, Leistungsdiagnostik, Trainingscamps, Kochkurse, Wellness- und Erlebnistage; erreichbar in Deutschland)
  - **Fahrrad** (Räder, E-Bikes, Komponenten, Bekleidung, Zubehör)
  - **Tennis** (Ausrüstung, Turniertickets)
  - **Sport** (Sportausrüstung, Outdoor, Event-Tickets, Sportreisen)
- [ ] Teilnahme aus Deutschland möglich (Wohnsitz Deutschland zugelassen).
- [ ] Frist liegt in der Zukunft (ist sie nicht genannt, siehe „Erlaubt, aber markieren“).
- [ ] Veranstalter ist mit Impressum klar erkennbar (Teilnahmebedingungen nicht auffindbar → siehe „Erlaubt, aber markieren“).
- [ ] Teilnahme ist kostenlos.

## Ausschluss

- Telefonnummer ist Pflichtangabe (auch indirekt, z. B. WhatsApp-Newsletter)
- Adresshandel: Daten werden an Dritte/„Partner“ zu Werbezwecken weitergegeben, oder Werbeeinwilligung für Dritte/Partner/Sponsoren ist Pflicht
- Lead-Portale und Gewinnspiel-Sammler, die selbst Daten sammeln (gewinnspiel-gratis, gewinnarena, Crabstone & Co.), und Marktforschungs-Panels mit Registrierung
- Kaufpflicht (auch Kassenbon, Abo, kostenpflichtige Mitgliedschaft, Premium-Zugang)
- Teilnahme nur per Postkarte, Telefon-Hotline oder (Premium-)SMS
- Reine Social-Media-Gewinnspiele (Teilnahme nur per Kommentar/Like/Follow auf Instagram, Facebook, TikTok …)
- Frist abgelaufen
- Veranstalter steht auf der Schwarzen Liste der Verbraucherzentrale Hamburg

## Leserwahlen und Umfragen

- Leserwahlen, Leserbefragungen und Umfragen mit Verlosung unter den Teilnehmern sind erwünscht (wenig Konkurrenz, weil Aufwand).
- Ausschluss, wenn die Umfrage Telefonnummer, Gesundheitsdaten oder Einkommen verlangt, wenn sie zu einem Marktforschungs-Panel mit Registrierung führt oder die Daten an Dritte gehen.

## Regional

- Region des Nutzers: **Westerwald** (Rheinland-Pfalz). Gewinnspiele, die nur für diese Region oder Rheinland-Pfalz gelten, sind erwünscht – sie haben meist wenige Teilnehmer. Gewinnspiele nur für andere Regionen ausschließen.

## Kein Ausschlussgrund

- Verbote automatisierter Teilnahme (Bots, Gewinnspielservices, -agenturen): Der Nutzer nimmt selbst und manuell teil, das betrifft ihn nicht.

## Erlaubt, aber markieren

- **Registrierung/Kundenkonto Pflicht** → übernehmen mit `"konto_noetig": true`
- **Newsletter-Anmeldung Pflicht** → übernehmen mit `"newsletter_noetig": true` (der Nutzer verwendet dafür eine eigene Wegwerf-Adresse; diese Adresse wird nirgends im Repo gespeichert). Ausnahme: WhatsApp-/SMS-Newsletter → ausschließen (Telefonnummer).
- **Werbeeinwilligung Pflicht, aber nur für den Veranstalter selbst** (E-Mail-Werbung des Verlags/der Marke, keine Weitergabe an Dritte) → übernehmen mit `"newsletter_noetig": true` und `hinweis` „Werbeeinwilligung Veranstalter Pflicht“.
- **Teilnahmebedingungen nicht auffindbar** bei seriösem Veranstalter (Verlag, Marke, Händler, Bank, Verband, Tourismusbetrieb mit Impressum) → übernehmen mit `"geprueft": false`. Die Seite zeigt dann „Bedingungen ungeprüft“; jeder Durchlauf prüft nach.
- **Frist nicht genannt**, Aktion aber erkennbar aktiv (aktuelles Datum auf der Seite, Formular offen) → übernehmen mit `frist` = Fund-Datum + 28 Tage und `hinweis` „Frist geschätzt“. Jeder Durchlauf prüft nach und korrigiert oder entfernt.
- **Geburtsdatum Pflicht** → erlaubt (keine Kontakt-Angabe), in `benoetigte_angaben` nennen.

## Rätsel

- Für Online-Kreuzworträtsel und Rätsel mit Gewinn gelten dieselben Regeln wie oben, auch die Kategorien-Regel. Reine Geldgewinne fallen also raus.
- Lösungswort ermitteln, Sicherheit angeben (siehe CLAUDE.md).
