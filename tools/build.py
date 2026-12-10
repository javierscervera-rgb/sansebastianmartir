#!/usr/bin/env python3
"""Genera la web estática en _site/ a partir de content/ y static/.

  python tools/build.py            # genera _site/
  python -m http.server -d _site   # para verla en local
"""
import html as H
import json
import os
import re
import shutil
import sys
from datetime import date
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "_site")
SITE = json.load(open(os.path.join(ROOT, "site.json"), encoding="utf-8"))
DOMAIN = SITE["url"].rstrip("/")
MEDIA = {}
mp = os.path.join(ROOT, "content", "media.json")
if os.path.exists(mp):
    MEDIA = json.load(open(mp, encoding="utf-8"))
BY_NAME = {}
for k, v in MEDIA.items():
    BY_NAME.setdefault(os.path.basename(k).lower(), v)

ICONS = {
    "news": '<path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5M8 17h3"/>',
    "phone": '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    "tour": '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3ZM3.5 9h17M3.5 15h17"/>',
    "map": '<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    "mail": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    "chat": '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/><path d="M9 10.5c.5 2 2 3.5 4.5 4.5l1.2-1.2"/>',
    "instagram": '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>',
    "calplus": '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
    "youtube": '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5 3-5 3V9Z" fill="currentColor"/>',
}


def icon(name):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + "</svg>")


def media(name, fallback=""):
    """Ruta local de una imagen importada a partir de su nombre original."""
    return BY_NAME.get(name.lower(), fallback)


def esc(s):
    return H.escape(s or "", quote=True)


# ---------------------------------------------------------------- plantilla
def nav_html(current):
    items = []
    for it in SITE["nav"]:
        if "children" in it:
            sub = "".join(f'<li><a href="{esc(c["href"])}"{ext(c["href"])}>{esc(c["label"])}</a></li>' for c in it["children"])
            items.append(f'<li><details><summary>{esc(it["label"])}</summary><ul>{sub}</ul></details></li>')
        else:
            cur = ' aria-current="page"' if it["href"] == current else ""
            items.append(f'<li><a href="{esc(it["href"])}"{cur}{ext(it["href"])}>{esc(it["label"])}</a></li>')
    faq = "".join(f'<li><a href="{esc(h)}"{ext(h)}>{esc(l)}</a></li>' for l, h in SITE.get("faq", []))
    if faq:
        items.insert(0, f'<li class="mobile-only nav-faq"><details><summary>❓ Preguntas frecuentes</summary><ul>{faq}</ul></details></li>')
    return "<ul>" + "".join(items) + "</ul>"


def ext(href):
    return ' target="_blank" rel="noopener"' if href.startswith("http") else ""


