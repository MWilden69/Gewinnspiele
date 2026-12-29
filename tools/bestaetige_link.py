#!/usr/bin/env python3
"""Bestätigungs-Prüfer: ruft einen Double-Opt-in-Link nur auf, wenn alles passt.

Aufruf:
  python3 tools/bestaetige_link.py --von <absender-adresse> --betreff "<betreff>" --url <bestätigungslink> \
      [--spam] [--trocken]

  --von      Absenderadresse aus Gmail (Feld "sender"), z. B. news@veranstalter.de
  --betreff  Betreff der Mail
  --spam     Mail liegt im Spam-Ordner (labelIds enthält SPAM) → nie automatisch bestätigen
  --trocken  Nur prüfen, nichts aufrufen.

Gefälschte Absender sortiert Gmail (SPF/DKIM/DMARC) in aller Regel in den Spam – deshalb wird aus dem
Spam-Ordner nie automatisch bestätigt. Eine eigene DKIM-Prüfung ist mit den verfügbaren Werkzeugen
nicht möglich (die Rohmail lässt sich nicht verlustfrei an das Skript übergeben).

Ergebnis (letzte Zeile, JSON): {"ergebnis": "bestaetigt" | "unklar" | "abgelehnt" | "selbst", "grund": "..."}
  bestaetigt – Link aufgerufen, Zielseite meldet Erfolg
  unklar     – Link aufgerufen, kein Erfolgstext (Erfolgsmail abwarten)
  abgelehnt  – Prüfung nicht bestanden, nichts (weiter) aufgerufen
  selbst     – hoher Gewinn: der Nutzer bestätigt selbst

Die Erlaubt-Liste lädt das Skript selbst von der veröffentlichten Seite – wer es aufruft,
kann sie nicht erweitern. Das Skript sendet nie Formulare, nur GET-Abrufe.
"""
import argparse
import html
import json
import re
import subprocess
import sys
import tempfile
from email.utils import parseaddr
from urllib.parse import urljoin, urlsplit

LISTE_URL = "https://mwilden69.github.io/Gewinnspiele/eintraege.json"

# Vom Nutzer freigegebene Absender → Veranstalter (siehe BESTAETIGUNG.md)
ZUORDNUNG = {"delius-klasing.de": "tour-magazin.de", "pentland.com": "your-berghaus.com",
             "scm-cheese.com": "schweizerkaese.de",
             "ferrero.com": "mein-ferrero.de"}

# Vom Nutzer freigegebene zusätzliche Weiterleitungsziele – gelten NUR für diesen Veranstalter
ZUSATZ_ZIELE = {"elle.de": {"sso-service.de"},
                "merian.de": {"hubspotlinks.com"}, "awmagazin.de": {"hubspotlinks.com"}}

# Newsletter-Dienste, über deren Klick-Links Bestätigungen oft laufen (nur als Zwischenstation/Linkdomain)
DIENSTE = {
    "cleverreach.com", "crsend.com", "list-manage.com", "mailchimp.com", "sendinblue.com", "brevo.com",
    "sibforms.com", "rapidmail.de", "rapidmail.com", "inxmail.com", "klaviyo.com", "klclick.com",
    "exacttarget.com", "sendgrid.net",
}

ERFOLG = re.compile(r"bestätigt|erfolgreich|vielen dank|danke für|confirmed|success|thank you", re.I)
# Gewinn-/Zahlungs-/Login-Themen: nie automatisch klicken. "Gewinner" nur im Betreff, weil
# Bestätigungsmails im Text oft "die Gewinner werden per E-Mail benachrichtigt" schreiben.
THEMA_TEXT = re.compile(r"\b(gewonnen|gewinn abholen|gebühr|zoll|versandkosten|iban|kreditkarte|passwort|"
                        r"konto gesperrt|ausweis)\b", re.I)
THEMA_BETREFF = re.compile(r"\b(gewinner|gewinnbenachrichtigung)\b", re.I)
MAX_SPRUENGE = 5
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"


def regdomain(host):
    teile = (host or "").lower().rstrip(".").split(".")
    return ".".join(teile[-2:]) if len(teile) >= 2 else ""


