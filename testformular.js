/* Testformular – schickt nie etwas ab */
function fuelle(name, von, bis, pad) {
    var s = document.querySelector('[name="' + name + '"]');
    for (var i = von; von < bis ? i <= bis : i >= bis; i += von < bis ? 1 : -1) {
      var v = pad ? String(i).padStart(2, "0") : String(i);
      s.add(new Option(v, v));
    }
  }
  fuelle("birth_day", 1, 31, true); fuelle("birth_month", 1, 12, true); fuelle("birth_year", new Date().getFullYear() - 18, 1930, false);
  document.getElementById("f").onsubmit = function (e) {
    e.preventDefault();
    document.getElementById("ergebnis").textContent = "Nur ein Test – nichts wurde abgeschickt.";
  };
