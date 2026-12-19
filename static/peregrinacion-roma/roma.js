/* Peregrinación a Roma 2027 · preinscripción */
(function () {
  "use strict";
  var raiz = document.getElementById("pr");
  if (!raiz) return;
  var ENDPOINT = raiz.dataset.endpoint || "";
  var RESPALDO = raiz.dataset.respaldo || "";
  var $ = function (id) { return document.getElementById(id); };

  var PRECIO = 780;
  /* Calendario (si cambia, cámbialo también en apps-script/peregrinacion-roma.gs) */
  var FECHAS = [
    { f: "2026-12-06", t: "Apertura de la preinscripción", d: "Sin compromiso económico.", cls: "hecho" },
    { f: "2027-02-26", t: "Reserva: primer pago", hasta: true, imp: 200, d: "La plaza queda reservada con este pago." },
    { f: "2027-04-05", t: "Pago del importe restante", hasta: true, imp: 580, d: "Hasta completar los 780 € por persona." },
    { f: "2027-05-14", t: "Seguro de cancelación (opcional)", hasta: true, imp: 35, cls: "opc",
      d: "Cubre las causas justificadas recogidas en la póliza." },
    { f: "2027-06-14", fin: "2027-06-16", t: "¡Salimos hacia Roma!", d: "Del 14 al 16 de junio de 2027." }
  ];
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
                 "septiembre", "octubre", "noviembre", "diciembre"];
  var ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>';

  function eur(n) { return n.toLocaleString("es-ES") + " €"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function partes(f) { var p = f.split("-"); return { y: +p[0], m: +p[1] - 1, d: +p[2] }; }

  function pintaCalendario(ol, n) {
    var hoy = new Date().toISOString().slice(0, 10);
    ol.innerHTML = FECHAS.map(function (x, i) {
      var p = partes(x.f);
      var cls = x.cls === "hecho" ? (hoy >= x.f ? "hecho" : "") : (x.cls || "");
      var imp = "";
      if (x.imp) {
        imp = ' <span class="imp">' + eur(x.imp) + (n > 1 ? " × " + n + " = " + eur(x.imp * n) : " por persona") + "</span>";
      }
      var cuando = x.fin ? "" : (x.hasta ? "Hasta el " : "Desde el ") + p.d + " de " + MESES_L[p.m] + ". ";
      return '<li class="' + cls + '"><div class="pr-d"><b>' + p.d + "</b><small>" + MESES[p.m] + "</small></div>" +
        '<div class="pr-t"><h3>' + esc(x.t) + imp + "</h3><p>" + cuando + esc(x.d) + "</p></div>" +
        (i === 0 ? "<span style=\"width:44px\"></span>" :
          '<button type="button" class="pr-add" data-i="' + i + '" data-n="' + n + '">' + ICO +
          "<span>Añadir «" + esc(x.t) + "» al calendario</span></button>") + "</li>";
    }).join("");
  }

  /* ---------- añadir al calendario (.ics) ---------- */
  function ics(x, n) {
    var ini = x.f.replace(/-/g, "");
    var finD = new Date(Date.UTC.apply(null, (function (p) { return [p.y, p.m, p.d + 1]; })(partes(x.fin || x.f))));
    var fin = finD.toISOString().slice(0, 10).replace(/-/g, "");
    var titulo = x.fin ? "Peregrinación parroquial a Roma" : "Roma 2027 · " + x.t +
      (x.imp ? " (" + eur(x.imp * (n || 1)) + ")" : "");
    var desc = x.d + (x.imp ? " Importe: " + eur(x.imp) + " por persona." : "") +
      "\\nhttps://www.sansebastianmartir.es/peregrinacion-roma";
    var alarma = x.fin ? "" : "BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:" + titulo + "\r\nTRIGGER:-P3D\r\nEND:VALARM\r\n";
    return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Parroquia San Sebastian Martir//Roma 2027//ES\r\n" +
      "BEGIN:VEVENT\r\nUID:roma2027-" + ini + "@sansebastianmartir.es\r\nDTSTAMP:" +
      new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z\r\n" +
      "DTSTART;VALUE=DATE:" + ini + "\r\nDTEND;VALUE=DATE:" + fin + "\r\nSUMMARY:" + titulo +
      "\r\nDESCRIPTION:" + desc + "\r\n" + alarma + "END:VEVENT\r\nEND:VCALENDAR\r\n";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".pr-add");
    if (!b) return;
    var x = FECHAS[+b.dataset.i];
    var blob = new Blob([ics(x, +b.dataset.n || 1)], { type: "text/calendar;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "roma-2027-" + x.f + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });

  pintaCalendario($("pr-cal-info"), 1);

  /* ---------- contador ---------- */
  function pintaContador(n) {
    if (typeof n !== "number" || isNaN(n)) return;
    var c = $("pr-cont");
    if (n <= 0) { $("pr-n").textContent = "✦"; $("pr-nt").textContent = "¡Sé el primero en apuntarte!"; }
    else { animaNumero($("pr-n"), n); $("pr-nt").textContent = n === 1 ? "persona ya apuntada" : "personas ya apuntadas"; }
    c.hidden = false;
  }
  function animaNumero(el, n) {
    var desde = parseInt(el.textContent, 10) || 0, t0 = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = n; return; }
    function paso(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / 900);
      el.textContent = Math.round(desde + (n - desde) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(paso);
    }
    requestAnimationFrame(paso);
  }
  function cargaContador() {
    if (!ENDPOINT) return;
    fetch(ENDPOINT, { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok) pintaContador(j.personas); }).catch(function () {});
  }
  cargaContador();
  setInterval(function () { if (!document.hidden) cargaContador(); }, 60000);

  /* ---------- apertura ---------- */
  var abre = raiz.dataset.abre;
  if (abre && new Date() < new Date(abre + "T00:00:00+01:00") && !/[?&]abrir\b/.test(location.search)) {
    $("pr-cerrado").hidden = false;
    $("pr-form").hidden = true;
  }

  /* ---------- formulario ---------- */
  var form = $("pr-form"), personas = 1;
  function pintaAcomp() {
    $("pr-pers").textContent = personas;
    $("pr-menos").disabled = personas <= 1;
    var box = $("pr-acomp"), act = box.querySelectorAll("input").length;
    for (var i = act; i < personas - 1; i++) {
      var inp = document.createElement("input");
      inp.maxLength = 120; inp.placeholder = "Acompañante " + (i + 1);
      inp.setAttribute("aria-label", "Nombre y apellidos del acompañante " + (i + 1));
      inp.autocomplete = "off";
      box.appendChild(inp);
    }
    while (box.querySelectorAll("input").length > personas - 1) box.lastElementChild.remove();
    $("pr-acomp-box").hidden = personas < 2;
  }
  $("pr-mas").addEventListener("click", function () { if (personas < 20) { personas++; pintaAcomp(); } });
  $("pr-menos").addEventListener("click", function () { if (personas > 1) { personas--; pintaAcomp(); } });
  pintaAcomp();

  function error(msg) { var e = $("pr-err"); e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: "center", behavior: "smooth" }); }
  function radio(n) { var r = form.querySelector('input[name="' + n + '"]:checked'); return r ? r.value : ""; }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    error("");
    var d = {
      accion: "inscribir",
      nombre: $("pr-nombre").value.trim(), apellidos: $("pr-apellidos").value.trim(),
      telefono: $("pr-tel").value.trim(), email: $("pr-email").value.trim(),
      personas: personas,
      acompanantes: Array.prototype.map.call($("pr-acomp").querySelectorAll("input"), function (i) { return i.value.trim(); }),
      habitacion: radio("habitacion"), seguro: radio("seguro"),
      movilidad: $("pr-mov").value.trim(), comentarios: $("pr-com").value.trim(),
      web: form.elements.web.value
    };
    if (!d.nombre || !d.apellidos) return error("Escribe tu nombre y apellidos.");
    if (d.telefono.replace(/\D/g, "").length < 9) return error("Revisa el teléfono.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return error("Revisa el correo electrónico.");
    if (!$("pr-ok").checked) return error("Marca la casilla para aceptar el uso de tus datos.");

    var btn = $("pr-enviar");
    btn.disabled = true; btn.textContent = "Enviando…";
    envia(d).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || "No se pudo enviar");
      exito(d, j);
    }).catch(function (e) {
      error("No hemos podido enviar la preinscripción (" + e.message + "). Inténtalo de nuevo o escríbenos a secretaria@sansebastianmartir.es.");
    }).then(function () { btn.disabled = false; btn.textContent = "Enviar preinscripción"; });
  });

  function envia(d) {
    if (ENDPOINT) {
      return fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(d) })
        .then(function (r) { return r.json(); });
    }
    if (!RESPALDO) return Promise.reject(new Error("formulario no configurado"));
    if (d.web) return Promise.resolve({ ok: true });
    var cuerpo = {
      _subject: "Preinscripción Roma 2027: " + d.nombre + " " + d.apellidos + " (" + d.personas + ")",
      _template: "table", _replyto: d.email,
      Nombre: d.nombre, Apellidos: d.apellidos, Teléfono: d.telefono, Correo: d.email,
      Personas: d.personas, Acompañantes: d.acompanantes.filter(String).join("; "),
      Habitación: d.habitacion, Seguro: d.seguro, Movilidad: d.movilidad, Comentarios: d.comentarios
    };
    return fetch(RESPALDO, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json(); })
      .then(function (j) { return { ok: j && (j.success === true || j.success === "true") }; });
  }

  function exito(d, j) {
    $("pr-ok-t").textContent = j.actualizado ? "¡Hemos actualizado tu preinscripción!" :
      (d.personas > 1 ? "¡Ya estáis preinscritos!" : "¡Ya estás preinscrito!");
    var txt = d.personas > 1 ? "Gracias, " + d.nombre + ". Os hemos apuntado a " + d.personas + " personas." :
      "Gracias, " + d.nombre + ". Te hemos apuntado.";
    if (typeof j.personas === "number" && j.personas > 0) {
      txt += " Ya somos " + j.personas + " peregrinos camino de Roma.";
      pintaContador(j.personas);
    }
    $("pr-ok-n").textContent = txt;
    $("pr-ok-mail").textContent = ENDPOINT ? "Te hemos enviado estas fechas a " + d.email + " (mira también en «spam»)." : "";
    pintaCalendario($("pr-cal-ok"), d.personas);
    $("pr-p1").hidden = true;
    var ok = $("pr-p2");
    ok.hidden = false;
    ok.scrollIntoView({ behavior: "smooth", block: "start" });
    ok.focus({ preventScroll: true });
  }

  $("pr-otra").addEventListener("click", function () {
    form.reset(); personas = 1; pintaAcomp();
    $("pr-p2").hidden = true; $("pr-p1").hidden = false;
    $("preinscripcion").scrollIntoView({ behavior: "smooth" });
  });
})();

