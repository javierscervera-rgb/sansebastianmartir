#!/usr/bin/env python3
"""Prepara el mapa de la página /nuevos-vecinos a partir de los archivos de trabajo.

Entrada  : data/nuevos-vecinos/mapa_sanse_europa_A1.svg y .geojson (OpenStreetMap)
Salida   : static/nuevos-vecinos/mapa.svg      (mapa aligerado para la web)
           static/nuevos-vecinos/manzanas.json (número, viviendas estimadas, calles…)

  python tools/nuevos_vecinos.py

Estimación de viviendas por manzana (orientativa; se puede corregir manzana a
manzana desde el panel de administración):
  - Viviendas unifamiliares (casas, adosados): 1 por casa; las hileras de adosados
    dibujadas como un solo edificio cuentan 1 vivienda cada ~85 m² de planta.
  - Bloques: superficie de planta × nº de plantas (5 si OSM no lo indica)
    × 85 % útil ÷ 100 m² por vivienda.
  - Naves, colegios, comercios, hospital, etc. no cuentan.
"""
import collections
import sys
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "nuevos-vecinos")
DST = os.path.join(ROOT, "static", "nuevos-vecinos")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

RES = {"residential", "apartments", "house", "detached", "terrace", "semidetached_house", "dormitory"}
NONRES = {"industrial", "warehouse", "school", "retail", "office", "commercial", "service", "stadium",
          "hospital", "museum", "sports_hall", "university", "hotel", "ruins", "data_center",
          "greenhouse", "public", "church", "kindergarten", "garage", "garages"}
NONRES_CAT = {"empresa/oficina", "motor", "tienda", "alojamiento", "gasolinera", "servicio público",
              "deporte", "educación"}
PERSONAS_POR_VIVIENDA = 2.5


def estimar(m, bs, locs):
    nonloc = sum(1 for l in locs if l["categoria"] in NONRES_CAT)
    # edificios con nombre propio (oficinas, sedes, colegios…) indican uso no residencial
    nombrados = sum(1 for b in bs if b.get("nombre") and not re.search(r"resid|vivienda|urbaniz", b["nombre"], re.I))
    if m["tipo"] != "manzana" or m["uso"] in ("zona verde", "no urbanizado"):
        return None
    if m["uso"] == "comercial":
        return {"r": 0, "v": 0}
    if not bs:
        return {"r": -1, "v": 0}  # sin edificios en OSM (p. ej. promoción nueva sin dibujar)
    small = [b for b in bs if b["area_m2"] < 260]
    unif = len(small) >= 4 and len(small) >= 0.6 * len(bs)
    viv = resb = nonb = 0
    for b in bs:
        t, a = b["tipo"], b["area_m2"]
        pl = int(b["plantas"]) if str(b["plantas"] or "").isdigit() else None
        if t in NONRES or (t == "yes" and b.get("nombre") and not re.search(r"resid|vivienda|urbaniz", b["nombre"], re.I)):
            nonb += a
            continue
        if t == "roof":
            continue
        if t in ("house", "detached", "semidetached_house") or (t in ("yes", "terrace") and unif):
            viv += max(1, 1 if a < 200 else round(a / 85))
            resb += a
            continue
        # edificio grande sin datos: nave si la manzana tiene empresas/comercios y no tiene patio
        if t == "yes" and a > 2500 and not (pl and pl >= 3) and (nonloc >= 1 or nombrados) and not b.get("_patio"):
            nonb += a
            continue
        viv += max(1, round(a * (pl or 5) * 0.85 / 100))
        resb += a
    res = resb > 0 and resb >= nonb and not (
        nonloc >= 2 and resb < 1.5 * max(nonb, 1) and not any(b["tipo"] in RES for b in bs))
    return {"r": 1 if res else 0, "v": viv if res else 0}