def layout(title, body, path="/", description="", image="", extra_head="", body_class=""):
    c = SITE["contact"]
    full_title = SITE["name"] if title in ("", SITE["name"]) else f"{title} · {SITE['name']}"
    desc = description or SITE["description"]
    og = image or media("IMG_5803-1920w.png", SITE["og_image"])
    if og.startswith("/"):
        og = DOMAIN + og
    canonical = DOMAIN + quote(path)
    social = "".join(
        f'<a href="{esc(u)}" target="_blank" rel="noopener" aria-label="{esc(l)}">{icon(i)}</a>'
        for i, l, u in (("instagram", "Instagram", c["instagram"]), ("youtube", "YouTube", c["youtube"]),
                        ("chat", "WhatsApp", c["whatsapp"]), ("news", "Grupo de noticias", c["noticias"])))
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(full_title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{esc(SITE['name'])}">
<meta property="og:title" content="{esc(full_title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{esc(og)}">
<meta property="og:url" content="{esc(canonical)}">
<meta name="theme-color" content="#7a0006">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/css/site.css?v={SITE['_v']}">
{extra_head}
</head>
<body class="{body_class}">
<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header">
 <div class="wrap">
  <a class="brand" href="/"><img class="brand-logo" src="/img/logo-96.png" alt="" width="44" height="44"><span><strong>Parroquia San Sebastián Mártir</strong><small>San Sebastián de los Reyes, Madrid</small></span></a>
  <input type="checkbox" id="nav-toggle" class="nav-toggle" aria-hidden="true">
  <label for="nav-toggle" class="menu-btn" aria-label="Abrir menú"><span></span></label>
  <nav class="nav" aria-label="Principal">{nav_html(path)}</nav>
 </div>
</header>
<main id="contenido">
{body}
</main>
<dialog id="recibe-noticias" class="dlg" aria-labelledby="recibe-noticias-t">
  <h2 id="recibe-noticias-t">Recibe noticias</h2>
  <p>Elige el grupo de WhatsApp al que quieres unirte:</p>
  <div class="dlg-options">
    <a href="{c['noticias']}" target="_blank" rel="noopener" data-close>{icon('news')}<span><strong>Noticias de la Parroquia</strong><small>Nuestro día a día.</small></span></a>
    <a href="{c['noticias2']}" target="_blank" rel="noopener" data-close>{icon('chat')}<span><strong>Más que noticias</strong><small>Documentos, libros, vídeos de interés.</small></span></a>
  </div>
  <button type="button" class="dlg-close" data-close aria-label="Cerrar">×</button>
</dialog>
<footer class="site-footer">
 <div class="wrap">
  <div class="footer-grid">
   <div>
    <h3>Parroquia San Sebastián Mártir</h3>
    <p>En San Sebastián de los Reyes desde hace más de 500 años para llevar la luz de Cristo a nuestro pueblo y al mundo entero.</p>
    <div class="social">{social}</div>
   </div>
   <div>
    <h3>Contacto</h3>
    <ul>
     <li><a href="tel:+34916510258">916 51 02 58</a></li>
     <li><a href="tel:+34644706354">644 70 63 54</a></li>
     <li><a href="mailto:{c['email2']}">{c['email2']}</a></li>
    </ul>
   </div>
   <div>
    <h3>Dónde estamos</h3>
    <ul>
     <li><a href="{c['map_parroquia']}" target="_blank" rel="noopener">La Parroquia</a></li>
     <li><a href="{c['map_centro']}" target="_blank" rel="noopener">Centro Parroquial</a></li>
     <li><a href="/tour">Tour virtual</a></li>
    </ul>
   </div>
   <div>
    <h3>Parroquia</h3>
    <ul>
     <li><a href="/#horarios">Horarios</a></li>
     <li><a href="/contacto">Hablar con un sacerdote</a></li>
     <li><a href="/ayúdanos">Ayúdanos</a></li>
     <li><a href="/noticias">Noticias</a></li>
    </ul>
   </div>
  </div>
  <div class="legal"><span>© {date.today().year} Parroquia San Sebastián Mártir</span><span>Esta web no utiliza cookies de seguimiento.</span></div>
 </div>
</footer>
<script src="/js/site.js?v={SITE['_v']}" defer></script>
<script>document.querySelectorAll("iframe.widget:not(.app)").forEach(function(f){{function fit(){{try{{var d=f.contentDocument;if(d&&d.body){{f.style.height=Math.max(d.body.scrollHeight,d.documentElement.scrollHeight)+"px"}}}}catch(e){{}}}}f.addEventListener("load",function(){{fit();try{{new ResizeObserver(fit).observe(f.contentDocument.body)}}catch(e){{}}setTimeout(fit,1000)}})}})</script>
</body>
</html>
"""


# ---------------------------------------------------------------- contenido
def transform_forms(html, page, next_url=None):
    """Los formularios de IONOS dejan de funcionar fuera de IONOS: se envían con FormSubmit."""
    forms = page.get("forms") or []
    idx = [0]

    def rep(m):
        inner = m.group(1)
        meta = forms[idx[0]] if idx[0] < len(forms) else {}
        idx[0] += 1
        subject = meta.get("subject") or f"Mensaje desde la web ({page.get('title','')})"
        # quitar campos ocultos propios de IONOS
        inner = re.sub(r'<input type="hidden"[^>]*>', "", inner)
        # nombres de campo legibles a partir de la etiqueta anterior
        def name_field(mm):
            tag = mm.group(0)
            return tag
        inner = re.sub(r'<input type="submit"[^>]*>', "", inner)
        inner = re.sub(r"<button[^>]*>.*?</button>", "", inner, flags=re.S)
        labels = re.findall(r"<label[^>]*>(.*?)</label>", inner, flags=re.S)
        n = [0]

        def rename(mm):
            tag = mm.group(0)
            lab = labels[n[0]] if n[0] < len(labels) else f"campo {n[0]+1}"
            n[0] += 1
            lab = re.sub(r"<[^>]+>", "", lab).strip().rstrip(":") or f"campo {n[0]}"
            tag = re.sub(r'\sname="[^"]*"', "", tag)
            return tag.replace("<" + mm.group(1), f'<{mm.group(1)} name="{esc(lab)}" aria-label="{esc(lab)}"', 1)
        inner = re.sub(r'<(input|textarea|select)(?![^>]*type="(?:submit|hidden)")[^>]*>', rename, inner)
        action = SITE["forms"]["action"]
        return (f'<form class="form" action="{action}" method="POST">'
                f'<input type="hidden" name="_subject" value="{esc(subject)}">'
                f'<input type="hidden" name="_next" value="{next_url or DOMAIN + '/gracias'}">'
                f'<input type="hidden" name="_template" value="table">'
                f'<input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">'
                f'{inner}<button type="submit">Enviar</button>'
                f'<p class="form-note">Tus datos solo se usarán para responder a tu mensaje.</p></form>')
    return re.sub(r"<form[^>]*>(.*?)</form>", rep, html, flags=re.S)


def enhance(html):
    html = re.sub(r'\sid="\d+"', "", html)
    html = re.sub(r'(<a\b[^>]*?)\svalue="[^"]*"', r"\1", html)
    html = html.replace("Escriba su subtítulo aquí", "")
    html = re.sub(r"<p>\s*</p>", "", html)
    # negritas pegadas al texto ("lleven<strong>5 años</strong>casados")
    html = re.sub(r"(\w)<(strong|b)>", r"\1 <\2>", html)
    html = re.sub(r"</(strong|b)>(\w)", r"</\1> \2", html)
    html = re.sub(r"<img(?![^>]*loading=)", '<img loading="lazy" decoding="async"', html)
    html = re.sub(r"<iframe(?![^>]*loading=)", '<iframe loading="lazy"', html)
    html = re.sub(r"<table", '<div class="table-wrap"><table', html).replace("</table>", "</table></div>")
    # enlaces vacíos (iconos sin texto de la web antigua)
    html = re.sub(r'<a [^>]*>\s*</a>', "", html)
    # enlaces absolutos a la propia web -> relativos
    html = re.sub(r'href="https?://(?:(?:www\.)?sansebastianmartir\.es|s842464786\.websitebuilder\.online)(/[^"]*)?"', lambda m: f'href="{m.group(1) or "/"}"', html)
    # navegación entre entradas del blog antiguo
    html = re.sub(r'<a href="([^"]+)"[^>]*>\s*<p>&lt; Entrada más antigua</p>\s*</a>', r'<a class="post-prev" href="\1">← Entrada anterior</a>', html)
    html = re.sub(r'<a href="([^"]+)"[^>]*>\s*<p>Entrada más reciente &gt;</p>\s*</a>', r'<a class="post-next" href="\1">Entrada siguiente →</a>', html)
    html = re.sub(r'((?:<a class="post-(?:prev|next)"[^>]*>[^<]*</a>\s*)+)', r'<nav class="post-nav">\1</nav>', html)
    # botones sueltos (uno o varios seguidos) en una fila; en móvil van centrados
    html = re.sub(r"<p>\s*(<a [^>]*class=\"btn\"[^>]*>.*?</a>)\s*</p>", r"\1", html, flags=re.S)
    html = re.sub(r'((?:<a [^>]*class="btn"[^>]*>[^<]*</a>\s*)+)', lambda m: '<div class="btn-row">' + re.sub(r"\s{2,}", " ", m.group(1)).strip() + "</div>", html)
    # nuevas pestañas seguras
    html = re.sub(r'target="_blank"(?![^>]*rel=)', 'target="_blank" rel="noopener"', html)
    return html


WIDGETS = []  # (ruta del archivo, html)


def isolate_widgets(html, path):
    """Los bloques de HTML personalizado son mini-documentos con estilos globales
    (body, *, etc.). Se sirven como archivo propio dentro de un iframe que se
    ajusta solo a su altura, para que no rompan el diseño general."""
    n = [0]

    def rep(raw):
        raw = raw.strip()
        if "<style" not in raw and "<script" not in raw and "<link" not in raw:
            return f'<div class="custom-html">{raw}</div>'
        n[0] += 1
        raw = re.sub(r'https?://(?:(?:www\.)?sansebastianmartir\.es|s842464786\.websitebuilder\.online)(?=/|")', "", raw)
        name = f"/w/{(path.strip('/').replace('/', '__') or 'inicio')}-{n[0]}.html"
        doc = ('<!doctype html><html lang="es"><head><meta charset="utf-8">'
               '<meta name="viewport" content="width=device-width,initial-scale=1">'
               '<base target="_top"><style>html,body{margin:0}</style></head><body>' + raw + "</body></html>")
        WIDGETS.append((name, doc))
        title = re.search(r"<title>(.*?)</title>", raw, flags=re.S)
        t = esc(title.group(1).strip()) if title else "Contenido"
        if "100vh" in raw or "100dvh" in raw:
            return f'<iframe class="widget app" src="{name}" title="{t}"></iframe>'
        return f'<iframe class="widget" src="{name}" title="{t}" loading="lazy" scrolling="no"></iframe>'
    out, i, tag = [], 0, '<div class="custom-html">'
    while True:
        j = html.find(tag, i)
        if j < 0:
            out.append(html[i:])
            break
        out.append(html[i:j])
        k, depth = j + len(tag), 1
        for m in re.finditer(r"<div\b|</div>", html[k:]):
            depth += 1 if m.group(0) == "<div" else -1
            if depth == 0:
                end = k + m.start()
                break
        else:
            end = len(html)
        out.append(rep(html[k:end]))
        i = end + len("</div>")
    return "".join(out)


def first_heading(html):
    m = re.search(r"<h1[^>]*>(.*?)</h1>", html, flags=re.S)
    return re.sub(r"<[^>]+>", "", m.group(1)).strip() if m else ""


def banner_html(path, html, fallback_title=""):
    b = SITE.get("banners", {}).get(path)
    if not b:
        return None, html
    title = b.get("title")
    if title:
        html = re.sub(r"<h1([^>]*)>(.*?)</h1>", r"<h2\1>\2</h2>", html, count=1, flags=re.S)
    else:
        m = re.search(r"<h1[^>]*>(.*?)</h1>", html, flags=re.S) or re.search(r"<h([2-4])[^>]*>(.*?)</h\1>", html, flags=re.S)
        if m and m.group(0).startswith("<h1"):
            title = re.sub(r"<[^>]+>", "", m.group(1)).strip()
        elif m and html.find(m.group(0)) < 600:
            title = re.sub(r"<[^>]+>", "", m.group(2)).strip()
        else:
            m, title = None, (fallback_title or "")
        if m:
            html = html.replace(m.group(0), "", 1)
        if title.isupper():
            title = title.capitalize()
    sub = f'<p>{esc(b["sub"])}</p>' if b.get("sub") else ""
    img = media(b["img"], b["img"])
    cls = "page-banner low" if b.get("low") else "page-banner"
    out = (f'<header class="{cls}"><img src="{esc(img)}" alt="" fetchpriority="high" decoding="async" '
           f'style="object-position:{esc(b.get("pos", "center"))}"><div class="wrap"><h1>{esc(title)}</h1>{sub}</div></header>')
    return out, html


MACRO_FORM = """<form class="form" id="form-macroboda" action="{action}" method="POST" data-sheet="{endpoint}">
<input type="hidden" name="_subject" value="Inscripción 4ª Macroboda">
<input type="hidden" name="_next" value="{domain}/gracias">
<input type="hidden" name="_template" value="table">
<input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<h3 style="margin-top:0">Formulario de inscripción</h3>
<label for="mb1">Nombre y apellidos (contrayente 1)</label><input id="mb1" name="Nombre y apellidos (contrayente 1)" required autocomplete="name">
<label for="mb2">Nombre y apellidos (contrayente 2)</label><input id="mb2" name="Nombre y apellidos (contrayente 2)" required>
<label for="mb3">Teléfono</label><input id="mb3" type="tel" name="Teléfono" required autocomplete="tel">
<label for="mb4">Correo electrónico</label><input id="mb4" type="email" name="Correo electrónico" required autocomplete="email">
<label for="mb5">Localidad de residencia</label><input id="mb5" name="Localidad de residencia" required>
<label for="mb6">Situación actual</label><select id="mb6" name="Situación actual" required><option value="">Elige una opción</option><option>Casados por lo civil</option><option>Viviendo juntos</option><option>Otra</option></select>
<label for="mb7">Años de convivencia</label><input id="mb7" type="number" min="0" max="80" name="Años de convivencia" required>
<label for="mb8">¿Quién está bautizado?</label><select id="mb8" name="¿Quién está bautizado?" required><option value="">Elige una opción</option><option>Los dos</option><option>Solo uno de los dos</option><option>Ninguno</option></select>
<label for="mb9">Parroquia y localidad de bautismo</label><input id="mb9" name="Parroquia y localidad de bautismo">
<label for="mb10">Comentarios</label><textarea id="mb10" name="Comentarios"></textarea>
<button type="submit">Enviar inscripción</button>
<p class="form-note">Tus datos solo se usarán para gestionar tu inscripción en la Macroboda.</p>
<p class="form-ok" hidden>¡Gracias! Hemos recibido vuestra inscripción. Nos pondremos en contacto con vosotros.</p>
</form>"""


def page_body(page, crumbs):
    html = isolate_widgets(page["html"], page["final"])
    html = enhance(transform_forms(html, page))
    html = html.replace("<!--FORM:macroboda-->", MACRO_FORM.format(
        action=SITE["forms"]["action"], endpoint=SITE["forms"].get("macroboda_endpoint", ""), domain=DOMAIN))
    banner, html = banner_html(page["final"], html, page.get("_title", ""))
    title = page.get("title") or ""
    has_h1 = "<h1" in html
    is_custom = "custom-html" in html and len(re.sub(r"<[^>]+>", "", html)) < 200
    wide = " wide" if ("custom-html" in html or "<iframe" in html) else ""
    head = ""
    if not has_h1 and title and title != SITE["name"]:
        head = f"<h1>{esc(title)}</h1>"
    elif not has_h1:
        # sin título propio: el primer encabezado pasa a ser el título de la página
        html = re.sub(r"<h([2-4])([^>]*)>(.*?)</h\1>", lambda m: f"<h1{m.group(2)}>{m.group(3)}</h1>", html, count=1, flags=re.S)
    crumb = ""
    if crumbs:
        crumb = '<nav class="crumbs" aria-label="Migas"><a href="/">Inicio</a>' + "".join(
            f' / <a href="{esc(h)}">{esc(l)}</a>' for l, h in crumbs) + "</nav>"
    if banner:
        if crumb:
            banner = banner.replace('<div class="wrap">', '<div class="wrap">' + crumb, 1)
        return f'{banner}<article class="prose{wide}">{html}</article>'
    return f'<div class="page-hero"><div class="wrap">{crumb}</div></div><article class="prose{wide}">{head}{html}</article>'


def out_path(path):
    p = path.strip("/")
    return os.path.join(OUT, p, "index.html") if p else os.path.join(OUT, "index.html")


BASE = os.environ.get("BASE_PATH", SITE.get("base_path", "")).rstrip("/")


def rebase(content):
    if not BASE:
        return content
    content = re.sub(r'((?:href|src|action|data-link|content="0;url)=["\']?)/(?!/)', r"\1" + BASE + "/", content)
    content = re.sub(r'url=/(?!/)', "url=" + BASE + "/", content)
    content = content.replace('"/tv-grande"', f'"{BASE}/tv-grande"').replace('"/tv-movil"', f'"{BASE}/tv-movil"')
    return content


NEWS_RE = re.compile(r'<a ((?:(?!data-dialog)[^>])*?href="https://chat\.whatsapp\.com/IkOvkPmhPPcJsQI0K1xrUO[^"]*")')


def write(path, content):
    if 'id="recibe-noticias"' in content:
        content = NEWS_RE.sub(r'<a data-dialog="recibe-noticias" \1', content)
        content = re.sub(r'<a data-dialog="recibe-noticias" ([^>]*data-close)', r'<a \1', content)
    content = rebase(content)
    fp = out_path(path)
    os.makedirs(os.path.dirname(fp), exist_ok=True)
    with open(fp, "w", encoding="utf-8") as f:
        f.write(content)


def redirect(to):
    return (f'<!doctype html><meta charset="utf-8"><title>Redirigiendo…</title>'
            f'<link rel="canonical" href="{esc(to)}"><meta name="robots" content="noindex">'
            f'<meta http-equiv="refresh" content="0;url={esc(to)}">'
            f'<p>Esta página se ha movido a <a href="{esc(to)}">{esc(to)}</a>.</p>')


def crumbs_for(path):
    for it in SITE["nav"]:
        for c in it.get("children", []):
            if c["href"].lower() == path.lower() and it.get("href"):
                return [(it["label"], it["href"])]
    if re.match(r"^/\d", path) or path.startswith("/-sagrario"):
        return [("Tour virtual", "/tour")]
    return []


# ---------------------------------------------------------------- portada
def home():
    tpl = open(os.path.join(ROOT, "templates", "home.html"), encoding="utf-8").read()
    tpl = re.sub(r"\{\{icon:(\w+)\}\}", lambda m: icon(m.group(1)), tpl)
    tpl = re.sub(r"\{\{media:([^|}]+)\|([^}]*)\}\}", lambda m: media(m.group(1), m.group(2)), tpl)
    for k, v in SITE["contact"].items():
        tpl = tpl.replace("{{" + k + "}}", v)
    tpl = tpl.replace("{{sheet}}", SITE["news_sheet"])
    script = ""
    hero = media("IMG_5803-1920w.png", "")
    pre = f'<link rel="preload" as="image" href="{hero}">' if hero else ""
    return layout("", tpl, "/", extra_head=pre + script, body_class="home")


# ---------------------------------------------------------------- kiosco
def kiosk_page(page):
    """Pantallas del kiosco táctil: a pantalla completa, sin cabecera ni pie,
    sin scroll y sin zoom. Su HTML propio va directo en la página (no en iframes)."""
    html = page["html"]
    # el primer bloque de la web antigua solo ocultaba la cabecera/pie de IONOS
    html = re.sub(r'<div class="custom-html">\s*<style>/\* Ocultar cabecera y pie \*/.*?</style>\s*</div>', "", html, count=1, flags=re.S)
    html = re.sub(r'<div class="custom-html">', '<div class="k-block">', html)
    # restos sueltos de la web antigua («>» o «1>» entre etiquetas)
    html = re.sub(r'(</(?:style|div|title)>|<meta[^>]*>)\s*\d?(?:>|&gt;)\s*(?=<)', r"\1\n", html)
    # formularios de IONOS -> FormSubmit; tras enviar vuelve a la portada del kiosco
    html = transform_forms(html, page, next_url=DOMAIN + "/kiosk")
    html = re.sub(r"(\w)<(strong|b)>", r"\1 <\2>", html)
    html = re.sub(r"</(strong|b)>(\w)", r"</\1> \2", html)
    html = re.sub(r'\sid="\d+"', "", html)
    title = page.get("title") or "Kiosco"
    tpl = os.path.join(ROOT, "templates", "kiosk", page["final"].strip("/") + ".html")
    if os.path.exists(tpl):
        html = open(tpl, encoding="utf-8").read().replace("{action}", SITE["forms"]["action"]).replace("{domain}", DOMAIN).replace("{contacto}", SITE["forms"].get("contacto_endpoint", ""))
        # {{extra:/ruta}} mete el cuerpo de una página de templates/extra/ (p. ej. /kiosk-roma)
        html = re.sub(r"\{\{extra:([^}]+)\}\}", lambda m: extra_body(m.group(1).strip()), html)
        blocks = []
    # ¿la última pieza ya está pensada para llenar la pantalla (iframe / 100vh)?
    blocks = html.split('<div class="k-block">')
    fill = len(blocks) > 1 and ("100vh" in blocks[-1] or "100dvh" in blocks[-1])
    mode = "k-fill"
    if os.path.exists(tpl):
        mode = "k-fitmode"
    elif not fill:
        # contenido normal: cabecera fija (REGRESAR + título) y el resto se ajusta a la pantalla
        m = re.match(r"\s*((?:<div class=\"k-block\">(?:(?!<div class=\"k-block\">).)*?</script>\s*</div>\s*)*)"
                     r"((?:<a [^>]*class=\"btn\"[^>]*>.*?</a>\s*)?(?:<h1[^>]*>.*?</h1>)?)", html, flags=re.S)
        head = (m.group(1) + m.group(2)) if m else ""
        rest = html[len(head):] if m else html
        text_only = '<div class="k-block">' not in rest or not re.search(r'<div class="k-block">(?:(?!</script>).)*?<(?:div|section|ul|a|img)', rest, flags=re.S)
        plain = re.sub(r"<script.*?</script>|<style.*?</style>|<[^>]+>", "", rest, flags=re.S)
        cols = " k-cols" if len(plain.strip()) > 1500 else ""
        html = f'{head}<div class="k-fit"><div class="k-inner{cols}">{rest}</div></div>'
        mode = "k-fitmode"
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,minimum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#000000">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<title>{esc(title)}</title>
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="stylesheet" href="/css/site.css?v={SITE['_v']}">
<style>
html,body{{margin:0;padding:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:manipulation;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}}
body{{background:#fff}}
.k-body{{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;height:100vh;height:100dvh}}
.k-body>*{{flex:none}}
.k-body>.k-block:last-child{{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}}
.k-body>.k-block:last-child>*:not(script):not(style):not(meta):not(title){{flex:1 1 auto;min-height:0}}
.k-body>.k-block:last-child iframe{{height:100%!important;width:100%;border:0}}
.k-body>h1{{margin:.3em 20px .1em;font-size:clamp(1.6rem,3.5vw,2.8rem)}}
.k-body>p{{margin:0 20px .4em}}
.k-body>a.btn{{align-self:flex-start;margin:16px 20px 0}}
.k-body>p,.k-body>ul,.k-body>ol,.k-body>h2,.k-body>h3,.k-body>h4{{margin-left:20px;margin-right:20px}}
.k-body>h2,.k-body>h3,.k-body>h4{{margin-top:.6em;margin-bottom:.3em}}
.k-body>.form{{margin:12px 20px;max-width:720px;width:calc(100% - 40px);align-self:center}}
.kiosk .form{{grid-template-columns:max-content 1fr;gap:8px 16px;padding:16px 20px;align-items:center;max-width:760px;margin:10px auto;width:calc(100% - 40px)}}
.kiosk .form label{{margin:0}}
.kiosk .form textarea{{min-height:80px}}
.kiosk .form button,.kiosk .form .form-note{{grid-column:1/-1;justify-self:center;margin:4px 0 0}}
img{{-webkit-user-drag:none}}
/* modo ajuste: todo el contenido cabe en la pantalla */
.k-fitmode .k-fit{{flex:1 1 auto;min-height:0;overflow:hidden;position:relative}}
.k-fitmode .k-inner{{padding:4px 20px 12px;transform-origin:top center}}
.k-cols{{column-width:340px;column-gap:36px;column-fill:balance}}
.k-cols>*,.k-cols .k-block{{break-inside:avoid}}
.k-cols iframe{{max-width:100%}}
.k-cols h1,.k-cols h2,.k-cols h3,.k-cols h4{{break-after:avoid;margin-top:.4em}}
.k-cols ul,.k-cols ol{{padding-left:1.2em}}
.k-cols li{{break-inside:avoid}}
.k-fitmode #noticias-contenedor{{max-width:none!important;display:grid!important;grid-template-columns:repeat(2,1fr);gap:16px!important}}
.k-fitmode .k-block body,.k-fitmode .tab-container{{padding:0!important;max-width:none!important}}
/* Ayúdanos (kiosco) */
.ka-top{{display:flex;gap:24px;align-items:flex-start;padding:14px 24px 6px}}
.ka-top .btn{{flex:none;margin-top:10px}}
.ka-top h1{{margin:0 0 .15em;font-size:clamp(1.8rem,3.2vw,2.8rem)}}
.ka-top p{{margin:0;color:#5f5a5a;max-width:1100px}}
.ka-grid{{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:20px;align-items:start}}
.ka-col{{background:#faf8f6;border:1px solid #ece7e4;border-radius:18px;padding:16px 18px}}
.ka-col h2{{margin:0 0 .4em;font-size:1.35rem;color:#7a0006}}
.ka-col p{{margin:0 0 .6em;font-size:.95rem}}
.ka-form{{grid-template-columns:1fr 1fr!important;gap:6px 12px!important;padding:12px!important;margin:8px 0 0!important;background:#fff}}
.ka-form label{{display:flex;flex-direction:column;gap:3px;font-size:.8rem;margin:0}}
.ka-form label.wide{{grid-column:1/-1}}
.ka-form input,.ka-form select{{padding:8px 10px!important;font-size:.95rem}}
.ka-form button{{grid-column:1/-1;justify-self:center}}
.ka-iban{{background:#fff;border:1px solid #ece7e4;border-radius:14px;padding:10px 14px}}
.ka-donorbox{{width:100%;height:400px;border:0;border-radius:12px;background:#fff}}
.ka-col .bizum{{max-width:none;margin:0 0 10px;padding:12px 18px}}
.ka-col .bizum img{{width:110px;height:auto;margin:0;box-shadow:none;border-radius:0}}
.ka-col .bizum span{{font-size:1.25rem}}
.ka-obj{{margin:0}}
.ka-obj dt{{font-weight:700;color:#1d1a1a;margin-top:.55em}}
.ka-obj dd{{margin:.1em 0 0;font-size:.9rem;color:#5f5a5a}}
</style>
</head>
<body class="kiosk {mode}">
<main class="k-body">
{html}
</main>
<script>
/* Kiosco: sin zoom (pellizco, doble toque, Ctrl+rueda) y sin menú contextual */
(function(){{
  ["gesturestart","gesturechange","gestureend"].forEach(function(e){{document.addEventListener(e,function(ev){{ev.preventDefault();}},{{passive:false}});}});
  document.addEventListener("touchmove",function(e){{if(e.touches&&e.touches.length>1)e.preventDefault();}},{{passive:false}});
  var last=0;document.addEventListener("touchend",function(e){{var n=Date.now();if(n-last<350)e.preventDefault();last=n;}},{{passive:false}});
  document.addEventListener("wheel",function(e){{if(e.ctrlKey)e.preventDefault();}},{{passive:false}});
  document.addEventListener("keydown",function(e){{if((e.ctrlKey||e.metaKey)&&["+","-","=","0"].indexOf(e.key)>-1)e.preventDefault();}});
  document.addEventListener("contextmenu",function(e){{e.preventDefault();}});
  /* Ajustar el contenido para que quepa entero en la pantalla */
  var fit=document.querySelector(".k-fit"), inner=fit&&fit.querySelector(".k-inner");
  if(!inner)return;
  var busy=false;
  function ajustar(){{
    if(busy)return;busy=true;
    var H=fit.clientHeight, lo=0.3, hi=1, z=1;
    inner.style.zoom=1;
    if(inner.scrollHeight<=H){{busy=false;return;}}
    for(var i=0;i<12;i++){{z=(lo+hi)/2;inner.style.zoom=z;
      if(inner.scrollHeight*z<=H)lo=z;else hi=z;}}
    inner.style.zoom=lo;busy=false;
  }}
  window.addEventListener("load",ajustar);window.addEventListener("resize",ajustar);
  new MutationObserver(function(){{clearTimeout(window.__kt);window.__kt=setTimeout(ajustar,150);}}).observe(inner,{{childList:true,subtree:true}});
  inner.addEventListener("load",function(){{clearTimeout(window.__kt);window.__kt=setTimeout(ajustar,150);}},true);
  ajustar();
}})();
</script>
</body>
</html>
"""


# ---------------------------------------------------------------- noticias
def ordered_posts(pages):
    """Entradas del blog antiguo (sin las fichas del tour), de más reciente a más antigua,
    siguiendo los enlaces «Entrada más antigua» que tenía cada una."""
    by = {p["final"]: p for p in pages}
    older = {}
    for p in pages:
        m = re.search(r'<a href="([^"]+)"[^>]*>\s*<p>&lt; Entrada más antigua', p["html"])
        if m:
            older[p["final"]] = m.group(1).rstrip("/")
    has_newer = set(older.values())
    chain, seen = [], set()
    for start in [k for k in older if k not in has_newer] + list(by):
        cur = start
        while cur and cur in by and cur not in seen:
            seen.add(cur)
            chain.append(by[cur])
            cur = older.get(cur)
    is_tour = lambda p: re.match(r"^/(\d|-sagrario)", p["final"])
    return [p for p in chain if p.get("is_post") and not is_tour(p) and not p.get("hidden")]


def post_card(p):
    title = (p.get("title") or "").strip()
    if title.isupper():
        title = title.capitalize()
    img = p.get("og_image") or ""
    m = re.search(r"<p>(.*?)</p>", p["html"], flags=re.S)
    txt = re.sub(r"<[^>]+>|\s+", " ", m.group(1)).strip() if m else ""
    if len(txt) > 130:
        txt = txt[:127].rsplit(" ", 1)[0] + "…"
    pic = f'<img src="{esc(img)}" alt="" loading="lazy" decoding="async">' if img else ""
    return (f'<a class="post-card" href="{esc(p["final"])}">{pic}'
            f'<span><strong>{esc(title)}</strong><small>{esc(txt)}</small></span></a>')


def noticias(pages):
    posts = "".join(post_card(p) for p in ordered_posts(pages))
    c = SITE["contact"]
    destacados = [
        ("/cristo", "photo-2025-04-04-11-50-51-6ec39180-1920w.jpg", "Fiestas del Cristo", "Fiestas del Santísimo Cristo de los Remedios"),
        ("/catequesis", "2-8e4eb9e0-1920w.jpg", "Inscripciones a Catequesis", "Comunión y Confirmación"),
        ("https://www.alphaensanse.es/me-quiero-apuntar", "PHOTO-2026-07-17-13-12-27-1920w.jpg", "Inscripciones Alpha 2027", "¿Y si te haces grandes preguntas?"),
        ("/verano-con-el", "118292-1920w.jpeg", "Un verano con Él", "Recursos para vivir un verano cristiano"),
        ("/ayúdanos", "116568-1920w.jpeg", "¡Ayúdanos!", "La parroquia necesita tu ayuda"),
        ("/confesion", "125685-1920w.jpeg", "¿Te quieres confesar?", "Recursos y ayudas para recibir el sacramento"),
    ]
    cards = "".join(
        f'<a class="card" href="{esc(h)}"{ext(h)}><img src="{esc(media(i))}" alt="" loading="lazy" decoding="async">'
        f'<div class="card-body"><h3>{esc(t)}</h3><p>{esc(d)}</p></div></a>' for h, i, t, d in destacados)
    body = f"""<div class="page-hero news-hero"><div class="wrap">
<span class="eyebrow">Actualidad parroquial</span>
<h1>Noticias</h1>
<p class="lead">Lo que está pasando en la Parroquia: convocatorias, celebraciones y actividades.</p>
<div class="btn-row"><a class="btn" href="{esc(c['noticias'])}" target="_blank" rel="noopener">Recibir noticias por WhatsApp</a></div>
</div></div>
<section class="section tight"><div class="wrap">
<h2 class="section-title">Últimas noticias</h2>
<div class="news news-full carousel" id="noticias-contenedor" data-sheet="{SITE['news_sheet']}" data-range="A2:G200" data-max="12" data-full>
<div id="noticias-estado">Cargando noticias…</div></div>
</div></section>
<section class="section alt tight"><div class="wrap">
<h2 class="section-title">Destacados</h2>
<div class="cards carousel">{cards}</div>
</div></section>
<section class="section tight"><div class="wrap">
<h2 class="section-title">Archivo de noticias</h2>
<div class="post-list">{posts}</div>
</div></section>"""
    return layout("Noticias", body, "/noticias", "Noticias y actividades de la Parroquia San Sebastián Mártir")


# ---------------------------------------------------------------- imágenes
def optimize_media():
    src = os.path.join(ROOT, "assets", "media")
    dst = os.path.join(OUT, "assets", "media")
    os.makedirs(dst, exist_ok=True)
    if not os.path.isdir(src):
        return
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for name in os.listdir(src):
        s, d = os.path.join(src, name), os.path.join(dst, name)
        low = name.lower()
        if Image and low.endswith((".jpg", ".jpeg", ".png", ".webp")):
            try:
                im = Image.open(s)
                im.load()
                if im.width > 1600:
                    im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
                if low.endswith((".jpg", ".jpeg")):
                    im.convert("RGB").save(d, "JPEG", quality=80, optimize=True, progressive=True)
                elif low.endswith(".png"):
                    im.save(d, "PNG", optimize=True)
                else:
                    im.save(d, "WEBP", quality=80)
                if os.path.getsize(d) > os.path.getsize(s):
                    shutil.copy2(s, d)
                continue
            except Exception as e:  # noqa
                print("  aviso imagen", name, e)
        shutil.copy2(s, d)


# ---------------------------------------------------------------- páginas sueltas
# Páginas hechas a mano en templates/extra/. Las "ocultas" no salen en el menú ni en el sitemap.
# (ruta, plantilla, título, descripción, opciones)
EXTRA_PAGES = [
    ("/nuevos-vecinos", "nuevos-vecinos.html", "Nuevos vecinos",
     "Ayúdanos a llegar a todos los vecinos de las zonas nuevas de la parroquia.",
     {"static": "nuevos-vecinos", "endpoint": "nuevos_vecinos_endpoint"}),
    ("/nuevos-vecinos/admin", "nuevos-vecinos-admin.html", "Nuevos vecinos · administración", "",
     {"static": "nuevos-vecinos", "endpoint": "nuevos_vecinos_endpoint"}),
    ("/peregrinacion-roma", "peregrinacion-roma.html", "Peregrinación parroquial a Roma 2027",
     "Del 14 al 16 de junio de 2027 peregrinamos a Roma para hermanarnos con la Basílica de San Sebastián "
     "Extramuros. Preinscripción sin compromiso económico.",
     {"static": "peregrinacion-roma", "endpoint": "roma_endpoint", "public": True,
      "image": "/peregrinacion-roma/og.jpg", "abre": "2026-12-06"}),
]


def extra_body(path):
    """Cuerpo (ya con sus datos) de una página de EXTRA_PAGES."""
    import hashlib
    forms = SITE.get("forms", {})
    for p, tpl, _t, _d, opt in EXTRA_PAGES:
        if p != path:
            continue
        d = os.path.join(ROOT, "static", opt["static"])
        h = hashlib.sha1()
        for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            h.update(open(os.path.join(d, fn), "rb").read())
        v = h.hexdigest()[:8]
        body = open(os.path.join(ROOT, "templates", "extra", tpl), encoding="utf-8").read()
        return (body.replace("{{endpoint}}", esc(forms.get(opt["endpoint"], ""))).replace("{{v}}", v)
                .replace("{{respaldo}}", esc(forms.get("action", "").replace("formsubmit.co/", "formsubmit.co/ajax/")))
                .replace("{{abre}}", esc(opt.get("abre", ""))))
    raise KeyError(path)


def extra_pages():
    publicas = []
    for path, tpl, title, desc, opt in EXTRA_PAGES:
        body = extra_body(path)
        head = "" if opt.get("public") else '<meta name="robots" content="noindex,nofollow">'
        write(path, layout(title, body, path, desc, opt.get("image", ""), extra_head=head))
        if opt.get("public"):
            publicas.append(path)
    return publicas


# ---------------------------------------------------------------- main
def main():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    import hashlib
    SITE["_v"] = hashlib.sha1((open(os.path.join(ROOT, "static", "css", "site.css")).read()
                               + open(os.path.join(ROOT, "static", "js", "site.js")).read()).encode()).hexdigest()[:8]
    shutil.copytree(os.path.join(ROOT, "static"), OUT, dirs_exist_ok=True)
    optimize_media()

    pages_dir = os.path.join(ROOT, "content", "pages")
    variants = {}
    vp = os.path.join(ROOT, "content", "variants.json")
    if os.path.exists(vp):
        variants = json.load(open(vp, encoding="utf-8"))
    urls = ["/"]
    written = {"/"}
    pages = []
    for fn in sorted(os.listdir(pages_dir)) if os.path.isdir(pages_dir) else []:
        if fn.startswith("_") or not fn.endswith(".json"):
            continue
        pages.append(json.load(open(os.path.join(pages_dir, fn), encoding="utf-8")))

    for p in pages:
        path = p["final"]
        if path == "/" or path in SITE.get("skip", []):
            continue
        if path.lower().startswith("/kiosk"):
            write(path, kiosk_page(p))
            written.add(path)
            continue
        override = os.path.join(ROOT, "templates", "pages", path.strip("/").replace("/", "__") + ".html")
        title = p.get("title") or ""
        navl = {c["href"].lower(): c["label"] for it in SITE["nav"] for c in it.get("children", []) + [it] if c.get("href")}
        if title in ("", SITE["name"]) and path.lower() in navl:
            title = navl[path.lower()]
        if title in ("", SITE["name"]):
            m = re.search(r"<h[1-4][^>]*>(.*?)</h[1-4]>", p["html"], flags=re.S)
            title = re.sub(r"<[^>]+>|\s+", " ", m.group(1)).strip().capitalize() if m else title
        p["_title"] = title if title != SITE["name"] else ""
        if os.path.exists(override):
            body = open(override, encoding="utf-8").read().replace("{{cal}}", icon("calplus"))
        else:
            body = page_body(p, crumbs_for(path))
        robots = '<meta name="robots" content="noindex">' if p.get("hidden") else ""
        write(path, layout(title, body, path, p.get("description"), p.get("og_image"), extra_head=robots))
        written.add(path)
        if not p.get("hidden"):
            urls.append(path)

    # variantes de mayúsculas/minúsculas y redirecciones (Duda no distingue)
    for p in pages:
        for v in [p["requested"]] + variants.get(p["requested"].lower(), []) + variants.get(p["path"], []):
            v = v.rstrip("/") or "/"
            if v not in written and v != p["final"]:
                write(v, redirect(p["final"]))
                written.add(v)
    for src, to in SITE.get("redirects", {}).items():
        if src not in written:
            write(src, redirect(to))
            written.add(src)

    write("/", home())
    write("/noticias", noticias(pages))
    for name, doc in WIDGETS:
        fp = os.path.join(OUT, name.lstrip("/"))
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        with open(fp, "w", encoding="utf-8") as f:
            f.write(rebase(doc))
    gracias = ('<div class="page-hero"></div><article class="prose" style="text-align:center">'
               '<h1>¡Gracias!</h1><p>Hemos recibido tu mensaje. Te responderemos lo antes posible.</p>'
               '<p><a class="btn" href="/">Volver al inicio</a></p></article>')
    write("/gracias", layout("Gracias", gracias, "/gracias"))
    urls += extra_pages()
    nf = ('<div class="page-hero"></div><article class="prose" style="text-align:center">'
          '<h1>Página no encontrada</h1><p>La página que buscas no existe o ha cambiado de dirección.</p>'
          '<p><a class="btn" href="/">Ir al inicio</a> <a class="btn ghost" href="/contacto">Contactar</a></p></article>')
    with open(os.path.join(OUT, "404.html"), "w", encoding="utf-8") as f:
        f.write(layout("Página no encontrada", nf, "/404"))

    with open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for u in urls:
            f.write(f"<url><loc>{DOMAIN}{quote(u)}</loc></url>\n")
        f.write("</urlset>\n")
    with open(os.path.join(OUT, "robots.txt"), "w") as f:
        f.write(f"User-agent: *\nAllow: /\nSitemap: {DOMAIN}/sitemap.xml\n")
    with open(os.path.join(OUT, "CNAME"), "w") as f:
        f.write(SITE["cname"] + "\n")
    open(os.path.join(OUT, ".nojekyll"), "w").close()
    print(f"Generadas {len(written)} rutas en _site/")


if __name__ == "__main__":
    main()
