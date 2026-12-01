/**
 * Copia del script desplegado el 1-12-2026 como proyecto de Apps Script
 * "Web - Inscripciones Macroboda" (cuenta sansebastianmartir@gmail.com).
 * URL de la aplicación web: ver site.json → forms.macroboda_endpoint
 *
 * Para cambiarlo: edita el código en script.google.com y usa
 * Implementar → Gestionar implementaciones → Editar → Versión nueva (así la URL no cambia).
 */

/**
 * Inscripciones de la 4ª Macroboda desde la web sansebastianmartir.es
 * Guarda cada inscripción en la hoja "MACROBODA 4ª - Inscripciones web" y avisa por correo.
 */
var HOJA_ID = "1x_i6Q-B_bGTockGO6oOTF7VXLkgi0HaxoUqfg-7mmhw";
var AVISAR_A = "secretaria@sansebastianmartir.es"; // vacío ("") para no recibir correo

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var hoja = SpreadsheetApp.openById(HOJA_ID).getSheets()[0];
    var cabeceras = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
    var p = (e && e.parameter) || {};
    var fila = cabeceras.map(function (h) {
      if (h === "Fecha") return Utilities.formatDate(new Date(), "Europe/Madrid", "dd/MM/yyyy HH:mm");
      if (h === "Teléfono" && p[h]) return "'" + p[h]; // texto, para no perder el 0 ni el +34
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

/** Borra las filas de prueba (contrayente 1 = "PRUEBA - borrar"). */
function limpiarPruebas() {
  var hoja = SpreadsheetApp.openById(HOJA_ID).getSheets()[0];
  var datos = hoja.getDataRange().getValues();
  for (var i = datos.length - 1; i >= 1; i--) {
    if (datos[i][1] === "PRUEBA - borrar" || datos[i][1] === "") hoja.deleteRow(i + 1);
  }
}

/** Ejecuta esta función una vez desde el editor para conceder los permisos. */
function autorizar() {
  SpreadsheetApp.openById(HOJA_ID).getName();
  MailApp.getRemainingDailyQuota();
}
