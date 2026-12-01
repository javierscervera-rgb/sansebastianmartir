/**
 * NUEVOS VECINOS · Parroquia San Sebastián Mártir
 * Guarda en esta hoja de cálculo los registros de la página
 * https://www.sansebastianmartir.es/nuevos-vecinos
 *
 * Instalación (una sola vez): ver apps-script/LEEME.md en el repositorio.
 *   1. Ejecuta la función "configurar": crea las pestañas y una clave para el panel,
 *      que queda escrita en la pestaña "Panel" (para cambiarla, escribe otra en B2
 *      y vuelve a ejecutar "configurar").
 *   2. Implementar → Nueva implementación → Aplicación web
 *        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario
 *   3. Copia la URL que acaba en /exec en site.json → "nuevos_vecinos_endpoint".
 */

// Hoja de cálculo donde se guardan los datos (vacío = la hoja a la que está unido el script)
var HOJA_ID = '1biYtKwFyMdsm9nUupd_D1ie58EkhwQTOqy4WMHNsXh8';

var HOJA_REG = 'Registros';
var HOJA_MZ = 'Manzanas';
var COLS = ['id', 'fecha', 'nombre', 'apellidos', 'direccion', 'telefono',
            'casa', 'buzoneo', 'felicitaciones_aprox', 'notas'];
var COLS_MZ = ['manzana', 'numero', 'viviendas', 'seleccionable', 'nota'];

