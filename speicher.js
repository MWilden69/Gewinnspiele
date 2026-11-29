/*
 * Gewinnspiel-Scout – Speicher mit optionalem Geräte-Sync.
 *
 * Lokal (GitHub Pages und überall): localStorage, nur auf diesem Gerät.
 * Als Claude-Artifact zusätzlich: der private Bereich data/users/<id>/scout der db-Capability.
 * Diesen Bereich kann laut Plattform niemand außer dem Nutzer selbst lesen.
 *
 * Gespeichert werden:
 *  - erledigt / nicht: Listen von Gewinnspiel-Links mit Datum (keine persönlichen Daten)
 *  - tresor: der bereits PIN-verschlüsselte Tresor (Profil + Teilnahme-Log) – nie Klartext
 */
window.ScoutSpeicher = (function () {
  "use strict";
  var LOKAL = { erledigt: "scout-erledigt", nicht: "scout-nicht-interessant", tresor: "scout-profil-v2", tresorZeit: "scout-tresor-zeit" };
  var hoerer = [], statusHoerer = [], ref = null, kette = Promise.resolve(), status = "lokal";
  // Zeitpunkt der letzten Änderung auf DIESEM Gerät. Ältere Serverstände dürfen sie nie überschreiben.
  var letzteLokal = "", offeneSchreib = 0;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === "") localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function objekt(s) { try { var v = JSON.parse(s); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  function nurStrings(o) { var r = {}; Object.keys(o || {}).forEach(function (k) { if (typeof o[k] === "string") r[k] = o[k]; }); return r; }

  var state = { erledigt: objekt(lsGet(LOKAL.erledigt)), nicht: objekt(lsGet(LOKAL.nicht)), tresor: lsGet(LOKAL.tresor) || null, tresorZeit: lsGet(LOKAL.tresorZeit) || "" };

  function lokalSichern() {
    lsSet(LOKAL.erledigt, JSON.stringify(state.erledigt));
    lsSet(LOKAL.nicht, JSON.stringify(state.nicht));
    lsSet(LOKAL.tresor, state.tresor);
    lsSet(LOKAL.tresorZeit, state.tresorZeit);
  }
  function melden(quelle) { hoerer.forEach(function (f) { try { f(quelle); } catch (e) {} }); }
  function setzeStatus(s) { status = s; statusHoerer.forEach(function (f) { try { f(s); } catch (e) {} }); }
  function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function fernSchreiben() {
    if (!ref) return;
    letzteLokal = new Date().toISOString();
    var body = { erledigt: state.erledigt, nicht: state.nicht, tresor: state.tresor || "", tresorZeit: state.tresorZeit || "", geaendert: letzteLokal };
    body = JSON.parse(JSON.stringify(body));
    offeneSchreib++;
    kette = kette.then(function () { return ref.set(body); })
      .then(function () { offeneSchreib--; setzeStatus("sync"); }, function (e) { offeneSchreib--; diagnose = (e && (e.code || e.message)) || ""; setzeStatus("fehler"); });
  }

  function verbinden() {
    if (!window.claude || typeof window.claude.use !== "function") { setzeStatus("kein-claude"); return; }
    setzeStatus("verbinde");
    Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db) { setzeStatus("kein-db"); return; }
      if (!user) { setzeStatus("kein-user"); return; }
      return user.id().then(function (uid) {
        if (!uid) { setzeStatus("keine-id"); return; }
        ref = db.doc("data/users/" + uid + "/scout");
        setzeStatus("verbinde");
        var erste = true;
        var timer = setTimeout(function () { if (status === "verbinde") setzeStatus("offline"); }, 10000);
        ref.onSnapshot(function (snap) {
          var meta = snap.metadata || {};
          if (meta.hasPendingWrites) return;
          if (!meta.fromCache) clearTimeout(timer);
          if (snap.exists) {
            var d = snap.data() || {};
            // Veraltete Stände ignorieren: solange eigene Schreibvorgänge laufen oder der Serverstand älter ist als die letzte Änderung hier.
            if (!erste && (offeneSchreib > 0 || (letzteLokal && String(d.geaendert || "") < letzteLokal))) return;
            if (erste && meta.fromCache) return;
            var fern = { erledigt: nurStrings(d.erledigt), nicht: nurStrings(d.nicht), tresor: typeof d.tresor === "string" && d.tresor ? d.tresor : null, tresorZeit: typeof d.tresorZeit === "string" ? d.tresorZeit : "" };
            var neu = fern;
            if (erste && !meta.fromCache) {
              // Beim ersten Kontakt lokale und gespeicherte Häkchen vereinen; der gespeicherte Tresor gewinnt.
              var fernNeuer = !!fern.tresor && (!state.tresor || (fern.tresorZeit || "") >= (state.tresorZeit || ""));
              neu = { erledigt: Object.assign({}, state.erledigt, fern.erledigt), nicht: Object.assign({}, state.nicht, fern.nicht),
                      tresor: fernNeuer ? fern.tresor : state.tresor, tresorZeit: fernNeuer ? fern.tresorZeit : state.tresorZeit };
            }
            var geaendert = !gleich(neu, state);
            if (geaendert) { state = neu; lokalSichern(); } // unveränderten Stand nicht ersetzen – die Seite hält Verweise darauf
            if (erste && !meta.fromCache && !gleich(neu, fern)) fernSchreiben(); else setzeStatus("sync");
            if (geaendert) melden("fern");
          } else if (erste && !meta.fromCache) {
            if (Object.keys(state.erledigt).length || Object.keys(state.nicht).length || state.tresor) fernSchreiben();
            else setzeStatus("sync");
          }
          if (!meta.fromCache) erste = false;
        }, function (e) { clearTimeout(timer); diagnose = (e && (e.code || e.message)) || ""; setzeStatus("fehler"); });
      });
    }).catch(function (e) { setzeStatus("fehler"); diagnose = (e && (e.code || e.message)) || "unbekannt"; });
  }
  var diagnose = "";

  var api = {
    get: function (k) { return state[k]; },
    setzeMarke: function (liste, url, wert) {
      if (wert) state[liste][url] = wert; else delete state[liste][url];
      lokalSichern(); fernSchreiben();
    },
    setzeTresor: function (blob) { state.tresor = blob || null; state.tresorZeit = blob ? new Date().toISOString() : ""; lokalSichern(); fernSchreiben(); },
    // Für den Sync-Code: alles als ein Paket (Tresor ist bereits verschlüsselt).
    paket: function () { return JSON.parse(JSON.stringify(state)); },
    // Ein Paket von einem anderen Gerät übernehmen: Häkchen vereinen, beim Tresor gewinnt der neuere.
    importiere: function (p) {
      var vorher = JSON.stringify(state);
      var erl = Object.assign({}, state.erledigt, nurStrings(p.erledigt));
      var nicht = Object.assign({}, state.nicht, nurStrings(p.nicht));
      var tr = state.tresor, tz = state.tresorZeit, tresorNeu = false;
      if (typeof p.tresor === "string" && p.tresor && p.tresor !== state.tresor &&
          (!state.tresor || (p.tresorZeit || "") > (state.tresorZeit || ""))) { tr = p.tresor; tz = p.tresorZeit || new Date().toISOString(); tresorNeu = true; }
      var neu = { erledigt: erl, nicht: nicht, tresor: tr, tresorZeit: tz };
      if (JSON.stringify(neu) !== vorher) { state = neu; lokalSichern(); fernSchreiben(); melden("import"); }
      return { erledigt: Object.keys(erl).length, nicht: Object.keys(nicht).length, tresorNeu: tresorNeu,
               tresorBehalten: !tresorNeu && !!p.tresor && p.tresor !== state.tresor };
    },
    beiAenderung: function (f) { hoerer.push(f); },
    beiStatus: function (f) { statusHoerer.push(f); f(status); },
    synchron: function () { return !!ref; },
    diagnose: function () { return diagnose; }
  };
  verbinden();
  return api;
})();
