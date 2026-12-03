#!/usr/bin/env python3
"""Imagen pequeña de la zona de reparto para la primera pantalla de /nuevos-vecinos.

  python tools/nv_imagen_zona.py      (necesita rsvg-convert y Pillow)

Sale static/nuevos-vecinos/zona.webp a partir de static/nuevos-vecinos/mapa.svg.
"""
import json
import os
import re
import subprocess
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, "static", "nuevos-vecinos")

z = json.load(open(os.path.join(ROOT, "data", "nuevos-vecinos", "zona.json"), encoding="utf-8"))["svg"]
xs, ys = [p[0] for p in z], [p[1] for p in z]
m = 90
x0, y0, x1, y1 = min(xs) - m, min(ys) - m, max(xs) + m, max(ys) + m
s = open(os.path.join(DST, "mapa.svg"), encoding="utf-8").read()
s = re.sub(r'viewBox="[^"]*"', 'viewBox="%g %g %g %g"' % (x0, y0, x1 - x0, y1 - y0), s, count=1)
# fuera de la zona más apagado, dentro un velo granate muy suave y el borde más grueso
s = s.replace('fill="#ffffff" fill-opacity="0.5"', 'fill="#ffffff" fill-opacity="0.62"')
zd = "M" + " ".join("%g,%g" % tuple(p) for p in z) + "Z"
s = s.replace('<path id="zona-borde" d="%s" fill="none" stroke="#7a0006" stroke-width="3" stroke-dasharray="12 7"/>' % zd,
              '<path d="%s" fill="#7a0006" fill-opacity="0.07"/><path d="%s" fill="none" stroke="#7a0006" stroke-width="9" '
              'stroke-dasharray="26 14" stroke-linecap="round"/>' % (zd, zd))
# rótulos grandes para que se entienda de un vistazo
def rotulo(x, y, txt, tam, color):
    return ('<text x="%g" y="%g" font-family="Inter,Arial,sans-serif" font-size="%g" font-weight="800" text-anchor="middle" '
            'fill="none" stroke="#ffffff" stroke-width="%g" stroke-linejoin="round">%s</text>'
            '<text x="%g" y="%g" font-family="Inter,Arial,sans-serif" font-size="%g" font-weight="800" text-anchor="middle" '
            'fill="%s">%s</text>') % (x, y, tam, tam / 4, txt, x, y, tam, color, txt)
s = s.replace("</svg>", rotulo(1010, 2240, "MOSCATELARES", 92, "#7a0006")
              + rotulo(330, 1720, "Centro", 58, "#555555") + rotulo(330, 1785, "de Sanse", 58, "#555555") + "</svg>")
# sin locales ni números: solo calles y la zona
s = re.sub(r'<g id="locales".*?</g></g>(?=<g id=)', "", s, flags=re.S)
with tempfile.TemporaryDirectory() as t:
    svg, png = os.path.join(t, "z.svg"), os.path.join(t, "z.png")
    open(svg, "w", encoding="utf-8").write(s)
    subprocess.run(["rsvg-convert", "-w", "720", svg, "-o", png], check=True)
    im = Image.open(png).convert("RGB")
    im.save(os.path.join(DST, "zona.webp"), "WEBP", quality=78, method=6)
    print(im.size, os.path.getsize(os.path.join(DST, "zona.webp")) // 1024, "KB")
