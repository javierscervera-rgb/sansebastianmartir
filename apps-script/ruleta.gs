/**
 * RULETA DE LOS 40 · Parroquia San Sebastián Mártir
 * Guarda en esta hoja los datos de https://www.sansebastianmartir.es/ruleta/gestion/
 * y se los da a la ruleta (https://www.sansebastianmartir.es/ruleta/).
 *
 * Instalación (una sola vez): ver apps-script/LEEME.md en el repositorio.
 *   1. Ejecuta la función "configurar": crea las pestañas "Ruleta" (con los 40 de partida)
 *      y "Ajustes", con una clave para la gestión escrita en B2 (para cambiarla, escribe
 *      otra en B2 y vuelve a ejecutar "configurar").
 *   2. Implementar → Nueva implementación → Aplicación web
 *        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
 *   3. Copia la URL que acaba en /exec en static/ruleta/ajustes.js → RULETA_ENDPOINT.
 */

// Hoja de cálculo donde se guardan los datos (vacío = la hoja a la que está unido el script)
var HOJA_ID = '1fHjegLJvvPMXEujSb3f9jr53yi5CAyDbuTKHjZbw1VU';

var HOJA = 'Ruleta';
var COLS = ['n', 'nombre', 'cara', 'tipo', 'campo2', 'campo3', 'campo4', 'campo5', 'campo6', 'actualizado'];
var TIPOS = ['', 'Poesía', 'Canción', 'Adivinanza'];
var ETIQUETAS = ['Título', 'Autor', 'Letra o texto', 'Duración', 'Notas'];
var N = 50;
var COL_AUDIO = 11;            // columna K: id del archivo de audio en Drive
var CARPETA = 'Ruleta de los 40 - audios';
var MAX_AUDIO = 15 * 1024 * 1024; // 15 MB

// Datos de partida (los que había en la gestión el 9-12-2026)
var SEMILLA = {
  1: 'Maldonetti', 4: 'Angel Luis', 5: 'Javier B.', 6: 'Manuel', 8: 'Luis Mª', 9: 'Juan Ignacio',
  10: 'Joserra', 13: 'José Luis', 14: 'Alberto', 15: 'José Ignacio', 16: 'D. Luis', 17: 'Alfonso',
  18: 'Juan Pedro', 20: 'Fernando Rey', 21: 'Pablo Marina', 22: 'José María'
};

/* ------------------------------------------------------------------ util */
function libro_() {
  return HOJA_ID ? SpreadsheetApp.openById(HOJA_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function hoja_() {
  var ss = libro_();
  var h = ss.getSheetByName(HOJA);
  if (!h) {
    // La hoja creada desde Drive ya trae los datos en su primera pestaña: se le cambia el nombre
    var p = ss.getSheets()[0];
    if (p && String(p.getRange('A1').getValue()) === 'n') {
      p.setName(HOJA);
      p.getRange(1, 1, 1, COLS.length).setFontWeight('bold');
      p.setFrozenRows(1);
      return p;
    }
  }
  if (!h) {
    h = ss.insertSheet(HOJA);
    h.getRange('A:Z').setNumberFormat('@');
    h.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    h.setFrozenRows(1);
    var filas = [];
    for (var i = 1; i <= N; i++) {
      var cara = (i <= 22 && i !== 7) ? 'caras/cara' + ('0' + i).slice(-2) + '.jpg' : '';
      filas.push([String(i), SEMILLA[i] || '', cara, '', '', '', '', '', '', '']);
    }
    h.getRange(2, 1, N, COLS.length).setValues(filas);
  }
  return h;
}

function ajustes_() {
  var ss = libro_();
  return ss.getSheetByName('Ajustes') || ss.insertSheet('Ajustes');
}

function configurar() {
  hoja_().getRange(1, COL_AUDIO).setValue('audio').setFontWeight('bold');
  carpeta_();
  var a = ajustes_();
  var clave = String(a.getRange('B2').getValue() || '').trim();
  if (clave.length < 8) {
    var abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    clave = '';
    for (var i = 0; i < 12; i++) clave += abc.charAt(Math.floor(Math.random() * abc.length));
  }
  var et = etiquetas_();
  a.getRange('A1:B8').setValues([
    ['Gestión de la ruleta', 'https://www.sansebastianmartir.es/ruleta/gestion/'],
    ['Clave de la gestión', clave],
    ['Para cambiarla', 'escribe otra en B2 (mínimo 8 caracteres) y vuelve a ejecutar «configurar» en Apps Script'],
    ['Nombre del campo 2', et[0]], ['Nombre del campo 3', et[1]], ['Nombre del campo 4', et[2]],
    ['Nombre del campo 5', et[3]], ['Nombre del campo 6', et[4]]
  ]);
  a.getRange('A1:A8').setFontWeight('bold');
  a.setColumnWidth(1, 200); a.setColumnWidth(2, 520);
  PropertiesService.getScriptProperties().setProperty('CLAVE_RULETA', clave);
}

function etiquetas_() {
  var a = ajustes_();
  var v = a.getLastRow() >= 8 ? a.getRange('B4:B8').getDisplayValues() : [];
  return ETIQUETAS.map(function (d, i) { return limpia_(v[i] && v[i][0], 40) || d; });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function limpia_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max || 200);
}

function personas_() {
  var h = hoja_();
  return h.getRange(2, 1, N, COL_AUDIO).getDisplayValues().map(function (f) {
    var r = {};
    COLS.forEach(function (c, j) { r[c] = f[j]; });
    r.n = Number(r.n);
    r.audio = !!f[COL_AUDIO - 1];
    return r;
  });
}

/* ------------------------------------------------------------------ audios (Drive) */
function carpeta_() {
  var it = DriveApp.getFoldersByName(CARPETA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA);
}

function audioId_(n) {
  return String(hoja_().getRange(n + 1, COL_AUDIO).getValue() || '');
}

function borraAudio_(n) {
  var id = audioId_(n);
  if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) {} }
  hoja_().getRange(n + 1, COL_AUDIO).setValue('');
}

