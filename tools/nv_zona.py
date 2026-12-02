"""Zona de reparto de /nuevos-vecinos (Moscatelares) con bloques sacados del Catastro.

- data/nuevos-vecinos/zona.json         polígono de la zona (coordenadas del SVG, metros)
- data/nuevos-vecinos/catastro_zona.txt edificios con viviendas y parcelas (INSPIRE Catastro)

Cada «bloque» seleccionable es una parcela catastral con un edificio de viviendas; las casas
sueltas (parcelas con menos de 10 viviendas) se agrupan con las que se tocan. Su número de viviendas es el oficial
del Catastro (numberOfDwellings).
"""
import collections
import json
import math
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "nuevos-vecinos")
X0, Y0 = 446800, 4487100  # origen de las coordenadas del archivo del Catastro (EPSG:25830)
PRIMER_NUMERO = 501
MIN_BLOQUE = 10
# Edificios nuevos que el Catastro todavía registra con 1 vivienda: se estima por superficie
# (planta × 5 alturas × 85 % ÷ 100 m²) y se marca para revisar en el panel.
REVISAR = {"7385111VK4878N": "edificio de 2022 que el Catastro aún registra con 1 vivienda"}  # parcelas con menos viviendas (casas) se agrupan con sus vecinas

# ------------------------------------------------------------------ UTM 30N -> lon/lat
_a = 6378137.0
_f = 1 / 298.257222101
_e2 = _f * (2 - _f)
_k0 = 0.9996
_L0 = math.radians(-3)
_ep2 = _e2 / (1 - _e2)


def utm_a_lonlat(x, y):
    x -= 500000
    mu = (y / _k0) / (_a * (1 - _e2 / 4 - 3 * _e2 ** 2 / 64 - 5 * _e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - _e2)) / (1 + math.sqrt(1 - _e2))
    p1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
          + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    n1 = _a / math.sqrt(1 - _e2 * math.sin(p1) ** 2)
    t1 = math.tan(p1) ** 2
    c1 = _ep2 * math.cos(p1) ** 2
    r1 = _a * (1 - _e2) / (1 - _e2 * math.sin(p1) ** 2) ** 1.5
    d = x / (n1 * _k0)
    lat = p1 - (n1 * math.tan(p1) / r1) * (d * d / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * _ep2) * d ** 4 / 24
                                          + (61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * _ep2 - 3 * c1 * c1) * d ** 6 / 720)
    lon = _L0 + (d - (1 + 2 * t1) * d ** 3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * _ep2 + 24 * t1 * t1) * d ** 5 / 120) / math.cos(p1)
    return math.degrees(lon), math.degrees(lat)


# ------------------------------------------------------------------ geometría
def dentro(rings, x, y):
    c = False
    for r in rings:
        j = len(r) - 1
        for i in range(len(r)):
            xi, yi = r[i]
            xj, yj = r[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                c = not c
            j = i
    return c


def area(r):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]))) / 2


def centroide(rings):
    A = cx = cy = 0
    for r in rings:
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            k = x1 * y2 - x2 * y1
            A += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k
    if abs(A) < 1e-9:
        return rings[0][0]
    return cx / (3 * A), cy / (3 * A)


