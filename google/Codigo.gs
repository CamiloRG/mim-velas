/**
 * MIM casa · Ventas en feria
 * Script de Google para la hoja de inventario y ventas.
 *
 * Cómo se usa (resumen; la guía completa está en el README):
 *   1. Pega este archivo completo en Extensiones > Apps Script de la hoja.
 *   2. Ejecuta la función "configurarHoja" una vez y autoriza.
 *   3. Implementar > Nueva implementación > Aplicación web
 *      (Ejecutar como: yo · Quién tiene acceso: cualquier persona).
 *   4. Copia la URL que termina en /exec y pégala en docs/config.js.
 */

var TZ = 'America/Bogota';
var VERSION = '1.0';

var HOJAS = {
  config: 'Config',
  inv: 'Inventario',
  ped: 'Pedidos',
  det: 'Detalle',
  res: 'Resumen'
};

var ENC_INV = ['ID', 'Categoría', 'Vela', 'Variante', 'Precio', 'Disponible', 'Apartadas', 'Vendidas', 'Permite encargo', 'Visible'];
var ENC_PED = ['Orden', 'Fecha', 'Origen', 'Nombre', 'Celular', 'Entrega', 'Dirección', 'Autoriza datos', 'Acepta novedades',
  'Ítems', 'Subtotal', 'Envío', 'Total', 'Estado pago', 'Método de pago', 'Estado entrega', 'Notas'];
var ENC_DET = ['Orden', 'Fecha', 'ID', 'Vela', 'Variante', 'Cantidad', 'Tipo', 'Precio unitario', 'Subtotal', 'Estado pago'];

// Columnas (1 = A)
var I = { id: 1, cat: 2, vela: 3, variante: 4, precio: 5, disp: 6, apart: 7, vend: 8, encargo: 9, visible: 10 };
var P = { orden: 1, fecha: 2, origen: 3, nombre: 4, celular: 5, entrega: 6, direccion: 7, autoriza: 8, novedades: 9,
  items: 10, subtotal: 11, envio: 12, total: 13, estado: 14, metodo: 15, estEntrega: 16, notas: 17 };
var D = { orden: 1, fecha: 2, id: 3, vela: 4, variante: 5, cant: 6, tipo: 7, precio: 8, sub: 9, estado: 10 };

var ESTADOS = ['Por pagar', 'Pagado', 'Anulado'];
var METODOS = ['Bre-B / Nequi', 'Tarjeta', 'Efectivo', 'Transferencia'];
var ENTREGAS = ['Pendiente', 'Entregado en stand', 'Por entregar', 'Entregado'];

var CONFIG_DEFAULT = [
  ['modo', 'catalogo', 'feria = se puede comprar y pagar en la app · catalogo = solo catálogo, el pedido se envía por WhatsApp'],
  ['pin', '2468', 'PIN del panel de ventas (cámbialo; solo números, mínimo 4)'],
  ['whatsapp', '573194512286', 'WhatsApp de MIM con indicativo 57, sin espacios ni +'],
  ['envio', 10000, 'Valor del envío en pesos para entregas posteriores'],
  ['envio_cobertura', 'Bogotá', 'Dónde se hacen envíos (se muestra al cliente)'],
  ['dias_entrega', '5 a 8 días hábiles', 'Tiempo de entrega de lo que es por encargo'],
  ['minutos_reserva', 20, 'Minutos que una orden sin pagar aparta las velas antes de liberarse sola'],
  ['pago_llave', '', 'Llave Bre-B (celular, cédula, correo o alfanumérica) que se muestra para pagar'],
  ['pago_titular', 'Carolina Uribe', 'Nombre del titular de la cuenta'],
  ['pago_qr', 'img/qr-pago.png', 'Imagen del QR de pago: ruta en la página (img/qr-pago.png) o un link https'],
  ['pago_instrucciones', 'Escanea el QR con la app de tu banco o Nequi, escribe el valor exacto y pon tu número de orden en el mensaje.', 'Texto que acompaña el QR'],
  ['responsable', 'Carolina Uribe · MIM casa', 'Responsable del tratamiento de datos (Ley 1581)'],
  ['correo_datos', '', 'Correo para solicitudes sobre datos personales (opcional; si está vacío se usa el WhatsApp)']
];

