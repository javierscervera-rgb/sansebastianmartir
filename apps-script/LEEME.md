# Nuevos vecinos · conexión con Google Sheets

La página `/nuevos-vecinos` (sin enlace en el menú) guarda los registros en una hoja de Google
mediante un pequeño script. Se instala una sola vez:

1. Crea una hoja de cálculo nueva en Google Drive (por ejemplo «Nuevos vecinos»).
2. En la hoja: **Extensiones → Apps Script**. Borra lo que haya y pega el contenido de
   `nuevos-vecinos.gs`.
3. Guarda (icono del disquete). En el desplegable de funciones elige **configurar** y pulsa
   **Ejecutar**. Google pedirá permisos: acéptalos (es tu propio script). Se crean las pestañas
   *Registros*, *Manzanas* y *Panel* (con la clave del panel, generada al azar).
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Pulsa *Implementar* y copia la URL que termina en `/exec`.
5. En el repositorio, edita `site.json` y pega esa URL en `"nuevos_vecinos_endpoint"`.
   Al guardar, la web se publica sola.

Si más adelante cambias el script, usa **Implementar → Gestionar implementaciones → editar (lápiz)
→ Versión: nueva** para que la URL siga siendo la misma.

## Instalación actual

- Hoja: https://docs.google.com/spreadsheets/d/1biYtKwFyMdsm9nUupd_D1ie58EkhwQTOqy4WMHNsXh8/edit
- Script: proyecto independiente «Web - Nuevos vecinos» en script.google.com
  (cuenta sansebastianmartir@gmail.com); escribe en la hoja por su ID (`HOJA_ID`).
- La clave del panel está en la pestaña **Panel** de la hoja.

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

---

# Peregrinación a Roma 2027 · conexión con Google Sheets

La página `/peregrinacion-roma` (enlazada en *Destacados* de la portada; `/roma` redirige a ella)
guarda las preinscripciones en una hoja de Google, muestra cuántas personas hay apuntadas y envía
a cada inscrito un correo con las fechas de pago. Mientras no esté instalado el script, el
formulario funciona igualmente: las preinscripciones llegan por correo a
`secretaria@sansebastianmartir.es` (sin contador).

Instalación (una sola vez, con la cuenta sansebastianmartir@gmail.com):

1. Crea una hoja de cálculo nueva en Google Drive: «Peregrinación Roma 2027».
2. En la hoja: **Extensiones → Apps Script**. Borra lo que haya y pega el contenido de
   `peregrinacion-roma.gs`. Guarda.
3. En el desplegable de funciones elige **configurar** y pulsa **Ejecutar**. Acepta los permisos
   (hoja de cálculo y envío de correo). Se crea la pestaña *Preinscripciones*.
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Copia la URL que termina en `/exec`.
5. En `site.json` pega esa URL en `"roma_endpoint"` (y la dirección de la hoja en `"roma_sheet"`).

## Instalación actual

- Hoja: https://docs.google.com/spreadsheets/d/1NiRJsM7Pu8G5x5zKnmO8VNSMByRtzgdWkHUhIrbaLVc/edit
- Script: proyecto independiente «Web - Peregrinación Roma 2027» en script.google.com
  (cuenta sansebastianmartir@gmail.com); escribe en la hoja por su ID (`HOJA_ID`).

## Uso

- La columna **estado** es para la parroquia: `preinscrito` (por defecto), `señal pagada`,
  `pagado`, `baja`… Las filas en `baja` no cuentan en el contador de la web.
- Si alguien se apunta dos veces con el mismo correo o teléfono, se actualiza su fila en lugar
  de duplicarla.
- Fechas e importes de pago: están en `peregrinacion-roma.gs` (correo) y en
  `static/peregrinacion-roma/roma.js` (web). Si cambian, cambia los dos.
- El formulario se abre solo el 6 de diciembre de 2026. Para probarlo antes:
  `/peregrinacion-roma?abrir` (borra luego las filas de prueba).

---

# Contacto del kiosco · mensajes a secretaría

El formulario de `/kiosk-contacta` (pantalla del templo) envía cada mensaje a un pequeño script de
Google de la cuenta de la parroquia, que lo **apunta en la hoja «Mensajes del kiosco»** y avisa por
correo a `secretaria@sansebastianmartir.es` (con «Responder» dirigido a quien escribió, si dejó su
correo). En la hoja se ve siempre qué ha llegado y si el correo de aviso salió (columna
`correo_enviado`). Mientras el script no esté instalado, el formulario usa FormSubmit, que solo
entrega los mensajes después de que alguien confirme el correo de activación en el buzón de
secretaría.

Instalación (una sola vez, con la cuenta sansebastianmartir@gmail.com):

1. Entra en https://script.google.com → **Nuevo proyecto**. Llámalo «Web - Contacto kiosco».
2. Borra lo que haya y pega el contenido de `contacto-kiosco.gs`. Guarda.
3. En el desplegable de funciones elige **configurar** y pulsa **Ejecutar**. Acepta los permisos
   (hojas de cálculo y envío de correo). Se crea la hoja «Mensajes del kiosco» en tu Drive.
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Copia la URL que termina en `/exec`.
5. En `site.json` pega esa URL en `"contacto_endpoint"`. Al guardar, la web se publica sola.

Para comprobar que el script responde, abre la URL `/exec` en el navegador: debe mostrar
`{"ok":true,"servicio":"contacto-kiosco"}`.

---

# Ruleta de los 40 · conexión con Google Sheets

La ruleta (`/ruleta/`, sin enlace en el menú) y su gestión (`/ruleta/gestion/`) guardan los
nombres, la cara de cada uno, el tipo (poesía, canción o adivinanza) y cinco campos más en una
hoja de Google. Mientras no esté instalado el script, la ruleta usa `static/ruleta/personas.json`
y la gestión no puede guardar.

Instalación (una sola vez, con la cuenta sansebastianmartir@gmail.com):

1. La hoja ya existe en el Drive de sansebastianmartir@gmail.com, con los datos de partida:
   «Ruleta de los 40» — https://docs.google.com/spreadsheets/d/1fHjegLJvvPMXEujSb3f9jr53yi5CAyDbuTKHjZbw1VU/edit
2. Ábrela y entra en **Extensiones → Apps Script**. Borra lo que haya y pega el contenido de
   `ruleta.gs`. Guarda.
3. En el desplegable de funciones elige **configurar** y pulsa **Ejecutar**. Acepta los permisos.
   La primera pestaña pasa a llamarse *Ruleta* y se crea *Ajustes* (con la
   clave de la gestión en B2 y los nombres de las columnas 2 a 6).
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Pulsa *Implementar* y copia la URL que termina en `/exec`.
5. En el repositorio, edita `static/ruleta/ajustes.js` y pega esa URL en `RULETA_ENDPOINT`.

Uso:

- Ruleta: `https://www.sansebastianmartir.es/ruleta/`
- Gestión: `https://www.sansebastianmartir.es/ruleta/gestion/` (pide la clave de *Ajustes*)
- Las fotos están en `static/ruleta/caras/` (`cara01.jpg`, `cara02.jpg`…). Si se añaden más,
  sube `RULETA_CARAS` en `ajustes.js`.

## Instalación actual

- Script: proyecto «Web - Contacto kiosco» en script.google.com (cuenta sansebastianmartir@gmail.com)
- Hoja: «Mensajes del kiosco» en el Drive de la misma cuenta (pestaña *Mensajes*)
