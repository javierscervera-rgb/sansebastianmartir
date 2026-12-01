/**
 * Recibe las inscripciones del formulario de la 4ª Macroboda (web) y las guarda
 * en la hoja "MACROBODA 4ª - Inscripciones web". Opcionalmente avisa por correo.
 *
 * Instalado el 1-12-2026 como proyecto "Web - Inscripciones Macroboda" (cuenta sansebastianmartir@gmail.com).
 * Para cambiarlo: edita el código allí y usa Implementar → Gestionar implementaciones → Editar → Nueva versión
 * (así la URL no cambia).
 *
 * Instalación desde cero:
 *  1. Abre la hoja → Extensiones → Apps Script.
 *  2. Borra lo que haya y pega este archivo. Guarda.
 *  3. Implementar → Nueva implementación → Tipo: Aplicación web.
 *     - Ejecutar como: Yo   - Quién tiene acceso: Cualquier usuario
 *  4. Autoriza los permisos y copia la URL que acaba en /exec.
 *  5. Pega esa URL en site.json → forms.macroboda_endpoint
 */
var HOJA_ID = "1x_i6Q-B_bGTockGO6oOTF7VXLkgi0HaxoUqfg-7mmhw";
var AVISAR_A = "secretaria@sansebastianmartir.es"; // déjalo vacío ("") para no recibir correo

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var hoja = SpreadsheetApp.openById(HOJA_ID).getSheets()[0];
    var cabeceras = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
    var p = e.parameter || {};
    var fila = cabeceras.map(function (h) {
      if (h === "Fecha") return new Date();
      return p[h] || "";
    });
    hoja.appendRow(fila);
    if (AVISAR_A) {
      var cuerpo = cabeceras.map(function (h, i) { return h + ": " + fila[i]; }).join("\n");
      MailApp.sendEmail(AVISAR_A, "Nueva inscripción 4ª Macroboda", cuerpo);
    }
    return ContentService.createTextOutput("ok");
  } finally {
    lock.releaseLock();
  }
}