var CATALOGO = [["3_00|0", "Navidad", "Christmas Bag", "", 18000], ["3_10|0", "Navidad", "Vela Castañas", "", 58000], ["3_01|0", "Navidad", "Bellota", "", 39000], ["3_11|0", "Navidad", "Vela Nut", "", 88000], ["4_00|0", "Navidad", "Reno", "", 66000], ["4_10|0", "Navidad", "Vela Pine Trunk", "", 24000], ["4_01|0", "Navidad", "Snow Flake", "", 33000], ["4_11|0", "Navidad", "Vela Aspen", "", 31000], ["5_00|0", "Navidad", "Vela Forest", "", 31000], ["5_10|0", "Navidad", "Dulce Navidad cuadrada", "", 39000], ["5_01|0", "Navidad", "Dulce Navidad redonda", "", 39000], ["5_11|0", "Navidad", "Dulce Navidad ovalada", "", 61000], ["6_00|0", "Navidad", "Vela Red Bell", "", 28000], ["6_10|0", "Navidad", "Vela Double Pine", "", 45000], ["6_01|0", "Navidad", "Pine Wood (trío)", "", 48000], ["6_11|0", "Navidad", "Candelabro Pino ×2 · rosado", "", 47000], ["7_00|0", "Navidad", "Candelabro Pino ×2 · verde", "", 47000], ["7_10|0", "Navidad", "Pino Picos", "", 55000], ["7_01|0", "Navidad", "Mini Christmas Tree", "", 24000], ["7_11|0", "Navidad", "Pineapple Bell", "", 24000], ["8_00|0", "Navidad", "Christmas Tree", "", 44000], ["9_00|0", "Ángeles", "Ángel Pensador", "", 28000], ["9_10|0", "Ángeles", "Ángel Serafín", "", 44000], ["9_01|0", "Ángeles", "Ángel Sereno", "", 44000], ["9_11|0", "Ángeles", "Ángel Upps", "", 44000], ["10_00|0", "Ángeles", "Ángel de la Guarda", "", 28000], ["10_10|0", "Ángeles", "Ángel Barachiel", "", 44000], ["10_01|0", "Ángeles", "Baby", "", 24000], ["10_11|0", "Ángeles", "Ángel Musical", "", 9000], ["11_00|0", "Ángeles", "Ángel Micaela", "", 44000], ["11_10|0", "Ángeles", "Alas Ángel", "", 39000], ["11_01|0", "Ángeles", "Ángel Moderno", "", 31000], ["12_00|0", "Vírgenes y Santos", "Virgen Asunción", "", 28000], ["12_10|0", "Vírgenes y Santos", "Serenidad", "", 42000], ["12_01|0", "Vírgenes y Santos", "Virgen María", "", 78000], ["12_11|0", "Vírgenes y Santos", "Virgen de Fátima", "", 50000], ["13_00|0", "Vírgenes y Santos", "Virgen de Fátima en marmolina", "", 82000], ["13_10|0", "Vírgenes y Santos", "Sagrado Rostro", "", 55000], ["13_01|0", "Vírgenes y Santos", "Cristo en la Cruz", "", 44000], ["13_11|0", "Vírgenes y Santos", "Sacred Face", "", 44000], ["14_00|0", "Vírgenes y Santos", "San Chárbel", "", 44000], ["14_10|0", "Vírgenes y Santos", "San Chárbel en marmolina", "", 82000], ["14_01|0", "Vírgenes y Santos", "San José", "", 44000], ["14_11|0", "Vírgenes y Santos", "Virgen Magníficat", "", 45000], ["15_00|0", "Vírgenes y Santos", "Virgen Rosa Mística", "", 44000], ["15_10|0", "Vírgenes y Santos", "Virgen Milagrosa large", "", 44000], ["15_01|0", "Vírgenes y Santos", "Virgen de la Dulce Espera", "", 39000], ["15_11|0", "Vírgenes y Santos", "Virgen Milagrosa small", "", 25000], ["16_00|0", "Vírgenes y Santos", "Virgen María (mini)", "", 24000], ["16_10|0", "Vírgenes y Santos", "Virgen María y Jesús", "", 33000], ["16_01|0", "Vírgenes y Santos", "Virgen Santa Rufina", "", 42000], ["16_11|0", "Vírgenes y Santos", "Virgen María y el Niño", "", 33000], ["17_00|0", "Vírgenes y Santos", "Virgen Madrileña", "", 55000], ["17_10|0", "Vírgenes y Santos", "Virgen de Guadalupe", "", 49000], ["17_01|0", "Vírgenes y Santos", "Familia de Nazaret", "", 35000], ["17_11|0", "Vírgenes y Santos", "La Sagrada Familia", "", 44000], ["18_00|0", "Vírgenes y Santos", "Gruta", "", 28000], ["18_10|0", "Vírgenes y Santos", "Double Mary", "", 39000], ["19_00|0", "Flores", "Rose Rose", "", 61000], ["19_10|0", "Flores", "Grace Rose", "", 154000], ["19_01|0", "Flores", "Lucy's Rose", "", 48000], ["19_11|0", "Flores", "Tulipanes", "", 92000], ["20_00|0", "Flores", "Mystic Rose", "", 42000], ["20_10|0", "Flores", "Grace Loto", "", 65000], ["20_01|0", "Flores", "Loto Sagrado", "", 78000], ["20_11|0", "Flores", "Vela Freesia", "", 78000], ["21_00|0", "Flores", "Jumbo Rose", "", 61000], ["21_10|0", "Flores", "Maceta Rose", "", 94000], ["21_01|0", "Flores", "Phalaenopsis", "", 66000], ["21_11|0", "Flores", "Crisantemo", "", 31000], ["22_00|0", "Flores", "Fiorenci", "", 143000], ["22_10|0", "Flores", "Orquídea", "", 50000], ["22_01|0", "Flores", "Rosa", "", 33000], ["22_11|0", "Flores", "Velón Rosas", "", 55000], ["23_00|0", "Flores", "Margarita", "", 33000], ["23_10|0", "Flores", "Suculenta mini", "", 33000], ["23_01|0", "Flores", "Suculenta grande", "", 80000], ["23_11|0", "Flores", "Árbol de la Vida", "", 44000], ["24_00|0", "Pájaros", "Nido Cantor", "", 38000], ["24_10|0", "Pájaros", "Paloma Candle", "", 55000], ["24_01|0", "Pájaros", "Kiwi Candle", "", 154000], ["24_11|0", "Pájaros", "Colibrí Candle", "", 86000], ["25_00|0", "Pájaros", "Vela Match", "", 86000], ["25_10|0", "Pájaros", "Nest", "", 86000], ["25_01|0", "Pájaros", "Canary", "Grande", 30000], ["25_01|1", "Pájaros", "Canary", "Pequeño", 25000], ["25_11|0", "Pájaros", "Double Bird", "", 55000], ["26_00|0", "Pájaros", "Pájaro Jumbo", "", 55000], ["26_10|0", "Pájaros", "Espiritualidad", "", 86000], ["26_01|0", "Pájaros", "Pájaro Mirla", "", 39000], ["26_11|0", "Pájaros", "Bird Drinker", "", 75000], ["27_00|0", "Pájaros", "Green Bird Drinker", "", 75000], ["27_10|0", "Pájaros", "Leaf Bird", "", 39000], ["27_01|0", "Pájaros", "Vela Lagoon", "", 154000], ["27_11|0", "Pájaros", "Mini Tronco", "", 24000], ["28_00|0", "Pájaros", "El Tronco", "", 80000], ["29_00|0", "Variadas", "Waves", "", 78000], ["29_10|0", "Variadas", "Entre Letras", "", 86000], ["29_01|0", "Variadas", "Trufa Candle", "", 35000], ["29_11|0", "Variadas", "Infinity Kit", "", 55000], ["30_00|0", "Variadas", "Velas para candelabro · crema", "", 22000], ["30_10|0", "Variadas", "Velas para candelabro · café", "", 22000], ["30_01|0", "Variadas", "Velas para candelabro · trenzadas", "", 22000], ["30_11|0", "Variadas", "Cabin", "", 45000], ["31_00|0", "Variadas", "Velas Twist", "", 62000], ["31_10|0", "Variadas", "Drip", "", 35000], ["31_01|0", "Variadas", "Butterfly", "", 25000], ["31_11|0", "Variadas", "Colibrí apagavelas", "", 55000], ["32_00|0", "Variadas", "Zapatillas Antiguas", "Individual", 40000], ["32_00|1", "Variadas", "Zapatillas Antiguas", "Par", 62000], ["32_10|0", "Variadas", "Moon Black & White", "Vela", 55000], ["32_10|1", "Variadas", "Moon Black & White", "Repuesto", 44000], ["32_01|0", "Variadas", "Cristal y Perla", "", 30000], ["32_11|0", "Variadas", "Corazón Galleta", "", 33000], ["33_00|0", "Variadas", "Corazón 3D", "", 31000], ["33_10|0", "Variadas", "Manos + 2 repuestos B&W", "", 44000], ["33_01|0", "Variadas", "Bubble", "×5", 80000], ["33_01|1", "Variadas", "Bubble", "×4", 91000], ["33_11|0", "Variadas", "Vela Spongy", "Grande", 35000], ["33_11|1", "Variadas", "Vela Spongy", "Pequeña", 24000], ["33_11|2", "Variadas", "Vela Spongy", "Juntas", 55000], ["34_00|0", "Variadas", "Buda", "", 39000], ["34_10|0", "Variadas", "Tronco Pensador", "", 86000], ["34_01|0", "Variadas", "Tronco Nogal with Bird", "", 85000], ["34_11|0", "Variadas", "Tronco Nogal", "", 55000], ["35_00|0", "Variadas", "Candle Nogal L", "", 85000], ["35_10|0", "Variadas", "Pensador sobre Agua", "", 86000], ["35_01|0", "Variadas", "Limones", "Medio limón", 39000], ["35_01|1", "Variadas", "Limones", "Limón entero", 26000], ["35_01|2", "Variadas", "Limones", "Juntos", 61000], ["35_11|0", "Variadas", "Velón Silk", "", 45000], ["36_00|0", "Variadas", "Sphere", "", 55000], ["36_10|0", "Variadas", "Kit Leather · negra", "", 85000], ["36_01|0", "Variadas", "Kit Leather · blanca", "", 85000], ["36_11|0", "Variadas", "Kit Leather · amarilla", "", 85000], ["37_00|0", "Variadas", "Leather (solo vela)", "", 65000], ["37_10|0", "Variadas", "Sphere B&W", "", 55000], ["37_01|0", "Variadas", "Vela Enoki", "", 55000], ["37_11|0", "Variadas", "Pilar Yute", "", 58000], ["38_00|0", "Variadas", "Velón Alma XXL", "", 365000], ["38_10|0", "Variadas", "Velón Alma", "", 225000], ["38_01|0", "Variadas", "Velón Alma XL", "", 315000], ["38_11|0", "Variadas", "Velón Alma Mini", "", 75000], ["39_00|0", "Variadas", "Velón Alma San Benito", "", 75000], ["39_10|0", "Variadas", "Rustic Bases · blanca", "Grande", null], ["39_10|1", "Variadas", "Rustic Bases · blanca", "Pequeña", null], ["39_01|0", "Variadas", "Rustic Bases · gris", "Grande", null], ["39_01|1", "Variadas", "Rustic Bases · gris", "Pequeña", null], ["39_11|0", "Variadas", "Vela Peace", "Grande", 94000], ["39_11|1", "Variadas", "Vela Peace", "Pequeña", null], ["40_00|0", "Variadas", "Grace", "", 154000]];

