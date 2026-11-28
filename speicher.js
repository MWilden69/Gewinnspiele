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
  var LOKAL = { erledigt: "scout-erledigt", nicht: "scout-nicht-interessant", tresor: "scout-profil-v2" };
  var hoerer = [], statusHoerer = [], ref = null, kette = Promise.resolve(), status = "lokal";

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === "") localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function objekt(s) { try { var v = JSON.parse(s); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  function nurStrings(o) { var r = {}; Object.keys(o || {}).forEach(function (k) { if (typeof o[k] === "string") r[k] = o[k]; }); return r; }

  var state = { erledigt: objekt(lsGet(LOKAL.erledigt)), nicht: objekt(lsGet(LOKAL.nicht)), tresor: lsGet(LOKAL.tresor) || null };

  function lokalSichern() {
    lsSet(LOKAL.erledigt, JSON.stringify(state.erledigt));
    lsSet(LOKAL.nicht, JSON.stringify(state.nicht));
    lsSet(LOKAL.tresor, state.tresor);
  }
  function melden(quelle) { hoerer.forEach(function (f) { try { f(quelle); } catch (e) {} }); }
  function setzeStatus(s) { status = s; statusHoerer.forEach(function (f) { try { f(s); } catch (e) {} }); }
  function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function fernSchreiben() {
    if (!ref) return;
    var body = { erledigt: state.erledigt, nicht: state.nicht, tresor: state.tresor || "", geaendert: new Date().toISOString() };
    body = JSON.parse(JSON.stringify(body));
    kette = kette.then(function () { return ref.set(body); })
      .then(function () { setzeStatus("sync"); }, function (e) { diagnose = (e && (e.code || e.message)) || ""; setzeStatus("fehler"); });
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
            var fern = { erledigt: nurStrings(d.erledigt), nicht: nurStrings(d.nicht), tresor: typeof d.tresor === "string" && d.tresor ? d.tresor : null };
            var neu = fern;
            if (erste && !meta.fromCache) {
              // Beim ersten Kontakt lokale und gespeicherte Häkchen vereinen; der gespeicherte Tresor gewinnt.
              neu = { erledigt: Object.assign({}, state.erledigt, fern.erledigt), nicht: Object.assign({}, state.nicht, fern.nicht), tresor: fern.tresor || state.tresor };
            }
            var geaendert = !gleich(neu, state);
            state = neu; lokalSichern();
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
    setzeTresor: function (blob) { state.tresor = blob || null; lokalSichern(); fernSchreiben(); },
    beiAenderung: function (f) { hoerer.push(f); },
    beiStatus: function (f) { statusHoerer.push(f); f(status); },
    synchron: function () { return !!ref; },
    diagnose: function () { return diagnose; }
  };
  verbinden();
  return api;
})();
