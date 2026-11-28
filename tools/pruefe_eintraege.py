#!/usr/bin/env python3
"""Prüft eintraege.json auf Format, sichere Links und persönliche Daten.

Aufruf: python3 tools/pruefe_eintraege.py [pfad]
Exit-Code 0 = alles in Ordnung, 1 = Fehler gefunden.
"""
import datetime
import json
import re
import sys
from urllib.parse import urlsplit

PFLICHT = {
    "titel": str, "url": str, "typ": str, "kategorie": str, "gewinn": str, "frist": str,
    "benoetigte_angaben": str, "konto_noetig": bool, "newsletter_noetig": bool, "geprueft": bool,
    "loesung": str, "sicherheit": str, "gefunden_am": str, "score": int,
}
OPTIONAL = {"hinweis": str, "taeglich": bool}
TYPEN = {"gewinnspiel", "raetsel"}
KATEGORIEN = {"Reisen", "Technik", "Mobilfunk", "Fahrrad", "Tennis", "Sport", "Fahrzeuge", "Haushalt", "Werkzeug",
              "Radsport-Events", "Tickets & Events", "Gutscheine", "Vegane Ernährung"}
SICHERHEIT = {"", "hoch", "mittel", "niedrig"}

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
TELEFON = re.compile(r"(\+|00)\d{2}[\s/-]?\d{2,}|\b0\d{2,5}[\s/-]\d{3,}")
GEFAEHRLICH = re.compile(r"<\s*[a-z/!?]|javascript:|data:|vbscript:", re.I)


def datum(s):
    try:
        return datetime.datetime.strptime(s, "%d.%m.%Y").date()
    except (TypeError, ValueError):
        return None


def pruefe(pfad):
    fehler = []
    try:
        with open(pfad, encoding="utf-8") as f:
            daten = json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        return [f"Datei nicht lesbar oder kein gültiges JSON: {e}"]
    if not isinstance(daten, list):
        return ["Oberste Ebene muss eine Liste sein."]

    urls = set()
    vorher = None
    for i, x in enumerate(daten, 1):
        wo = f"Eintrag {i}"
        if not isinstance(x, dict):
            fehler.append(f"{wo}: kein Objekt")
            continue
        wo = f"Eintrag {i} ({str(x.get('titel', '?'))[:40]})"
        for k, t in PFLICHT.items():
            if k not in x:
                fehler.append(f"{wo}: Feld '{k}' fehlt")
            elif not isinstance(x[k], t):
                fehler.append(f"{wo}: Feld '{k}' hat falschen Typ")
        for k in x:
            if k not in PFLICHT and k not in OPTIONAL:
                fehler.append(f"{wo}: unbekanntes Feld '{k}'")
            elif k in OPTIONAL and not isinstance(x[k], OPTIONAL[k]):
                fehler.append(f"{wo}: Feld '{k}' hat falschen Typ")

        url = x.get("url", "")
        if isinstance(url, str):
            teile = urlsplit(url)
            if teile.scheme != "https" or not teile.hostname or teile.username or teile.password \
                    or re.search(r"\s", url):
                fehler.append(f"{wo}: URL muss eine einfache https-Adresse sein: {url[:80]}")
            schluessel = url.split("#")[0].rstrip("/")
            if schluessel in urls:
                fehler.append(f"{wo}: doppelte URL {url[:80]}")
            urls.add(schluessel)

        if x.get("typ") not in TYPEN:
            fehler.append(f"{wo}: typ muss einer von {sorted(TYPEN)} sein")
        if x.get("kategorie") not in KATEGORIEN:
            fehler.append(f"{wo}: kategorie muss einer von {sorted(KATEGORIEN)} sein")
        sc = x.get("score")
        if not isinstance(sc, int) or isinstance(sc, bool) or not 1 <= sc <= 5:
            fehler.append(f"{wo}: score muss eine ganze Zahl von 1 bis 5 sein")
        if x.get("sicherheit") not in SICHERHEIT:
            fehler.append(f"{wo}: sicherheit muss einer von {sorted(SICHERHEIT)} sein")

        frist = datum(x.get("frist"))
        if not frist:
            fehler.append(f"{wo}: frist muss TT.MM.JJJJ sein")
        if not datum(x.get("gefunden_am")):
            fehler.append(f"{wo}: gefunden_am muss TT.MM.JJJJ sein")
        if frist and vorher and frist < vorher:
            fehler.append(f"{wo}: Liste ist nicht nach frist sortiert")
        if frist:
            vorher = frist

        for k, v in x.items():
            if not isinstance(v, str) or k == "url":
                continue
            if GEFAEHRLICH.search(v):
                fehler.append(f"{wo}: Feld '{k}' enthält HTML oder Skript-Code")
            if EMAIL.search(v):
                fehler.append(f"{wo}: Feld '{k}' enthält eine E-Mail-Adresse (persönliche Daten?)")
            if TELEFON.search(v):
                fehler.append(f"{wo}: Feld '{k}' enthält eine Telefonnummer (persönliche Daten?)")
    return fehler


if __name__ == "__main__":
    pfad = sys.argv[1] if len(sys.argv) > 1 else "eintraege.json"
    fehler = pruefe(pfad)
    if fehler:
        print(f"{len(fehler)} Problem(e) in {pfad}:")
        for f in fehler:
            print(" -", f)
        sys.exit(1)
    print(f"{pfad}: alles in Ordnung.")
