#!/usr/bin/env python3
"""Baut die Claude-Artifact-Version der Scout-Seite nach .artifact/ (nicht im Repo).

Gleiche Dateien wie GitHub Pages; nur der Seitenkopf wird angepasst, weil Claude
Doctype, <head> und eigene Sicherheitsregeln (CSP) selbst setzt.
"""
import pathlib
import re
import shutil

WURZEL = pathlib.Path(__file__).resolve().parent.parent
ZIEL = WURZEL / ".artifact"
DATEIEN = ["app.js", "speicher.js", "ausfuellhilfe.js", "eintraege.json", "testformular.html", "testformular.js"]


def seite():
    h = (WURZEL / "index.html").read_text(encoding="utf-8")
    h = re.sub(r"<!doctype html>\s*", "", h, flags=re.I)
    h = re.sub(r"</?html[^>]*>\s*|</?head>\s*|</?body>\s*", "", h)
    h = re.sub(r'<meta (charset|name="viewport"|http-equiv="Content-Security-Policy")[^>]*>\s*', "", h)
    return h.strip() + "\n"


def main():
    ZIEL.mkdir(exist_ok=True)
    (ZIEL / "index.html").write_text(seite(), encoding="utf-8")
    for d in DATEIEN:
        shutil.copy2(WURZEL / d, ZIEL / d)
    print("Artifact gebaut:", ZIEL)


if __name__ == "__main__":
    main()
