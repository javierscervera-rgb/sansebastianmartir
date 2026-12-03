/* Nuevos vecinos · página pública */
(function () {
  "use strict";
  var NV = window.NV;
  var raiz = document.getElementById("nv");
  if (!raiz) return;
  var ENDPOINT = raiz.getAttribute("data-endpoint");
  var $ = function (id) { return document.getElementById(id); };

  var datos = null, estado = { casas: [], buzoneo: [], ajustes: {} }, mapa = null;
  var casa = "", buz = [], modo = "buz", avisoT = 0;
  var otrasCasas = {}, otrosBuz = {};

  var pDatos = NV.cargarDatos(raiz.getAttribute("data-datos")).then(function (d) {
    datos = d;
    // solo las calles de los bloques de la zona (sin repetir variantes del mismo nombre)
    var calles = {};
    Object.keys(d.manzanas).forEach(function (k) {
      var m = d.manzanas[k];
      if (!m.z || !m.s) return;
      m.k.forEach(function (c) {
        var n = NV.norm(c);
        if (!calles[n] || c.length > calles[n].length) calles[n] = c;
      });
    });
    var lista = Object.keys(calles).sort(function (a, b) { return a.localeCompare(b, "es"); }).map(function (n) { return calles[n]; });
    var esc = function (c) { return c.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); };
    $("nv-calles").innerHTML = lista.map(function (c) { return '<option value="' + esc(c) + '">'; }).join("");
    $("nv-calle").insertAdjacentHTML("beforeend", lista.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join("") +
      '<option value="__otra">Mi calle no está en la lista</option>');
    return d;
  });

  function cargarEstado() {
    if (!ENDPOINT) return Promise.resolve(estado);
    return fetch(ENDPOINT, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) aplicarEstado(j.estado);
      return estado;
    }).catch(function () { return estado; });
  }
  function aplicarEstado(e) {
    estado = e || estado;
    otrasCasas = {}; otrosBuz = {};
    (estado.casas || []).forEach(function (m) { otrasCasas[m] = 1; });
    (estado.buzoneo || []).forEach(function (m) { otrosBuz[m] = 1; });
  }

  /* ---------------- pantalla 1 ---------------- */
  function telOk(t) { return /^(\+34|0034)?[6789]\d{8}$/.test(t.replace(/[\s.\-()]/g, "")); }

  $("nv-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = [], f = e.target;
    ["nombre", "apellidos", "calle", "numero"].forEach(function (n) { if (!f[n].value.trim()) err.push(n); });
    var msg = "";
    if (err.length) msg = "Rellena nombre, apellidos, calle y número.";
    else if (!telOk(f.telefono.value)) msg = "Revisa el teléfono (9 cifras).";
    else if (!$("nv-ok").checked) msg = "Necesitamos que aceptes el uso de los datos para poder avisarte.";
    $("nv-err1").textContent = msg; $("nv-err1").hidden = !msg;
    if (msg) return;
    if (f.calle.value === "__otra") { fuera(); return; }
    // primero localizamos la dirección; el mapa se abre después y nunca cambia de pantalla solo
    var b = $("nv-sig");
    b.disabled = true; b.textContent = "Buscando tu dirección…";
    pDatos.then(function () { return localizar(f.calle.value.trim(), f.numero.value.trim()); }).then(function (g) {
      geo = g;
      b.disabled = false; b.textContent = "Siguiente";
      if (g && g.exacto && NV.distZona(datos, g.pt.x, g.pt.y) > 60) { fuera(); return; }
      irA(2);
      abrirMapa();
    });
  });
  var geo = null;

  function irA(n) {
    [1, 2, 3, 4].forEach(function (i) { $("nv-p" + i).hidden = i !== n; });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  $("nv-calle").addEventListener("change", function () { $("nv-calle-nota").hidden = this.value !== "__otra"; });
  $("nv-atras").onclick = function () { irA(1); };

  /* ---------------- pantalla 2 ---------------- */
  var abierto = false;
  function abrirMapa() {
    if (abierto) { buscarCasa(); return; }
    abierto = true;
    Promise.all([pDatos, cargarEstado()]).then(function () {
      mapa = new NV.Mapa($("nv-mapa"), { datos: datos, onTap: tocar, tip: tip, inicio: NV.zonaCaja(datos) });
      return mapa.cargar(raiz.getAttribute("data-mapa"));
    }).then(function () {
      pintar();
      buscarCasa();
    }).catch(function () {
      $("nv-mapa").textContent = "No se ha podido cargar el mapa. Recarga la página.";
    });
  }

  function info(id) {
    var m = datos.manzanas[id], v = NV.viv(datos, estado.ajustes, id);
    return { n: m.n, v: v, calles: m.k.slice(0, 3).join(" · "), sinDatos: m.r === -1 && !(estado.ajustes[id] && estado.ajustes[id].v != null) };
  }
  function vivTxt(i) { return i.sinDatos ? "viviendas sin calcular" : "≈ " + NV.fmt(i.v) + " buzones"; }

  function tip(id) {
    var i = info(id), s = "";
    if (id === casa) s = "Tu casa";
    else if (buz.indexOf(id) >= 0) s = "Lo vas a buzonear tú";
    else if (otrasCasas[id]) s = "Ya cubierto (vive aquí alguien que ayuda)";
    else if (otrosBuz[id]) s = "Ya lo reparte otra persona";
    else if (!datos.manzanas[id].z) s = "Fuera de la zona de este año";
    else if (!NV.seleccionable(datos, estado.ajustes, id)) s = "Sin viviendas";
    else s = "Libre · pulsa para elegirlo";
    return "<b>Bloque " + i.n + "</b> · " + vivTxt(i) + "<br>" + (i.calles || "") + "<br><i>" + s + "</i>";
  }

  function aviso(t) {
    var a = $("nv-mapa").querySelector(".nv-aviso");
    if (!a) { a = document.createElement("div"); a.className = "nv-aviso"; $("nv-mapa").appendChild(a); }
    a.textContent = t; a.hidden = false;
    clearTimeout(avisoT); avisoT = setTimeout(function () { a.hidden = true; }, 3800);
  }

  function setModo(m) {
    modo = m;
    raiz.querySelectorAll(".nv-modo button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-modo") === m); });
    $("nv-ayuda").textContent = m === "casa"
      ? "Toca en el mapa el bloque donde vives. Se pondrá en verde."
      : "Toca los bloques que puedes buzonear (se ponen en naranja). Vuelve a tocar para quitarlos.";
  }
  raiz.querySelectorAll(".nv-modo button").forEach(function (b) { b.onclick = function () { setModo(b.getAttribute("data-modo")); }; });

  function tocar(id) {
    if (!id) return;
    if (modo === "casa") {
      if (!datos.manzanas[id].z) {
        return aviso("Ese bloque está fuera de Moscatelares. Si vives ahí, pulsa «Vivo fuera de Moscatelares».");
      }
      casa = id;
      buz = buz.filter(function (x) { return x !== id; });
      pintar();
      setModo("buz");
      aviso("¡Hecho! Ahora toca los bloques que puedes buzonear.");
      return;
    }
    var i = buz.indexOf(id);
    if (id === casa) return aviso("Este es tu bloque: ya cuenta como zona tuya.");
    if (i >= 0) { buz.splice(i, 1); pintar(); return; }
    if (otrasCasas[id]) return aviso("Aquí ya vive alguien que nos ayuda: este bloque ya está cubierto.");
    if (otrosBuz[id]) return aviso("Este bloque ya lo va a buzonear otra persona.");
    if (!datos.manzanas[id].z) return aviso("Este año solo repartimos en Moscatelares, dentro de la línea roja.");
    if (!NV.seleccionable(datos, estado.ajustes, id)) return aviso("En este bloque no hay viviendas para buzonear.");
    buz.push(id);
    pintar();
  }

  function pintar() {
    Object.keys(mapa.paths).forEach(function (id) {
      var c;
      if (id === casa) c = "mia-casa";
      else if (buz.indexOf(id) >= 0) c = "mia-buz";
      else if (otrasCasas[id]) c = "otra-casa";
      else if (otrosBuz[id]) c = "otra-buz";
      else c = NV.seleccionable(datos, estado.ajustes, id) ? "libre" : "off";
      mapa.clase(id, c);
    });
    var li = function (id, quitar) {
      var x = info(id);
      return '<li><span class="nv-pt ' + (quitar ? "n" : "v") + '" style="margin-top:4px"></span><span>Bloque ' + x.n + " · " + vivTxt(x) +
        "<small>" + (x.calles || "") + "</small></span>" +
        (quitar ? '<button type="button" class="x" data-quitar="' + id + '" aria-label="Quitar">×</button>' : "") + "</li>";
    };
    $("nv-lista-casa").innerHTML = casa ? li(casa, false) : '<li><span>Aún sin marcar. Pulsa «Mi casa» y toca tu bloque en el mapa.</span></li>';
    $("nv-lista-buz").innerHTML = buz.length ? buz.map(function (id) { return li(id, true); }).join("") : '<li><span>Ninguno todavía.</span></li>';
    $("nv-lista-buz").querySelectorAll("[data-quitar]").forEach(function (b) {
      b.onclick = function () { buz = buz.filter(function (x) { return x !== b.getAttribute("data-quitar"); }); pintar(); };
    });
    var total = (casa ? info(casa).v : 0) + buz.reduce(function (s, id) { return s + info(id).v; }, 0);
    $("nv-total").textContent = (casa ? "Tu bloque" : "Sin casa marcada") + " + " + buz.length + (buz.length === 1 ? " bloque" : " bloques") +
      " · ≈ " + NV.fmt(total) + " felicitaciones";
  }

  function manzanasDeCalle(calle) {
    var n = NV.norm(calle);
    if (!n) return [];
    return Object.keys(datos.manzanas).filter(function (id) {
      return datos.manzanas[id].k.some(function (c) { var cn = NV.norm(c); return cn === n || (n.length > 4 && cn.indexOf(n) >= 0); });
    });
  }

  function nominatim(q) {
    var m = datos.meta;
    var url = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=3&countrycodes=es&bounded=1" +
      "&viewbox=" + [m.oeste, m.norte, m.oeste + 2329.5 / m.kx, m.norte - 3609 / m.ky].map(function (n) { return n.toFixed(5); }).join(",") +
      "&accept-language=es&q=" + encodeURIComponent(q);
    return fetch(url).then(function (r) { return r.json(); }).catch(function () { return []; });
  }

  /* Callejero oficial (CartoCiudad · IGN): tiene los números de portal */
  function cartociudad(calle, num) {
    var dentroMapa = function (r) {
      var p = NV.lonlat(datos, r.lng, r.lat);
      return p.x >= 0 && p.y >= 0 && p.x <= 2329.5 && p.y <= 3609;
    };
    var pedir = function (muni) {
      return fetch("https://www.cartociudad.es/geocoder/api/geocoder/find?q=" +
        encodeURIComponent(calle + " " + num + ", " + muni))
        .then(function (r) { return r.text(); })
        .then(function (t) { var r = t ? JSON.parse(t) : null; return r && r.type === "portal" && r.lat && dentroMapa(r) ? r : null; })
        .catch(function () { return null; });
    };
    return pedir("San Sebastián de los Reyes").then(function (r) { return r || pedir("Alcobendas"); });
  }

  function buscarCasa() {
    var f = $("nv-form"), calle = f.calle.value.trim(), num = f.numero.value.trim();
    if (casa) { mapa.irAManzanas([casa].concat(buz), 200); return; }
    setModo("casa");
    $("nv-ayuda").textContent = "Buscando tu dirección…";
    (function (g) {
      var id = null, pt = g && g.pt;
      if (g && g.exacto) {
        id = mapa.manzanaEn(pt.x, pt.y, 40);
        if (id && !datos.manzanas[id].z) id = null;
      }
      if (id) {
        casa = id; pintar(); setModo("buz");
        mapa.irA(datos.manzanas[id].c[0], datos.manzanas[id].c[1], window.innerWidth < 700 ? 380 : 650);
        aviso("Hemos marcado en verde tu bloque. Si no es el tuyo, pulsa «Mi casa» y toca el correcto.");
        return;
      }
      var ids = manzanasDeCalle(calle);
      var enZona = ids.filter(function (k) { return datos.manzanas[k].z; });
      if (enZona.length) mapa.irAManzanas(enZona, 80);
      else if (pt && NV.enZona(datos, pt.x, pt.y)) mapa.irA(pt.x, pt.y, 700);
      else mapa.encajar(NV.zonaCaja(datos));
      setModo("casa");
      aviso("No hemos encontrado el número exacto: toca en el mapa el bloque donde vives.");
    })(geo);
  }

  function localizar(calle, num) {
    return cartociudad(calle, num).then(function (cc) {
      if (cc) return { pt: NV.lonlat(datos, cc.lng, cc.lat), exacto: true };
      return nominatim(calle + " " + num).then(function (res) {
        var r = res && res[0];
        if (!r) return null;
        return { pt: NV.lonlat(datos, Number(r.lon), Number(r.lat)), exacto: !!(r.address && r.address.house_number) };
      });
    }).catch(function () { return null; });
  }

  /* vive fuera de la zona de este año */
  function fuera() { irA(4); }
  $("nv-fuera-volver").onclick = function () {
    if ($("nv-form").calle.value === "__otra") { $("nv-form").calle.value = ""; $("nv-calle-nota").hidden = true; irA(1); $("nv-calle").focus(); return; }
    irA(2);
    abrirMapa();
    setModo("casa");
  };
  $("nv-vivo-fuera").onclick = fuera;

  $("nv-ir-btn").onclick = function () {
    var ids = manzanasDeCalle($("nv-ir").value);
    if (ids.length) mapa.irAManzanas(ids, 80); else aviso("No encontramos esa calle en el mapa.");
  };
  $("nv-ir").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("nv-ir-btn").onclick(); } });

  /* ---------------- enviar ---------------- */
  $("nv-enviar").onclick = function () {
    var err = $("nv-err2");
    err.hidden = true;
    if (!casa) { setModo("casa"); aviso("Antes de enviar, marca en el mapa el bloque donde vives."); return; }
    if (!ENDPOINT) { err.textContent = "La página aún no está conectada a la hoja de cálculo. Avísanos al 916 51 02 58."; err.hidden = false; return; }
    var f = $("nv-form"), b = $("nv-enviar");
    var total = info(casa).v + buz.reduce(function (s, id) { return s + info(id).v; }, 0);
    var cuerpo = {
      accion: "registrar", web: f.web.value,
      nombre: f.nombre.value.trim(), apellidos: f.apellidos.value.trim(),
      direccion: f.calle.value.trim() + " " + f.numero.value.trim() + (f.piso.value.trim() ? ", " + f.piso.value.trim() : ""),
      telefono: f.telefono.value.trim(), casa: casa, buzoneo: buz.join(","), felicitaciones: String(total)
    };
    b.disabled = true; b.textContent = "Enviando…";
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.ok) { irA(3); return; }
        if (j.conflictos) {
          aplicarEstado(j.estado);
          var nums = j.conflictos.map(function (id) { return datos.manzanas[id] ? datos.manzanas[id].n : id; });
          buz = buz.filter(function (x) { return j.conflictos.indexOf(x) < 0; });
          pintar();
          err.textContent = "Mientras elegías, otra persona ha cogido " + (nums.length > 1 ? "los bloques " : "el bloque ") + nums.join(", ") +
            ". Los hemos quitado de tu lista; revisa y vuelve a pulsar Enviar.";
        } else err.textContent = j.error || "No se ha podido enviar.";
        err.hidden = false;
      })
      .catch(function () { err.textContent = "No se ha podido enviar. Revisa la conexión e inténtalo de nuevo."; err.hidden = false; })
      .then(function () { b.disabled = false; b.textContent = "Enviar"; });
  };
})();
