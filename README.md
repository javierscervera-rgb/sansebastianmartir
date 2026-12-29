# Parroquia San Sebastián Mártir — web

Web estática de [sansebastianmartir.es](https://www.sansebastianmartir.es), migrada desde IONOS MyWebsite y publicada con GitHub Pages.

## Cómo está organizada

| Carpeta / archivo | Qué contiene |
|---|---|
| `site.json` | Datos generales: menú, teléfonos, correos, enlaces, redirecciones, correo de los formularios |
| `templates/home.html` | La portada (horarios, destacados, preguntas frecuentes) |
| `templates/pages/*.html` | Páginas hechas a mano que sustituyen a la importada (p. ej. `tour.html`) |
| `content/pages/*.json` | El contenido de cada página importado de la web antigua (HTML en el campo `html`) |
| `assets/media/` | Imágenes y documentos descargados de la web antigua |
| `static/` | CSS, JS, favicon |
| `static/pantalla/` | Tablón vertical de la tele de la entrada (`/pantalla`, oculta). El contenido se cambia en `pantalla.json`; las fotos van en `fotos/` |
| `tools/build.py` | Genera la web en `_site/` |
| `templates/extra/` | Páginas ocultas hechas a mano (p. ej. `/nuevos-vecinos`) |
| `apps-script/` | Scripts de Google Sheets (ver `apps-script/LEEME.md`) |
| `tools/crawl.py` | Importador de la web antigua (solo útil mientras siga en IONOS) |

## Editar contenidos

- **Noticias de la portada**: se siguen leyendo de la misma hoja de Google Sheets que antes; basta con editar la hoja.
- **Horarios**: `templates/home.html` (cambian solos a horario de verano en julio y agosto).
- **Una página**: edita el campo `html` de su archivo en `content/pages/`.
- **Menú, teléfonos, correos**: `site.json`.

Cada cambio en la rama `main` publica la web automáticamente (pestaña *Actions → Publicar web*).

## Probar en local

```bash
pip install pillow
python tools/build.py
python -m http.server -d _site 8000
```

(En local pon `BASE_PATH=` delante si `site.json` tiene `base_path`: `BASE_PATH= python tools/build.py`.)

## Formularios

Se envían con [FormSubmit](https://formsubmit.co) a `secretaria@sansebastianmartir.es`. La primera vez que alguien envíe un formulario llegará un correo de activación a ese buzón: hay que pulsar el botón de confirmación una sola vez.

Consulta `MIGRACION.md` para el cambio de DNS.
