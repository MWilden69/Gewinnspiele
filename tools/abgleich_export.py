#!/usr/bin/env python3
"""Abgleich iPhone → iPad: schreibt ausgeblendet.json aus dem Artifact-Speicher.

Aufruf: python3 tools/abgleich_export.py <scout.json aus ArtifactData>
Übernommen werden nur Links, die auch in eintraege.json stehen – keine Daten,
kein Tresor, keine Zeitstempel. Die Datei ist öffentlich (GitHub Pages).
"""
import datetime
import json
import pathlib
import sys

WURZEL = pathlib.Path(__file__).resolve().parent.parent


def main():
    roh = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    roh = roh.get("data", roh)
    bekannt = {x["url"] for x in json.loads((WURZEL / "eintraege.json").read_text(encoding="utf-8"))}

    def liste(k):
        d = roh.get(k) or {}
        return sorted(u for u in d if isinstance(u, str) and u.startswith("https://") and u in bekannt)

    erg = {"stand": datetime.date.today().strftime("%d.%m.%Y"), "erledigt": liste("erledigt"), "nicht": liste("nicht")}
    (WURZEL / "ausgeblendet.json").write_text(json.dumps(erg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"ausgeblendet.json: {len(erg['erledigt'])} erledigt, {len(erg['nicht'])} nicht interessant")


if __name__ == "__main__":
    main()
