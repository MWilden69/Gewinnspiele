"""Tests für tools/bestaetige_link.py – ohne Netz, alle Abrufe werden simuliert.
Aufruf: python3 -m unittest tests/test_bestaetige_link.py
Nur erfundene Testdaten (example-Domains), keine echten Mails."""
import importlib.util
import json
import pathlib
import sys
import unittest
from unittest import mock

PFAD = pathlib.Path(__file__).resolve().parent.parent / "tools" / "bestaetige_link.py"
spec = importlib.util.spec_from_file_location("bl", PFAD)
bl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bl)

LISTE = [{"url": "https://www.veranstalter.de/gewinnspiel"},
         {"url": "https://www.teuer.de/reise", "manuell_bestaetigen": True},
         {"url": "https://www.tour-magazin.de/adventskalender/"},
         {"url": "https://www.schweizerkaese.de/gewinnspiel"},
         {"url": "https://www.elle.de/gewinnspiel-x"},
         {"url": "https://gewinnspiel.mein-ferrero.de/aktion"},
         {"url": "https://www.merian.de/gewinnspiel/x"},
         {"url": "https://www.awmagazin.de/gewinnspiele/x"}]
L = "https://www.veranstalter.de/doi?t=abc"


def lauf(url, antworten=(), von="news@veranstalter.de", betreff="Bitte bestätigen", spam=False, trocken=False):
    antworten, abrufe = list(antworten), []

    def http(u, nur_kopf=False):
        abrufe.append(u)
        return antworten.pop(0)

    argv = ["x", "--von", von, "--betreff", betreff, "--url", url] + (["--spam"] if spam else []) \
        + (["--trocken"] if trocken else [])
    with mock.patch.object(sys, "argv", argv), mock.patch.object(bl, "lade_liste", lambda: LISTE), \
            mock.patch.object(bl, "http", http), mock.patch("builtins.print") as p:
        try:
            bl.main()
        except SystemExit:
            pass
    return json.loads(p.call_args[0][0])["ergebnis"], abrufe


class Tests(unittest.TestCase):
    def test_direkt_erfolg(self):
        self.assertEqual(lauf(L, [(200, "", "<p>Anmeldung bestätigt</p>")]), ("bestaetigt", [L]))

    def test_weiterleitung_ueber_dienst_erlaubt(self):
        s = "https://u1.ct.sendgrid.net/ls/click?x=1"
        self.assertEqual(lauf(s, [(302, L, ""), (200, "", "Vielen Dank")]), ("bestaetigt", [s, L]))

    def test_weiterleitung_fremd_abgebrochen(self):
        s = "https://u1.ct.sendgrid.net/ls/click?x=1"
        # die fremde Seite wird nie aufgerufen
        self.assertEqual(lauf(s, [(302, "https://boese.example/x", "")]), ("abgelehnt", [s]))

    def test_relative_weiterleitung(self):
        self.assertEqual(lauf(L, [(302, "/danke", ""), (200, "", "erfolgreich")])[0], "bestaetigt")

    def test_http_abgelehnt(self):
        self.assertEqual(lauf("http://www.veranstalter.de/doi"), ("abgelehnt", []))

    def test_weiterleitung_auf_http_abgebrochen(self):
        self.assertEqual(lauf(L, [(302, "http://www.veranstalter.de/x", "")])[0], "abgelehnt")

    def test_fremder_startlink(self):
        self.assertEqual(lauf("https://boese.example/doi"), ("abgelehnt", []))

    def test_spam_nie(self):
        self.assertEqual(lauf(L, spam=True), ("abgelehnt", []))

    def test_absender_nicht_auf_liste(self):
        self.assertEqual(lauf(L, von="x@fremd.example"), ("abgelehnt", []))

    def test_gewinnmail_betreff(self):
        self.assertEqual(lauf(L, betreff="Sie sind Gewinner!"), ("abgelehnt", []))

    def test_zahlung_betreff(self):
        self.assertEqual(lauf(L, betreff="Versandkosten für Ihren Gewinn"), ("abgelehnt", []))

    def test_hoher_gewinn_selbst(self):
        self.assertEqual(lauf("https://www.teuer.de/doi", von="a@teuer.de"), ("selbst", []))

    def test_zuordnung_delius(self):
        u = "https://shop.delius-klasing.de/doi?x"
        self.assertEqual(lauf(u, [(200, "", "Teilnahme bestätigt")], von="noreply@shop-mail.delius-klasing.de")[0],
                         "bestaetigt")

    def test_zuordnung_kaese(self):
        u = "https://www.schweizerkaese.de/doi"
        self.assertEqual(lauf(u, [(200, "", "bestätigt")], von="info@scm-cheese.com")[0], "bestaetigt")

    def test_zusatzziel_nur_fuer_elle(self):
        u, s = "https://www.elle.de/doi", "https://login.sso-service.de/ok"
        self.assertEqual(lauf(u, [(302, s, ""), (200, "", "erfolgreich")], von="noreply@elle.de")[0], "bestaetigt")
        # für einen anderen Veranstalter bleibt sso-service.de fremd
        self.assertEqual(lauf(L, [(302, s, "")]), ("abgelehnt", [L]))

    def test_zuordnung_ferrero(self):
        u = "https://doi.gewinnspiel.mein-ferrero.de/confirm"
        self.assertEqual(lauf(u, [(200, "", "bestätigt")], von="noreply@meinferrero.ferrero.com")[0], "bestaetigt")

    def test_hubspot_nur_fuer_merian_und_aw(self):
        h = "https://x1.eu1.hubspotlinks.com/Ctc/abc"
        for d in ("merian.de", "awmagazin.de"):
            ziel = f"https://www.{d}/danke"
            self.assertEqual(lauf(h, [(302, ziel, ""), (200, "", "Vielen Dank")], von=f"redaktion@{d}"),
                             ("bestaetigt", [h, ziel]))
        # für andere Veranstalter bleibt hubspotlinks.com fremd
        self.assertEqual(lauf(h), ("abgelehnt", []))
        # auch nach HubSpot wird jede Weiterleitung geprüft
        self.assertEqual(lauf(h, [(302, "https://boese.example/x", "")], von="redaktion@merian.de"),
                         ("abgelehnt", [h]))

    def test_ohne_erfolgstext_unklar(self):
        self.assertEqual(lauf(L, [(200, "", "<p>Hallo</p>")])[0], "unklar")

    def test_trocken(self):
        self.assertEqual(lauf(L, trocken=True), ("unklar", []))

    def test_zu_viele_weiterleitungen(self):
        e, ab = lauf(L, [(302, L, "")] * 7)
        self.assertEqual(e, "abgelehnt"); self.assertEqual(len(ab), 6)


if __name__ == "__main__":
    unittest.main()
