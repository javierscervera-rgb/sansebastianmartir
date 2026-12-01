/* Parroquia San Sebastián Mártir — JS mínimo (portada: pestañas, horarios y noticias) */
(function () {
  "use strict";

  /* Pestañas accesibles */
  var tabs = document.querySelectorAll('[role="tab"]');
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on);
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (history.replaceState) history.replaceState(null, "", "#" + tab.id.replace("tab-", ""));
    });
  });
  var h = location.hash.replace("#", "");
  var initial = h && document.getElementById("tab-" + h);
  if (initial) initial.click();

  /* Horario de invierno / verano (julio y agosto) */
  var mes = new Date().getMonth() + 1;
  var verano = mes === 7 || mes === 8;
  document.querySelectorAll("[data-season]").forEach(function (el) {
    el.hidden = (el.getAttribute("data-season") === "verano") !== verano;
  });
  var nota = document.getElementById("season-note");
  if (nota) nota.textContent = verano
    ? "Mostrando horario de verano (julio y agosto)."
    : "Mostrando horario de invierno. En julio y agosto se aplica el horario de verano.";

  /* Noticias desde Google Sheets (misma hoja que la web anterior) */
  var cont = document.getElementById("noticias-contenedor");
  if (!cont) return;
  var SHEET_ID = cont.getAttribute("data-sheet");
  var RANGO = cont.getAttribute("data-range") || "A2:G5";
  var DESTINO = cont.getAttribute("data-link") || "/noticias";

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function imagenDrive(v) {
    if (!v) return "";
    v = String(v).trim();
    var m = v.match(/[-\w]{25,}/);
    if (v.indexOf("drive.google.com") > -1 && m) return "https://lh3.googleusercontent.com/d/" + m[0] + "=w1000";
    return v;
  }
  function estado(msg) { cont.innerHTML = '<div id="noticias-estado">' + msg + "</div>"; }

  window.gsheetCallback = function (resp) {
    try {
      var filas = (resp && resp.table && resp.table.rows) || [];
      cont.innerHTML = "";
      filas.slice().reverse().forEach(function (fila) {
        var c = fila.c || [];
        var titulo = c[1] && c[1].v ? c[1].v : "";
        var desc = c[2] && c[2].v ? c[2].v : "";
        var img = imagenDrive(c[6] && c[6].v ? c[6].v : "");
        if (!titulo && !desc && !img) return;
        var el = document.createElement("article");
        el.className = "noticia";
        el.innerHTML =
          '<a class="noticia-img" href="' + DESTINO + '" aria-label="' + esc(titulo) + '">' +
          (img ? '<img src="' + esc(img) + '" alt="' + esc(titulo) + '" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block">' : "") +
          '</a><div class="noticia-texto"><p>' + esc(titulo) + "</p><p>" + esc(desc) + "</p></div>";
        var im = el.querySelector("img");
        if (im) {
          var intentos = 0;
          im.onerror = function () {
            if (++intentos <= 1) setTimeout(function () { im.src = img + "&retry=" + Date.now(); }, 1500);
            else { im.onerror = null; im.remove(); }
          };
        }
        cont.appendChild(el);
      });
      if (!cont.children.length) estado("No hay noticias en este momento.");
    } catch (e) { estado("No se pudieron mostrar las noticias."); }
  };
  var s = document.createElement("script");
  s.src = "https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:json;responseHandler:gsheetCallback&range=" + RANGO;
  s.async = true;
  s.onerror = function () { estado("No se pudieron cargar las noticias."); };
  document.body.appendChild(s);
})();
