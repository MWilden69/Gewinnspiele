"""Tests für tools/bestaetige_link.py – ohne Netz, alle Abrufe werden simuliert.
Aufruf: python3 -m unittest tests/test_bestaetige_link.py
Nur erfundene Testdaten (example-Domains), keine echten Mails."""
import importlib.util
import json
import pathlib
import sys
import tempfile
import unittest
from email.message import EmailMessage
from unittest import mock

PFAD = pathlib.Path(__file__).resolve().parent.parent / "tools" / "bestaetige_link.py"
spec = importlib.util.spec_from_file_location("bl", PFAD)
bl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bl)

LISTE = [{"url": "https://www.veranstalter.de/gewinnspiel"},
         {"url": "https://www.teuer.de/reise", "manuell_bestaetigen": True},
         {"url": "https://www.tour-magazin.de/adventskalender/"}]


def mail(von="news@veranstalter.de", dkim="veranstalter.de", betreff="Bitte bestätigen", text="", auth_oben=True):
    m = EmailMessage()
    if auth_oben:
        m["Authentication-Results"] = f"mx.google.com; dkim=pass header.i=@{dkim} header.s=x; spf=pass"
    m["Authentication-Results"] = "mx.google.com; dkim=pass header.i=@" + von.split("@")[1]  # gefälschte, tiefer
    m["From"] = f"Test <{von}>"
    m["Subject"] = betreff
    m.set_content(text)
    return m.as_bytes()


class Lauf:
    def __init__(self, rohmail, url, antworten, trocken=False):
        self.datei = tempfile.NamedTemporaryFile(delete=False)
        self.datei.write(rohmail)
        self.datei.close()
        self.url, self.antworten, self.trocken, self.abrufe = url, list(antworten), trocken, []

    def http(self, url, nur_kopf=False):
        self.abrufe.append(url)
        return self.antworten.pop(0)

    def start(self):
        argv = ["x", "--raw", self.datei.name, "--url", self.url] + (["--trocken"] if self.trocken else [])
        with mock.patch.object(sys, "argv", argv), mock.patch.object(bl, "lade_liste", lambda: LISTE), \
                mock.patch.object(bl, "http", self.http), mock.patch("builtins.print") as p:
            try:
                bl.main()
            except SystemExit:
                pass
        return json.loads(p.call_args[0][0])["ergebnis"], self.abrufe


L = "https://www.veranstalter.de/doi?t=abc"


class Tests(unittest.TestCase):
    def test_direkt_erfolg(self):
        e, ab = Lauf(mail(text="Bestätigen: " + L), L, [(200, "", "<p>Anmeldung bestätigt</p>")]).start()
        self.assertEqual(e, "bestaetigt"); self.assertEqual(ab, [L])

    def test_weiterleitung_ueber_dienst_erlaubt(self):
        s = "https://u1.ct.sendgrid.net/ls/click?x=1"
        e, ab = Lauf(mail(text=s), s, [(302, L, ""), (200, "", "Vielen Dank")]).start()
        self.assertEqual(e, "bestaetigt"); self.assertEqual(ab, [s, L])

    def test_weiterleitung_fremd_abgebrochen(self):
        s = "https://u1.ct.sendgrid.net/ls/click?x=1"
        e, ab = Lauf(mail(text=s), s, [(302, "https://boese.example/x", "")]).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [s])  # fremde Seite nie aufgerufen

    def test_http_abgelehnt(self):
        u = "http://www.veranstalter.de/doi"
        e, ab = Lauf(mail(text=u), u, []).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [])

    def test_dkim_fehlt(self):
        # oberste (echte) Gmail-Zeile: Signatur einer fremden Domain; darunter eine gefälschte "pass"-Zeile
        e, ab = Lauf(mail(dkim="anderer.example", text=L), L, []).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [])

    def test_absender_nicht_auf_liste(self):
        e, ab = Lauf(mail(von="x@fremd.example", dkim="fremd.example", text=L), L, []).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [])

    def test_link_nicht_in_mail(self):
        e, ab = Lauf(mail(text="kein Link"), L, []).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [])

    def test_gewinnmail(self):
        e, ab = Lauf(mail(betreff="Sie sind Gewinner!", text=L), L, []).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(ab, [])

    def test_gewinner_im_text_ok(self):
        e, ab = Lauf(mail(text="Die Gewinner werden benachrichtigt. " + L), L, [(200, "", "erfolgreich")]).start()
        self.assertEqual(e, "bestaetigt")

    def test_hoher_gewinn_selbst(self):
        u = "https://www.teuer.de/doi"
        e, ab = Lauf(mail(von="a@teuer.de", dkim="teuer.de", text=u), u, []).start()
        self.assertEqual(e, "selbst"); self.assertEqual(ab, [])

    def test_zuordnung_delius(self):
        u = "https://shop.delius-klasing.de/doi?x"
        e, ab = Lauf(mail(von="noreply@shop-mail.delius-klasing.de", dkim="delius-klasing.de", text=u), u,
                     [(200, "", "Teilnahme bestätigt")]).start()
        self.assertEqual(e, "bestaetigt")

    def test_ohne_erfolgstext_unklar(self):
        e, ab = Lauf(mail(text=L), L, [(200, "", "<p>Hallo</p>")]).start()
        self.assertEqual(e, "unklar")

    def test_trocken(self):
        e, ab = Lauf(mail(text=L), L, [], trocken=True).start()
        self.assertEqual(e, "unklar"); self.assertEqual(ab, [])

    def test_zu_viele_weiterleitungen(self):
        e, ab = Lauf(mail(text=L), L, [(302, L, "")] * 7).start()
        self.assertEqual(e, "abgelehnt"); self.assertEqual(len(ab), 6)


if __name__ == "__main__":
    unittest.main()