def ende(ergebnis, grund):
    print(json.dumps({"ergebnis": ergebnis, "grund": grund}, ensure_ascii=False))
    sys.exit(0 if ergebnis in ("bestaetigt", "unklar", "selbst") else 2)


def http(url, nur_kopf=False):
    """Ein einzelner GET ohne Weiterleitung. Gibt (status, location, text) zurück."""
    with tempfile.NamedTemporaryFile() as koerper:
        r = subprocess.run(
            ["curl", "-sS", "--proto", "=https", "--max-redirs", "0", "-A", UA, "-m", "30",
             "-o", koerper.name, "-w", "%{http_code} %{redirect_url}", url],
            capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(r.stderr.strip()[:200] or "Abruf fehlgeschlagen")
        teile = r.stdout.split(" ", 1)
        status = int(teile[0] or 0)
        ort = teile[1].strip() if len(teile) > 1 else ""
        text = "" if nur_kopf else open(koerper.name, "rb").read(500_000).decode("utf-8", "replace")
    return status, ort, text


def lade_liste():
    r = subprocess.run(["curl", "-fsS", "--proto", "=https", "-m", "30", LISTE_URL], capture_output=True, text=True)
    if r.returncode != 0:
        ende("abgelehnt", "Erlaubt-Liste nicht abrufbar")
    return json.loads(r.stdout)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--von", required=True)
    ap.add_argument("--betreff", default="")
    ap.add_argument("--url", required=True)
    ap.add_argument("--spam", action="store_true")
    ap.add_argument("--trocken", action="store_true")
    a = ap.parse_args()

    if a.spam:
        ende("abgelehnt", "Mail liegt im Spam – nie automatisch bestätigen")
    von = regdomain(parseaddr(a.von)[1].rpartition("@")[2])
    if not von:
        ende("abgelehnt", "Absender nicht lesbar")

    betreff = a.betreff
    if THEMA_TEXT.search(betreff) or THEMA_BETREFF.search(betreff):
        ende("abgelehnt", "Gewinn-/Zahlungs-/Login-Thema – nichts anklicken, Nutzer informieren")

    liste = lade_liste()
    veranstalter = {}
    for x in liste:
        d = regdomain(urlsplit(x.get("url", "")).hostname or "")
        if d:
            veranstalter.setdefault(d, []).append(x)
    org = ZUORDNUNG.get(von, von)
    if org not in veranstalter:
        ende("abgelehnt", f"Absender {von} gehört zu keinem Veranstalter der Liste")

    if any(x.get("manuell_bestaetigen") for x in veranstalter[org]):
        ende("selbst", f"hoher Gewinn bei {org} – bitte selbst bestätigen")

    url = a.url.strip()
    erlaubt = {von, org} | DIENSTE | ZUSATZ_ZIELE.get(org, set())
    aktuell = url
    for sprung in range(MAX_SPRUENGE + 1):
        teile = urlsplit(aktuell)
        if teile.scheme != "https":
            ende("abgelehnt", f"kein https bei Schritt {sprung}")
        dom = regdomain(teile.hostname or "")
        if dom not in erlaubt:
            ende("abgelehnt", f"Weiterleitung zu fremder Domain {dom} – nicht aufgerufen")
        if a.trocken:
            ende("unklar", f"Trockenlauf: Prüfung bestanden bis {dom}, nichts aufgerufen")
        try:
            status, ort, seite = http(aktuell)
        except RuntimeError as e:
            ende("abgelehnt", f"Abruf fehlgeschlagen: {e}")
        if 300 <= status < 400 and ort:
            aktuell = urljoin(aktuell, ort)
            continue
        sichtbar = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", " ", seite, flags=re.S | re.I)
        if 200 <= status < 300 and ERFOLG.search(html.unescape(sichtbar)):
            ende("bestaetigt", f"Erfolgstext auf {dom}")
        ende("unklar", f"Status {status} auf {dom}, kein Erfolgstext – Erfolgsmail abwarten")
    ende("abgelehnt", "zu viele Weiterleitungen")


if __name__ == "__main__":
    main()
