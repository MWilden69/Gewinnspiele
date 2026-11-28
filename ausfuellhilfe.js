/*
 * Gewinnspiel-Scout – Ausfüllhilfe
 *
 * Diese Funktion wird von index.html in ein Lesezeichen (Bookmarklet) verpackt.
 * Sie läuft auf der Gewinnspielseite und füllt Formularfelder mit den Daten aus,
 * die nur im Browser des Nutzers gespeichert sind (nie im Repo).
 *
 * Grundsätze:
 *  - schickt NIE ab, klickt keine Buttons
 *  - setzt KEINE Häkchen (Checkboxen bleiben unberührt)
 *  - lässt Telefon-/Handy-/Faxfelder leer
 *  - überschreibt keine Felder, die schon einen Wert haben
 *  - markiert ausgefüllte Felder farbig, damit man sie prüfen kann
 */
window.SCOUT_FILL = function (d) {
  "use strict";
  var GELB = "#fff3c4", RAND = "3px solid #f0a35e";

  function norm(s) { return (s || "").toString().toLowerCase().replace(/\s+/g, " ").trim(); }

  function labelText(el, doc) {
    var t = [];
    if (el.id) {
      try {
        var l = doc.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
        if (l) t.push(l.textContent);
      } catch (e) {}
    }
    var c = el.closest && el.closest("label");
    if (c) t.push(c.textContent);
    var lb = el.getAttribute("aria-labelledby");
    if (lb) lb.split(/\s+/).forEach(function (id) { var x = doc.getElementById(id); if (x) t.push(x.textContent); });
    if (!t.length) {
      var p = el.previousElementSibling;
      if (p && p.textContent && p.textContent.length < 60) t.push(p.textContent);
      else if (el.parentElement) {
        var pp = el.parentElement.previousElementSibling;
        if (pp && pp.textContent && pp.textContent.length < 60) t.push(pp.textContent);
      }
    }
    return t.join(" ").slice(0, 120);
  }

  function beschreibung(el, doc) {
    return norm([el.name, el.id, el.getAttribute("placeholder"), el.getAttribute("aria-label"),
      el.getAttribute("autocomplete"), labelText(el, doc)].join(" | "));
  }

  // Welche Angabe gehört in dieses Feld?
  function feldTyp(el, b, hatVorname) {
    var ac = norm(el.getAttribute("autocomplete"));
    var typ = norm(el.type);
    if (typ === "tel" || /tel|phone|handy|mobil|fax|rufnummer/.test(ac + " " + b)) return "TELEFON";
    var map = { "given-name": "vorname", "family-name": "nachname", "email": "email", "bday": "geburtsdatum",
      "postal-code": "plz", "address-level2": "ort", "street-address": "strasse", "address-line1": "strasse",
      "country": "land", "country-name": "land", "honorific-prefix": "anrede", "sex": "anrede", "name": "name" };
    if (map[ac]) return map[ac];
    if (typ === "email" || /e-?mail/.test(b)) return "email";
    if (/geburt|birth|\bdob\b|geb\.? ?datum/.test(b)) {
      if (/\b(tag|day|dd)\b/.test(b)) return "geb_tag";
      if (/\b(monat|month|mm)\b/.test(b)) return "geb_monat";
      if (/\b(jahr|year|yyyy|jjjj)\b/.test(b)) return "geb_jahr";
      return "geburtsdatum";
    }
    if (/anrede|salutation|geschlecht|gender|\bsalut/.test(b)) return "anrede";
    if (/vor- ?(und|&|\/) ?(nach|zu)name|vollständiger name|full.?name/.test(b)) return "name";
    if (/\bplz\b.*\bort\b|postleitzahl.*\bort\b|plzort|plz_ort|zip.*city/.test(b)) return "plzort";
    if (/vorname|first.?name|given.?name|\bfname\b|firstname/.test(b)) return "vorname";
    if (/nachname|last.?name|surname|family.?name|\blname\b|lastname|familienname/.test(b)) return "nachname";
    if (/hausnummer|hausnr|house.?n|street.?n(o|umber)|\bnr\.?\b/.test(b) && !/stra(ß|ss)e und|street and/.test(b)) return "hausnr";
    if (/stra(ß|ss)e|street|address|adresse|anschrift/.test(b)) return "strasse";
    if (/\bplz\b|postleitzahl|\bzip|postal|postcode/.test(b)) return "plz";
    if (/\bort\b|wohnort|\bstadt\b|\bcity\b|\btown\b|locality/.test(b)) return "ort";
    if (/\bland\b|country|staat/.test(b)) return "land";
    if (/(^|\| )name( |$|\*|:)|ihr name|dein name|your name|vollständiger name|full.?name/.test(b) && !/user|benutzer|firma|company/.test(b))
      return hatVorname ? "nachname" : "name";
    return null;
  }

  function wert(t, hatHausnr) {
    var g = (d.geburtsdatum || "").split("-"); // JJJJ-MM-TT
    switch (t) {
      case "vorname": return d.vorname;
      case "nachname": return d.nachname;
      case "name": return [d.vorname, d.nachname].filter(Boolean).join(" ");
      case "email": return d.email;
      case "strasse": return hatHausnr ? d.strasse : [d.strasse, d.hausnr].filter(Boolean).join(" ");
      case "hausnr": return d.hausnr;
      case "plz": return d.plz;
      case "ort": return d.ort;
      case "plzort": return [d.plz, d.ort].filter(Boolean).join(" ");
      case "land": return d.land;
      case "geb_tag": return g[2];
      case "geb_monat": return g[1];
      case "geb_jahr": return g[0];
      default: return "";
    }
  }

  function setze(el, v) {
    var proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) desc.set.call(el, v); else el.value = v;
    ["input", "change", "blur"].forEach(function (e) { el.dispatchEvent(new Event(e, { bubbles: true })); });
  }

  // Nur Felder füllen, die ein Mensch wirklich sehen kann. Versteckte Felder (außerhalb des
  // Bildschirms, unsichtbar, winzig, "nur für Screenreader") könnten Daten unbemerkt abgreifen.
  function sichtbar(el, doc) {
    var win = doc.defaultView || window;
    var ziel = el;
    if (norm(el.type) === "radio") {
      // Eigene Radio-Designs verstecken das echte Feld oft – dann zählt das sichtbare Label.
      ziel = el.closest("label") || (el.id && doc.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]')) || el;
    }
    for (var n = ziel; n && n.nodeType === 1; n = n.parentElement) {
      if (n.hidden) return false;
      var cs = win.getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.visibility === "collapse") return false;
      if (parseFloat(cs.opacity) < 0.1 && n !== el) return false;
      if (n === ziel && parseFloat(cs.opacity) < 0.1) return false;
      if (/rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(cs.clip) || /inset\((50|100)%/.test(cs.clipPath || "")) return false;
    }
    var r = ziel.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    var sx = win.scrollX || 0, sy = win.scrollY || 0;
    var breite = Math.max(doc.documentElement.scrollWidth, win.innerWidth);
    if (r.right + sx <= 0 || r.bottom + sy <= 0 || r.left + sx >= breite) return false;
    return true;
  }

  function markiere(el) { el.style.outline = RAND; el.style.backgroundColor = GELB; }

  function optionWaehlen(sel, kandidaten) {
    var opts = Array.prototype.slice.call(sel.options);
    for (var i = 0; i < kandidaten.length; i++) {
      var k = norm(kandidaten[i]);
      if (!k) continue;
      for (var j = 0; j < opts.length; j++) {
        var o = opts[j], txt = norm(o.textContent), val = norm(o.value);
        if (txt === k || val === k || (k.length > 2 && (txt.indexOf(k) === 0 || val.indexOf(k) === 0))) {
          sel.value = o.value;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
      }
    }
    return false;
  }

  function anredeKandidaten() {
    var a = norm(d.anrede);
    if (a === "frau") return ["Frau", "Fr.", "Ms", "Mrs", "weiblich", "female", "w", "f"];
    if (a === "herr") return ["Herr", "Hr.", "Mr", "männlich", "male", "m"];
    if (a === "divers") return ["Divers", "Keine Angabe", "d", "x"];
    return [];
  }
  function landKandidaten() {
    var l = norm(d.land);
    if (!l || l === "deutschland") return ["Deutschland", "Germany", "DE", "DEU"];
    if (l === "österreich") return ["Österreich", "Austria", "AT", "AUT"];
    if (l === "schweiz") return ["Schweiz", "Switzerland", "CH", "CHE"];
    return [d.land];
  }

  var gefuellt = 0, telefon = 0, versteckt = 0, arten = {}, docs = [document];
  var ARTNAME = { vorname: "Name", nachname: "Name", name: "Name", anrede: "Anrede", email: "E-Mail",
    strasse: "Adresse", hausnr: "Adresse", plz: "Adresse", ort: "Adresse", plzort: "Adresse", land: "Land",
    geburtsdatum: "Geburtsdatum", geb_tag: "Geburtsdatum", geb_monat: "Geburtsdatum", geb_jahr: "Geburtsdatum" };
  function zaehle(t) { gefuellt++; arten[ARTNAME[t] || t] = 1; }
  Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (f) {
    try { if (f.contentDocument && f.contentDocument.body) docs.push(f.contentDocument); } catch (e) { /* fremde Domain */ }
  });

  docs.forEach(function (doc) {
    var felder = Array.prototype.slice.call(doc.querySelectorAll("input, select, textarea")).filter(function (el) {
      var t = norm(el.type);
      if (el.disabled || el.readOnly) return false;
      if (/^(hidden|submit|button|image|reset|file|password|checkbox|search|range|color)$/.test(t)) return false;
      if (/(^|[^a-z])(s|q|suche|search|query|login|username|benutzername)([^a-z]|$)/.test(norm(el.name + " " + el.id + " " + el.getAttribute("placeholder")))) return false;
      return true;
    });
    var info = felder.map(function (el) { return { el: el, b: beschreibung(el, doc), vis: sichtbar(el, doc) }; });
    var sichtbareInfo = info.filter(function (x) { return x.vis; });
    var hatVorname = sichtbareInfo.some(function (x) { return /vorname|first.?name|given/.test(x.b) || norm(x.el.getAttribute("autocomplete")) === "given-name"; });
    info.forEach(function (x) { x.t = feldTyp(x.el, x.b, hatVorname); });
    var hatHausnr = sichtbareInfo.some(function (x) { return x.t === "hausnr"; });

    info.forEach(function (x) {
      var el = x.el, t = x.t, tag = el.tagName, typ = norm(el.type);
      if (!t) return;
      if (t === "TELEFON") { if (x.vis) telefon++; return; }
      if (!x.vis) { versteckt++; return; }

      if (typ === "radio") {
        if (t !== "anrede" || el.checked) return;
        var kand = anredeKandidaten().map(norm);
        var txt = norm(el.value + " " + labelText(el, doc));
        if (kand.some(function (k) { return k.length > 1 ? txt.indexOf(k) >= 0 : norm(el.value) === k; })) {
          el.click(); markiere(el.closest("label") || el); zaehle(t);
        }
        return;
      }

      if (tag === "SELECT") {
        if (el.selectedIndex > 0) return;
        var ok = false;
        if (t === "anrede") ok = optionWaehlen(el, anredeKandidaten());
        else if (t === "land") ok = optionWaehlen(el, landKandidaten());
        else if (t === "geb_tag" || t === "geb_monat") {
          var n = wert(t);
          ok = optionWaehlen(el, [n, String(parseInt(n, 10))]);
          if (!ok && t === "geb_monat") {
            var mon = ["januar","februar","märz","april","mai","juni","juli","august","september","oktober","november","dezember"][parseInt(n, 10) - 1];
            ok = optionWaehlen(el, [mon]);
          }
        } else ok = optionWaehlen(el, [wert(t, hatHausnr)]);
        if (ok) { markiere(el); zaehle(t); }
        return;
      }

      if (el.value) return; // nichts überschreiben
      var v;
      if (t === "geburtsdatum") {
        var g = (d.geburtsdatum || "").split("-");
        if (g.length !== 3) return;
        v = typ === "date" ? d.geburtsdatum : g[2] + "." + g[1] + "." + g[0];
      } else if (t === "anrede") {
        v = d.anrede;
      } else {
        v = wert(t, hatHausnr);
      }
      if (!v) return;
      setze(el, v); markiere(el); zaehle(t);
    });
  });

  var box = document.createElement("div");
  box.setAttribute("style", "position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;" +
    "background:#1d1d1f;color:#fff;font:15px/1.4 -apple-system,sans-serif;padding:12px 14px;" +
    "border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.3)");
  box.textContent = "Gewinnspiel-Scout: " + gefuellt + " Feld(er) ausgefüllt (gelb markiert)" +
    (gefuellt ? " – eingetragen: " + Object.keys(arten).join(", ") + "." : ".") +
    (versteckt ? " " + versteckt + " unsichtbare(s) Feld(er) bewusst NICHT gefüllt." : "") +
    (telefon ? " Telefon bewusst leer gelassen." : "") +
    " Bitte prüfen, Häkchen selbst setzen und selbst abschicken. (Tippen zum Schließen)";
  box.onclick = function () { box.remove(); };
  document.body.appendChild(box);
  setTimeout(function () { if (box.parentNode) box.remove(); }, 12000);
  return gefuellt;
};