def _dist_seg(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def tocan(r1, r2, tol=2.5):
    b1 = (min(p[0] for p in r1), min(p[1] for p in r1), max(p[0] for p in r1), max(p[1] for p in r1))
    b2 = (min(p[0] for p in r2), min(p[1] for p in r2), max(p[0] for p in r2), max(p[1] for p in r2))
    if b1[0] > b2[2] + tol or b2[0] > b1[2] + tol or b1[1] > b2[3] + tol or b2[1] > b1[3] + tol:
        return False
    for A, B in ((r1, r2), (r2, r1)):
        segs = list(zip(B, B[1:] + B[:1]))
        for p in A:
            if any(_dist_seg(p, a, b) < tol for a, b in segs):
                return True
    return False


# ------------------------------------------------------------------ carga
def cargar(meta):
    W, N, KX, KY = meta["oeste"], meta["norte"], meta["kx"], meta["ky"]

    def a_svg(x, y):
        lon, lat = utm_a_lonlat(x + X0, y + Y0)
        return (round((lon - W) * KX, 1), round((N - lat) * KY, 1))

    def anillos(s):
        out = []
        for r in s.split(";"):
            n = [float(v) for v in r.split(",")]
            ring = [a_svg(n[i], n[i + 1]) for i in range(0, len(n) - 1, 2)]
            if len(ring) >= 3 and area(ring) > 1:
                out.append(ring)
        return out

    edificios, parcelas = [], []
    clave = None
    for linea in open(os.path.join(SRC, "catastro_zona.txt"), encoding="utf-8"):
        linea = linea.strip()
        if not linea or linea.startswith("#"):
            continue
        t, resto = linea.split("|", 1)
        if t == "M":
            clave = resto.split("|")[0]
        elif t == "b":
            ref, v, g = resto.split(":")
            r = anillos(g)
            if r:
                edificios.append({"ref": ref, "v": int(v), "r": r, "m": clave})
        elif t == "p":
            r = anillos(resto)
            if r:
                parcelas.append({"r": r, "m": clave, "v": 0})
    return edificios, parcelas


def bloques(meta, manzanas_osm, osm_paths):
    """Devuelve (bloques nuevos {id: datos}, {id: d del path}, edificios [anillos])."""
    edificios, parcelas = cargar(meta)
    # viviendas de cada edificio -> parcela que lo contiene
    for e in edificios:
        if e["ref"] in REVISAR:
            e["v"] = max(e["v"], round(sum(area(r) for r in e["r"]) * 5 * 0.85 / 100))
            e["rev"] = REVISAR[e["ref"]]
        if e["v"] <= 0:
            continue
        cx, cy = centroide([max(e["r"], key=area)])
        cand = [p for p in parcelas if p["m"] == e["m"] and dentro(p["r"], cx, cy)]
        if not cand:
            cand = sorted((p for p in parcelas if p["m"] == e["m"]),
                          key=lambda p: math.dist(centroide(p["r"]), (cx, cy)))[:1]
        if cand:
            cand[0]["v"] += e["v"]
            if e.get("rev"):
                cand[0]["rev"] = e["rev"]
    con = [p for p in parcelas if p["v"] > 0]
    # agrupar parcelas que se tocan (misma manzana física)
    padre = list(range(len(con)))

    def raiz(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i
    # cada edificio de pisos (parcela con 10 viviendas o más) es un bloque; las casas sueltas
    # se agrupan con las que tienen al lado
    for i in range(len(con)):
        for j in range(i + 1, len(con)):
            if con[i]["v"] >= MIN_BLOQUE or con[j]["v"] >= MIN_BLOQUE:
                continue
            if raiz(i) != raiz(j) and any(tocan(a, b) for a in con[i]["r"] for b in con[j]["r"]):
                padre[raiz(i)] = raiz(j)
    grupos = collections.defaultdict(list)
    for i, p in enumerate(con):
        grupos[raiz(i)].append(p)
    lista = []
    for g in grupos.values():
        rings = [r for p in g for r in p["r"]]
        cx, cy = centroide([max(rings, key=area)])
        lista.append((cy, cx, g, rings))
    lista.sort(key=lambda t: (round(t[0] / 120), t[1]))  # de norte a sur, de oeste a este
    out, paths = {}, {}
    for i, (cy, cx, g, rings) in enumerate(lista):
        n = PRIMER_NUMERO + i
        bid = "M%03d" % n
        cx, cy = centroide(rings)
        if not any(dentro(r and [r] or [], cx, cy) for r in rings):
            cx, cy = centroide([max(rings, key=area)])
        osm = next((k for k, rs in osm_paths.items() if dentro(rs, cx, cy)), None)
        if osm is None:
            osm = min(manzanas_osm, key=lambda k: math.dist(manzanas_osm[k]["c"], (cx, cy)))
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        out[bid] = {
            "n": n, "v": sum(p["v"] for p in g), "r": 1, "s": 1, "z": 1,
            "c": [round(cx, 1), round(cy, 1)],
            "b": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))],
            "a": round(sum(area(r) for r in rings)),
            "k": manzanas_osm[osm]["k"], "osm": manzanas_osm[osm]["n"],
        }
        rev = [p["rev"] for p in g if p.get("rev")]
        if rev:
            out[bid]["rev"] = rev[0]
        paths[bid] = " ".join("M" + " ".join("%g,%g" % p for p in r) + "Z" for r in rings)
    viviendas_edif = [e["r"] for e in edificios if e["v"] > 0]
    return out, paths, viviendas_edif


