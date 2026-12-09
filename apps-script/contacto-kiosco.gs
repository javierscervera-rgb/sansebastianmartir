/**
 * Contacto del kiosco · Parroquia San Sebastián Mártir
 *
 * Recibe los mensajes del formulario de /kiosk-contacta, los apunta en una hoja de cálculo
 * (para poder comprobar siempre qué ha llegado) y avisa por correo a la secretaría.
 * Instalación: ver apps-script/LEEME.md («Contacto del kiosco»).
 */

var AVISAR_A = 'secretaria@sansebastianmartir.es';
var COLS = ['fecha', 'nombre', 'telefono', 'email', 'mensaje', 'correo_enviado'];

/** Ejecutar UNA vez a mano: crea la hoja «Mensajes del kiosco» y pide los permisos. */
function configurar() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('HOJA_ID');
  var libro = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Mensajes del kiosco');
  props.setProperty('HOJA_ID', libro.getId());
  var h = libro.getSheets()[0];
  h.setName('Mensajes');
  if (h.getLastRow() === 0) { h.appendRow(COLS); h.setFrozenRows(1); }
  MailApp.getRemainingDailyQuota();
  Logger.log('Hoja: ' + libro.getUrl());
}

function hoja_() {
  var id = PropertiesService.getScriptProperties().getProperty('HOJA_ID');
  if (!id) throw new Error('Falta ejecutar «configurar»');
  return SpreadsheetApp.openById(id).getSheetByName('Mensajes');
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function limpia_(s, max) {
  return String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

/** Para comprobar que el script responde: abre la URL /exec en el navegador. */
function doGet() {
  return json_({ ok: true, servicio: 'contacto-kiosco' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d._honey) return json_({ ok: true });  // trampa para robots
    var r = {
      fecha: new Date(),
      nombre: limpia_(d.nombre, 120),
      telefono: limpia_(d.telefono, 40),
      email: limpia_(d.email, 160),
      mensaje: limpia_(d.mensaje, 4000)
    };
    if (!r.nombre || !r.mensaje || (!r.telefono && !r.email)) {
      return json_({ ok: false, error: 'faltan datos' });
    }
    lock.waitLock(10000);
    var h = hoja_();
    h.appendRow([r.fecha, r.nombre, r.telefono, r.email, r.mensaje, 'enviando…']);
    var fila = h.getLastRow();
    lock.releaseLock();

    var enviado = 'sí';
    try {
      var correo = {
        to: AVISAR_A,
        subject: 'Mensaje desde el kiosco: ' + r.nombre,
        body: 'Mensaje enviado desde la pantalla del templo (kiosco).\n\n' +
              'Nombre: ' + r.nombre + '\n' +
              'Teléfono: ' + (r.telefono || '—') + '\n' +
              'Correo: ' + (r.email || '—') + '\n\n' +
              r.mensaje + '\n'
      };
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) correo.replyTo = r.email;
      MailApp.sendEmail(correo);
    } catch (err) {
      enviado = 'NO: ' + err;
    }
    h.getRange(fila, COLS.indexOf('correo_enviado') + 1).setValue(enviado);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
