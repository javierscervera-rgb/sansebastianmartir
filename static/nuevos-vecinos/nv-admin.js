/* Nuevos vecinos · panel de administración */
(function () {
  "use strict";
  var NV = window.NV;
  var raiz = document.getElementById("nva");
  if (!raiz) return;
  var ENDPOINT = raiz.getAttribute("data-endpoint");
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  var clave = sessionStorage.getItem("nv-clave") || "";
  var datos = null, mapa = null, regs = [], ajustes = {}, porId = {};
  var casaDe = {}, buzDe = {}, foco = null, edicion = null, orden = { col: "fecha", asc: false };

  function post(obj) {
    obj.clave = clave;
    return fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(obj) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok && /clave/i.test(j.error || "")) { salir(j.error); throw new Error(j.error); }
        return j;
      });
  }
  function salir(msg) {
    sessionStorage.removeItem("nv-clave"); clave = "";
    $("nva-app").hidden = true; $("nva-login").hidden = false;
    $("nva-err-login").textContent = msg || ""; $("nva-err-login").hidden = !msg;
  }

  /* ---------------- acceso ---------------- */
  $("nva-login").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!ENDPOINT) { $("nva-err-login").textContent = "Falta configurar la dirección del Apps Script en site.json."; $("nva-err-login").hidden = false; return; }
    clave = $("nva-clave").value;
    entrar();
  });
  function entrar() {
    $("nva-err-login").hidden = true;
    cargar().then(function (ok) {
      if (!ok) return;
      sessionStorage.setItem("nv-clave", clave);
      $("nva-login").hidden = true; $("nva-app").hidden = false;
      if (!mapa) {
        mapa = new NV.Mapa($("nva-mapa"), { datos: datos, onTap: tocar, tip: tip, inicio: NV.zonaCaja(datos) });
        mapa.cargar(raiz.getAttribute("data-mapa")).then(function () {
          pintar();
          var ids = Object.keys(casaDe).concat(Object.keys(buzDe));
          if (ids.length) mapa.irAManzanas(ids, 150);
        });
      } else pintar();
    });
  }

  function cargar() {
    return Promise.all([datos ? datos : NV.cargarDatos(raiz.getAttribute("data-datos")), post({ accion: "admin_lista" })])
      .then(function (r) {
        datos = r[0];
        var j = r[1];
        if (!j.ok) { $("nva-err-login").textContent = j.error || "Error"; $("nva-err-login").hidden = false; return false; }
        regs = j.registros || [];
        ajustes = j.ajustes || {};
        if (j.hoja) $("nva-hoja").href = j.hoja;
        indexar();
        tabla(); stats();
        if (mapa && mapa.svg) pintar();
        return true;
      })
      .catch(function (e) { $("nva-err-login").textContent = e.message || "No se pudo conectar."; $("nva-err-login").hidden = false; return false; });
  }

  function indexar() {
    casaDe = {}; buzDe = {}; porId = {};
    regs.forEach(function (r) {
      porId[r.id] = r;
      if (r.casa) (casaDe[r.casa] = casaDe[r.casa] || []).push(r.id);
      r.buzoneo.forEach(function (m) { (buzDe[m] = buzDe[m] || []).push(r.id); });
    });
  }

  /* ---------------- cálculos ---------------- */
  var viv = function (id) { return NV.viv(datos, ajustes, id); };
  var num = function (id) { return datos.manzanas[id] ? datos.manzanas[id].n : id; };
  function felic(r) { return (r.casa ? viv(r.casa) : 0) + r.buzoneo.reduce(function (s, m) { return s + viv(m); }, 0); }

  function stats() {
    var cub = {};
    Object.keys(casaDe).concat(Object.keys(buzDe)).forEach(function (m) { cub[m] = 1; });
    var f = Object.keys(cub).reduce(function (s, m) { return s + viv(m); }, 0);
    var libre = 0, libreN = 0;
    Object.keys(datos.manzanas).forEach(function (m) {
      if (!cub[m] && NV.seleccionable(datos, ajustes, m)) { libre += viv(m); libreN++; }
    });
    var ppv = datos.meta.personas_por_vivienda || 2.5;
    $("nva-stats").innerHTML = [
      [regs.length, "personas registradas"],
      [Object.keys(cub).length, "bloques cubiertos"],
      ["≈ " + NV.fmt(f), "felicitaciones a preparar (1 por vivienda)"],
      ["≈ " + NV.fmt(f * ppv), "vecinos en esas viviendas (" + String(ppv).replace(".", ",") + " por vivienda)"],
      [libreN + " · ≈ " + NV.fmt(libre), "bloques y viviendas aún sin cubrir"]
    ].map(function (x) { return "<div><b>" + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("");
  }

  /* ---------------- tabla ---------------- */
  function chips(r) {
    return (r.casa ? '<span class="nv-chip v">' + num(r.casa) + "</span>" : "") +
      r.buzoneo.map(function (m) { return '<span class="nv-chip n">' + num(m) + "</span>"; }).join("");
  }
  function telLinks(t) {
    var d = String(t || "").replace(/\D/g, "");
    if (d.length === 9) d = "34" + d;
    return '<a href="tel:' + esc(t) + '">' + esc(t) + '</a> · <a href="https://wa.me/' + d + '" target="_blank" rel="noopener">WhatsApp</a>';
  }
  function tabla() {
    var cols = [["nombre", "Nombre"], ["telefono", "Teléfono"], ["direccion", "Dirección"], ["zonas", "Bloques"],
                ["felic", "Felicitaciones"], ["fecha", "Fecha"], ["", ""]];
    var filas = regs.slice().sort(function (a, b) {
      var va = orden.col === "felic" ? felic(a) : orden.col === "nombre" ? a.nombre + " " + a.apellidos : a[orden.col] || "";
      var vb = orden.col === "felic" ? felic(b) : orden.col === "nombre" ? b.nombre + " " + b.apellidos : b[orden.col] || "";
      var c = typeof va === "number" ? va - vb : String(va).localeCompare(String(vb), "es");
      return orden.asc ? c : -c;
    });
    var h = "<thead><tr>" + cols.map(function (c) { return '<th data-col="' + c[0] + '">' + c[1] + (orden.col === c[0] ? (orden.asc ? " ▲" : " ▼") : "") + "</th>"; }).join("") + "</tr></thead><tbody>";
    h += filas.map(function (r) {
      var comp = r.casa && casaDe[r.casa].length > 1 ? ' <small title="Comparte bloque con otra persona registrada">(bloque compartido)</small>' : "";
      return '<tr data-id="' + r.id + '"' + (foco && foco.tipo === "reg" && foco.id === r.id ? ' class="sel"' : "") + ">" +
        "<td><b>" + esc(r.nombre) + "</b> " + esc(r.apellidos) + (r.notas ? '<br><small>' + esc(r.notas) + "</small>" : "") + "</td>" +
        "<td>" + telLinks(r.telefono) + "</td><td>" + esc(r.direccion) + "</td><td>" + chips(r) + "</td>" +
        "<td>≈ " + NV.fmt(felic(r)) + comp + "</td><td>" + esc(r.fecha) + "</td>" +
        '<td class="acc"><button type="button" data-a="ver">Ver</button> <button type="button" data-a="editar">Editar</button> <button type="button" data-a="borrar" class="rojo">Borrar</button></td></tr>';
    }).join("") + "</tbody>";
    if (!regs.length) h += '<tbody><tr><td colspan="7">Todavía no hay nadie registrado.</td></tr></tbody>';
    $("nva-tabla").innerHTML = h;
  }
  $("nva-tabla").addEventListener("click", function (e) {
    var th = e.target.closest("th[data-col]");
    if (th && th.getAttribute("data-col")) {
      var c = th.getAttribute("data-col"); if (c === "zonas") return;
      orden = { col: c, asc: orden.col === c ? !orden.asc : true }; tabla(); return;
    }
    var b = e.target.closest("button[data-a]"); if (!b) return;
    var id = b.closest("tr").getAttribute("data-id"), a = b.getAttribute("data-a");
    if (a === "ver") { verRegistro(id, true); $("nva-mapa").scrollIntoView({ behavior: "smooth", block: "center" }); }
    if (a === "editar") editar(id);
    if (a === "borrar") borrar(id);
  });

  /* ---------------- mapa ---------------- */
  function tip(id) {
    var m = datos.manzanas[id], s = [];
    (casaDe[id] || []).forEach(function (r) { s.push("Vive: " + esc(porId[r].nombre + " " + porId[r].apellidos)); });
    (buzDe[id] || []).forEach(function (r) { s.push("Buzonea: " + esc(porId[r].nombre + " " + porId[r].apellidos)); });
    var aj = ajustes[id] && ajustes[id].v != null ? " (corregido)" : "";
    return "<b>Bloque " + m.n + "</b> · ≈ " + NV.fmt(viv(id)) + " viviendas" + aj + "<br>" + esc(m.k.slice(0, 3).join(" · ")) + (s.length ? "<br>" + s.join("<br>") : "");
  }

  function pintar() {
    if (!mapa || !mapa.svg) return;
    var zonasFoco = {};
    if (foco && foco.tipo === "reg" && porId[foco.id]) {
      var r = porId[foco.id];
      if (r.casa) zonasFoco[r.casa] = 1;
      r.buzoneo.forEach(function (m) { zonasFoco[m] = 1; });
    }
    if (edicion) { zonasFoco = {}; if (edicion.casa) zonasFoco[edicion.casa] = 1; edicion.buz.forEach(function (m) { zonasFoco[m] = 1; }); }
    var hayFoco = Object.keys(zonasFoco).length > 0;
    Object.keys(mapa.paths).forEach(function (id) {
      var c;
      if (edicion) {
        if (id === edicion.casa) c = "mia-casa";
        else if (edicion.buz.indexOf(id) >= 0) c = "mia-buz";
        else {
          var otrosC = (casaDe[id] || []).filter(function (x) { return x !== edicion.id; });
          var otrosB = (buzDe[id] || []).filter(function (x) { return x !== edicion.id; });
          c = otrosC.length ? "otra-casa" : otrosB.length ? "otra-buz" : NV.seleccionable(datos, ajustes, id) ? "libre" : "off";
        }
      } else {
        c = buzDe[id] ? "buz" : casaDe[id] ? "casa" : NV.seleccionable(datos, ajustes, id) ? "libre" : "off";
        if (hayFoco) c += zonasFoco[id] ? " foco" : (c === "buz" || c === "casa" ? " atenuada" : "");
        if (foco && foco.tipo === "mz" && foco.id === id) c += " foco";
      }
      mapa.clase(id, c);
    });
  }

  function tocar(id) {
    if (!id) return;
    if (edicion) return tocarEdicion(id);
    var quien = (buzDe[id] || []).concat(casaDe[id] || []);
    if (quien.length === 1) return verRegistro(quien[0]);
    if (quien.length > 1) {
      foco = { tipo: "mz", id: id }; pintar();
      $("nva-info").innerHTML = "<h3>Bloque " + num(id) + "</h3>" + quien.map(ficha).join("");
      enlazarFichas();
      return;
    }
    verManzana(id);
  }

  function ficha(rid) {
    var r = porId[rid];
    return '<div class="nv-ficha" data-id="' + r.id + '"><div class="nom">' + esc(r.nombre + " " + r.apellidos) + "</div>" +
      "<div>" + telLinks(r.telefono) + "</div><div>" + esc(r.direccion) + "</div>" +
      "<div>Vive en " + (r.casa ? '<span class="nv-chip v">' + num(r.casa) + "</span>" : "—") +
      (r.buzoneo.length ? " · buzonea " + r.buzoneo.map(function (m) { return '<span class="nv-chip n">' + num(m) + "</span>"; }).join("") : "") + "</div>" +
      "<div>≈ " + NV.fmt(felic(r)) + " felicitaciones · " + esc(r.fecha) + "</div>" +
      (r.notas ? "<div><small>" + esc(r.notas) + "</small></div>" : "") +
      '<div class="nv-btns" style="margin:4px 0 0"><button type="button" class="nv-mini" data-a="editar">Editar</button>' +
      '<button type="button" class="nv-mini" data-a="zonas">Cambiar zonas</button><button type="button" class="nv-mini rojo" data-a="borrar">Borrar</button></div></div>';
  }
  function enlazarFichas() {
    $("nva-info").querySelectorAll(".nv-ficha button").forEach(function (b) {
      b.onclick = function () {
        var id = b.closest(".nv-ficha").getAttribute("data-id"), a = b.getAttribute("data-a");
        if (a === "editar") editar(id);
        if (a === "zonas") empezarEdicion(id);
        if (a === "borrar") borrar(id);
      };
    });
  }

  function verRegistro(id, centrar) {
    foco = { tipo: "reg", id: id };
    pintar(); tabla();
    $("nva-info").innerHTML = ficha(id);
    enlazarFichas();
    var r = porId[id];
    if (centrar) mapa.irAManzanas([r.casa].concat(r.buzoneo).filter(Boolean), 150);
  }

  function verManzana(id) {
    foco = { tipo: "mz", id: id }; pintar();
    var m = datos.manzanas[id], aj = ajustes[id] || {};
    var auto = m.rev ? "≈ " + NV.fmt(m.v) + " viviendas estimadas por superficie (" + m.rev + ")"
      : m.n >= 501 ? NV.fmt(m.v) + " viviendas según el Catastro"
      : !m.z ? "fuera de la zona de este año"
      : m.r === -1 ? "sin edificios en el mapa: estimación pendiente" : "≈ " + NV.fmt(m.v) + " viviendas (estimación automática)";
    var sel = aj.s != null ? aj.s : !!m.s;
    $("nva-info").innerHTML = '<div class="nv-ficha"><div class="nom">Bloque ' + m.n + "</div><div><small>" + esc(m.k.join(" · ")) + "</small></div>" +
      "<div>" + auto + "</div>" +
      '<label>Viviendas (corregir): <input id="nva-v" type="number" min="0" step="1" style="width:110px" value="' + (aj.v != null ? aj.v : "") + '" placeholder="' + m.v + '"></label>' +
      '<label class="check" style="margin:0!important"><input type="checkbox" id="nva-s"' + (sel ? " checked" : "") + "> Se puede elegir para buzonear</label>" +
      '<label>Nota: <input id="nva-n" style="width:100%" value="' + esc(aj.nota || "") + '"></label>' +
      '<div class="nv-btns" style="margin:0"><button type="button" class="nv-mini" id="nva-gm">Guardar</button><span id="nva-gm-ok" class="form-note"></span></div></div>';
    $("nva-gm").onclick = function () {
      var v = $("nva-v").value;
      post({ accion: "admin_manzana", manzana: id, numero: m.n, viviendas: v, seleccionable: $("nva-s").checked, nota: $("nva-n").value })
        .then(function (j) {
          if (!j.ok) { $("nva-gm-ok").textContent = j.error; return; }
          ajustes[id] = { v: v === "" ? null : Number(v), s: $("nva-s").checked, nota: $("nva-n").value };
          $("nva-gm-ok").textContent = "Guardado"; stats(); tabla(); pintar();
        });
    };
  }

  /* ---------------- editar zonas ---------------- */
  function empezarEdicion(id) {
    var r = porId[id];
    edicion = { id: id, casa: r.casa, buz: r.buzoneo.slice(), modo: "buz" };
    panelEdicion(); pintar();
    mapa.irAManzanas([r.casa].concat(r.buzoneo).filter(Boolean), 200);
    $("nva-mapa").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function panelEdicion() {
    var p = $("nva-edicion"), r = porId[edicion.id];
    p.hidden = false;
    p.innerHTML = "<b>Cambiando las zonas de " + esc(r.nombre + " " + r.apellidos) + "</b>" +
      '<div class="nv-modo"><button type="button" data-m="casa" aria-pressed="' + (edicion.modo === "casa") + '"><span class="nv-pt v"></span>Su casa</button>' +
      '<button type="button" data-m="buz" aria-pressed="' + (edicion.modo === "buz") + '"><span class="nv-pt n"></span>Buzonear</button></div>' +
      '<span class="form-note">Toca bloques en el mapa para ponerlos o quitarlos.</span>' +
      '<div>Casa: ' + (edicion.casa ? '<span class="nv-chip v">' + num(edicion.casa) + "</span>" : "—") + " · Buzonea: " +
      (edicion.buz.map(function (m) { return '<span class="nv-chip n">' + num(m) + "</span>"; }).join("") || "—") + "</div>" +
      '<div class="nv-btns" style="margin:0"><button type="button" class="nv-mini" id="nva-ez-ok">Guardar zonas</button><button type="button" class="nv-mini" id="nva-ez-no">Cancelar</button></div>' +
      '<p class="nv-error" id="nva-ez-err" hidden></p>';
    p.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { edicion.modo = b.getAttribute("data-m"); panelEdicion(); }; });
    $("nva-ez-no").onclick = function () { edicion = null; p.hidden = true; pintar(); };
    $("nva-ez-ok").onclick = function () { guardarRegistro(r, { casa: edicion.casa, buzoneo: edicion.buz }, false); };
  }
  function tocarEdicion(id) {
    if (edicion.modo === "casa") {
      edicion.casa = edicion.casa === id ? "" : id;
      edicion.buz = edicion.buz.filter(function (x) { return x !== id; });
    } else {
      var i = edicion.buz.indexOf(id);
      if (i >= 0) edicion.buz.splice(i, 1);
      else if (id !== edicion.casa) edicion.buz.push(id);
    }
    panelEdicion(); pintar();
  }

  /* ---------------- guardar / borrar ---------------- */
  function guardarRegistro(r, cambios, forzar) {
    var d = {
      accion: "admin_guardar", id: r.id, forzar: !!forzar,
      nombre: r.nombre, apellidos: r.apellidos, direccion: r.direccion, telefono: r.telefono, notas: r.notas,
      casa: r.casa, buzoneo: r.buzoneo.join(",")
    };
    Object.keys(cambios).forEach(function (k) { d[k] = k === "buzoneo" ? cambios[k].join(",") : cambios[k]; });
    var nuevo = { casa: d.casa, buzoneo: d.buzoneo ? d.buzoneo.split(",") : [] };
    d.felicitaciones = String(felic(nuevo));
    return post(d).then(function (j) {
      if (j.ok) {
        edicion = null; $("nva-edicion").hidden = true; $("nva-dlg").open && $("nva-dlg").close();
        return cargar().then(function () { verRegistro(r.id); });
      }
      if (j.conflictos) {
        var nums = j.conflictos.map(num).join(", ");
        if (window.confirm("Los bloques " + nums + " ya los tiene otra persona. ¿Guardar de todos modos (quedarán repetidos)?"))
          return guardarRegistro(r, cambios, true);
        return;
      }
      var e = $("nva-ez-err") || $("nva-err-dlg");
      if (e) { e.textContent = j.error || "Error al guardar"; e.hidden = false; }
    });
  }

  function borrar(id) {
    var r = porId[id];
    if (!window.confirm("¿Borrar a " + r.nombre + " " + r.apellidos + " y liberar sus bloques? No se puede deshacer.")) return;
    post({ accion: "admin_borrar", id: id }).then(function (j) {
      if (!j.ok) { alert(j.error || "No se pudo borrar"); return; }
      foco = null; $("nva-info").innerHTML = "";
      cargar();
    });
  }

  var editando = null;
  function editar(id) {
    var r = porId[id], f = $("nva-form");
    editando = id;
    ["nombre", "apellidos", "direccion", "telefono", "notas"].forEach(function (k) { f[k].value = r[k] || ""; });
    $("nva-err-dlg").hidden = true;
    $("nva-dlg").showModal();
  }
  $("nva-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, r = porId[editando];
    guardarRegistro(r, { nombre: f.nombre.value, apellidos: f.apellidos.value, direccion: f.direccion.value, telefono: f.telefono.value, notas: f.notas.value });
  });
  $("nva-cancelar").onclick = function () { $("nva-dlg").close(); };
  $("nva-zonas").onclick = function () {
    // lo escrito en la ficha se guarda junto con las zonas
    var f = $("nva-form"), r = porId[editando];
    ["nombre", "apellidos", "direccion", "telefono", "notas"].forEach(function (k) { r[k] = f[k].value; });
    $("nva-dlg").close(); empezarEdicion(editando);
  };

  $("nva-recargar").onclick = function () { cargar(); };
  $("nva-numeros").onchange = function () { mapa && mapa.verNumeros(this.checked); };

  if (clave && ENDPOINT) entrar();
})();
