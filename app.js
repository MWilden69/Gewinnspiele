/* Gewinnspiel-Scout – Seitenlogik (ausgelagert für eine strenge Content Security Policy) */
(function () {
  /* Tresor: Profil der Ausfüllhilfe + Teilnahme-Log, gemeinsam verschlüsselt (AES-GCM, Schlüssel per PBKDF2 aus der PIN).
     Ohne PIN wird nichts gespeichert. Die PIN selbst wird nie gespeichert. */
  var KEY_ALT = "scout-profil";      // früher Klartext – wird nur noch gelesen und dann gelöscht
  var SP = window.ScoutSpeicher;     // Tresor-Blob (verschlüsselt) und Häkchen, ggf. geräteübergreifend
  var ITER = 600000;
  var form = document.getElementById("profil"), status = document.getElementById("hilfeStatus");
  var pinFeld = document.getElementById("pin"), knopfEntsperren = document.getElementById("hilfeEntsperren");
  var bereichLog = document.getElementById("teilnahmen"), liste = document.getElementById("tListe"), suche = document.getElementById("tSuche");
  var tresor = { offen: false, key: null, salt: null, log: [] };

  form.addEventListener("submit", function (e) { e.preventDefault(); });
  // Zweistufige Bestätigung direkt im Knopf (confirm() funktioniert in Claude-Artifacts nicht).
  function bestaetige(knopf, frage, aktion) {
    if (knopf.dataset.scharf === "1") { knopf.dataset.scharf = ""; knopf.textContent = knopf.dataset.text; aktion(); return; }
    knopf.dataset.text = knopf.textContent; knopf.dataset.scharf = "1"; knopf.textContent = frage;
    setTimeout(function () { if (knopf.dataset.scharf === "1") { knopf.dataset.scharf = ""; knopf.textContent = knopf.dataset.text; } }, 4000);
  }
  window.scoutBestaetige = bestaetige;

  function lesen() { var d = {}; Array.prototype.forEach.call(form.elements, function (e) { if (e.name) d[e.name] = e.value.trim(); }); return d; }
  function eintragen(d) { Array.prototype.forEach.call(form.elements, function (e) { if (e.name && d[e.name] != null) e.value = d[e.name]; }); }
  function meldung(t, bleibt) { status.textContent = t; if (!bleibt) setTimeout(function () { if (status.textContent === t) status.textContent = ""; }, 5000); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function heute() { var d = new Date(); return ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear(); }
  function isoZuDe(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? m[3] + "." + m[2] + "." + m[1] : (s || heute()); }
  function sortKey(s) { var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || ""); return m ? m[3] + m[2] + m[1] : ""; }
  function domain(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }

  var b64 = { an: function (u8) { var s = ""; u8.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s); },
              von: function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); } };
  function ableiten(pin, salt) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]).then(function (k) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: ITER, hash: "SHA-256" }, k,
        { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function verschluesseln(key, salt, inhalt) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(inhalt)))
      .then(function (ct) { return JSON.stringify({ v: 3, salt: b64.an(salt), iv: b64.an(iv), ct: b64.an(new Uint8Array(ct)) }); });
  }
  function entschluesseln(blob, pin) {
    var o = JSON.parse(blob), salt = b64.von(o.salt), key;
    return ableiten(pin, salt).then(function (k) {
      key = k; return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.von(o.iv) }, k, b64.von(o.ct));
    }).then(function (pt) {
      var inhalt = JSON.parse(new TextDecoder().decode(pt));
      if (!inhalt.profil) inhalt = { profil: inhalt, log: [] }; // Format v2 (nur Profil) übernehmen
      return { key: key, salt: salt, inhalt: inhalt };
    });
  }
  var kryptoOk = !!(window.crypto && crypto.subtle && window.isSecureContext);

  function tresorSpeichern() {
    if (!tresor.key) return Promise.reject(new Error("gesperrt"));
    return verschluesseln(tresor.key, tresor.salt, { profil: lesen(), log: tresor.log }).then(function (blob) {
      SP.setzeTresor(blob);
      tresor.letzterBlob = blob;
    });
  }
  // Ein auf einem anderen Gerät gespeicherter Tresor: mit dem vorhandenen Schlüssel öffnen, sonst sperren.
  function mitSchluessel(blob) {
    var o = JSON.parse(blob);
    if (!tresor.key || b64.an(tresor.salt) !== o.salt) return Promise.reject(new Error("anderer Schlüssel"));
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64.von(o.iv) }, tresor.key, b64.von(o.ct))
      .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }
  SP.beiAenderung(function () {
    var blob = SP.get("tresor");
    if (!blob) {
      if (tresor.offen) { tresor = { offen: false, key: null, salt: null, log: [] }; form.reset(); zeichneLog(); meldung("Tresor wurde auf einem anderen Gerät gelöscht."); }
      knopfEntsperren.hidden = true; return;
    }
    if (!tresor.offen) { knopfEntsperren.hidden = false; return; }
    if (blob === tresor.letzterBlob) return;
    mitSchluessel(blob).then(function (inhalt) {
      tresor.letzterBlob = blob; tresor.log = inhalt.log || []; eintragen(inhalt.profil || {}); zeichneLog();
    }, function () {
      tresor = { offen: false, key: null, salt: null, log: [] }; zeichneLog(); knopfEntsperren.hidden = false;
      meldung("Der Tresor wurde auf einem anderen Gerät mit neuer PIN gespeichert – bitte neu entsperren.", true);
    });
  });

  // Teilnahme-Log
  function erledigtListe() { return SP.get("erledigt") || {}; }
  function titelVon(url) {
    var d = (window.scoutDaten || []).filter(function (x) { return x.url === url; })[0];
    return d ? d.titel : domain(url);
  }
  function abgleichen() {
    if (!tresor.offen) return;
    var done = erledigtListe(), neu = 0, alias = lesen().email || "";
    Object.keys(done).forEach(function (url) {
      if (tresor.log.some(function (t) { return t.url === url; })) return;
      tresor.log.push({ url: url, titel: titelVon(url), domain: domain(url), datum: isoZuDe(done[url]), alias: alias });
      neu++;
    });
    if (neu) tresorSpeichern().then(function () { meldung(neu + " Teilnahme(n) ins Log übernommen."); }, function () {});
    zeichneLog();
  }
  function zeichneLog() {
    bereichLog.hidden = !tresor.offen;
    if (!tresor.offen) return;
    var q = (suche.value || "").toLowerCase().trim();
    liste.innerHTML = "";
    var sichtbar = tresor.log.slice().sort(function (a, b) { return sortKey(b.datum).localeCompare(sortKey(a.datum)); })
      .filter(function (t) { return !q || (t.titel + " " + t.domain + " " + t.alias).toLowerCase().indexOf(q) >= 0; });
    if (!sichtbar.length) {
      var leer = document.createElement("li"); leer.className = "leer";
      leer.textContent = q ? "Kein Treffer – eine Gewinnmail dazu ist sehr wahrscheinlich Betrug." : "Noch keine Teilnahmen. Hake bei einer Karte „erledigt“ an.";
      liste.appendChild(leer); return;
    }
    sichtbar.forEach(function (t) {
      var li = document.createElement("li");
      var kopf = document.createElement("div"); kopf.className = "tkopf";
      var b = document.createElement("strong"); b.textContent = t.titel; kopf.appendChild(b);
      var m = document.createElement("span"); m.className = "tmeta"; m.textContent = t.datum + " · " + t.domain; kopf.appendChild(m);
      li.appendChild(kopf);
      var zeile = document.createElement("div"); zeile.className = "tzeile";
      var lab = document.createElement("label"); lab.textContent = "Mail-Alias ";
      var inp = document.createElement("input"); inp.type = "email"; inp.value = t.alias || ""; inp.autocomplete = "off";
      inp.onchange = function () { t.alias = inp.value.trim(); tresorSpeichern().then(function () { meldung("Alias gespeichert."); }, function () { meldung("Speichern fehlgeschlagen."); }); };
      lab.appendChild(inp); zeile.appendChild(lab);
      var x = document.createElement("button"); x.type = "button"; x.className = "btn small grau"; x.textContent = "Entfernen";
      x.onclick = function () {
        bestaetige(x, "Wirklich entfernen?", function () {
          tresor.log = tresor.log.filter(function (y) { return y !== t; });
          tresorSpeichern().then(zeichneLog, function () {});
        });
      };
      zeile.appendChild(x); li.appendChild(zeile); liste.appendChild(li);
    });
  }
  suche.addEventListener("input", zeichneLog);
  document.addEventListener("scout-daten", abgleichen);
  document.addEventListener("scout-erledigt", function (e) {
    if (!tresor.offen) return;
    var url = e.detail.url;
    if (e.detail.an) {
      if (!tresor.log.some(function (t) { return t.url === url; }))
        tresor.log.push({ url: url, titel: e.detail.titel || domain(url), domain: domain(url), datum: heute(), alias: lesen().email || "" });
    } else {
      tresor.log = tresor.log.filter(function (t) { return t.url !== url; });
    }
    tresorSpeichern().then(zeichneLog, function () {});
  });

  // Start: alte Klartext-Daten einmalig übernehmen und löschen
  var alt = ls(KEY_ALT);
  if (alt) {
    try { eintragen(JSON.parse(alt)); } catch (e) {}
    ls(KEY_ALT, null);
    meldung("Deine bisher unverschlüsselt gespeicherten Daten wurden aus dem Speicher entfernt. Bitte PIN wählen und verschlüsselt speichern.", true);
  } else if (SP.get("tresor")) {
    knopfEntsperren.hidden = false;
    meldung("Tresor vorhanden – PIN eingeben und Entsperren.", true);
  }

  knopfEntsperren.onclick = function () {
    var blob = SP.get("tresor");
    if (!blob) { meldung("Kein gespeicherter Tresor gefunden."); return; }
    if (!kryptoOk) { meldung("Entschlüsseln geht nur über https (z. B. GitHub Pages)."); return; }
    meldung("Entsperre …", true);
    entschluesseln(blob, pinFeld.value).then(function (r) {
      tresor = { offen: true, key: r.key, salt: r.salt, log: r.inhalt.log || [], letzterBlob: blob };
      eintragen(r.inhalt.profil || {}); pinFeld.value = ""; knopfEntsperren.hidden = true;
      meldung("Entsperrt. Teilnahmen werden jetzt automatisch protokolliert.");
      abgleichen();
    }, function () { meldung("PIN falsch."); });
  };
  document.getElementById("hilfeSpeichern").onclick = function () {
    if (!kryptoOk) { meldung("Verschlüsseln geht nur über https (z. B. GitHub Pages). Code kopieren geht trotzdem."); return; }
    var pin = pinFeld.value;
    if (!pin && tresor.offen) { tresorSpeichern().then(function () { meldung("Verschlüsselt gespeichert."); }, function () { meldung("Speichern nicht möglich (privates Surfen?)."); }); return; }
    if (SP.get("tresor") && !tresor.offen) { meldung("Es gibt schon einen Tresor – bitte erst mit der PIN entsperren (sonst würde das Log überschrieben)."); knopfEntsperren.hidden = false; return; }
    if (pin.length < 6) { meldung("Bitte eine PIN mit mindestens 6 Zeichen eingeben – ohne PIN wird nichts gespeichert."); return; }
    meldung("Verschlüssele …", true);
    var salt = crypto.getRandomValues(new Uint8Array(16));
    ableiten(pin, salt).then(function (k) {
      tresor.key = k; tresor.salt = salt; tresor.offen = true;
      return tresorSpeichern();
    }).then(function () {
      pinFeld.value = ""; knopfEntsperren.hidden = true;
      meldung("Verschlüsselt gespeichert" + (SP.synchron() ? " und mit deinen Geräten abgeglichen" : " (nur auf diesem Gerät)") + ". Teilnahmen werden jetzt protokolliert.");
      abgleichen();
    }, function () { meldung("Speichern nicht möglich (privates Surfen?). Code kopieren geht trotzdem."); });
  };
  document.getElementById("hilfeLoeschen").onclick = function () {
    var knopf = this;
    bestaetige(knopf, SP.synchron() ? "Wirklich? Löscht auf allen Geräten" : "Wirklich löschen?", function () {
    SP.setzeTresor(null); ls(KEY_ALT, null);
    tresor = { offen: false, key: null, salt: null, log: [] };
    form.reset(); pinFeld.value = ""; knopfEntsperren.hidden = true; zeichneLog();
    meldung("Gelöscht. Lesezeichen „Ausfüllen“ bitte auch löschen.");
    });
  };
  window.scoutBookmarklet = function (d) {
    var code = "(" + window.SCOUT_FILL.toString() + ")(" + JSON.stringify(d) + ");void 0";
    return "javascript:" + encodeURIComponent(code);
  };
  document.getElementById("hilfeKopieren").onclick = function () {
    var d = lesen();
    if (!d.email || !d.vorname) { meldung("Bitte mindestens Vorname und E-Mail eintragen."); return; }
    var bm = window.scoutBookmarklet(d);
    function ok() { meldung("Code kopiert – jetzt ins Lesezeichen einfügen."); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(bm).then(ok, fallback); else fallback();
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = bm; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, bm.length);
      var kopiert = false;
      try { kopiert = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      if (kopiert) { ok(); return; }
      var feld = document.getElementById("bmCode");
      feld.hidden = false; feld.value = bm; feld.focus(); feld.select();
      meldung("Automatisches Kopieren ging nicht – Code ist unten markiert: lange tippen → Kopieren.", true);
    }
  };
})();