/* ------------------------------------------------------------------ util */
function libro_() {
  return HOJA_ID ? SpreadsheetApp.openById(HOJA_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function hoja_(nombre, cabecera) {
  var ss = libro_();
  var h = ss.getSheetByName(nombre);
  if (!h) {
    h = ss.insertSheet(nombre);
    h.getRange(1, 1, 1, cabecera.length).setValues([cabecera]).setFontWeight('bold');
    h.setFrozenRows(1);
    h.getRange('A:Z').setNumberFormat('@'); // todo como texto (teléfonos con 0, listas…)
  }
  return h;
}

function configurar() {
  hoja_(HOJA_REG, COLS);
  hoja_(HOJA_MZ, COLS_MZ);
  var ss = libro_();
  var p = ss.getSheetByName('Panel') || ss.insertSheet('Panel');
  var clave = String(p.getRange('B2').getValue() || '').trim();
  if (clave.length < 8) {
    var abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    clave = '';
    for (var i = 0; i < 12; i++) clave += abc.charAt(Math.floor(Math.random() * abc.length));
  }
  p.getRange('A1:B3').setValues([
    ['Panel de administración', 'https://www.sansebastianmartir.es/nuevos-vecinos/admin'],
    ['Clave del panel', clave],
    ['Para cambiarla', 'escribe otra en B2 (mínimo 8 caracteres) y vuelve a ejecutar «configurar» en Apps Script']
  ]);
  p.getRange('A1:A3').setFontWeight('bold');
  p.setColumnWidth(1, 200); p.setColumnWidth(2, 520);
  PropertiesService.getScriptProperties().setProperty('CLAVE_ADMIN', clave);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function lista_(s) {
  return String(s || '').split(/[\s,;]+/).filter(function (x) { return /^M\d{3}$/.test(x); });
}

function limpia_(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
}

function registros_() {
  var h = hoja_(HOJA_REG, COLS);
  var n = h.getLastRow() - 1;
  if (n < 1) return [];
  return h.getRange(2, 1, n, COLS.length).getDisplayValues().map(function (f, i) {
    var r = { fila: i + 2 };
    COLS.forEach(function (c, j) { r[c] = f[j]; });
    r.casa = lista_(r.casa)[0] || '';
    r.buzoneo = lista_(r.buzoneo);
    return r;
  }).filter(function (r) { return r.id; });
}

function manzanas_() {
  var h = hoja_(HOJA_MZ, COLS_MZ);
  var n = h.getLastRow() - 1, o = {};
  if (n < 1) return o;
  h.getRange(2, 1, n, COLS_MZ.length).getDisplayValues().forEach(function (f, i) {
    if (!/^M\d{3}$/.test(f[0])) return;
    o[f[0]] = { fila: i + 2, v: f[2] === '' ? null : Number(f[2]),
                s: f[3] === '' ? null : /^(1|s[ií]|true|verdadero)$/i.test(f[3]), nota: f[4] };
  });
  return o;
}

function estado_(excluirId) {
  var casas = {}, buz = {};
  registros_().forEach(function (r) {
    if (r.id === excluirId) return;
    if (r.casa) casas[r.casa] = 1;
    r.buzoneo.forEach(function (m) { buz[m] = 1; });
  });
  var mz = manzanas_(), ov = {};
  Object.keys(mz).forEach(function (k) { ov[k] = { v: mz[k].v, s: mz[k].s }; });
  return { casas: Object.keys(casas), buzoneo: Object.keys(buz), ajustes: ov };
}

/* Manzanas que ya no se pueden elegir para buzonear (alguien vive o ya las reparte otro). */
function conflictos_(buzoneo, excluirId) {
  var e = estado_(excluirId), ocupadas = {};
  e.casas.concat(e.buzoneo).forEach(function (m) { ocupadas[m] = 1; });
  return buzoneo.filter(function (m) { return ocupadas[m]; });
}

function fila_(r) {
  return COLS.map(function (c) {
    if (c === 'buzoneo') return (r.buzoneo || []).join(', ');
    return r[c] == null ? '' : String(r[c]);
  });
}

function compruebaClave_(clave) {
  var cache = CacheService.getScriptCache();
  var fallos = Number(cache.get('fallos') || 0);
  if (fallos >= 10) throw new Error('Demasiados intentos. Espera unos minutos.');
  var buena = PropertiesService.getScriptProperties().getProperty('CLAVE_ADMIN');
  if (!buena || clave !== buena) {
    cache.put('fallos', String(fallos + 1), 600);
    Utilities.sleep(1500);
    throw new Error('Clave incorrecta');
  }
}

/* ------------------------------------------------------------------ web */
function doGet(e) {
  try {
    return json_({ ok: true, estado: estado_() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    lock.waitLock(20000);
    var h = hoja_(HOJA_REG, COLS);

    if (d.accion === 'registrar') {
      if (d.web) return json_({ ok: true }); // trampa anti-spam
      var r = {
        id: Utilities.getUuid().slice(0, 8),
        fecha: Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm'),
        nombre: limpia_(d.nombre, 80), apellidos: limpia_(d.apellidos, 120),
        direccion: limpia_(d.direccion, 200), telefono: limpia_(d.telefono, 30),
        casa: lista_(d.casa)[0] || '', buzoneo: lista_(d.buzoneo),
        felicitaciones_aprox: limpia_(d.felicitaciones, 10), notas: ''
      };
      if (!r.nombre || !r.telefono || !r.direccion) return json_({ ok: false, error: 'Faltan datos' });
      var c = conflictos_(r.buzoneo);
      if (c.length) return json_({ ok: false, conflictos: c, estado: estado_() });
      h.appendRow(fila_(r));
      return json_({ ok: true, id: r.id });
    }

    /* ---------- administración ---------- */
    compruebaClave_(d.clave);

    if (d.accion === 'admin_lista') {
      return json_({ ok: true, registros: registros_(), ajustes: manzanas_(),
                     hoja: libro_().getUrl() });
    }

    if (d.accion === 'admin_guardar') {
      var regs = registros_(), act = null;
      regs.forEach(function (x) { if (x.id === d.id) act = x; });
      if (!act) return json_({ ok: false, error: 'No existe ese registro' });
      var nuevo = {
        id: act.id, fecha: act.fecha,
        nombre: limpia_(d.nombre, 80), apellidos: limpia_(d.apellidos, 120),
        direccion: limpia_(d.direccion, 200), telefono: limpia_(d.telefono, 30),
        casa: lista_(d.casa)[0] || '', buzoneo: lista_(d.buzoneo),
        felicitaciones_aprox: limpia_(d.felicitaciones, 10), notas: limpia_(d.notas, 500)
      };
      var cf = conflictos_(nuevo.buzoneo, act.id);
      if (cf.length && !d.forzar) return json_({ ok: false, conflictos: cf });
      h.getRange(act.fila, 1, 1, COLS.length).setValues([fila_(nuevo)]);
      return json_({ ok: true });
    }

    if (d.accion === 'admin_borrar') {
      var fila = 0;
      registros_().forEach(function (x) { if (x.id === d.id) fila = x.fila; });
      if (!fila) return json_({ ok: false, error: 'No existe ese registro' });
      h.deleteRow(fila);
      return json_({ ok: true });
    }

    if (d.accion === 'admin_manzana') {
      if (!/^M\d{3}$/.test(d.manzana)) return json_({ ok: false, error: 'Manzana no válida' });
      var hm = hoja_(HOJA_MZ, COLS_MZ), mz = manzanas_()[d.manzana];
      var valores = [[d.manzana, limpia_(d.numero, 5),
                      d.viviendas === '' || d.viviendas == null ? '' : String(Math.max(0, Math.round(Number(d.viviendas) || 0))),
                      d.seleccionable == null ? '' : (d.seleccionable ? 'sí' : 'no'), limpia_(d.nota, 300)]];
      if (mz) hm.getRange(mz.fila, 1, 1, COLS_MZ.length).setValues(valores);
      else hm.appendRow(valores[0]);
      return json_({ ok: true });
    }

    return json_({ ok: false, error: 'Acción desconocida' });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
