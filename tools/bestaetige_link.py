#!/usr/bin/env python3
"""Bestätigungs-Prüfer: ruft einen Double-Opt-in-Link nur auf, wenn alles passt.

Aufruf:
  python3 tools/bestaetige_link.py --raw <datei> --url <bestätigungslink> [--trocken]

  <datei>  Rohfassung der Mail, wie Gmail sie liefert (get_message mit RAW, Feld "raw",
           base64url) – oder bereits dekodiertes RFC-822.
  --trocken  Nur prüfen, nichts aufrufen.

Ergebnis (letzte Zeile, JSON): {"ergebnis": "bestaetigt" | "unklar" | "abgelehnt" | "selbst", "grund": "..."}
  bestaetigt – Link aufgerufen, Zielseite meldet Erfolg
  unklar     – Link aufgerufen, kein Erfolgstext (Erfolgsmail abwarten)
  abgelehnt  – Prüfung nicht bestanden, nichts (weiter) aufgerufen
  selbst     – hoher Gewinn: der Nutzer bestätigt selbst

Die Erlaubt-Liste lädt das Skript selbst von der veröffentlichten Seite – wer es aufruft,
kann sie nicht erweitern. Das Skript sendet nie Formulare, nur GET-Abrufe.
"""
import argparse
import base64
import email
import email.policy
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
ZUORDNUNG = {"delius-klasing.de": "tour-magazin.de", "pentland.com": "your-berghaus.com"}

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


def mail_lesen(pfad):
    roh = open(pfad, "rb").read().strip()
    try:
        json_roh = json.loads(roh)
        if isinstance(json_roh, dict) and "raw" in json_roh:
            roh = json_roh["raw"].encode()
    except ValueError:
        pass
    if not re.match(rb"^[A-Za-z0-9_\-+/=\s]+$", roh[:2000]):
        daten = roh
    else:
        daten = base64.urlsafe_b64decode(roh + b"=" * (-len(roh) % 4))
    return email.message_from_bytes(daten, policy=email.policy.default)


def texte(msg):
    out = []
    for teil in msg.walk():
        if teil.get_content_maintype() == "text":
            try:
                out.append(teil.get_content())
            except Exception:
                pass
    return "\n".join(out)


def dkim_domains(msg):
    """DKIM-Ergebnis aus der OBERSTEN Authentication-Results-Kopfzeile von Gmail (nicht fälschbar)."""
    alle = msg.get_all("Authentication-Results") or []
    if not alle:
        return None
    oberste = str(alle[0])
    if not oberste.strip().lower().startswith("mx.google.com"):
        return None
    domains = set()
    for m in re.finditer(r"dkim=pass[^;]*?header\.(?:i=@?|d=)([A-Za-z0-9.\-]+)", oberste, re.I):
        domains.add(regdomain(m.group(1)))
    return domains


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--url", required=True)
    ap.add_argument("--trocken", action="store_true")
    a = ap.parse_args()

    msg = mail_lesen(a.raw)
    von = regdomain(parseaddr(str(msg.get("From", "")))[1].rpartition("@")[2])
    if not von:
        ende("abgelehnt", "Absender nicht lesbar")

    liste = lade_liste()
    veranstalter = {}
    for x in liste:
        d = regdomain(urlsplit(x.get("url", "")).hostname or "")
        if d:
            veranstalter.setdefault(d, []).append(x)
    org = ZUORDNUNG.get(von, von)
    if org not in veranstalter:
        ende("abgelehnt", f"Absender {von} gehört zu keinem Veranstalter der Liste")

    dk = dkim_domains(msg)
    if dk is None:
        ende("abgelehnt", "keine Gmail-Prüfkopfzeile (Authentication-Results) gefunden")
    if von not in dk:
        ende("abgelehnt", f"DKIM-Signatur für {von} fehlt oder ungültig")

    text = texte(msg)
    betreff = str(msg.get("Subject", ""))
    if THEMA_TEXT.search(betreff) or THEMA_BETREFF.search(betreff) or THEMA_TEXT.search(text):
        ende("abgelehnt", "Gewinn-/Zahlungs-/Login-Thema – nichts anklicken, Nutzer informieren")

    if any(x.get("manuell_bestaetigen") for x in veranstalter[org]):
        ende("selbst", f"hoher Gewinn bei {org} – bitte selbst bestätigen")

    url = a.url.strip()
    if url not in text and url not in html.unescape(text):
        ende("abgelehnt", "Link steht nicht in der Mail")

    erlaubt = {von, org} | DIENSTE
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