/* Sync-Code: Häkchen + Tresor PIN-verschlüsselt als Text zwischen Geräten übertragen (ohne Server). */
(function () {
  var SP = window.ScoutSpeicher, PRAEFIX = "SCOUT-SYNC1.", ITER = 600000;
  var pin = document.getElementById("syncPin"), feld = document.getElementById("syncCode"), status = document.getElementById("syncStatus");
  function zeige(t, fehler) { status.textContent = t; status.className = "syncstatus" + (fehler ? " fehler" : ""); }
  function b64(u8) { var s = ""; u8.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function schluessel(p, salt) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveKey"]).then(function (k) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: ITER, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function kryptoOk() { return !!(window.crypto && crypto.subtle && window.isSecureContext); }

  document.getElementById("syncErzeugen").onclick = function () {
    var p = pin.value;
    if (!kryptoOk()) { zeige("Verschlüsseln geht nur über https.", true); return; }
    if (p.length < 6) { zeige("Bitte die PIN eingeben (mind. 6 Zeichen).", true); return; }
    zeige("Erzeuge Code …");
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    var inhalt = JSON.stringify({ v: 1, zeit: new Date().toISOString(), paket: SP.paket() });
    schluessel(p, salt).then(function (k) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, new TextEncoder().encode(inhalt));
    }).then(function (ct) {
      var code = PRAEFIX + b64(new TextEncoder().encode(JSON.stringify({ s: b64(salt), i: b64(iv), c: b64(new Uint8Array(ct)) })));
      feld.value = code;
      var p2 = SP.paket();
      var info = Object.keys(p2.erledigt).length + " erledigt, " + Object.keys(p2.nicht).length + " nicht interessant" + (p2.tresor ? ", Tresor" : ", kein Tresor");
      function ok() { zeige("Code kopiert (" + info + "). Jetzt aufs andere Gerät bringen."); }
      function manuell() { feld.focus(); feld.select(); zeige("Code erzeugt (" + info + ") – er ist im Feld markiert: lange tippen → Kopieren."); }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code).then(ok, manuell); else manuell();
    }, function () { zeige("Code konnte nicht erzeugt werden.", true); });
  };

  document.getElementById("syncUebernehmen").onclick = function () {
    var p = pin.value, code = (feld.value || "").replace(/\s+/g, "");
    if (!kryptoOk()) { zeige("Entschlüsseln geht nur über https.", true); return; }
    if (code.indexOf(PRAEFIX) !== 0) { zeige("Das ist kein Sync-Code vom Gewinnspiel-Scout.", true); return; }
    if (p.length < 6) { zeige("Bitte die PIN eingeben, mit der der Code erzeugt wurde.", true); return; }
    var o;
    try { o = JSON.parse(new TextDecoder().decode(unb64(code.slice(PRAEFIX.length)))); } catch (e) { zeige("Der Code ist unvollständig – bitte komplett kopieren.", true); return; }
    zeige("Entschlüssele …");
    schluessel(p, unb64(o.s)).then(function (k) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.i) }, k, unb64(o.c));
    }).then(function (pt) {
      var daten = JSON.parse(new TextDecoder().decode(pt));
      if (!daten || daten.v !== 1 || !daten.paket) throw new Error("Format");
      var r = SP.importiere(daten.paket);
      feld.value = "";
      zeige("Übernommen: jetzt " + r.erledigt + " erledigt, " + r.nicht + " nicht interessant." +
        (r.tresorNeu ? " Tresor aktualisiert – oben in der Ausfüllhilfe mit der PIN entsperren." : r.tresorBehalten ? " Der Tresor auf diesem Gerät ist neuer und bleibt." : ""));
    }, function () { zeige("PIN falsch oder Code beschädigt.", true); });
  };
})();