def osm_paths_de_svg(s):
    out = {}
    for mid, d in re.findall(r'<path id="(M\d+)"[^>]*?d="([^"]+)"', s):
        rs = []
        for seg in re.split(r"[Mm]", d):
            n = [float(x) for x in re.split(r"[\s,]+", seg.replace("Z", "").replace("z", "").strip()) if x]
            r = [(n[i], n[i + 1]) for i in range(0, len(n) - 1, 2)]
            if len(r) > 2:
                rs.append(r)
        out[mid] = rs
    return out


def aplicar(meta, manzanas, svg):
    """Restringe la selección a la zona y añade los bloques del Catastro al mapa."""
    zona = json.load(open(os.path.join(SRC, "zona.json"), encoding="utf-8"))
    poly = [tuple(p) for p in zona["svg"]]
    osm_paths = osm_paths_de_svg(svg)
    for k, m in manzanas.items():
        m["z"] = 1 if dentro([poly], *m["c"]) else 0
        m["s"] = 0  # los bloques antiguos ya no se eligen: dentro de la zona mandan los del Catastro
    nuevos, paths, edif = bloques(meta, manzanas, osm_paths)
    manzanas.update(nuevos)
    meta["zona"] = {"nombre": zona["nombre"], "limites": zona["limites"], "svg": zona["svg"]}
    meta["fuente_viviendas"] = "Catastro (D.G. del Catastro, INSPIRE), descargado el 2026-12-02"

    # ---- SVG
    pnuevos = "".join('<path id="%s" d="%s"/>' % (k, d) for k, d in paths.items())
    i = svg.index('<g id="zonas">')  # el grupo de manzanas se cierra justo antes
    assert svg[i - 4:i] == "</g>", "estructura del SVG inesperada"
    svg = svg[:i - 4] + pnuevos + svg[i - 4:]
    ed = "".join('<path d="%s"/>' % " ".join("M" + " ".join("%g,%g" % p for p in r) + "Z" for r in rings) for rings in edif)
    svg = svg.replace('<g id="edificios">',
                      '<g id="edificios-catastro" fill="#e2dfde" stroke="#cbc6c4" stroke-width="0.6" stroke-linejoin="round">'
                      + ed + '</g><g id="edificios">', 1)
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    marco = "M%g,%g H%g V%g H%g Z" % (vb[0] - 500, vb[1] - 500, vb[0] + vb[2] + 500, vb[1] + vb[3] + 500, vb[0] - 500)
    zd = "M" + " ".join("%g,%g" % p for p in poly) + "Z"
    svg = svg.replace('<g id="etiquetas-agua"',
                      '<g id="zona"><path id="zona-fuera" d="%s %s" fill="#ffffff" fill-opacity="0.5" fill-rule="evenodd"/>'
                      '<path id="zona-borde" d="%s" fill="none" stroke="#7a0006" stroke-width="3" stroke-dasharray="12 7"/></g>'
                      '<g id="etiquetas-agua"' % (marco, zd, zd), 1)
    num = "".join(
        '<g><text x="{x}" y="{y}" font-size="13" font-weight="700" text-anchor="middle" fill="none" stroke="#ffffff" '
        'stroke-width="3.4" stroke-linejoin="round">{n}</text><text x="{x}" y="{y}" font-size="13" font-weight="700" '
        'text-anchor="middle" fill="#1d4ed8">{n}</text></g>'.format(x=m["c"][0], y=m["c"][1] + 4, n=m["n"])
        for m in nuevos.values())
    svg = svg.replace('<g id="numeros-manzanas" display="none">', '<g id="numeros-manzanas" display="none">' + num, 1)
    return svg, nuevos