/* ---------- Resumen del viaje: desplegable animado, pestañas y copiar IBAN ---------- */
(function () {
  "use strict";
  var d = document.getElementById("pr-viaje");
  if (!d) return;
  var sum = d.querySelector("summary"), cont = d.querySelector(".pv-in");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var anim = null;

  function cuenta() {
    var b = d.querySelector("[data-cuenta]"), fin = +b.dataset.cuenta, t0 = null;
    if (reduce) return;
    requestAnimationFrame(function paso(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / 1100);
      b.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(paso);
    });
  }

  sum.addEventListener("click", function (e) {
    e.preventDefault();
    if (anim) anim.cancel();
    var abrir = !d.open;
    if (reduce || !d.animate) { d.open = abrir; if (abrir) cuenta(); return; }
    var h0 = d.offsetHeight;
    if (abrir) {
      d.open = true;
      d.classList.remove("abriendo"); void d.offsetWidth; d.classList.add("abriendo");
      cuenta();
    }
    var h1 = abrir ? sum.offsetHeight + cont.offsetHeight : sum.offsetHeight;
    d.style.overflow = "hidden";
    anim = d.animate({ height: [h0 + "px", h1 + "px"] }, { duration: abrir ? 650 : 420, easing: "cubic-bezier(.2,.7,.2,1)" });
    anim.onfinish = function () {
      anim = null; d.style.overflow = "";
      if (!abrir) { d.open = false; d.classList.remove("abriendo"); }
    };
    anim.oncancel = function () { anim = null; };
    if (abrir) setTimeout(function () {
      var r = d.getBoundingClientRect();
      if (r.top < 70 || r.top > window.innerHeight * 0.5) window.scrollBy({ top: r.top - 80, behavior: "smooth" });
    }, 120);
  });

  /* pestañas de días */
  var tabs = d.querySelectorAll(".pv-tabs [role=tab]");
  function elige(t, foco) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
    if (foco) t.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { elige(t); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (j === null) return;
      e.preventDefault(); elige(tabs[(j + tabs.length) % tabs.length], true);
    });
  });
  /* deslizar entre días en el móvil */
  var x0 = null, panelBox = d.querySelector(".pv-dias");
  panelBox.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  panelBox.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) < 60) return;
    var i = Array.prototype.findIndex.call(tabs, function (t) { return t.getAttribute("aria-selected") === "true"; });
    var j = i + (dx < 0 ? 1 : -1);
    if (j >= 0 && j < tabs.length) elige(tabs[j]);
  }, { passive: true });

  /* copiar IBAN */
  d.querySelectorAll(".pv-copiar").forEach(function (b) {
    b.addEventListener("click", function () {
      var txt = b.dataset.copia, ok = function () {
        b.textContent = "¡Copiado!"; b.classList.add("ok");
        setTimeout(function () { b.textContent = "Copiar IBAN"; b.classList.remove("ok"); }, 2000);
      };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, function () {});
      else { var t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); ok(); }
    });
  });

  if (/^#(viaje|resumen|itinerario)$/.test(location.hash)) { d.open = true; cuenta(); }
})();