/* ---------------------------------------------------------------- utilidades */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function hoja_(n) { return ss_().getSheetByName(n); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function txt_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); }
function esSi_(v) { return /^s[ií]/i.test(String(v)); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function fecha_(d) { return Utilities.formatDate(d instanceof Date ? d : new Date(d), TZ, 'yyyy-MM-dd HH:mm'); }
function dia_(d) { return Utilities.formatDate(d instanceof Date ? d : new Date(d), TZ, 'yyyy-MM-dd'); }
// Evita que un texto que empiece por = + - @ se interprete como fórmula en la hoja.
function seguro_(s) { s = String(s); return /^[=+\-@]/.test(s) ? "'" + s : s; }

function config_() {
  var sh = hoja_(HOJAS.config), out = {};
  if (!sh) return out;
  var v = sh.getDataRange().getValues();
  for (var r = 1; r < v.length; r++) if (v[r][0]) out[String(v[r][0]).trim()] = v[r][1];
  return out;
}

function configPublica_(c) {
  return {
    modo: String(c.modo || 'catalogo').trim().toLowerCase() === 'feria' ? 'feria' : 'catalogo',
    whatsapp: String(c.whatsapp || '').replace(/\D/g, ''),
    envio: num_(c.envio),
    envioCobertura: txt_(c.envio_cobertura, 80),
    diasEntrega: txt_(c.dias_entrega, 80),
    minutosReserva: num_(c.minutos_reserva) || 20,
    pagoLlave: txt_(c.pago_llave, 80),
    pagoTitular: txt_(c.pago_titular, 80),
    pagoQr: txt_(c.pago_qr, 300),
    pagoInstrucciones: txt_(c.pago_instrucciones, 300),
    responsable: txt_(c.responsable, 120),
    correoDatos: txt_(c.correo_datos, 120)
  };
}

function leerInventario_() {
  var sh = hoja_(HOJAS.inv);
  var v = sh.getDataRange().getValues();
  var map = {};
  for (var r = 1; r < v.length; r++) {
    var id = String(v[r][I.id - 1]).trim();
    if (!id) continue;
    map[id] = {
      fila: r + 1,
      cat: v[r][I.cat - 1], vela: v[r][I.vela - 1], variante: v[r][I.variante - 1],
      precio: v[r][I.precio - 1] === '' ? null : num_(v[r][I.precio - 1]),
      disp: Math.max(0, Math.floor(num_(v[r][I.disp - 1]))),
      apart: num_(v[r][I.apart - 1]), vend: num_(v[r][I.vend - 1]),
      encargo: esSi_(v[r][I.encargo - 1]),
      visible: v[r][I.visible - 1] === '' ? true : esSi_(v[r][I.visible - 1])
    };
  }
  return { sh: sh, map: map };
}

/* ------------------------------------------------------------------- web app */

function doGet(e) {
  try {
    var accion = (e && e.parameter && e.parameter.action) || 'state';
    if (accion === 'state') return json_(estado_());
    if (accion === 'ping') return json_({ ok: true, version: VERSION });
    return json_({ ok: false, error: 'accion_desconocida' });
  } catch (err) {
    return json_({ ok: false, error: 'error_servidor', detalle: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'order') return json_(crearOrden_(body));
    if (body.action === 'admin') return json_(admin_(body));
    return json_({ ok: false, error: 'accion_desconocida' });
  } catch (err) {
    return json_({ ok: false, error: 'error_servidor', detalle: String(err) });
  }
}

function estado_() {
  var lock = LockService.getScriptLock();
  if (lock.tryLock(3000)) { try { liberarVencidas_(); } finally { lock.releaseLock(); } }
  return estadoActual_();
}

function estadoActual_() {
  var c = config_();
  var inv = leerInventario_().map, items = {};
  for (var id in inv) {
    var x = inv[id];
    items[id] = [x.precio, x.disp, x.encargo ? 1 : 0, x.visible ? 1 : 0];
  }
  return { ok: true, version: VERSION, config: configPublica_(c), items: items, ts: Date.now() };
}

/* -------------------------------------------------------------------- órdenes */

function crearOrden_(b) {
  var c = config_(), pub = configPublica_(c);
  if (pub.modo !== 'feria') return { ok: false, error: 'modo_catalogo' };

  // Validación de datos
  var nombre = txt_(b.nombre, 60);
  var cel = String(b.celular || '').replace(/\D/g, '');
  if (cel.length === 12 && cel.indexOf('57') === 0) cel = cel.slice(2);
  var entrega = b.entrega === 'envio' ? 'envio' : 'stand';
  var direccion = txt_(b.direccion, 200);
  var origen = b.origen === 'tableta' ? 'Tableta' : 'Celular';
  if (nombre.length < 2) return { ok: false, error: 'nombre' };
  if (!/^3\d{9}$/.test(cel)) return { ok: false, error: 'celular' };
  if (b.autoriza !== true) return { ok: false, error: 'autorizacion' };
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 40) return { ok: false, error: 'items' };

  // Límite: máximo 3 órdenes por celular cada 10 minutos
  var cache = CacheService.getScriptCache(), rk = 'rl_' + cel;
  var usados = num_(cache.get(rk));
  if (usados >= 3) return { ok: false, error: 'demasiados_pedidos' };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' };
  try {
    liberarVencidas_();
    var inv = leerInventario_(), map = inv.map;
    var lineas = [], noEncargo = [], tomado = {};

    for (var i = 0; i < b.items.length; i++) {
      var it = b.items[i] || {}, id = String(it.id || ''), q = Math.floor(num_(it.qty));
      var x = map[id];
      if (!x || !x.visible || x.precio == null || x.precio <= 0 || q < 1 || q > 50) return { ok: false, error: 'item_invalido', id: id };
      var libre = x.disp - (tomado[id] || 0);
      var inm = Math.max(0, Math.min(q, libre)), enc = q - inm;
      tomado[id] = (tomado[id] || 0) + inm;
      if (enc > 0 && !x.encargo) noEncargo.push({ id: id, disponibles: Math.max(0, libre) });
      if (inm > 0) lineas.push({ id: id, x: x, q: inm, tipo: 'Inmediata' });
      if (enc > 0) lineas.push({ id: id, x: x, q: enc, tipo: 'Encargo' });
    }
    if (noEncargo.length) return { ok: false, error: 'sin_stock', items: noEncargo, estado: estadoActual_() };

    var hayEncargo = lineas.some(function (l) { return l.tipo === 'Encargo'; });
    var conEnvio = entrega === 'envio' || hayEncargo;
    // Si el cliente no esperaba envío pero ahora lo hay (el inventario cambió), se le avisa antes de cobrar.
    if (conEnvio && b.esperaEnvio !== true) return { ok: false, error: 'cambio_inventario', estado: estadoActual_() };
    if (conEnvio && direccion.length < 6) return { ok: false, error: 'direccion' };

    var subtotal = 0;
    lineas.forEach(function (l) { l.sub = l.x.precio * l.q; subtotal += l.sub; });
    var envio = conEnvio ? pub.envio : 0, total = subtotal + envio;

    // Número de orden consecutivo
    var props = PropertiesService.getScriptProperties();
    var seq = num_(props.getProperty('seq')) + 1;
    props.setProperty('seq', String(seq));
    var orden = 'MIM-' + ('000' + seq).slice(-4);
    var ahora = new Date();

    var resumen = lineas.map(function (l) {
      return l.q + ' × ' + l.x.vela + (l.x.variante ? ' (' + l.x.variante + ')' : '') + (l.tipo === 'Encargo' ? ' [encargo]' : '');
    }).join('\n');

    hoja_(HOJAS.ped).appendRow([orden, ahora, origen, seguro_(nombre), "'" + cel, conEnvio ? 'Envío' : 'En el stand',
      seguro_(direccion), 'Sí · ' + fecha_(ahora), b.novedades === true ? 'Sí' : 'No', resumen, subtotal, envio, total,
      'Por pagar', '', 'Pendiente', '']);

    var det = hoja_(HOJAS.det), filas = lineas.map(function (l) {
      return [orden, ahora, l.id, l.x.vela, l.x.variante, l.q, l.tipo, l.x.precio, l.sub, 'Por pagar'];
    });
    det.getRange(det.getLastRow() + 1, 1, filas.length, ENC_DET.length).setValues(filas);

    aplicarInventario_(inv, lineas, null, 'Por pagar');
    cache.put(rk, String(usados + 1), 600);

    return {
      ok: true,
      orden: {
        id: orden, fecha: fecha_(ahora), entrega: conEnvio ? 'envio' : 'stand', direccion: direccion,
        items: lineas.map(function (l) {
          return { id: l.id, vela: l.x.vela, variante: l.x.variante, cantidad: l.q, tipo: l.tipo, precio: l.x.precio, subtotal: l.sub };
        }),
        subtotal: subtotal, envio: envio, total: total, minutosReserva: pub.minutosReserva
      },
      estado: estadoActual_()
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Cuánto pesa cada estado sobre el inventario, por línea.
 * Inmediata: "Por pagar" aparta, "Pagado" vende, "Anulado" devuelve.
 * Encargo: no toca lo disponible; solo cuenta como vendida al pagarse.
 */
function peso_(tipo, estado, q) {
  if (tipo === 'Inmediata') {
    if (estado === 'Por pagar') return [-q, q, 0];
    if (estado === 'Pagado') return [-q, 0, q];
    return [0, 0, 0];
  }
  return estado === 'Pagado' ? [0, 0, q] : [0, 0, 0];
}

function aplicarInventario_(inv, lineas, desde, hasta) {
  var sh = inv.sh, cambios = {};
  lineas.forEach(function (l) {
    var a = desde ? peso_(l.tipo, desde, l.q) : [0, 0, 0], b = peso_(l.tipo, hasta, l.q);
    var c = cambios[l.id] || (cambios[l.id] = [0, 0, 0]);
    for (var k = 0; k < 3; k++) c[k] += b[k] - a[k];
  });
  for (var id in cambios) {
    var x = inv.map[id];
    if (!x) continue; // la vela se borró del inventario: no hay nada que ajustar
    var c = cambios[id];
    var rango = sh.getRange(x.fila, I.disp, 1, 3);
    var v = rango.getValues()[0];
    var nv = [num_(v[0]) + c[0], num_(v[1]) + c[1], num_(v[2]) + c[2]];
    rango.setValues([nv]);
    x.disp = nv[0]; x.apart = nv[1]; x.vend = nv[2];
  }
}

function lineasDeOrden_(orden) {
  var sh = hoja_(HOJAS.det), v = sh.getDataRange().getValues(), out = [];
  for (var r = 1; r < v.length; r++) if (v[r][D.orden - 1] === orden) {
    out.push({ fila: r + 1, id: String(v[r][D.id - 1]), q: num_(v[r][D.cant - 1]), tipo: v[r][D.tipo - 1] });
  }
  return out;
}

function filaPedido_(orden) {
  var sh = hoja_(HOJAS.ped), v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var r = v.length - 1; r >= 1; r--) if (v[r][0] === orden) return r + 1;
  return 0;
}

/** Cambia el estado de pago de una orden y ajusta el inventario. Devuelve '' o un código de error. */
function cambiarEstado_(orden, nuevo, metodo, anterior) {
  if (ESTADOS.indexOf(nuevo) < 0) return 'estado_invalido';
  var ped = hoja_(HOJAS.ped), fila = filaPedido_(orden);
  if (!fila) return 'orden_no_existe';
  var viejo = anterior != null ? anterior : String(ped.getRange(fila, P.estado).getValue());
  if (viejo === nuevo) {
    if (metodo) ped.getRange(fila, P.metodo).setValue(metodo);
    return '';
  }
  if (viejo === 'Anulado') return 'orden_anulada';
  if (ESTADOS.indexOf(viejo) < 0) return 'estado_invalido';

  var lineas = lineasDeOrden_(orden);
  aplicarInventario_(leerInventario_(), lineas, viejo, nuevo);
  var det = hoja_(HOJAS.det);
  lineas.forEach(function (l) { det.getRange(l.fila, D.estado).setValue(nuevo); });

  ped.getRange(fila, P.estado).setValue(nuevo);
  if (metodo) ped.getRange(fila, P.metodo).setValue(metodo);
  var ent = String(ped.getRange(fila, P.estEntrega).getValue());
  var envio = String(ped.getRange(fila, P.entrega).getValue()) === 'Envío';
  if (nuevo === 'Pagado' && (ent === 'Pendiente' || ent === '')) ped.getRange(fila, P.estEntrega).setValue(envio ? 'Por entregar' : 'Entregado en stand');
  if (nuevo === 'Por pagar' && ent === 'Entregado en stand') ped.getRange(fila, P.estEntrega).setValue('Pendiente');
  return '';
}

function liberarVencidas_() {
  var c = config_(), min = num_(c.minutos_reserva) || 20;
  var ped = hoja_(HOJAS.ped);
  if (!ped || ped.getLastRow() < 2) return 0;
  var v = ped.getRange(2, 1, ped.getLastRow() - 1, P.notas).getValues();
  var limite = Date.now() - min * 60000, n = 0;
  for (var r = 0; r < v.length; r++) {
    var f = v[r][P.fecha - 1];
    if (v[r][P.estado - 1] === 'Por pagar' && f instanceof Date && f.getTime() < limite) {
      if (!cambiarEstado_(v[r][0], 'Anulado', '', 'Por pagar')) {
        ped.getRange(r + 2, P.notas).setValue(txt_((v[r][P.notas - 1] ? v[r][P.notas - 1] + ' · ' : '') + 'Vencida sin pago ' + fecha_(new Date()), 300));
        n++;
      }
    }
  }
  return n;
}

/** Disparador cada 10 minutos (lo crea configurarHoja). */
function liberarVencidas() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try { liberarVencidas_(); } finally { lock.releaseLock(); }
}

/* ----------------------------------------------------------------- panel admin */

function admin_(b) {
  var cache = CacheService.getScriptCache();
  var fallos = num_(cache.get('pin_fallos'));
  if (fallos >= 10) return { ok: false, error: 'bloqueado' };
  var c = config_();
  if (String(b.pin || '') === '' || String(b.pin) !== String(c.pin)) {
    cache.put('pin_fallos', String(fallos + 1), 600);
    return { ok: false, error: 'pin' };
  }
  var op = b.op || 'list';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'ocupado' };
  try {
    if (op === 'set') {
      var orden = txt_(b.orden, 20);
      if (b.estado) {
        var err = cambiarEstado_(orden, b.estado, b.metodo ? txt_(b.metodo, 40) : '');
        if (err) return { ok: false, error: err };
      }
      if (b.entrega && ENTREGAS.indexOf(b.entrega) >= 0) {
        var fila = filaPedido_(orden);
        if (!fila) return { ok: false, error: 'orden_no_existe' };
        hoja_(HOJAS.ped).getRange(fila, P.estEntrega).setValue(b.entrega);
      }
    } else if (op === 'stock') {
      var inv = leerInventario_(), x = inv.map[String(b.id)];
      var n = Math.floor(num_(b.disponible));
      if (!x || n < 0 || n > 9999) return { ok: false, error: 'item_invalido' };
      inv.sh.getRange(x.fila, I.disp).setValue(n);
    } else if (op !== 'list') {
      return { ok: false, error: 'accion_desconocida' };
    } else {
      liberarVencidas_();
    }
    return listado_(b.todo === true);
  } finally {
    lock.releaseLock();
  }
}

function listado_(todo) {
  var ped = hoja_(HOJAS.ped), pedidos = [];
  var hoy = dia_(new Date());
  if (ped.getLastRow() > 1) {
    var v = ped.getRange(2, 1, ped.getLastRow() - 1, P.notas).getValues();
    for (var r = v.length - 1; r >= 0; r--) {
      var x = v[r], f = x[P.fecha - 1];
      var esHoy = f instanceof Date && dia_(f) === hoy;
      var abierto = x[P.estado - 1] === 'Por pagar' || x[P.estEntrega - 1] === 'Por entregar';
      if (!todo && !esHoy && !abierto) continue;
      pedidos.push({
        orden: x[0], fecha: f instanceof Date ? fecha_(f) : String(f), origen: x[P.origen - 1], nombre: String(x[P.nombre - 1]),
        celular: String(x[P.celular - 1]).replace(/^'/, ''), entrega: x[P.entrega - 1], direccion: String(x[P.direccion - 1]),
        novedades: x[P.novedades - 1], items: String(x[P.items - 1]), subtotal: num_(x[P.subtotal - 1]), envio: num_(x[P.envio - 1]),
        total: num_(x[P.total - 1]), estado: x[P.estado - 1], metodo: x[P.metodo - 1], estEntrega: x[P.estEntrega - 1],
        notas: String(x[P.notas - 1])
      });
    }
  }
  var inv = leerInventario_().map, inventario = [];
  for (var id in inv) {
    var y = inv[id];
    inventario.push({ id: id, cat: y.cat, vela: y.vela, variante: y.variante, precio: y.precio, disp: y.disp, apart: y.apart, vend: y.vend, encargo: y.encargo, visible: y.visible });
  }
  var detalle = [];
  if (todo) {
    var det = hoja_(HOJAS.det);
    if (det.getLastRow() > 1) {
      det.getRange(2, 1, det.getLastRow() - 1, ENC_DET.length).getValues().forEach(function (d) {
        detalle.push([d[0], d[1] instanceof Date ? fecha_(d[1]) : String(d[1]), d[2], d[3], d[4], d[5], d[6], d[7], d[8], d[9]]);
      });
    }
  }
  return { ok: true, hoy: hoy, pedidos: pedidos, inventario: inventario, detalle: detalle, hojaUrl: ss_().getUrl(), metodos: METODOS };
}

/* -------------------------------------------- cambios hechos a mano en la hoja */

/**
 * Si alguien cambia "Estado pago" directamente en la hoja Pedidos,
 * el inventario se ajusta igual que desde el panel.
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    if (sh.getName() !== HOJAS.ped || e.range.getColumn() !== P.estado || e.range.getRow() < 2) return;
    if (e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) {
      SpreadsheetApp.getActive().toast('Cambia el estado de una orden a la vez para que el inventario se ajuste.', 'MIM', 8);
      return;
    }
    var viejo = e.oldValue == null ? '' : String(e.oldValue), nuevo = String(e.value == null ? '' : e.value);
    var orden = String(sh.getRange(e.range.getRow(), P.orden).getValue());
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      // Se devuelve el valor viejo para que cambiarEstado_ calcule la diferencia desde él.
      sh.getRange(e.range.getRow(), P.estado).setValue(viejo);
      var err = cambiarEstado_(orden, nuevo, '', viejo);
      if (err) {
        SpreadsheetApp.getActive().toast('No se pudo cambiar ' + orden + ': ' + (err === 'orden_anulada' ? 'una orden anulada no se puede reactivar.' : err), 'MIM', 8);
      }
    } finally { lock.releaseLock(); }
  } catch (err2) {
    SpreadsheetApp.getActive().toast('Error: ' + err2, 'MIM', 8);
  }
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MIM')
    .addItem('Configurar hoja (primera vez)', 'configurarHoja')
    .addItem('Liberar órdenes vencidas ahora', 'liberarVencidas')
    .addToUi();
}

/* -------------------------------------------------------- configuración inicial */

function configurarHoja() {
  var ss = ss_();
  ss.setSpreadsheetTimeZone(TZ);

  // Config: agrega las claves que falten, sin tocar valores existentes.
  var cfg = ss.getSheetByName(HOJAS.config) || ss.insertSheet(HOJAS.config);
  if (cfg.getLastRow() === 0) cfg.appendRow(['Clave', 'Valor', 'Para qué sirve']);
  var existentes = config_();
  CONFIG_DEFAULT.forEach(function (row) { if (!(row[0] in existentes)) cfg.appendRow(row); });
  estilo_(cfg, 3);
  cfg.setColumnWidth(1, 160); cfg.setColumnWidth(2, 260); cfg.setColumnWidth(3, 520);
  var modoFila = 0, cv = cfg.getDataRange().getValues();
  for (var r = 1; r < cv.length; r++) if (cv[r][0] === 'modo') modoFila = r + 1;
  if (modoFila) cfg.getRange(modoFila, 2).setDataValidation(lista_(['feria', 'catalogo']));

  // Inventario: se llena con el catálogo solo si está vacío.
  var inv = ss.getSheetByName(HOJAS.inv) || ss.insertSheet(HOJAS.inv);
  if (inv.getLastRow() === 0) inv.appendRow(ENC_INV);
  if (inv.getLastRow() === 1 && CATALOGO.length) {
    var filas = CATALOGO.map(function (c) { return [c[0], c[1], c[2], c[3], c[4] == null ? '' : c[4], 0, 0, 0, 'Sí', 'Sí']; });
    inv.getRange(2, 1, filas.length, ENC_INV.length).setValues(filas);
  }
  estilo_(inv, ENC_INV.length);
  var n = Math.max(inv.getLastRow() - 1, 1);
  inv.getRange(2, I.precio, n, 1).setNumberFormat('$#,##0');
  inv.getRange(2, I.encargo, n, 2).setDataValidation(lista_(['Sí', 'No']));
  inv.setColumnWidth(I.vela, 240);

  var ped = ss.getSheetByName(HOJAS.ped) || ss.insertSheet(HOJAS.ped);
  if (ped.getLastRow() === 0) ped.appendRow(ENC_PED);
  estilo_(ped, ENC_PED.length);
  var nf = Math.max(ped.getMaxRows() - 1, 1);
  ped.getRange(2, P.fecha, nf, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  ped.getRange(2, P.subtotal, nf, 3).setNumberFormat('$#,##0');
  ped.getRange(2, P.estado, nf, 1).setDataValidation(lista_(ESTADOS));
  ped.getRange(2, P.metodo, nf, 1).setDataValidation(lista_(METODOS));
  ped.getRange(2, P.estEntrega, nf, 1).setDataValidation(lista_(ENTREGAS));
  ped.setColumnWidth(P.items, 320);

  var det = ss.getSheetByName(HOJAS.det) || ss.insertSheet(HOJAS.det);
  if (det.getLastRow() === 0) det.appendRow(ENC_DET);
  estilo_(det, ENC_DET.length);
  var nd = Math.max(det.getMaxRows() - 1, 1);
  det.getRange(2, D.fecha, nd, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  det.getRange(2, D.precio, nd, 2).setNumberFormat('$#,##0');

  var res = ss.getSheetByName(HOJAS.res) || ss.insertSheet(HOJAS.res);
  res.clear();
  var filasRes = [
    ['Resumen de ventas (se actualiza solo)', ''],
    ['Total vendido (pagado)', '=SUMIFS(Pedidos!M:M,Pedidos!N:N,"Pagado")'],
    ['Órdenes pagadas', '=COUNTIF(Pedidos!N:N,"Pagado")'],
    ['Órdenes por pagar', '=COUNTIF(Pedidos!N:N,"Por pagar")'],
    ['Órdenes anuladas', '=COUNTIF(Pedidos!N:N,"Anulado")'],
    ['Envíos cobrados', '=SUMIFS(Pedidos!L:L,Pedidos!N:N,"Pagado")'],
    ['Velas vendidas (unidades)', '=SUMIFS(Detalle!F:F,Detalle!J:J,"Pagado")'],
    ['Pedidos por entregar', '=COUNTIF(Pedidos!P:P,"Por entregar")'],
    ['', ''],
    ['Por método de pago', '']
  ];
  filasRes.forEach(function (f, i) {
    res.getRange(i + 1, 1).setValue(f[0]);
    if (f[1]) res.getRange(i + 1, 2).setFormula(f[1]);
  });
  res.getRange(11, 1).setFormula('=IFERROR(QUERY(Pedidos!A:Q,"select O, sum(M) where N = \'Pagado\' group by O label O \'Método\', sum(M) \'Total\'",1),"Sin ventas pagadas")');
  res.getRange(1, 4).setValue('Velas más vendidas');
  res.getRange(2, 4).setFormula('=IFERROR(QUERY(Detalle!A:J,"select D, sum(F) where J = \'Pagado\' group by D order by sum(F) desc limit 15 label D \'Vela\', sum(F) \'Unidades\'",1),"Sin ventas pagadas")');
  res.getRange(2, 2, 6, 1).setNumberFormat('#,##0');
  res.getRange(2, 2).setNumberFormat('$#,##0');
  res.getRange(6, 2).setNumberFormat('$#,##0');
  res.getRange(1, 1).setFontWeight('bold');
  res.getRange(10, 1).setFontWeight('bold');
  res.getRange(1, 4).setFontWeight('bold');
  res.setColumnWidth(1, 220); res.setColumnWidth(4, 240);

  // Orden de pestañas y limpieza de la hoja vacía inicial
  [HOJAS.res, HOJAS.ped, HOJAS.det, HOJAS.inv, HOJAS.config].forEach(function (nm, i) {
    ss.setActiveSheet(ss.getSheetByName(nm)); ss.moveActiveSheet(i + 1);
  });
  var vacia = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Hoja1');
  if (vacia && vacia.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(vacia);

  // Disparador para liberar órdenes vencidas cada 10 minutos
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'liberarVencidas'; });
  if (!hay) ScriptApp.newTrigger('liberarVencidas').timeBased().everyMinutes(10).create();

  ss.setActiveSheet(ss.getSheetByName(HOJAS.config));
  try { SpreadsheetApp.getActive().toast('Listo. Revisa la pestaña Config y carga el inventario.', 'MIM', 8); } catch (e) {}
}

function estilo_(sh, ncol) {
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, ncol).setFontWeight('bold').setBackground('#efe4f0').setFontColor('#3a2a3d');
}

function lista_(opciones) {
  return SpreadsheetApp.newDataValidation().requireValueInList(opciones, true).setAllowInvalid(false).build();
}
