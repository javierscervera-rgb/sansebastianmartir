/**
 * PEREGRINACIÓN A ROMA 2027 · Parroquia San Sebastián Mártir
 * Guarda en esta hoja de cálculo las preinscripciones de
 * https://www.sansebastianmartir.es/peregrinacion-roma
 *
 * Instalación (una sola vez): ver apps-script/LEEME.md en el repositorio.
 *   1. Ejecuta la función "configurar" (crea la pestaña "Preinscripciones").
 *   2. Implementar → Nueva implementación → Aplicación web
 *        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
 *   3. Copia la URL que acaba en /exec en site.json → "roma_endpoint".
 *
 * La columna "estado" la rellena la parroquia a mano (preinscrito, señal pagada,
 * pagado, baja…). Las filas con estado "baja" no cuentan en el contador de la web.
 */

// Hoja de cálculo donde se guardan los datos (vacío = la hoja a la que está unido el script)
var HOJA_ID = '1NiRJsM7Pu8G5x5zKnmO8VNSMByRtzgdWkHUhIrbaLVc';
var HOJA = 'Preinscripciones';

// Correo de confirmación al inscrito (sale de la cuenta que instala el script)
var ENVIAR_CONFIRMACION = true;
// Aviso de cada nueva preinscripción a la parroquia ('' = no avisar)
var AVISAR_A = 'secretaria@sansebastianmartir.es';

// Calendario de pagos (si cambia, cámbialo también en static/peregrinacion-roma/roma.js)
var PRECIO = 780, SENAL = 200, RESTO = 580, SEGURO = 35;
var CALENDARIO = [
  'Hasta el 26 de febrero de 2027: reserva con el primer pago de 200 € por persona.',
  'Hasta el 5 de abril de 2027: abono del importe restante (580 € por persona).',
  'Hasta el 14 de mayo de 2027: seguro de cancelación opcional (35 € por persona).'
];

var COLS = ['id', 'fecha', 'nombre', 'apellidos', 'telefono', 'email', 'personas',
            'acompanantes', 'habitacion', 'seguro', 'movilidad', 'comentarios',
            'estado', 'notas'];