/* ------------------------------------------------------------------ orden de salida (Ajustes B10:B11) */
function orden_() {
  var a = ajustes_();
  if (a.getLastRow() < 11) return { activo: false, orden: [] };
  var v = a.getRange('B10:B11').getDisplayValues();
  var vistos = {}, orden = String(v[0][0] || '').split(',').map(Number).filter(function (n) {
    if (!(n >= 1 && n <= N) || vistos[n]) return false; vistos[n] = true; return true;
  });
  return { activo: String(v[1][0]).toLowerCase() === 'sí' || String(v[1][0]).toLowerCase() === 'si', orden: orden };
}

function leeAudio_(n) {
  var id = audioId_(n);
  if (!id) return json_({ ok: false, error: 'Sin audio' });
  var b = DriveApp.getFileById(id).getBlob();
  return json_({ ok: true, mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) });
}

// Ejecuta esta función una vez desde el editor si Google pide permiso para Drive
function autorizarDrive() {
  carpeta_();
}

/* ------------------------------------------------------------------ web */
function doGet(e) {
  var q = (e && e.parameter) || {};
  if (q.op === 'orden') return json_({ ok: true, orden: orden_() });
  if (q.op === 'audio') {
    var na = Number(q.n);
    if (!(na >= 1 && na <= N)) return json_({ ok: false, error: 'Número no válido' });
    return leeAudio_(na);
  }
  // Público: solo número, nombre y cara (lo que necesita la ruleta)
  var ps = personas_().map(function (p) { return { n: p.n, nombre: p.nombre, cara: p.cara, audio: p.audio }; });
  return json_({ ok: true, personas: ps });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Petición no válida' }); }
  var clave = PropertiesService.getScriptProperties().getProperty('CLAVE_RULETA') || '';
  if (!clave || String(d.clave || '') !== clave) return json_({ ok: false, error: 'Clave incorrecta' });

  if (d.op === 'leer') return json_({ ok: true, personas: personas_(), etiquetas: etiquetas_(), tipos: TIPOS, orden: orden_() });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (d.op === 'guardar') {
      var n = Number(d.n);
      if (!(n >= 1 && n <= N)) return json_({ ok: false, error: 'Número no válido' });
      var tipo = TIPOS.indexOf(d.tipo) >= 0 ? d.tipo : '';
      // Cara: una de las fotos de la web (caras/caraNN.jpg) o una foto subida desde la gestión (JPEG en base64)
      var cr = String(d.cara || '');
      var cara = (/^caras\/cara\d{2}\.jpg$/.test(cr) ||
                  (cr.length <= 49000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(cr))) ? cr : '';
      var c = Array.isArray(d.campos) ? d.campos : [];
      var fila = [String(n), limpia_(d.nombre, 60), cara, tipo];
      for (var i = 0; i < 5; i++) fila.push(limpia_(c[i], 2000));
      fila.push(Utilities.formatDate(new Date(), 'Europe/Madrid', 'dd/MM/yyyy HH:mm'));
      hoja_().getRange(n + 1, 1, 1, COLS.length).setValues([fila]);
      return json_({ ok: true });
    }
    if (d.op === 'audio' || d.op === 'quitarAudio') {
      var na = Number(d.n);
      if (!(na >= 1 && na <= N)) return json_({ ok: false, error: 'Número no válido' });
      if (d.op === 'quitarAudio') { borraAudio_(na); return json_({ ok: true }); }
      var mime = /^audio\/[a-z0-9.+-]+$/i.test(d.mime || '') ? d.mime : 'audio/mpeg';
      var bytes = Utilities.base64Decode(String(d.data || ''));
      if (!bytes.length || bytes.length > MAX_AUDIO) return json_({ ok: false, error: 'El audio debe ocupar menos de 15 MB' });
      borraAudio_(na);
      var nom = 'audio-' + ('0' + na).slice(-2) + '-' + limpia_(d.nombreArchivo, 80);
      var f = carpeta_().createFile(Utilities.newBlob(bytes, mime, nom));
      hoja_().getRange(na + 1, COL_AUDIO).setValue(f.getId());
      return json_({ ok: true });
    }
    if (d.op === 'orden') {
      var vis = {}, lista = (Array.isArray(d.orden) ? d.orden : []).map(Number).filter(function (n) {
        if (!(n >= 1 && n <= N) || vis[n]) return false; vis[n] = true; return true;
      });
      ajustes_().getRange('A10:B11').setNumberFormat('@').setValues([
        ['Orden de salida', lista.join(',')],
        ['Usar el orden', d.activo ? 'sí' : 'no']
      ]);
      return json_({ ok: true, orden: orden_() });
    }
    if (d.op === 'etiquetas') {
      var et = (Array.isArray(d.etiquetas) ? d.etiquetas : []).slice(0, 5);
      var vals = ETIQUETAS.map(function (def, i) { return [limpia_(et[i], 40) || def]; });
      ajustes_().getRange('B4:B8').setValues(vals);
      return json_({ ok: true, etiquetas: vals.map(function (v) { return v[0]; }) });
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: false, error: 'Operación desconocida' });
}