(function () {
  var KEY_ZEIGE = "scout-zeige-ausgeblendete", KEY_CAT = "scout-kategorie", KEY_SORT = "scout-sortierung", KEY_ANSICHT = "scout-ansicht";
  var KATEGORIEN = ["Alle", "Reisen", "Technik", "Mobilfunk", "Fahrrad", "Radsport-Events", "Tennis", "Sport", "Tickets & Events",
    "Fahrzeuge", "Haushalt", "Werkzeug", "Gutscheine", "Vegane Ernährung",
    "Sporternährung", "Erlebnisse & Kurse", "Uhren"];
  var SP = window.ScoutSpeicher;
  var daten = [], aktiv = "Alle";

  function lade(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function speichere(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var erledigt = SP.get("erledigt"), nichtInteressant = SP.get("nicht");
  SP.beiAenderung(function () { erledigt = SP.get("erledigt"); nichtInteressant = SP.get("nicht"); if (daten.length) allesNeu(); });
  aktiv = lade(KEY_CAT, "Alle");
  var sortierung = lade(KEY_SORT, "chance"), ansicht = lade(KEY_ANSICHT, "alle");
  var sortFeld = document.getElementById("sortierung");
  sortFeld.value = sortierung;
  sortFeld.onchange = function () { sortierung = sortFeld.value; speichere(KEY_SORT, sortierung); listeZeichnen(); };
  Array.prototype.forEach.call(document.querySelectorAll("#ansicht button"), function (b) {
    b.onclick = function () { ansicht = b.getAttribute("data-ansicht"); speichere(KEY_ANSICHT, ansicht); allesNeu(); };
  });
  var syncEl = document.getElementById("sync");
  SP.beiStatus(function (s) {
    var t = {
      lokal: "",
      "kein-claude": "Nur auf diesem Gerät gespeichert (kein Sync: Seite läuft außerhalb von Claude)",
      verbinde: "☁︎ verbinde …",
      sync: "☁︎ mit deinen Geräten abgeglichen",
      offline: "☁︎ Sync gerade nicht erreichbar",
      "kein-db": "Kein Sync: Claude stellt hier keinen Speicher bereit (Code D1) – bitte in der Claude-App oder auf claude.ai öffnen",
      "kein-user": "Kein Sync: Anmeldung nicht erkannt (Code D2)",
      "keine-id": "Kein Sync: Nutzer-ID fehlt (Code D3) – bei Claude angemeldet?",
      fehler: "☁︎ Sync-Fehler – Änderungen bleiben auf diesem Gerät"
    }[s];
    if (s === "fehler" && SP.diagnose()) t += " (" + SP.diagnose() + ")";
    syncEl.textContent = t || ""; syncEl.hidden = !t;
  });
  var zeige = document.getElementById("zeigeAusgeblendete");
  zeige.checked = !!lade(KEY_ZEIGE, false);
  try { localStorage.removeItem("scout-ausblenden"); } catch (e) {} // alter Schalter, nicht mehr gebraucht

  function ausgeblendet(x) { return !!(erledigt[x.url] || nichtInteressant[x.url]); }
  function aktuell(x) { var d = zuDatum(x.frist), h = new Date(); h.setHours(0, 0, 0, 0); return !d || d >= h; }
  function sichtbar(x) { return aktuell(x) && (zeige.checked || !ausgeblendet(x)); }

  // „Neu“: erstmals auf diesem Gerät gesehen vor weniger als 24 Stunden.
  var KEY_GESEHEN = "scout-gesehen", NEU_MS = 24 * 3600 * 1000, gesehen = {};
  function istNeu(x) { var t = gesehen[x.url]; return !!t && Date.now() - t < NEU_MS; }
  function gesehenAktualisieren() {
    var gespeichert = lade(KEY_GESEHEN, null), jetzt = Date.now(), erstesMal = !gespeichert || typeof gespeichert !== "object";
    gesehen = {};
    daten.forEach(function (x) {
      if (!erstesMal && gespeichert[x.url]) { gesehen[x.url] = gespeichert[x.url]; return; }
      // Beim allerersten Öffnen gilt nichts als neu – markiert wird erst, was danach dazukommt.
      gesehen[x.url] = erstesMal ? 1 : jetzt;
    });
    speichere(KEY_GESEHEN, gesehen); // Einträge, die es nicht mehr gibt, fallen dabei heraus
  }
  function passtFilter(x) { return aktiv === "Alle" || (aktiv === "Neu" ? istNeu(x) : x.kategorie === aktiv); }
  function standZeichnen() {
    var akt = daten.filter(aktuell);
    var nErl = akt.filter(function (x) { return erledigt[x.url]; }).length;
    var nNicht = akt.filter(function (x) { return nichtInteressant[x.url] && !erledigt[x.url]; }).length;
    var offen = akt.length - nErl - nNicht;
    var letzte = daten.map(function (x) { return zuDatum(x.gefunden_am); }).filter(Boolean).sort(function (a, b) { return b - a; })[0];
    document.getElementById("stand").textContent = offen + " offen · " + nErl + " erledigt · " + nNicht + " nicht interessant" +
      (letzte ? " · Stand " + letzte.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
  }

  function zuDatum(s) {
    var m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || "");
    return m ? new Date(+m[3], +m[2] - 1, +m[1], 23, 59) : null;
  }
  function tageBis(d) {
    var heute = new Date(); heute.setHours(0, 0, 0, 0);
    var ziel = new Date(d); ziel.setHours(0, 0, 0, 0);
    return Math.round((ziel - heute) / 86400000);
  }
  // Nur echte https-Adressen zulassen. Alles andere (javascript:, data:, http: …) wird verworfen.
  function sichereUrl(u) {
    try {
      var p = new URL(String(u));
      if (p.protocol !== "https:" || !p.hostname || p.username || p.password) return null;
      return p.href;
    } catch (e) { return null; }
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function sterne(n) { n = Math.max(1, Math.min(5, n || 3)); return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
  function vergleich(a, b) {
    var fa = zuDatum(a.frist), fb = zuDatum(b.frist);
    var nachFrist = (fa ? fa.getTime() : Infinity) - (fb ? fb.getTime() : Infinity);
    if (sortierung === "frist") return nachFrist || (b.score || 3) - (a.score || 3);
    return (b.score || 3) - (a.score || 3) || nachFrist;
  }
  function filterZeichnen() {
    var box = document.getElementById("filter");
    box.innerHTML = "";
    Array.prototype.forEach.call(document.querySelectorAll("#ansicht button"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-ansicht") === ansicht ? "true" : "false");
    });
    box.hidden = ansicht === "heute";
    document.getElementById("sortBox").hidden = ansicht === "heute";
    var nNeu = daten.filter(function (x) { return sichtbar(x) && istNeu(x); }).length;
    var liste = KATEGORIEN.slice();
    if (nNeu || aktiv === "Neu") liste.splice(1, 0, "Neu");
    liste.forEach(function (k) {
      var anzahl = daten.filter(function (x) { return sichtbar(x) && (k === "Alle" || (k === "Neu" ? istNeu(x) : x.kategorie === k)); }).length;
      var b = el("button", "chip" + (k === "Neu" ? " chip-neu" : ""), k + " (" + anzahl + ")");
      b.type = "button";
      b.setAttribute("aria-pressed", k === aktiv ? "true" : "false");
      b.onclick = function () { aktiv = k; speichere(KEY_CAT, k); filterZeichnen(); listeZeichnen(); };
      box.appendChild(b);
    });
  }

  function karte(x) {
    var istFertig = !!erledigt[x.url], istNicht = !!nichtInteressant[x.url];
    var c = el("article", "card" + (istFertig || istNicht ? " done" : ""));

    var top = el("div", "top");
    top.appendChild(el("h2", "", x.titel));
    var st = el("span", "sterne", sterne(x.score));
    st.setAttribute("aria-label", "Gewinnchance " + (x.score || 3) + " von 5"); st.title = "Gewinnchance " + (x.score || 3) + " von 5";
    var d = zuDatum(x.frist), t = d ? tageBis(d) : null;
    var fr = el("span", "frist" + (t !== null && t <= 3 ? " soon" : ""),
      t === 0 ? "heute!" : t === 1 ? "morgen" : "bis " + x.frist);
    top.appendChild(fr);
    c.appendChild(top);

    var tags = el("div", "tags");
    if (istNeu(x)) tags.appendChild(el("span", "tag neu", "NEU"));
    tags.appendChild(st);
    if (x.taeglich) tags.appendChild(el("span", "tag taeglich", "täglich"));
    tags.appendChild(el("span", "tag", x.kategorie));
    tags.appendChild(el("span", "tag", x.typ === "raetsel" ? "Rätsel" : "Gewinnspiel"));
    if (x.konto_noetig) tags.appendChild(el("span", "tag konto", "Konto nötig"));
    if (x.newsletter_noetig) tags.appendChild(el("span", "tag konto", "Newsletter nötig"));
    if (x.geprueft === false) tags.appendChild(el("span", "tag unchecked", "Bedingungen ungeprüft"));
    c.appendChild(tags);

    c.appendChild(el("p", "gewinn", x.gewinn));
    if (x.benoetigte_angaben) c.appendChild(el("p", "meta", "Angaben: " + x.benoetigte_angaben));
    if (x.hinweis) c.appendChild(el("p", "meta", "Hinweis: " + x.hinweis));

    if (x.loesung || x.typ === "raetsel") {
      var l = el("div", "loesung");
      if (x.loesung) {
        l.appendChild(el("code", "", x.loesung));
        var kb = el("button", "btn small", "Kopieren");
        kb.type = "button";
        kb.onclick = function () { kopiere(x.loesung, kb); };
        l.appendChild(kb);
      } else {
        l.appendChild(el("span", "", "Lösung noch offen"));
      }
      if (x.sicherheit) l.appendChild(el("span", "sich", "Sicherheit: " + x.sicherheit));
      c.appendChild(l);
    }

    var act = el("div", "actions");
    var sicher = sichereUrl(x.url);
    if (sicher) {
      var a = el("a", "btn", "Zum Gewinnspiel ↗");
      a.href = sicher; a.target = "_blank"; a.rel = "noopener noreferrer";
      act.appendChild(a);
    } else {
      act.appendChild(el("span", "meta", "Link ungültig – nicht angezeigt"));
    }
    var lab = el("label", "check");
    var cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = istFertig;
    cb.onchange = function () {
      SP.setzeMarke("erledigt", x.url, cb.checked ? new Date().toISOString().slice(0, 10) : null);
      document.dispatchEvent(new CustomEvent("scout-erledigt", { detail: { url: x.url, titel: x.titel, an: cb.checked } }));
      allesNeu();
    };
    lab.appendChild(cb);
    lab.appendChild(document.createTextNode("erledigt"));
    var rechts = el("div", "rechts");
    var nb = el("button", "btn small grau", istNicht ? "Wieder einblenden" : "Nicht interessant");
    nb.type = "button";
    nb.onclick = function () {
      SP.setzeMarke("nicht", x.url, nichtInteressant[x.url] ? null : new Date().toISOString().slice(0, 10));
      allesNeu();
    };
    rechts.appendChild(nb);
    rechts.appendChild(lab);
    act.appendChild(rechts);
    c.appendChild(act);
    return c;
  }

  function kopiere(text, knopf) {
    function ok() { var alt = knopf.textContent; knopf.textContent = "Kopiert ✓"; setTimeout(function () { knopf.textContent = alt; }, 1500); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      try { if (document.execCommand("copy")) ok(); else knopf.textContent = text; } catch (e) { knopf.textContent = text; }
      document.body.removeChild(ta);
    }
  }

  function listeZeichnen() {
    var box = document.getElementById("liste");
    box.innerHTML = "";
    if (ansicht === "heute") { heuteZeichnen(box); return; }
    var sicht = daten.filter(function (x) { return sichtbar(x) && passtFilter(x); }).sort(vergleich);
    if (!sicht.length) { box.appendChild(el("p", "empty", zeige.checked ? "Keine Einträge für diese Auswahl." : "Alles erledigt oder aussortiert – neue Gewinnspiele kommen mit dem nächsten Durchlauf.")); return; }
    sicht.forEach(function (x) { box.appendChild(karte(x)); });
  }

  // „Heute“: die 15-Minuten-Liste – läuft bald ab, täglich neu, Top-Chancen.
  function heuteZeichnen(box) {
    var offen = daten.filter(function (x) { return aktuell(x) && !ausgeblendet(x); });
    var gezeigt = {};
    function abschnitt(titel, liste, leer) {
      var h = el("h3", "abschnitt", titel + " (" + liste.length + ")");
      box.appendChild(h);
      if (!liste.length) { box.appendChild(el("p", "empty klein", leer)); return; }
      liste.forEach(function (x) { gezeigt[x.url] = 1; box.appendChild(karte(x)); });
    }
    var neu = offen.filter(istNeu).sort(function (a, b) { return (b.score || 3) - (a.score || 3); });
    if (neu.length) abschnitt("Neu seit deinem letzten Besuch", neu, "");
    var bald = offen.filter(function (x) { var d = zuDatum(x.frist); return d && tageBis(d) <= 3 && !gezeigt[x.url]; })
      .sort(function (a, b) { return zuDatum(a.frist) - zuDatum(b.frist) || (b.score || 3) - (a.score || 3); });
    abschnitt("Läuft bald ab", bald, "Nichts läuft in den nächsten 3 Tagen ab.");
    var taeglich = offen.filter(function (x) { return x.taeglich && !gezeigt[x.url]; }).sort(function (a, b) { return (b.score || 3) - (a.score || 3); });
    abschnitt("Täglich teilnehmen", taeglich, "Keine täglichen Aktionen offen.");
    var top = offen.filter(function (x) { return !gezeigt[x.url]; }).sort(function (a, b) { return (b.score || 3) - (a.score || 3) || zuDatum(a.frist) - zuDatum(b.frist); }).slice(0, 10);
    abschnitt("Top-Chancen", top, "Alles erledigt – neue Gewinnspiele kommen mit dem nächsten Durchlauf.");
  }

  // Abgleich iPhone → iPad: Häkchen aus dem Claude-Artifact, die ein Durchlauf nach ausgeblendet.json kopiert.
  // Nur ohne Claude-Speicher (z. B. Safari auf dem iPad). Jeder Link wird pro Gerät nur einmal übernommen,
  // damit man ihn hier wieder einblenden kann.
  var KEY_ABGLEICH = "scout-abgleich";
  function abgleichHolen() {
    if (window.claude) return;
    fetch("ausgeblendet.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (a) {
        if (!a || typeof a !== "object") return;
        var schon = lade(KEY_ABGLEICH, {}), bekannt = {}, neu = 0;
        daten.forEach(function (x) { bekannt[x.url] = true; });
        [["erledigt", erledigt], ["nicht", nichtInteressant]].forEach(function (p) {
          (Array.isArray(a[p[0]]) ? a[p[0]] : []).forEach(function (u) {
            var k = p[0] + " " + u;
            if (typeof u !== "string" || !bekannt[u] || schon[k]) return;
            schon[k] = 1;
            if (!SP.get(p[0])[u]) { SP.setzeMarke(p[0], u, new Date().toISOString().slice(0, 10)); neu++; }
          });
        });
        speichere(KEY_ABGLEICH, schon);
        if (neu) {
          erledigt = SP.get("erledigt"); nichtInteressant = SP.get("nicht"); allesNeu();
          var st = document.getElementById("stand");
          st.textContent += " · " + neu + " vom iPhone übernommen" + (a.stand ? " (Stand " + a.stand + ")" : "");
        }
      })
      .catch(function () {});
  }

  function allesNeu() { standZeichnen(); filterZeichnen(); listeZeichnen(); }
  zeige.onchange = function () { speichere(KEY_ZEIGE, zeige.checked); allesNeu(); };

  fetch("eintraege.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (json) {
      daten = json.slice();
      window.scoutDaten = daten;
      gesehenAktualisieren();
      abgleichHolen();
      document.dispatchEvent(new CustomEvent("scout-daten"));
      standZeichnen();
      if (KATEGORIEN.indexOf(aktiv) < 0 && aktiv !== "Neu") aktiv = "Alle";
      filterZeichnen();
      listeZeichnen();
    })
    .catch(function () {
      document.getElementById("stand").textContent = "";
      document.getElementById("liste").innerHTML =
        '<p class="error">eintraege.json konnte nicht geladen werden. Die Seite muss über einen Webserver laufen (z. B. GitHub Pages), nicht als lokale Datei.</p>';
    });
})();
