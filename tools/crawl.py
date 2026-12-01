#!/usr/bin/env python3
"""Importa el contenido de la web antigua (IONOS MyWebsite / Duda) al repositorio.

Rastrea todas las páginas internas de https://www.sansebastianmartir.es,
extrae el contenido principal en HTML limpio, descarga imágenes y documentos
alojados en los CDN de IONOS y guarda todo en:

  content/pages/*.json   una ficha por página
  assets/media/*         imágenes y documentos descargados
  content/media.json     mapa URL original -> ruta local

Se ejecuta desde la GitHub Action "Importar web antigua" (import.yml).
Uso local:  python tools/crawl.py [--base https://www.sansebastianmartir.es]
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
from collections import deque
from urllib.parse import urljoin, urlparse, unquote, quote

import requests
from bs4 import BeautifulSoup, NavigableString, Comment, Tag

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES_DIR = os.path.join(ROOT, "content", "pages")
MEDIA_DIR = os.path.join(ROOT, "assets", "media")
MEDIA_MAP = os.path.join(ROOT, "content", "media.json")

SEEDS = [
    "/", "/historia", "/dramon", "/deuniciano", "/dhipolito", "/mensajes",
    "/macroboda", "/catequesis", "/sh", "/asociación-de-la-medalla-milagrosa",
    "/anfe", "/rosario-enfermos", "/tour", "/tv-grande", "/tv-movil", "/confesion", "/ayúdanos",
    "/contacto", "/casarme/-bautizar-a-mi-hijo/a", "/casarme/cursillos",
    "/horarios", "/noticias", "/macroboda-form", "/macroboda-ayuda",
    "/horarios-especiales", "/información", "/camino---confirmación",
]

# Páginas ocultas del editor de IONOS (nombres tal cual); se prueban varias formas de URL
HIDDEN_NAMES = [
    "kiosk", "kiosk_historia", "kiosk_contacta", "kiosk_horarios", "kiosk_noticias",
    "kiosk_detalle_noticias", "kiosk_preguntas", "kiosk_ Ayúdanos", "kiosk_ayudanos",
    "Información", "Horarios de verano", "Horarios especiales", "Contacto", "Preguntas frecuentes",
    "NAVIDAD", "CUARESMA", "SEMANA SANTA 2025", "semana-santa", "CRISTO", "FIESTA San Sebastián",
    "Mes de mayo", "Aviso legal",
    "1º ORATORIO + ALPHA", "2º ORATORIO", "3º ORATORIO", "POSTCOMUNIÓN", "JUNIORS", "LIFETEEN",
    "Confirmación 1ºALPHA", "Confirmación LIFE TEEN", "Life Teen info", "CANCIONES",
    "oratorio", "1-oratorio", "2-oratorio", "3-oratorio", "postcomunion", "confirmacion",
    "Escuela de familias", "Moscatelares", "Mercadillo Benéfico", "SVE", "Tierra Santa", "Candeleda",
    "Camino Santiago", "Camino Santiago - confirmación", "Camino Lebaniego", "Camino Lebaniego JOVENES",
    "Medjugorje", "lebaniego", "camino-lebaniego-jovenes", "camino-santiago-confirmacion",
]


def name_variants(n):
    out = set()
    base = n.strip()
    for v in (base, base.lower()):
        out.add(v)
        out.add(re.sub(r"\s+", "-", v))
        out.add(re.sub(r"[\s_]+", "-", v))
        a = unicodedata.normalize("NFKD", v).encode("ascii", "ignore").decode()
        out.add(re.sub(r"\s+", "-", a))
        out.add(re.sub(r"[^A-Za-z0-9_-]+", "-", a).strip("-"))
        out.add(re.sub(r"[^A-Za-z0-9_-]+", "-", a).strip("-").lower())
        out.add(re.sub(r"[^\w-]+", "-", v, flags=re.U).strip("-"))
        out.add(re.sub(r"[^\w-]+", "-", v, flags=re.U).strip("-").lower())
    return ["/" + x for x in out if x]


CDN_HOSTS = ("website-editor.net", "cdn-website.com", "multiscreensite.com",
             "mywebsite-editor.com", "cloudfront.net")
DOC_EXT = (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".mp3", ".mp4", ".zip")
IMG_EXT = (".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".avif")

KEEP = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "a", "img",
        "strong", "b", "em", "i", "u", "br", "table", "thead", "tbody", "tr",
        "td", "th", "iframe", "blockquote", "hr", "video", "source", "form",
        "input", "textarea", "select", "option", "label", "button", "sup", "sub"}
VOID = {"img", "br", "hr", "input", "source"}
SKIP = {"script", "style", "noscript", "svg", "template", "link", "meta", "head"}
BLOCK = re.compile(r"<(h[1-6]|p|ul|ol|li|table|iframe|blockquote|hr|form|figure|div)\b")
ATTRS = ["href", "src", "alt", "title", "type", "name", "placeholder", "value",
         "action", "method", "target", "allow", "allowfullscreen", "required",
         "colspan", "rowspan", "id", "for", "checked", "selected", "multiple"]

session = requests.Session()
session.headers["User-Agent"] = "Mozilla/5.0 (migracion sansebastianmartir.es)"
media_map = {}


def log(*a):
    print(*a, flush=True)


EXTRA_HOSTS = set()


def is_internal(u, host=""):
    h = urlparse(u).hostname or ""
    if h in EXTRA_HOSTS:
        return True
    return h.endswith("sansebastianmartir.es") and not h.startswith(("noticias.", "antigua."))


def is_cdn(u):
    h = urlparse(u).hostname or ""
    return any(h.endswith(c) for c in CDN_HOSTS)


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^A-Za-z0-9._-]+", "-", s).strip("-").lower()
    return s or "archivo"


def download(url):
    """Descarga un recurso del CDN y devuelve su ruta local (/assets/media/...)."""
    if not url or url.startswith("data:"):
        return url
    url = urljoin("https://www.sansebastianmartir.es/", url)
    key = url.split("?")[0]
    if key in media_map:
        return media_map[key]
    name = slugify(unquote(os.path.basename(urlparse(url).path)))
    base, ext = os.path.splitext(name)
    if not ext:
        ext = ".jpg"
    # nombres únicos pero estables
    h = hashlib.sha1(key.encode()).hexdigest()[:6]
    fname = f"{base[:60]}-{h}{ext}"
    dest = os.path.join(MEDIA_DIR, fname)
    if not os.path.exists(dest):
        try:
            r = session.get(url, timeout=60)
            r.raise_for_status()
            with open(dest, "wb") as f:
                f.write(r.content)
            log("  media", fname, len(r.content))
        except Exception as e:  # noqa
            log("  !! no se pudo descargar", url, e)
            return url
    media_map[key] = "/assets/media/" + fname
    return media_map[key]


def localize_raw(html):
    """Sustituye URLs de CDN dentro de HTML personalizado sin tocar su estructura."""
    def rep(m):
        u = m.group(0).replace("&amp;", "&")
        low = u.split("?")[0].lower()
        if low.endswith(IMG_EXT + DOC_EXT) or "/dms3rep/" in u:
            return download(u)
        return m.group(0)
    return re.sub(r"https?://[^\s\"'()<>]+", lambda m: rep(m) if is_cdn(m.group(0)) else m.group(0), html)


def hidden(el):
    cls = " ".join(el.get("class", []))
    if el.get("data-hidden-on-desktop") == "true" or "dmDesktopHidden" in cls:
        return True
    st = (el.get("style") or "").replace(" ", "").lower()
    return "display:none" in st and el.name not in ("input",)


def simplify(node, out_bgs):
    if isinstance(node, Comment):
        return ""
    if isinstance(node, NavigableString):
        return re.sub(r"\s+", " ", str(node)).replace("<", "&lt;").replace(">", "&gt;")
    if not isinstance(node, Tag):
        return ""
    name = node.name.lower()
    if name in SKIP:
        return ""
    cls = " ".join(node.get("class", []))
    if "dmCustomHtml" in cls or node.get("data-element-type") == "html":
        raw = node.decode_contents().strip()
        if not raw:
            return ""
        return f'\n<div class="custom-html">\n{localize_raw(raw)}\n</div>\n'
    if hidden(node):
        return ""
    st = node.get("style") or ""
    m = re.search(r"background-image:\s*url\(['\"]?([^'\")]+)", st)
    if m:
        out_bgs.append(download(m.group(1)))
    for k in ("data-bg", "data-background-image"):
        if node.get(k):
            out_bgs.append(download(node.get(k)))

    inner = "".join(simplify(c, out_bgs) for c in node.children)

    if name in KEEP:
        attrs = []
        for k in ATTRS:
            v = node.get(k)
            if v is None:
                continue
            if isinstance(v, list):
                v = " ".join(v)
            if k == "type" and name == "a":
                continue
            if name == "img" and k == "src":
                v = node.get("data-src") or v
                if v.startswith("data:") and len(v) > 2000:
                    pass
                v = download(v)
            if name == "a" and k == "href":
                if is_cdn(v):
                    v = download(v)
                elif v.startswith("http") and is_internal(v, ""):
                    p = urlparse(v)
                    v = (p.path or "/") + (("#" + p.fragment) if p.fragment else "")
            if name == "input" and k == "name" and str(v).startswith(("dmform", "label-dmform")):
                pass
            attrs.append(f' {k}="{str(v).replace(chr(34), "&quot;")}"' if v != "" else f" {k}")
        if name == "a" and "dmButtonLink" in cls:
            attrs.append(' class="btn"')
        a = "".join(attrs)
        if name == "img" and not node.get("src") and not node.get("data-src"):
            return ""
        if name in VOID:
            return f"<{name}{a}>"
        if not inner.strip() and name not in ("iframe", "td", "th", "textarea", "video", "a", "option", "select"):
            return ""
        return f"<{name}{a}>{inner}</{name}>"

    if name in ("div", "section", "article", "header", "footer", "figure", "main"):
        if not inner.strip():
            return ""
        if not BLOCK.search(inner) and not re.search(r"<(img|a\s[^>]*class=\"btn\")", inner):
            return f"\n<p>{inner.strip()}</p>\n"
        return f"\n{inner}\n"
    return inner


def clean_html(html):
    html = re.sub(r"\n\s*\n+", "\n", html)
    html = re.sub(r"<p>\s*(&nbsp;| )?\s*</p>", "", html)
    return html.strip()


def form_meta(soup):
    forms = []
    for f in soup.select(".dmContent form"):
        subj = f.find("input", attrs={"name": "dmformsubject"})
        forms.append({"subject": subj.get("value") if subj else "Mensaje desde la web"})
    return forms


def sitemap_paths(base):
    paths = []
    for sm in ("sitemap.xml", "sitemap"):
        try:
            r = session.get(urljoin(base, sm), timeout=60)
            if r.status_code == 200 and "<loc>" in r.text:
                for loc in re.findall(r"<loc>([^<]+)</loc>", r.text):
                    paths.append(unquote(urlparse(loc.strip()).path) or "/")
                log(f"sitemap: {len(paths)} rutas")
                break
        except Exception as e:  # noqa
            log("sitemap error", e)
    return paths


def crawl(base, only_new=False, probe=False):
    os.makedirs(PAGES_DIR, exist_ok=True)
    os.makedirs(MEDIA_DIR, exist_ok=True)
    host = urlparse(base).hostname
    EXTRA_HOSTS.add(host)
    extra = sitemap_paths(base)
    if probe:
        for n in HIDDEN_NAMES:
            extra += name_variants(n)
    q = deque(SEEDS + extra)
    probing = set(extra)
    seen = set()
    variants = {}
    while q:
        path = q.popleft()
        key = unquote(path).rstrip("/").lower() or "/"
        variants.setdefault(key, set()).add(unquote(path).rstrip("/") or "/")
        if key in seen:
            continue
        seen.add(key)
        url = urljoin(base, quote(unquote(path), safe="/-_.~"))
        try:
            r = session.get(url, timeout=60)
        except Exception as e:
            log("!!", path, e)
            continue
        if r.status_code != 200:
            if path not in probing:
                log(r.status_code, path)
            continue
        log(r.status_code, path)
        soup = BeautifulSoup(r.text, "html.parser")
        if path == SEEDS[0] and not soup.select_one(".dmContent"):
            sys.exit("La web de origen ya no es la de IONOS (¿DNS ya cambiadas?). Importación cancelada para no sobrescribir nada.")
        final_path = unquote(urlparse(r.url).path).rstrip("/") or "/"
        for a in soup.find_all("a", href=True):
            h = a["href"].strip()
            if h.startswith(("mailto:", "tel:", "javascript:", "#", "data:")):
                continue
            u = urljoin(r.url, h)
            if is_internal(u, host):
                p = unquote(urlparse(u).path).rstrip("/") or "/"
                if not p.lower().endswith(IMG_EXT + DOC_EXT) and not p.startswith("/_dm"):
                    q.append(p)
        content = soup.select_one(".dmContent") or soup.body
        bgs = []
        html = clean_html(simplify(content, bgs))
        meta = lambda sel: (soup.select_one(sel) or {}).get("content", "") if soup.select_one(sel) else ""
        og = meta('meta[property="og:image"]')
        page = {
            "path": key if key == final_path.lower() else final_path,
            "requested": path,
            "final": final_path,
            "title": (soup.title.string or "").strip() if soup.title else "",
            "description": meta('meta[name="description"]'),
            "og_image": download(og) if og else "",
            "backgrounds": [b for b in dict.fromkeys(bgs) if b],
            "forms": form_meta(soup),
            "is_post": bool(soup.select_one(".dmBlogPost, [data-blog-post], .blog-post")) or bool(soup.select_one('meta[property="og:type"][content="article"]')),
            "date": meta('meta[property="article:published_time"]'),
            "html": html,
        }
        fname = slugify(final_path.strip("/").replace("/", "__")) or "index"
        if only_new and os.path.exists(os.path.join(PAGES_DIR, fname + ".json")):
            log("   (ya importada, no se toca)")
            continue
        page["hidden"] = only_new
        with open(os.path.join(PAGES_DIR, fname + ".json"), "w", encoding="utf-8") as f:
            json.dump(page, f, ensure_ascii=False, indent=1)
        time.sleep(0.2)

    if only_new:
        with open(MEDIA_MAP, "w", encoding="utf-8") as f:
            json.dump(media_map, f, ensure_ascii=False, indent=1, sort_keys=True)
        log(f"Hecho (solo nuevas): {len(seen)} rutas revisadas, {len(media_map)} archivos multimedia")
        return
    # Página del pie y cabecera (una vez, desde la portada)
    r = session.get(base, timeout=60)
    soup = BeautifulSoup(r.text, "html.parser")
    for sel, name in ((".dmFooter", "_footer"), (".dmHeader", "_header")):
        el = soup.select_one(sel)
        if el:
            with open(os.path.join(PAGES_DIR, name + ".json"), "w", encoding="utf-8") as f:
                json.dump({"html": clean_html(simplify(el, []))}, f, ensure_ascii=False, indent=1)

    with open(os.path.join(ROOT, "content", "variants.json"), "w", encoding="utf-8") as f:
        json.dump({k: sorted(v) for k, v in variants.items()}, f, ensure_ascii=False, indent=1)
    with open(MEDIA_MAP, "w", encoding="utf-8") as f:
        json.dump(media_map, f, ensure_ascii=False, indent=1, sort_keys=True)
    log(f"Hecho: {len(seen)} rutas, {len(media_map)} archivos multimedia")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://www.sansebastianmartir.es/")
    ap.add_argument("--only-new", action="store_true", help="no sobrescribir páginas ya importadas")
    ap.add_argument("--probe", action="store_true", help="probar también las páginas ocultas conocidas")
    args = ap.parse_args()
    if os.path.exists(MEDIA_MAP):
        media_map.update(json.load(open(MEDIA_MAP, encoding="utf-8")))
    crawl(args.base, args.only_new, args.probe)
