/* Parroquia San Sebastián Mártir — JS ligero: animaciones, carruseles, pestañas, ubicación y noticias */
(function () {
  "use strict";
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); });
  }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Aparición al hacer scroll ---------- */
  function reveal(root) {
    var sel = [
      ".prose > *:not(.page-hero)", ".section-title", ".card", ".sched .box", ".faq a",
      ".cta", ".hero-card", ".news .noticia", ".post-card", ".site-footer .footer-grid > div",
      ".pr-intro", ".pr-h", ".pr-tres > div", "#pr-cal-info li", ".pr-fotos figure", ".pr-aviso"
    ].join(",");
    var els = (root || document).querySelectorAll(sel);
    if (reduce || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el) {
      if (el.classList.contains("rv")) return;
      // lo que ya se ve al cargar no se anima (aparece al instante)
      if (!root && el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
      // retraso escalonado entre hermanos de la misma rejilla
      var sibs = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(sel); }) : [];
      var i = sibs.indexOf(el);
      if (i > 0 && sibs.length > 1 && !el.parentElement.classList.contains("prose")) el.style.transitionDelay = Math.min(i, 6) * 70 + "ms";
      // variantes: tarjetas entran alternando lados (en móvil, con zoom), cuadros con zoom
      if (el.matches(".card, .post-card, .news .noticia, .pr-tres > div, .pr-fotos figure")) {
        el.classList.add(window.innerWidth < 700 ? "rv-z" : (i % 3 === 0 ? "rv-l" : i % 3 === 2 ? "rv-r" : "rv-z"));
      } else if (el.matches(".cta, .sched .box, .hero-card")) el.classList.add("rv-z");
      else if (el.matches("#pr-cal-info li")) el.classList.add("rv-l");
      el.classList.add("rv");
      io.observe(el);
    });
  }
  /* Iconos de accesos rápidos: aparecen uno tras otro */
  var quick = document.querySelectorAll(".quick a");
  quick.forEach(function (a, i) { a.style.animationDelay = (reduce ? 0 : 120 + i * 60) + "ms"; a.classList.add("pop"); });
  reveal();

  /* ---------- Movimiento con el scroll: barra de progreso, cabecera, parallax y zoom ---------- */
  (function () {
    var header = document.querySelector(".site-header");
    var bar = document.createElement("div");
    bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var heroes = Array.prototype.slice.call(document.querySelectorAll(".hero, .page-banner, .pr-hero"));
    var zooms = [], vis = new Set();
    if (!reduce && "IntersectionObserver" in window) {
      zooms = Array.prototype.slice.call(document.querySelectorAll(".card img, .pr-fotos img"));
      var zio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) vis.add(e.target); else vis.delete(e.target); });
        pedir();
      });
      zooms.forEach(function (im) { zio.observe(im); });
    }
    var pend = false;
    function pedir() { if (!pend) { pend = true; requestAnimationFrame(pinta); } }
    function pinta() {
      pend = false;
      var y = window.scrollY || window.pageYOffset, vh = window.innerHeight;
      var max = document.documentElement.scrollHeight - vh;
      bar.style.setProperty("--sp", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
      if (header) header.classList.toggle("scrolled", y > 24);
      if (reduce) return;
      heroes.forEach(function (h) {
        var r = h.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = Math.max(0, -r.top);              // cuánto se ha subido el bloque
        var img = h.querySelector("img"), txt = h.querySelector(".wrap");
        if (img) img.style.setProperty("--py", (p * 0.35).toFixed(1) + "px");
        if (txt && !h.classList.contains("hero")) {
          txt.style.setProperty("--ty", (p * -0.12).toFixed(1) + "px");
          txt.style.setProperty("--to", Math.max(0, 1 - p / (r.height * 0.9)).toFixed(3));
        }
      });
      vis.forEach(function (im) {
        var r = im.getBoundingClientRect();
        var c = (r.top + r.height / 2) / vh;      // 1 = abajo, 0 = arriba
        var k = Math.max(0, Math.min(1, c));
        im.style.setProperty("--zs", (1 + 0.1 * k).toFixed(3));
      });
    }
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    pinta();
  })();

  /* ---------- Carruseles (móvil): puntos indicadores ---------- */
  function dots(track) {
    if (track.nextElementSibling && track.nextElementSibling.classList.contains("dots")) track.nextElementSibling.remove();
    var items = Array.prototype.filter.call(track.children, function (c) { return c.offsetParent !== null && c.id !== "noticias-estado"; });
    if (items.length < 2) return;
    var nav = document.createElement("div");
    nav.className = "dots";
    nav.setAttribute("aria-hidden", "true");
    items.forEach(function (it, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.tabIndex = -1;
      b.addEventListener("click", function () { track.scrollTo({ left: it.offsetLeft - track.offsetLeft - 20, behavior: reduce ? "auto" : "smooth" }); });
      nav.appendChild(b);
    });
    track.after(nav);
    function upd() {
      var c = track.scrollLeft + track.clientWidth / 2, best = 0, bd = 1e9;
      items.forEach(function (it, i) {
        var m = it.offsetLeft - track.offsetLeft + it.offsetWidth / 2, d = Math.abs(m - c);
        if (d < bd) { bd = d; best = i; }
      });
      Array.prototype.forEach.call(nav.children, function (d, i) { d.classList.toggle("on", i === best); });
    }
    track.addEventListener("scroll", upd, { passive: true });
    upd();
  }
  window.__dots = dots;
  document.querySelectorAll(".carousel").forEach(dots);

  /* ---------- Pestañas ---------- */
  var tabs = document.querySelectorAll('[role="tab"]');
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on);
        var p = document.getElementById(t.getAttribute("aria-controls"));
        p.hidden = !on;
        if (on) { reveal(p); p.querySelectorAll(".carousel").forEach(dots); }
      });
      if (history.replaceState) history.replaceState(null, "", "#" + tab.id.replace("tab-", ""));
    });
  });
  var h = location.hash.replace("#", "");
  var initial = h && document.getElementById("tab-" + h);
  if (initial) initial.click();

  /* ---------- Selector de ubicación ---------- */
  document.querySelectorAll("[data-dialog]").forEach(function (btn) {
    var dlg = document.getElementById(btn.getAttribute("data-dialog"));
    if (!dlg || !dlg.showModal) return;
    btn.addEventListener("click", function (e) { e.preventDefault(); dlg.showModal(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.querySelectorAll("[data-close]").forEach(function (c) { c.addEventListener("click", function () { dlg.close(); }); });
  });

  /* ---------- Formularios que guardan en Google Sheets ---------- */
  document.querySelectorAll("form[data-sheet]").forEach(function (f) {
    var url = f.getAttribute("data-sheet");
    if (!url) return; // sin hoja configurada: se envía por correo (FormSubmit)
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (f.querySelector('[name="_honey"]').value) return;
      var btn = f.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = "Enviando…";
      var data = new URLSearchParams();
      new FormData(f).forEach(function (v, k) { if (k.charAt(0) !== "_") data.append(k, v); });
      fetch(url, { method: "POST", mode: "no-cors", body: data })
        .then(function () {
          f.querySelectorAll("input,select,textarea,label,button,h3,.form-note").forEach(function (el) { el.hidden = true; el.style.display = "none"; });
          var ok = f.querySelector(".form-ok"); ok.hidden = false; ok.style.display = "";
        })
        .catch(function () { btn.disabled = false; btn.textContent = "Enviar inscripción"; alert("No se pudo enviar. Inténtalo de nuevo o llámanos al 916 51 02 58."); });
    });
  });

  /* ---------- Horario de invierno / verano (julio y agosto) ---------- */
  var mes = new Date().getMonth() + 1;
  var verano = mes === 7 || mes === 8;
  document.querySelectorAll("[data-season]").forEach(function (el) {
    el.hidden = (el.getAttribute("data-season") === "verano") !== verano;
  });
  var nota = document.getElementById("season-note");
  if (nota) nota.textContent = verano
    ? "Mostrando horario de verano (julio y agosto)."
    : "Mostrando horario de invierno. En julio y agosto se aplica el horario de verano.";

  /* ---------- Noticias desde Google Sheets ---------- */
  var cont = document.getElementById("noticias-contenedor");
  if (!cont) return;
  var SHEET_ID = cont.getAttribute("data-sheet");
  var RANGO = cont.getAttribute("data-range") || "A2:G5";
  var DESTINO = cont.getAttribute("data-link") || "/noticias";
  var MAX = parseInt(cont.getAttribute("data-max") || "4", 10);
  var FULL = cont.hasAttribute("data-full");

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
  function val(c, i) { return c[i] && c[i].v != null ? String(c[i].v) : ""; }

  window.gsheetCallback = function (resp) {
    try {
      var filas = ((resp && resp.table && resp.table.rows) || []).filter(function (f) {
        var c = f.c || []; return val(c, 1) || val(c, 2) || val(c, 6);
      });
      filas = filas.slice(-MAX).reverse();
      cont.innerHTML = "";
      filas.forEach(function (fila) {
        var c = fila.c || [];
        var titulo = val(c, 1), desc = val(c, 2), cuerpo = val(c, 3), btnTxt = val(c, 4), btnUrl = val(c, 5);
        var img = imagenDrive(val(c, 6));
        var link = FULL ? (btnUrl || "") : DESTINO;
        var el = document.createElement("article");
        el.className = "noticia";
        var media = img ? '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async">' : "";
        el.innerHTML =
          (link ? '<a class="noticia-img" href="' + esc(link) + '" aria-label="' + esc(titulo) + '">' + media + "</a>" : '<div class="noticia-img">' + media + "</div>") +
          '<div class="noticia-texto"><h3>' + esc(titulo) + "</h3>" +
          (desc ? "<p>" + esc(desc) + "</p>" : "") +
          (FULL && cuerpo ? "<details><summary>Leer más</summary><p>" + esc(cuerpo).replace(/\n/g, "<br>") + "</p></details>" : "") +
          (FULL && btnTxt && btnUrl ? '<a class="btn small" href="' + esc(btnUrl) + '">' + esc(btnTxt) + "</a>" : "") +
          "</div>";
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
      reveal(cont.parentElement);
      if (cont.classList.contains("carousel")) dots(cont);
    } catch (e) { estado("No se pudieron mostrar las noticias."); }
  };
  var s = document.createElement("script");
  s.src = "https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:json;responseHandler:gsheetCallback&range=" + RANGO;
  s.async = true;
  s.onerror = function () { estado("No se pudieron cargar las noticias."); };
  document.body.appendChild(s);
})();
