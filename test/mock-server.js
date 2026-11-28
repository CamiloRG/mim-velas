// Servidor de prueba: ejecuta google/Codigo.gs con una hoja de cálculo simulada en memoria,
// y sirve la carpeta docs/. Solo para probar; no se publica.
const fs = require("fs"), path = require("path"), http = require("http"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const PORT = +process.env.PORT || 8787;

class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr: nr || 1, nc: nc || 1 }); }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); out.push(row); } return out; }
  getValue() { return this.sh.get(this.r, this.c); }
  setValues(v) { v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x))); return this; }
  setValue(x) { this.sh.set(this.r, this.c, x); return this; }
  setFormula(f) { this.sh.set(this.r, this.c, f); return this; }
  getSheet() { return this.sh; } getRow() { return this.r; } getColumn() { return this.c; } getNumRows() { return this.nr; } getNumColumns() { return this.nc; }
  setNumberFormat() { return this; } setDataValidation() { return this; } setFontWeight() { return this; } setBackground() { return this; } setFontColor() { return this; }
}
class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  norm(v) { if (typeof v === "string" && v.startsWith("'")) return v.slice(1); return v === undefined || v === null ? "" : v; }
  get(r, c) { const row = this.rows[r - 1]; const v = row ? row[c - 1] : ""; return v === undefined ? "" : v; }
  set(r, c, v) { while (this.rows.length < r) this.rows.push([]); this.rows[r - 1][c - 1] = this.norm(v); }
  getName() { return this.name; }
  getLastRow() { for (let i = this.rows.length; i > 0; i--) if (this.rows[i - 1].some(x => x !== "" && x !== undefined)) return i; return 0; }
  getMaxRows() { return 1000; }
  getRange(r, c, nr, nc) { return new Range(this, r, c, nr, nc); }
  getDataRange() { const lr = Math.max(this.getLastRow(), 1); const lc = Math.max(1, ...this.rows.map(r => r.length)); return new Range(this, 1, 1, lr, lc); }
  appendRow(v) { const r = this.getLastRow() + 1; v.forEach((x, j) => this.set(r, j + 1, x)); }
  clear() { this.rows = []; } setFrozenRows() {} setColumnWidth() {}
}
const sheets = {}; const order = [];
const SS = {
  getSheetByName: n => sheets[n] || null,
  insertSheet: n => { sheets[n] = new Sheet(n); order.push(n); return sheets[n]; },
  setSpreadsheetTimeZone() {}, setActiveSheet() {}, moveActiveSheet() {}, getSheets: () => order.map(n => sheets[n]), deleteSheet() {},
  getUrl: () => "https://docs.google.com/spreadsheets/d/PRUEBA/edit", toast() {}
};
const cache = {}; const props = {};
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => SS, getActive: () => SS, newDataValidation: () => { const b = { requireValueInList: () => b, setAllowInvalid: () => b, build: () => ({}) }; return b; }, getUi: () => ({}) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: "json" } },
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: k => (cache[k] && cache[k].exp > Date.now() ? cache[k].v : null), put: (k, v, s) => { cache[k] = { v, exp: Date.now() + s * 1000 }; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { formatDate: (d, tz, f) => { const s = new Date(d.getTime() - 5 * 3600e3).toISOString(); return f === "yyyy-MM-dd" ? s.slice(0, 10) : s.slice(0, 10) + " " + s.slice(11, 16); } },
  ScriptApp: { getProjectTriggers: () => [], newTrigger: () => { const t = { timeBased: () => t, everyMinutes: () => t, create: () => t }; return t; } },
  console, Date, JSON, Math
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "google/Codigo.gs"), "utf8"), ctx);
ctx.configurarHoja();
// Configuración de prueba
const cfg = sheets.Config; cfg.rows.forEach(r => { if (r[0] === "modo") r[1] = process.env.MODO || "feria"; if (r[0] === "pago_llave") r[1] = "@carolinamim"; if (r[0] === "minutos_reserva") r[1] = 20; });
// Inventario de prueba: algunas velas con unidades
const inv = sheets.Inventario;
const stock = { "9_00|0": 5, "9_10|0": 2, "19_00|0": 1, "25_01|0": 3, "25_01|1": 0, "3_00|0": 8, "38_00|0": 1 };
inv.rows.forEach((r, i) => { if (i && stock[r[0]] != null) r[5] = stock[r[0]]; if (r[0] === "38_00|0") r[8] = "No"; if (r[0] === "10_01|0") r[9] = "No"; });
ctx.__sheets = sheets;

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/api") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (req.method === "GET") { const out = ctx.doGet({ parameter: Object.fromEntries(u.searchParams) }); res.setHeader("Content-Type", "application/json"); return res.end(out.s); }
    let b = ""; req.on("data", c => b += c); req.on("end", () => { const out = ctx.doPost({ postData: { contents: b } }); res.setHeader("Content-Type", "application/json"); res.end(out.s); });
    return;
  }
  if (u.pathname === "/__dump") { res.setHeader("Content-Type", "application/json"); return res.end(JSON.stringify(Object.fromEntries(Object.entries(sheets).map(([k, s]) => [k, s.rows])))); }
  if (u.pathname === "/__edit") { // simula una edición manual en la hoja (onEdit)
    const row = +u.searchParams.get("row"), val = u.searchParams.get("val"); const sh = sheets.Pedidos;
    const old = sh.get(row, 14); sh.set(row, 14, val); ctx.onEdit({ range: sh.getRange(row, 14), oldValue: old, value: val });
    return res.end("ok");
  }
  if (u.pathname === "/__age") { // envejece todas las órdenes por pagar
    sheets.Pedidos.rows.forEach((r, i) => { if (i && r[13] === "Por pagar") r[1] = new Date(Date.now() - 3600e3); }); return res.end("ok");
  }
  let p = path.join(ROOT, "docs", decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
  if (p.endsWith("/config.js")) { res.setHeader("Content-Type", types[".js"]); return res.end('window.MIM_CONFIG={API_URL:"/api",WHATSAPP:"573194512286"};'); }
  fs.readFile(p, (e, d) => { if (e) { res.statusCode = 404; return res.end("no"); } res.setHeader("Content-Type", types[path.extname(p)] || "application/octet-stream"); res.end(d); });
}).listen(PORT, () => console.log("http://localhost:" + PORT));
