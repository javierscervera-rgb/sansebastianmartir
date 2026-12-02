/* Nuevos vecinos · mapa interactivo de manzanas (compartido por la página y el panel)
   Sin dependencias. El SVG usa 1 unidad = 1 metro. */
(function () {
  "use strict";

  var NV = window.NV = window.NV || {};

  NV.norm = function (s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/\b(c\/|c\.|calle|avda\.?|av\.?|avenida|paseo|p\.?º|pº|plaza|pza\.?|travesia|camino|cam\.?|glorieta|ronda|pasaje|de|del|la|las|los|el)\b/g, " ")
      .replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
  };

  NV.cargarDatos = function (url) {
    return fetch(url).then(function (r) { return r.json(); });
  };

  /* viviendas estimadas, con el ajuste del panel si lo hay */
  NV.viv = function (datos, ajustes, id) {
    var a = ajustes && ajustes[id];
    if (a && a.v != null && !isNaN(a.v)) return a.v;
    var m = datos.manzanas[id];
    return m ? m.v : 0;
  };
  NV.seleccionable = function (datos, ajustes, id) {
    var a = ajustes && ajustes[id];
    if (a && a.s != null) return !!a.s;
    var m = datos.manzanas[id];
    return !!(m && m.s);
  };
  /* zona de reparto */
  NV.enZona = function (datos, x, y) {
    var z = datos.meta.zona;
    if (!z) return true;
    var P = z.svg, c = false;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
    }
    return c;
  };
  NV.lonlat = function (datos, lon, lat) {
    var m = datos.meta;
    return { x: (lon - m.oeste) * m.kx, y: (m.norte - lat) * m.ky };
  };
  /* distancia en metros al borde de la zona (0 si está dentro) */
  NV.distZona = function (datos, x, y) {
    var z = datos.meta.zona;
    if (!z || NV.enZona(datos, x, y)) return 0;
    var P = z.svg, d = Infinity;
    for (var i = 0, j = P.length - 1; i < P.length; j = i++) {
      var ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      var t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
      d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    }
    return d;
  };
  NV.zonaCaja = function (datos) {
    var z = datos.meta.zona;
    if (!z) return null;
    var xs = z.svg.map(function (p) { return p[0]; }), ys = z.svg.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
  };
  NV.fmt = function (n) { return Math.round(n).toLocaleString("es-ES"); };

  /* ---------- punto en polígono a partir del atributo d ("M x,y x,y …Z") ---------- */
  function anillos(path) {
    if (path._anillos) return path._anillos;
    var d = path.getAttribute("d") || "", out = [];
    d.split(/[Mm]/).forEach(function (seg) {
      var nums = seg.replace(/[Zz]/g, " ").trim().split(/[\s,]+/).map(Number).filter(function (n) { return !isNaN(n); });
      var ring = [];
      for (var i = 0; i + 1 < nums.length; i += 2) ring.push([nums[i], nums[i + 1]]);
      if (ring.length > 2) out.push(ring);
    });
    return (path._anillos = out);
  }
  function dentro(path, x, y) {
    var c = false;
    anillos(path).forEach(function (r) {
      for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
        var xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
    });
    return c;
  }

  /* ---------- mapa ---------- */
  NV.Mapa = function (cont, opts) {
    this.cont = cont;
    this.opts = opts || {};
    this.datos = opts.datos;
    this.paths = {};
  };

  NV.Mapa.prototype.cargar = function (url) {
    var self = this;
    self.cont.classList.add("nv-cargando");
    return fetch(url).then(function (r) { return r.text(); }).then(function (txt) {
      var tmp = document.createElement("div");
      tmp.innerHTML = txt.replace(/^<\?xml[^>]*>/, "");
      var svg = tmp.querySelector("svg");
      svg.removeAttribute("width"); svg.removeAttribute("height");
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
      var t = svg.querySelector("title"); if (t) t.remove();
      var vb = svg.getAttribute("viewBox").split(/\s+/).map(Number);
      self.full = { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
      // las manzanas, por encima de los edificios y por debajo de las calles
      var mz = svg.querySelector("#manzanas"), ed = svg.querySelector("#edificios");
      if (mz && ed) ed.parentNode.insertBefore(mz, ed.nextSibling);
      svg.querySelectorAll("#manzanas path").forEach(function (p) {
        if (/^M\d+$/.test(p.id) && self.datos.manzanas[p.id]) { self.paths[p.id] = p; p.classList.add("nv-m"); }
        else p.classList.add("nv-isleta");
      });
      self.cont.innerHTML = "";
      self.cont.appendChild(svg);
      self.svg = svg;
      self._controles();
      self._eventos();
      self.cont.classList.remove("nv-cargando");
      self.vb = { x: self.full.x, y: self.full.y, w: self.full.w, h: self.full.h };
      self.encajar(self.opts.inicio || self.full, true);
      window.addEventListener("resize", function () { self._aplicar(); });
      return self;
    });
  };

  NV.Mapa.prototype._controles = function () {
    var self = this, z = document.createElement("div");
    z.className = "nv-zoom";
    z.innerHTML = '<button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button><button type="button" aria-label="Ver todo" title="Ver todo">⤢</button>';
    var b = z.querySelectorAll("button");
    b[0].onclick = function () { self.zoom(0.6); };
    b[1].onclick = function () { self.zoom(1 / 0.6); };
    b[2].onclick = function () { self.encajar(self.full); };
    this.cont.appendChild(z);
    this.tip = document.createElement("div");
    this.tip.className = "nv-tip"; this.tip.hidden = true;
    this.cont.appendChild(this.tip);
    var at = document.createElement("div");
    at.className = "nv-atrib"; at.textContent = "© colaboradores de OpenStreetMap";
    this.cont.appendChild(at);
  };

  NV.Mapa.prototype._aplicar = function () {
    var r = this.cont.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // el viewBox siempre con la proporción del contenedor
    var asp = r.height / r.width, cx = this.vb.x + this.vb.w / 2, cy = this.vb.y + this.vb.h / 2;
    var w = Math.min(Math.max(this.vb.w, 90), Math.max(this.full.w, this.full.h / asp) * 1.15);
    var h = w * asp;
    // que no se vea "fuera" del mapa salvo cuando la vista es más grande que el propio mapa
    var F = this.full;
    cx = w >= F.w ? F.x + F.w / 2 : Math.min(Math.max(cx, F.x + w / 2), F.x + F.w - w / 2);
    cy = h >= F.h ? F.y + F.h / 2 : Math.min(Math.max(cy, F.y + h / 2), F.y + F.h - h / 2);
    this.vb = { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
    this.escala = r.width / w;
    this.svg.setAttribute("viewBox", [this.vb.x, this.vb.y, w, h].map(function (n) { return n.toFixed(1); }).join(" "));
    this.cont.classList.toggle("nv-lejos", this.escala < 0.45);
  };

  NV.Mapa.prototype.encajar = function (b, sinAnim) {
    var r = this.cont.getBoundingClientRect(), asp = (r.height || 400) / (r.width || 400);
    var w = Math.max(b.w, b.h / asp) * 1.08;
    this.vb = { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - w * asp / 2, w: w, h: w * asp };
    this._aplicar();
  };

  NV.Mapa.prototype.irA = function (x, y, ancho) {
    this.encajar({ x: x - ancho / 2, y: y - ancho / 2, w: ancho, h: ancho });
  };

  NV.Mapa.prototype.irAManzanas = function (ids, margen) {
    var b = null, D = this.datos.manzanas;
    ids.forEach(function (id) {
      var m = D[id]; if (!m) return;
      if (!b) b = m.b.slice();
      else { b[0] = Math.min(b[0], m.b[0]); b[1] = Math.min(b[1], m.b[1]); b[2] = Math.max(b[2], m.b[2]); b[3] = Math.max(b[3], m.b[3]); }
    });
    if (!b) return;
    var g = margen || 120;
    this.encajar({ x: b[0] - g, y: b[1] - g, w: b[2] - b[0] + 2 * g, h: b[3] - b[1] + 2 * g });
  };

  NV.Mapa.prototype.zoom = function (f, px, py) {
    var r = this.cont.getBoundingClientRect();
    if (px == null) { px = r.width / 2; py = r.height / 2; }
    var sx = this.vb.x + px / this.escala, sy = this.vb.y + py / this.escala;
    var w = this.vb.w * f;
    var minW = 90, maxW = Math.max(this.full.w, this.full.h * r.width / r.height) * 1.15;
    w = Math.min(Math.max(w, minW), maxW);
    var k = w / this.vb.w;
    this.vb = { x: sx - (sx - this.vb.x) * k, y: sy - (sy - this.vb.y) * k, w: w, h: this.vb.h * k };
    this._aplicar();
  };

  NV.Mapa.prototype.aSvg = function (clientX, clientY) {
    var r = this.cont.getBoundingClientRect();
    return { x: this.vb.x + (clientX - r.left) / this.escala, y: this.vb.y + (clientY - r.top) / this.escala };
  };

  NV.Mapa.prototype.lonlat = function (lon, lat) {
    var m = this.datos.meta;
    return { x: (lon - m.oeste) * m.kx, y: (m.norte - lat) * m.ky };
  };

  /* manzana que contiene (o la más cercana a) un punto en metros */
  NV.Mapa.prototype.manzanaEn = function (x, y, radio) {
    // primero los bloques de la zona (los del Catastro), que están encima de las manzanas antiguas
    var self = this, D = this.datos.manzanas, id;
    var ids = Object.keys(this.paths).sort(function (a, b) { return (D[b].z && D[b].s ? 1 : 0) - (D[a].z && D[a].s ? 1 : 0); });
    for (var i = 0; i < ids.length; i++) {
      var b = this.datos.manzanas[ids[i]].b;
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && dentro(this.paths[ids[i]], x, y)) return ids[i];
    }
    // si cae en la calle, probamos alrededor
    radio = radio || 45;
    for (var rr = 6; rr <= radio; rr += 6) {
      for (var a = 0; a < 16; a++) {
        var px = x + rr * Math.cos(a * Math.PI / 8), py = y + rr * Math.sin(a * Math.PI / 8);
        for (var j = 0; j < ids.length; j++) {
          id = ids[j];
          var bb = self.datos.manzanas[id].b;
          if (px >= bb[0] && px <= bb[2] && py >= bb[1] && py <= bb[3] && dentro(self.paths[id], px, py)) return id;
        }
      }
    }
    return null;
  };

  NV.Mapa.prototype.clase = function (id, cls) {
    var p = this.paths[id]; if (!p) return;
    p.setAttribute("class", "nv-m " + (cls || ""));
  };

  NV.Mapa.prototype.ocultarTip = function () { this.tip.hidden = true; };
  NV.Mapa.prototype.mostrarTip = function (html, cx, cy) {
    var r = this.cont.getBoundingClientRect();
    this.tip.innerHTML = html; this.tip.hidden = false;
    var x = cx - r.left + 14, y = cy - r.top + 14;
    if (x + this.tip.offsetWidth > r.width - 6) x = cx - r.left - this.tip.offsetWidth - 10;
    if (y + this.tip.offsetHeight > r.height - 6) y = cy - r.top - this.tip.offsetHeight - 10;
    this.tip.style.left = Math.max(4, x) + "px"; this.tip.style.top = Math.max(4, y) + "px";
  };

  NV.Mapa.prototype.verNumeros = function (si) {
    var g = this.svg.querySelector("#numeros-manzanas");
    if (g) g.setAttribute("display", si ? "inline" : "none");
  };

  NV.Mapa.prototype._eventos = function () {
    var self = this, el = this.cont, ptrs = {}, ini = null, pinch = null, raf = 0;
    function pend() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; self._aplicar(); }); }
    function ids() { return Object.keys(ptrs); }

    el.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".nv-zoom")) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      if (ids().length === 1) {
        ini = { x: e.clientX, y: e.clientY, vx: self.vb.x, vy: self.vb.y, t: Date.now(), mov: false,
                destino: e.target.closest ? e.target.closest("path.nv-m") : null };
      } else if (ids().length === 2) {
        var p = ids().map(function (k) { return ptrs[k]; });
        pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), w: self.vb.w };
        if (ini) ini.mov = true;
      }
      self.ocultarTip();
    });
    el.addEventListener("pointermove", function (e) {
      if (!ptrs[e.pointerId]) {
        if (e.pointerType === "mouse" && self.opts.tip) {
          var t = e.target.closest && e.target.closest("path.nv-m");
          if (t) { var h = self.opts.tip(t.id); if (h) { self.mostrarTip(h, e.clientX, e.clientY); return; } }
          self.ocultarTip();
        }
        return;
      }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var n = ids().length;
      if (n === 1 && ini) {
        var dx = e.clientX - ini.x, dy = e.clientY - ini.y;
        if (!ini.mov && Math.hypot(dx, dy) > 6) { ini.mov = true; el.classList.add("nv-arrastrando"); }
        if (ini.mov) { self.vb.x = ini.vx - dx / self.escala; self.vb.y = ini.vy - dy / self.escala; pend(); }
      } else if (n === 2 && pinch) {
        var p = ids().map(function (k) { return ptrs[k]; });
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        var r = el.getBoundingClientRect();
        var mx = (p[0].x + p[1].x) / 2 - r.left, my = (p[0].y + p[1].y) / 2 - r.top;
        var objetivo = pinch.w * pinch.d / Math.max(d, 10);
        self.zoom(objetivo / self.vb.w, mx, my);
      }
    });
    function fin(e) {
      if (!ptrs[e.pointerId]) return;
      delete ptrs[e.pointerId];
      if (ids().length < 2) pinch = null;
      if (ids().length === 0) {
        el.classList.remove("nv-arrastrando");
        if (ini && !ini.mov && e.type === "pointerup" && Date.now() - ini.t < 700) {
          var t = ini.destino;
          var pt = self.aSvg(e.clientX, e.clientY);
          if (self.opts.onTap) self.opts.onTap(t ? t.id : null, pt, e);
        }
        ini = null;
      } else if (ids().length === 1) {
        var k = ids()[0];
        ini = { x: ptrs[k].x, y: ptrs[k].y, vx: self.vb.x, vy: self.vb.y, t: 0, mov: true };
      }
    }
    el.addEventListener("pointerup", fin);
    el.addEventListener("pointercancel", fin);
    el.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") self.ocultarTip(); });
    el.addEventListener("wheel", function (e) {
      e.preventDefault();
      var r = el.getBoundingClientRect();
      var f = Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * 0.0015);
      self.zoom(f, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
  };
})();