def main():
    gj = json.load(open(os.path.join(SRC, "mapa_sanse_europa_A1.geojson"), encoding="utf-8"))
    geo = gj["metadata"]["georreferencia_svg"]
    W, N, KX, KY = geo["oeste"], geo["norte"], geo["m_por_grado_lon"], geo["m_por_grado_lat"]
    xy = lambda lon, lat: ((lon - W) * KX, (N - lat) * KY)
    F = gj["features"]
    edif, locs = collections.defaultdict(list), collections.defaultdict(list)
    for f in F:
        p = f["properties"]
        if p["capa"] == "edificio" and p.get("manzana"):
            g = f["geometry"]
            polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
            p["_patio"] = any(len(pp) > 1 for pp in polys)  # bloque cerrado con patio interior
            edif[p["manzana"]].append(p)
        elif p["capa"] == "local" and p.get("manzana"):
            locs[p["manzana"]].append(p)
    out = {}
    for f in F:
        p = f["properties"]
        if p["capa"] != "manzana" or p["tipo"] != "manzana":
            continue
        e = estimar(p, edif.get(p["id"], []), locs.get(p["id"], []))
        g = f["geometry"]
        ring = (g["coordinates"] if g["type"] == "Polygon" else max(g["coordinates"], key=lambda q: len(q[0])))[0]
        pts = [xy(*c) for c in ring]
        A = cx = cy = 0
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            k = x1 * y2 - x2 * y1
            A += k; cx += (x1 + x2) * k; cy += (y1 + y2) * k
        cx, cy = (cx / (3 * A), cy / (3 * A)) if A else pts[0]
        xs, ys = [q[0] for q in pts], [q[1] for q in pts]
        out[p["id"]] = {
            "n": p["numero"],
            "v": e["v"] if e else 0,
            "r": e["r"] if e else None,
            "s": 1 if (e and e["r"] != 0) else 0,  # seleccionable por defecto
            "c": [round(cx, 1), round(cy, 1)],
            "b": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))],
            "a": p["area_m2"],
            "k": sorted(set(p["calles"])),
        }
    meta = {"oeste": W, "norte": N, "kx": KX, "ky": KY, "personas_por_vivienda": PERSONAS_POR_VIVIENDA,
            "atribucion": "© colaboradores de OpenStreetMap (ODbL)"}
    s = open(os.path.join(SRC, "mapa_sanse_europa_A1.svg"), encoding="utf-8").read()
    s = re.sub(r'\s(?:xmlns:inkscape|inkscape:[a-z]+)="[^"]*"', "", s)
    s = re.sub(r'<desc>.*?</desc>', "", s, flags=re.S)
    # edificios: sin id ni datos
    s = re.sub(r'<path id="E\d+"[^d]*?(?= d=)', "<path", s)
    # manzanas e isletas: solo el id
    s = re.sub(r'(<path id="[MI]\d+")[^>]*?(?= (?:fill-rule|d)=)', r"\1", s)
    # locales: sin datos
    s = re.sub(r'<g id="L\d+"[^>]*>', "<g>", s)
    s = re.sub(r'\sdata-[a-z0-9-]+="[^"]*"', "", s)
    s = re.sub(r">\s+<", "><", s)
    s = re.sub(r'\swidth="[\d.]+" height="[\d.]+"(?= viewBox)', "", s, count=1)
    # zona de reparto (Moscatelares) con los bloques y viviendas del Catastro
    import nv_zona
    s, nuevos = nv_zona.aplicar(meta, out, s)
    os.makedirs(DST, exist_ok=True)
    with open(os.path.join(DST, "manzanas.json"), "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "manzanas": out}, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(DST, "mapa.svg"), "w", encoding="utf-8") as f:
        f.write(s)
    tot = sum(m["v"] for m in nuevos.values())
    print(f"{len(out)} manzanas · {len(nuevos)} bloques en la zona · {tot} viviendas (Catastro) · "
          f"mapa {len(s)//1024} KB")


if __name__ == "__main__":
    main()