/* ------------------------------------------------------------------ util */
function libro_() {
  return HOJA_ID ? SpreadsheetApp.openById(HOJA_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function hoja_() {
  var ss = libro_();
  var h = ss.getSheetByName(HOJA);
  if (!h) {
    h = ss.insertSheet(HOJA);
    h.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.getRange('A:N').setNumberFormat('@'); // todo como texto (teléfonos con 0…)
  }
  return h;
}

function configurar() {
  hoja_();
  // Fuerza la petición de permisos de correo al instalar
  if (ENVIAR_CONFIRMACION || AVISAR_A) MailApp.getRemainingDailyQuota();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function limpia_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
}

function soloDigitos_(s) { return String(s || '').replace(/\D/g, '').slice(-9); }

function filas_() {
  var h = hoja_();
  var n = h.getLastRow() - 1;
  if (n < 1) return [];
  return h.getRange(2, 1, n, COLS.length).getDisplayValues().map(function (f, i) {
    var r = { fila: i + 2 };
    COLS.forEach(function (c, j) { r[c] = f[j]; });
    return r;
  }).filter(function (r) { return r.id; });
}

function activas_() {
  return filas_().filter(function (r) { return !/^baja/i.test(r.estado); });
}

function resumen_() {
  var a = activas_();
  return {
    inscripciones: a.length,
    personas: a.reduce(function (s, r) { return s + (parseInt(r.personas, 10) || 1); }, 0)
  };
}

/* ------------------------------------------------------------------ web */
function doGet() {
  try {
    var r = resumen_();
    return json_({ ok: true, personas: r.personas, inscripciones: r.inscripciones });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    if (d.web) return json_({ ok: true, personas: 0 }); // trampa anti-spam
    lock.waitLock(20000);

    var personas = Math.max(1, Math.min(20, parseInt(d.personas, 10) || 1));
    var r = {
      nombre: limpia_(d.nombre, 80), apellidos: limpia_(d.apellidos, 120),
      telefono: limpia_(d.telefono, 30), email: limpia_(d.email, 120).toLowerCase(),
      personas: String(personas),
      acompanantes: (Array.isArray(d.acompanantes) ? d.acompanantes : [])
        .map(function (x) { return limpia_(x, 120); }).filter(String).slice(0, 19).join('; '),
      habitacion: limpia_(d.habitacion, 40), seguro: limpia_(d.seguro, 20),
      movilidad: limpia_(d.movilidad, 200), comentarios: limpia_(d.comentarios, 800)
    };
    if (!r.nombre || !r.apellidos || !r.telefono || !r.email)
      return json_({ ok: false, error: 'Faltan datos obligatorios' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email))
      return json_({ ok: false, error: 'El correo no parece válido' });

    var h = hoja_();
    var tel = soloDigitos_(r.telefono), previa = null;
    filas_().forEach(function (x) {
      if (/^baja/i.test(x.estado)) return;
      if ((x.email && x.email === r.email) || (tel && soloDigitos_(x.telefono) === tel)) previa = x;
    });

    var ahora = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm');
    var fila;
    if (previa) {
      r.id = previa.id; r.fecha = previa.fecha; r.estado = previa.estado;
      r.notas = (previa.notas ? previa.notas + ' · ' : '') + 'actualizado ' + ahora;
      fila = COLS.map(function (c) { return r[c] || ''; });
      h.getRange(previa.fila, 1, 1, COLS.length).setValues([fila]);
    } else {
      r.id = Utilities.getUuid().slice(0, 8); r.fecha = ahora; r.estado = 'preinscrito'; r.notas = '';
      fila = COLS.map(function (c) { return r[c] || ''; });
      h.appendRow(fila);
    }
    SpreadsheetApp.flush();
    var res = resumen_();
    lock.releaseLock();

    try { correos_(r, !!previa, res); } catch (errMail) { /* el registro ya está guardado */ }

    return json_({ ok: true, id: r.id, actualizado: !!previa,
                   personas: res.personas, inscripciones: res.inscripciones });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ------------------------------------------------------------------ correos */
function correos_(r, actualizado, res) {
  var n = parseInt(r.personas, 10) || 1;
  var plural = n > 1;
  if (ENVIAR_CONFIRMACION) {
    var txt = [
      'Hola, ' + r.nombre + ':',
      '',
      (actualizado ? 'Hemos actualizado tu preinscripción' : 'Hemos recibido tu preinscripción') +
        ' para la peregrinación parroquial a Roma del 14 al 16 de junio de 2027' +
        (plural ? ' (' + n + ' personas).' : '.'),
      '',
      'Recuerda: la preinscripción no supone una reserva definitiva ni ningún compromiso económico.',
      'La plaza queda reservada al hacer el primer pago.',
      '',
      'Precio estimado: ' + PRECIO + ' € por persona' + (plural ? ' (' + (PRECIO * n) + ' € en total).' : '.'),
      '',
      'Calendario de pagos:',
      '  · ' + CALENDARIO[0] + (plural ? ' Para vosotros: ' + (SENAL * n) + ' €.' : ''),
      '  · ' + CALENDARIO[1] + (plural ? ' Para vosotros: ' + (RESTO * n) + ' €.' : ''),
      '  · ' + CALENDARIO[2],
      '',
      'Os avisaremos con la forma de pago antes de cada fecha.',
      '',
      'Toda la información: https://www.sansebastianmartir.es/peregrinacion-roma',
      'Dudas: secretaria@sansebastianmartir.es · 916 51 02 58',
      '',
      '¡Vayamos juntos a Roma!',
      'Parroquia San Sebastián Mártir'
    ].join('\n');
    MailApp.sendEmail({ to: r.email, subject: 'Preinscripción · Peregrinación a Roma 2027',
                        body: txt, name: 'Parroquia San Sebastián Mártir',
                        replyTo: 'secretaria@sansebastianmartir.es' });
  }
  if (AVISAR_A) {
    MailApp.sendEmail({ to: AVISAR_A,
      subject: (actualizado ? 'Actualizada' : 'Nueva') + ' preinscripción Roma: ' + r.nombre + ' ' + r.apellidos +
               ' (' + r.personas + ')',
      body: COLS.filter(function (c) { return r[c]; }).map(function (c) { return c + ': ' + r[c]; }).join('\n') +
            '\n\nTotal: ' + res.personas + ' personas en ' + res.inscripciones + ' preinscripciones.\n' +
            libro_().getUrl(),
      name: 'Web parroquia', replyTo: r.email });
  }
}
