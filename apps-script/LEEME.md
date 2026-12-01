# Nuevos vecinos · conexión con Google Sheets

La página `/nuevos-vecinos` (sin enlace en el menú) guarda los registros en una hoja de Google
mediante un pequeño script. Se instala una sola vez:

1. Crea una hoja de cálculo nueva en Google Drive (por ejemplo «Nuevos vecinos»).
2. En la hoja: **Extensiones → Apps Script**. Borra lo que haya y pega el contenido de
   `nuevos-vecinos.gs`.
3. Cambia la línea `var CLAVE_ADMIN = 'cambia-esta-clave';` por la clave que quieras para el panel.
4. Guarda (icono del disquete). En el desplegable de funciones elige **configurar** y pulsa
   **Ejecutar**. Google pedirá permisos: acéptalos (es tu propio script). Se crean las pestañas
   *Registros* y *Manzanas*.
5. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Pulsa *Implementar* y copia la URL que termina en `/exec`.
6. En el repositorio, edita `site.json` y pega esa URL en `"nuevos_vecinos_endpoint"`.
   Al guardar, la web se publica sola.

Si más adelante cambias el script, usa **Implementar → Gestionar implementaciones → editar (lápiz)
→ Versión: nueva** para que la URL siga siendo la misma.

## Uso

- Página para los voluntarios: `https://www.sansebastianmartir.es/nuevos-vecinos`
- Panel: `https://www.sansebastianmartir.es/nuevos-vecinos/admin` (pide la clave)
- La pestaña **Registros** se puede consultar directamente; las columnas `casa` y `buzoneo`
  contienen los códigos de manzana (M044 = bloque 44).
- La pestaña **Manzanas** guarda las correcciones hechas desde el panel (viviendas, si se puede
  elegir o no).

## Mapa

El mapa y la estimación de viviendas salen de `data/nuevos-vecinos/` (OpenStreetMap). Si se
actualizan esos archivos, regenera con `python tools/nuevos_vecinos.py`.
