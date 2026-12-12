"""Tests für tools/beobachte.py – ohne Netz. Aufruf: python3 -m unittest tests/test_beobachte.py"""
import importlib.util
import io
import json
import pathlib
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest import mock

PFAD = pathlib.Path(__file__).resolve().parent.parent / "tools" / "beobachte.py"
spec = importlib.util.spec_from_file_location("bo", PFAD)
bo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bo)

RSS = """<?xml version="1.0"?><rss><channel>
<item><title>Gewinnspiel: Rennrad gewinnen</title><link>https://mag.example/a?utm_source=rss#x</link></item>
<item><title>Test: neuer Helm</title><link>https://mag.example/b</link></item>
<item><title>Verlosung Startplatz</title><link>http://mag.example/unsicher</link></item>
</channel></rss>"""
ATOM = """<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Adventskalender</title>
<link href="https://atom.example/c"/></entry></feed>"""
HTML = """<a href="/gewinnspiel/reise">Reise gewinnen</a><a href="/news/x">Neuigkeiten</a>
<a href="javascript:alert(1)">Gewinnspiel</a><a href="https://andere.example/verlosung-e-bike">mehr</a>"""


class Tests(unittest.TestCase):
    def lauf(self, quellen, antworten, stand=None, init=False):
        d = tempfile.mkdtemp()
        q, s = pathlib.Path(d, "q.json"), pathlib.Path(d, "s.json")
        q.write_text(json.dumps(quellen))
        if stand is not None:
            s.write_text(json.dumps(stand))
        out = io.StringIO()
        with mock.patch.object(bo, "abruf", lambda u: antworten[u]), redirect_stdout(out):
            bo.main(["--quellen", str(q), "--stand", str(s)] + (["--init"] if init else []))
        return json.loads(out.getvalue()), json.loads(s.read_text())

    def test_rss_ohne_filter_nur_https_und_ohne_tracking(self):
        erg, stand = self.lauf([{"name": "M", "url": "https://mag.example/feed", "art": "rss"}],
                               {"https://mag.example/feed": RSS})
        self.assertEqual([n["link"] for n in erg["neu"]], ["https://mag.example/a", "https://mag.example/b"])

    def test_rss_mit_filter(self):
        erg, _ = self.lauf([{"name": "M", "url": "https://mag.example/feed", "art": "rss", "filter": True}],
                           {"https://mag.example/feed": RSS})
        self.assertEqual([n["titel"] for n in erg["neu"]], ["Gewinnspiel: Rennrad gewinnen"])

    def test_atom(self):
        erg, _ = self.lauf([{"name": "A", "url": "https://atom.example/f", "art": "rss"}],
                           {"https://atom.example/f": ATOM})
        self.assertEqual(erg["neu"][0]["link"], "https://atom.example/c")

    def test_seite_links(self):
        erg, _ = self.lauf([{"name": "S", "url": "https://seite.example/g", "art": "seite"}],
                           {"https://seite.example/g": HTML})
        self.assertEqual(sorted(n["link"] for n in erg["neu"]),
                         ["https://andere.example/verlosung-e-bike", "https://seite.example/gewinnspiel/reise"])

    def test_obergrenze_je_quelle_rest_kommt_spaeter(self):
        items = "".join(f"<item><title>Gewinnspiel {i}</title><link>https://viel.example/{i}</link></item>"
                        for i in range(5))
        feed = f"<rss><channel>{items}</channel></rss>"
        q = [{"name": "V", "url": "https://viel.example/feed", "art": "rss", "max_neu": 3}]
        erg, stand = self.lauf(q, {"https://viel.example/feed": feed})
        self.assertEqual(len(erg["neu"]), 3)
        erg2, _ = self.lauf(q, {"https://viel.example/feed": feed}, stand=stand)
        self.assertEqual([n["link"] for n in erg2["neu"]], ["https://viel.example/3", "https://viel.example/4"])

    def test_leserwahl_zaehlt_als_schlagwort(self):
        self.assertTrue(bo.SCHLAGWORT.search("Leserwahl 2027: Stimmen Sie ab"))

    def test_zweiter_lauf_meldet_nur_neues(self):
        q = [{"name": "M", "url": "https://mag.example/feed", "art": "rss"}]
        _, stand = self.lauf(q, {"https://mag.example/feed": RSS})
        rss2 = RSS.replace("</channel>", "<item><title>Neu</title><link>https://mag.example/n</link></item></channel>")
        erg, _ = self.lauf(q, {"https://mag.example/feed": rss2}, stand)
        self.assertEqual([n["link"] for n in erg["neu"]], ["https://mag.example/n"])

    def test_init_meldet_nichts(self):
        erg, stand = self.lauf([{"name": "M", "url": "https://mag.example/feed", "art": "rss"}],
                               {"https://mag.example/feed": RSS}, init=True)
        self.assertEqual(erg["neu"], [])
        self.assertEqual(len(stand["https://mag.example/feed"]), 2)

    def test_fehler_bricht_nicht_ab(self):
        def kaputt(u):
            if "kaputt" in u:
                raise RuntimeError("HTTP 404")
            return RSS
        d = tempfile.mkdtemp()
        q = pathlib.Path(d, "q.json")
        q.write_text(json.dumps([{"name": "K", "url": "https://kaputt.example", "art": "rss"},
                                 {"name": "M", "url": "https://mag.example/feed", "art": "rss"}]))
        out = io.StringIO()
        with mock.patch.object(bo, "abruf", kaputt), redirect_stdout(out):
            bo.main(["--quellen", str(q), "--stand", str(pathlib.Path(d, "s.json"))])
        erg = json.loads(out.getvalue())
        self.assertEqual(erg["fehler"][0]["quelle"], "K")
        self.assertEqual(len(erg["neu"]), 2)

    def test_http_quelle_abgelehnt(self):
        erg, _ = self.lauf([{"name": "H", "url": "http://mag.example/feed", "art": "rss"}], {})
        self.assertEqual(erg["fehler"][0]["grund"], "keine https-Adresse")


if __name__ == "__main__":
    unittest.main()
