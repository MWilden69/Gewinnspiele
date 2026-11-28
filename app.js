/* Gewinnspiel-Scout – Seitenlogik (ausgelagert für eine strenge Content Security Policy) */
(function () {
  var KEY = "scout-profil";
  var form = document.getElementById("profil"), status = document.getElementById("hilfeStatus");
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  function lesen() { var d = {}; Array.prototype.forEach.call(form.elements, function (e) { if (e.name) d[e.name] = e.value.trim(); }); return d; }
  function meldung(t) { status.textContent = t; setTimeout(function () { if (status.textContent === t) status.textContent = ""; }, 4000); }
  try {
    var gespeichert = JSON.parse(localStorage.getItem(KEY) || "null");
    if (gespeichert) Array.prototype.forEach.call(form.elements, function (e) { if (e.name && gespeichert[e.name] != null) e.value = gespeichert[e.name]; });
  } catch (e) {}
  document.getElementById("hilfeSpeichern").onclick = function () {
    try { localStorage.setItem(KEY, JSON.stringify(lesen())); meldung("Gespeichert (nur in diesem Browser)."); }
    catch (e) { meldung("Speichern nicht möglich (privates Surfen?). Code kopieren geht trotzdem."); }
  };
  document.getElementById("hilfeLoeschen").onclick = function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    form.reset(); meldung("Daten gelöscht. Lesezeichen bitte auch löschen.");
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
      try { document.execCommand("copy"); ok(); } catch (e) { prompt("Code kopieren:", bm); }
      document.body.removeChild(ta);
    }
  };
})();

(function () {
  var KEY_DONE = "scout-erledigt", KEY_HIDE = "scout-ausblenden", KEY_CAT = "scout-kategorie";
  var KATEGORIEN = ["Alle", "Reisen", "Technik", "Mobilfunk", "Fahrrad", "Tennis", "Sport"];
  var daten = [], aktiv = "Alle";

  function lade(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function speichere(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var erledigt = lade(KEY_DONE, {});
  aktiv = lade(KEY_CAT, "Alle");
  var hide = document.getElementById("hideDone");
  hide.checked = !!lade(KEY_HIDE, false);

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

  function filterZeichnen() {
    var box = document.getElementById("filter");
    box.innerHTML = "";
    KATEGORIEN.forEach(function (k) {
      var anzahl = k === "Alle" ? daten.length : daten.filter(function (x) { return x.kategorie === k; }).length;
      var b = el("button", "chip", k + " (" + anzahl + ")");
      b.type = "button";
      b.setAttribute("aria-pressed", k === aktiv ? "true" : "false");
      b.onclick = function () { aktiv = k; speichere(KEY_CAT, k); filterZeichnen(); listeZeichnen(); };
      box.appendChild(b);
    });
  }

  function karte(x) {
    var istFertig = !!erledigt[x.url];
    var c = el("article", "card" + (istFertig ? " done" : ""));

    var top = el("div", "top");
    top.appendChild(el("h2", "", x.titel));
    var d = zuDatum(x.frist), t = d ? tageBis(d) : null;
    var fr = el("span", "frist" + (t !== null && t <= 3 ? " soon" : ""),
      t === 0 ? "heute!" : t === 1 ? "morgen" : "bis " + x.frist);
    top.appendChild(fr);
    c.appendChild(top);

    var tags = el("div", "tags");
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
      if (cb.checked) erledigt[x.url] = new Date().toISOString().slice(0, 10); else delete erledigt[x.url];
      speichere(KEY_DONE, erledigt);
      listeZeichnen();
    };
    lab.appendChild(cb);
    lab.appendChild(document.createTextNode("erledigt"));
    act.appendChild(lab);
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
      try { document.execCommand("copy"); ok(); } catch (e) { prompt("Zum Kopieren:", text); }
      document.body.removeChild(ta);
    }
  }

  function listeZeichnen() {
    var box = document.getElementById("liste");
    box.innerHTML = "";
    var heute = new Date(); heute.setHours(0, 0, 0, 0);
    var sicht = daten.filter(function (x) {
      if (aktiv !== "Alle" && x.kategorie !== aktiv) return false;
      if (hide.checked && erledigt[x.url]) return false;
      var d = zuDatum(x.frist);
      return !d || d >= heute;
    });
    if (!sicht.length) { box.appendChild(el("p", "empty", "Keine Einträge für diese Auswahl.")); return; }
    sicht.forEach(function (x) { box.appendChild(karte(x)); });
  }

  hide.onchange = function () { speichere(KEY_HIDE, hide.checked); listeZeichnen(); };

  fetch("eintraege.json", { cache: "no-store" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (json) {
      daten = json.slice().sort(function (a, b) {
        var da = zuDatum(a.frist), db = zuDatum(b.frist);
        return (da ? da.getTime() : Infinity) - (db ? db.getTime() : Infinity);
      });
      var letzte = daten.map(function (x) { return zuDatum(x.gefunden_am); }).filter(Boolean)
        .sort(function (a, b) { return b - a; })[0];
      document.getElementById("stand").textContent = daten.length + " Einträge" +
        (letzte ? " · letzter Durchlauf " + letzte.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
      if (KATEGORIEN.indexOf(aktiv) < 0) aktiv = "Alle";
      filterZeichnen();
      listeZeichnen();
    })
    .catch(function () {
      document.getElementById("stand").textContent = "";
      document.getElementById("liste").innerHTML =
        '<p class="error">eintraege.json konnte nicht geladen werden. Die Seite muss über einen Webserver laufen (z. B. GitHub Pages), nicht als lokale Datei.</p>';
    });
})();
