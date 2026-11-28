/* MIM casa · catálogo y ventas en feria */
(() => {
"use strict";
const CFG = window.MIM_CONFIG || {};
const DATA = window.MIM_DATA || [];
const API = (CFG.API_URL || "").trim();
const CATS = ["Navidad", "Ángeles", "Vírgenes y Santos", "Flores", "Pájaros", "Variadas"];
const params = new URLSearchParams(location.search);
const TABLET = params.has("tableta") || (() => { try { return localStorage.getItem("mimTableta") === "1"; } catch (e) { return false; } })();
if (params.has("tableta")) { try { localStorage.setItem("mimTableta", params.get("tableta") === "0" ? "0" : "1"); } catch (e) {} }

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => "$" + Math.round(n || 0).toLocaleString("es-CO").replace(/,/g, ".");
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const byKey = Object.fromEntries(DATA.map(p => [p.key, p]));
const img = k => "img/p" + k.split("_")[0].padStart(2, "0") + "_" + k.split("_")[1] + ".jpg";

/* ------------------------------------------------------------------ estado */
const S = {
  mode: "catalogo",          // "feria" | "catalogo"
  online: false,
  items: {},                  // id -> [precio, disponible, permiteEncargo, visible]
  cfg: { whatsapp: CFG.WHATSAPP || "573194512286", envio: 10000, envioCobertura: "Bogotá", diasEntrega: "5 a 8 días hábiles", minutosReserva: 20, responsable: "Carolina Uribe · MIM casa" },
  cat: "Todas", q: "",
  pick: {},                   // key -> variante elegida
  cart: TABLET ? {} : store.get("mimCart", {}) || {}, // "key|vi" -> cantidad
  lastOrder: TABLET ? null : store.get("mimOrden", null)
};
if (S.lastOrder && Date.now() - (S.lastOrder.savedAt || 0) > 36 * 3600e3) { S.lastOrder = null; store.del("mimOrden"); }
const saveCart = () => { if (!TABLET) store.set("mimCart", S.cart); };

function info(id) {
  const [k, vi] = id.split("|"); const p = byKey[k]; const v = p && p.variants[+vi];
  const base = { price: v ? v[1] : null, disp: 0, enc: true, vis: !!v };
  const s = S.online && S.items[id];
  if (s) return { price: s[0] == null || s[0] === "" ? null : +s[0], disp: +s[1] || 0, enc: !!s[2], vis: !!s[3] };
  if (S.online && !s) return { ...base, vis: false };
  return base;
}
const feria = () => S.mode === "feria" && S.online;

/* -------------------------------------------------------------------- API */
async function apiGet(action) {
  const r = await fetch(API + (API.includes("?") ? "&" : "?") + "action=" + action, { cache: "no-store" });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
async function apiPost(body) {
  // text/plain evita la verificación CORS previa con Google Apps Script
  const r = await fetch(API, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain;charset=utf-8" } });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
function applyState(st) {
  if (!st || !st.ok) return;
  S.online = true;
  S.items = st.items || {};
  Object.assign(S.cfg, st.config || {});
  S.mode = (st.config && st.config.mode) || (st.config && st.config.modo) || "catalogo";
}
let lastSig = "";
async function refresh(force) {
  if (!API) return;
  try {
    const st = await apiGet("state");
    applyState(st);
    const sig = JSON.stringify([S.mode, S.items]);
    if (force || sig !== lastSig) { lastSig = sig; paintMode(); render(); updateCart(); }
  } catch (e) {
    if (!S.online) { paintMode(); }
  }
}

/* ------------------------------------------------------------- pintado */
function paintMode() {
  document.body.classList.toggle("feria", feria());
  $("#heroText").textContent = feria()
    ? "Elige tus velas, paga aquí mismo y llévatelas hoy. Lo que no esté en el stand te lo enviamos."
    : "Elige tus velas y envía el pedido a Carolina por WhatsApp.";
  const wa = S.cfg.whatsapp || CFG.WHATSAPP;
  $("#waLink").href = "https://wa.me/" + wa;
  $("#waLink").textContent = wa.replace(/^57/, "").replace(/(\d{3})(\d{3})(\d{4})/, "$1 $2 $3");
  $("#waForm").hidden = feria();
  $("#toCheckout").hidden = !feria();
  $("#coResp").textContent = S.cfg.responsable || "Carolina Uribe · MIM casa";
  $("#coShipTxt").textContent = "+ " + money(S.cfg.envio) + (S.cfg.envioCobertura ? " · " + S.cfg.envioCobertura : "") + (S.cfg.diasEntrega ? " · " + S.cfg.diasEntrega : "");
  $("#myOrder").hidden = !S.lastOrder || TABLET;
}

function chips() {
  const cats = CATS.filter(c => DATA.some(p => p.cat === c && visibleProduct(p)));
  $("#chips").innerHTML = ["Todas", ...cats].map(c =>
    '<button class="chip" type="button" data-cat="' + esc(c) + '" aria-pressed="' + (c === S.cat) + '">' + esc(c) + "</button>").join("");
}
const visibleProduct = p => p.variants.some((v, i) => info(p.key + "|" + i).vis);
function visIndex(p) {
  let vi = S.pick[p.key] || 0;
  if (!info(p.key + "|" + vi).vis) vi = p.variants.findIndex((v, i) => info(p.key + "|" + i).vis);
  return Math.max(0, vi);
}
function priceHTML(price) {
  return price == null ? '<span class="price ask">Precio a consultar</span>' : '<span class="price">' + money(price) + "</span>";
}
function badge(id) {
  if (!feria()) return "";
  const x = info(id);
  if (x.price == null) return "";
  if (x.disp > 0) return x.disp <= 3 ? '<span class="badge low">Quedan ' + x.disp + "</span>" : '<span class="badge ya">Disponible ya</span>';
  return x.enc ? '<span class="badge enc">Por encargo</span>' : '<span class="badge out">Agotado</span>';
}
function canAdd(id) {
  if (!feria()) return true;
  const x = info(id);
  if (x.price == null) return false;
  return x.enc || (S.cart[id] || 0) < x.disp;
}
function actHTML(p) {
  const vi = visIndex(p), id = p.key + "|" + vi, n = S.cart[id] || 0, x = info(id);
  if (feria() && x.price == null) {
    return '<a class="add ghost" style="display:flex;align-items:center;justify-content:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/' + esc(S.cfg.whatsapp) + "?text=" + encodeURIComponent("Hola Carolina, quiero consultar el precio de " + p.name + (p.variants[vi][0] ? " (" + p.variants[vi][0] + ")" : "") + ".") + '">Consultar precio</a>';
  }
  if (n) {
    return '<div class="step"><button type="button" data-dec="' + p.key + '" aria-label="Quitar uno">−</button><b>' + n + '</b><button type="button" data-inc="' + p.key + '" aria-label="Agregar otro"' + (canAdd(id) ? "" : " disabled") + ">+</button></div>";
  }
  if (!canAdd(id)) return '<button class="add ghost" type="button" disabled>Agotado</button>';
  return '<button class="add" type="button" data-inc="' + p.key + '">Agregar</button>';
}
function cardHTML(p) {
  const vi = visIndex(p), id = p.key + "|" + vi, x = info(id);
  const vis = p.variants.map((v, i) => [v, i]).filter(([v, i]) => info(p.key + "|" + i).vis);
  const vars = vis.length > 1 ? '<div class="vars">' + vis.map(([v, i]) =>
    '<button class="var" type="button" data-var="' + p.key + '" data-i="' + i + '" aria-pressed="' + (i === vi) + '">' + esc(v[0]) + "</button>").join("") + "</div>" : "";
  const dim = feria() && x.price != null && x.disp <= 0 && !x.enc;
  return '<article class="card' + (dim ? " dim" : "") + '" id="c' + p.key + '">' + badge(id) +
    '<button class="ph" type="button" data-zoom="' + p.key + '" aria-label="Ver ' + esc(p.name) + '"><img loading="lazy" src="' + img(p.key) + '" alt="' + esc(p.name) + '"></button>' +
    '<div class="info"><div class="name">' + esc(p.name) + "</div>" + priceHTML(x.price) + vars +
    (p.det ? '<div class="det">' + esc(p.det) + "</div>" : "") +
    '<div class="act">' + actHTML(p) + "</div></div></article>";
}
function render() {
  chips();
  const t = norm(S.q.trim());
  const list = DATA.filter(p => visibleProduct(p) && (S.cat === "Todas" || p.cat === S.cat) && (!t || norm(p.name + " " + p.det + " " + p.cat).includes(t)));
  const groups = CATS.map(c => [c, list.filter(p => p.cat === c)]).filter(g => g[1].length);
  $("#list").innerHTML = groups.length ? groups.map(([c, ps]) =>
    "<section><h2>" + esc(c) + " <small>" + ps.length + '</small></h2><div class="grid">' + ps.map(cardHTML).join("") + "</div></section>").join("")
    : '<p class="empty">No encontramos velas con “' + esc(S.q) + "”.</p>";
}
function refreshCard(k) { const el = document.getElementById("c" + k); if (el && byKey[k]) el.outerHTML = cardHTML(byKey[k]); }

/* ------------------------------------------------------------- carrito */
function items() {
  return Object.entries(S.cart).filter(e => e[1] > 0).map(([id, n]) => {
    const [k, vi] = id.split("|"); const p = byKey[k]; if (!p) return null;
    const v = p.variants[+vi] || p.variants[0]; const x = info(id);
    if (!x.vis) return null;
    const inm = feria() ? Math.min(n, x.disp) : n, enc = feria() ? n - inm : 0;
    return { id, k, p, label: v[0], price: x.price, n, inm, enc };
  }).filter(Boolean);
}
function summary() {
  const it = items();
  const count = it.reduce((a, x) => a + x.n, 0);
  const subtotal = it.reduce((a, x) => a + (x.price || 0) * x.n, 0);
  const ask = it.some(x => x.price == null);
  const anyEnc = it.some(x => x.enc > 0);
  return { it, count, subtotal, ask, anyEnc };
}
function waMsg() {
  const { it, subtotal, ask } = summary();
  let m = "¡Hola Carolina! Quiero hacer este pedido del catálogo MIM casa:\n\n";
  m += it.map(x => "• " + x.n + " × " + x.p.name + (x.label ? " (" + x.label + ")" : "") + " — " + (x.price == null ? "precio a consultar" : money(x.price * x.n))).join("\n");
  m += "\n\nTotal: " + money(subtotal) + (ask ? " + productos con precio a consultar" : "");
  const nm = $("#nm").value.trim(), nt = $("#nt").value.trim();
  if (nm) m += "\nNombre: " + nm;
  if (nt) m += "\nNota: " + nt;
  return m;
}
function updateCart() {
  const { it, count, subtotal, ask, anyEnc } = summary();
  document.body.classList.toggle("has-cart", count > 0);
  $("#cart").classList.toggle("on", count > 0);
  $("#cartCount").textContent = count + (count === 1 ? " vela" : " velas") + " · " + money(subtotal);
  $("#cartTot").textContent = feria() ? "Comprar →" : "Ver pedido →";
  $("#lines").innerHTML = it.map(x => {
    let sub = (x.label ? esc(x.label) + " · " : "") + (x.price == null ? "precio a consultar" : money(x.price) + " c/u");
    if (feria() && x.enc) sub += '<br><span class="tagenc">' + (x.inm ? x.inm + " disponible" + (x.inm > 1 ? "s" : "") + " ya · " + x.enc + " por encargo" : "Por encargo") + "</span>";
    const plus = canAdd(x.id) ? "" : " disabled";
    return '<div class="line"><img src="' + img(x.k) + '" alt=""><div class="n">' + esc(x.p.name) + "<small>" + sub + "</small></div>" +
      '<div class="step"><button type="button" data-ldec="' + esc(x.id) + '" aria-label="Quitar uno">−</button><b>' + x.n + '</b><button type="button" data-linc="' + esc(x.id) + '" aria-label="Agregar otro"' + plus + ">+</button></div></div>";
  }).join("") || '<p class="empty">Tu pedido está vacío.</p>';
  let sums = '<div class="sumrow tot"><span>' + (feria() && anyEnc ? "Subtotal" : "Total") + "</span><span>" + money(subtotal) + "</span></div>";
  if (feria() && anyEnc) sums += '<div class="sumrow"><span>Envío (velas por encargo)</span><span>' + money(S.cfg.envio) + '</span></div><div class="sumrow tot"><span>Total</span><span>' + money(subtotal + S.cfg.envio) + "</span></div>";
  $("#sums").innerHTML = sums;
  $("#totNote").textContent = feria()
    ? (anyEnc ? "Las velas por encargo se envían a tu dirección en " + (S.cfg.diasEntrega || "unos días") + "." : "Todas tus velas están en el stand: las recoges al pagar.")
    : (ask ? "Algunos productos tienen precio a consultar; Carolina te lo confirma por WhatsApp." : "Carolina te confirma disponibilidad y entrega por WhatsApp.");
  $("#toCheckout").disabled = count === 0;
  $("#send").href = "https://wa.me/" + (S.cfg.whatsapp || CFG.WHATSAPP) + "?text=" + encodeURIComponent(waMsg());
  saveCart();
}
function bump(id, d) {
  if (d > 0 && !canAdd(id)) { toast("No hay más unidades de esta vela."); return; }
  S.cart[id] = Math.max(0, (S.cart[id] || 0) + d);
  if (!S.cart[id]) delete S.cart[id];
  refreshCard(id.split("|")[0]); updateCart();
}

/* ------------------------------------------------------------- hojas */
let lastFocus = null;
function open(id) {
  lastFocus = document.activeElement;
  document.querySelectorAll(".sheet.on").forEach(s => s.classList.remove("on"));
  document.getElementById(id).classList.add("on");
  document.body.style.overflow = "hidden";
  const f = document.querySelector("#" + id + " .x"); if (f) f.focus({ preventScroll: true });
}
function close() {
  document.querySelectorAll(".sheet.on").forEach(s => s.classList.remove("on"));
  document.body.style.overflow = "";
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}
function zoom(k) {
  const p = byKey[k];
  $("#zoom h3 span").textContent = p.cat;
  $("#zoomBody").innerHTML = '<img src="' + img(k) + '" alt="' + esc(p.name) + '"><div class="name">' + esc(p.name) + "</div>" +
    "<div>" + p.variants.map((v, i) => [v, i]).filter(([v, i]) => info(k + "|" + i).vis).map(([v, i]) => (v[0] ? esc(v[0]) + ": " : "") + priceHTML(info(k + "|" + i).price)).join(" · ") + "</div>" +
    (p.det ? '<p class="det">' + esc(p.det) + "</p>" : "");
  open("zoom");
}
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }

/* --------------------------------------------------------- compra (feria) */
function needsShipping() { return summary().anyEnc || $("#coForm").entrega.value === "envio"; }
function paintCheckout() {
  const s = summary(), f = $("#coForm");
  const stand = f.querySelector('input[value="stand"]'), envio = f.querySelector('input[value="envio"]');
  const allEnc = s.it.length && s.it.every(x => x.inm === 0);
  stand.disabled = allEnc;
  if (allEnc) envio.checked = true;
  const mixed = s.anyEnc && !allEnc;
  $("#coMixed").hidden = !s.anyEnc;
  $("#coMixed").textContent = allEnc
    ? "Tus velas son por encargo: te las enviamos a tu dirección."
    : mixed ? "Las velas disponibles te las llevas hoy. Las que son por encargo te las enviamos, con un solo cobro de envío." : "";
  const ship = needsShipping();
  $("#coAddrBox").hidden = !ship;
  const envioV = ship ? S.cfg.envio : 0;
  $("#coSums").innerHTML = '<div class="sumrow"><span>' + s.count + (s.count === 1 ? " vela" : " velas") + "</span><span>" + money(s.subtotal) + "</span></div>" +
    (ship ? '<div class="sumrow"><span>Envío</span><span>' + money(envioV) + "</span></div>" : "") +
    '<div class="sumrow tot"><span>Total a pagar</span><span>' + money(s.subtotal + envioV) + "</span></div>";
}
const ERR = {
  nombre: "Escribe tu nombre.",
  celular: "Revisa el celular: deben ser 10 dígitos y empezar por 3.",
  autorizacion: "Para continuar debes autorizar el uso de tus datos.",
  direccion: "Escribe la dirección de entrega.",
  items: "Tu pedido está vacío.",
  item_invalido: "Una de las velas ya no está disponible. Revisa tu pedido.",
  sin_stock: "Algunas velas se acabaron mientras elegías. Ajustamos tu pedido.",
  cambio_inventario: "El inventario cambió: ahora hay velas por encargo y se suma el envío. Revisa y confirma.",
  demasiados_pedidos: "Hiciste varios pedidos seguidos. Espera unos minutos o pídele ayuda a Carolina.",
  ocupado: "Hay muchas compras al mismo tiempo. Intenta de nuevo en unos segundos.",
  modo_catalogo: "Las compras en línea están cerradas en este momento. Puedes enviar tu pedido por WhatsApp.",
  red: "No pudimos conectarnos. Revisa tu internet e intenta de nuevo."
};
async function submitOrder(ev) {
  ev.preventDefault();
  const f = $("#coForm"), err = $("#coErr"), btn = $("#coSubmit");
  err.textContent = "";
  [f.nombre, f.celular, f.direccion].forEach(i => i.removeAttribute("aria-invalid"));
  const nombre = f.nombre.value.trim(), cel = f.celular.value.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
  const ship = needsShipping(), dir = f.direccion.value.trim();
  if (nombre.length < 2) { f.nombre.setAttribute("aria-invalid", "true"); f.nombre.focus(); err.textContent = ERR.nombre; return; }
  if (!/^3\d{9}$/.test(cel)) { f.celular.setAttribute("aria-invalid", "true"); f.celular.focus(); err.textContent = ERR.celular; return; }
  if (ship && dir.length < 6) { f.direccion.setAttribute("aria-invalid", "true"); f.direccion.focus(); err.textContent = ERR.direccion; return; }
  if (!$("#coOk").checked) { err.textContent = ERR.autorizacion; $("#coOk").focus(); return; }
  const s = summary();
  if (!s.count) { err.textContent = ERR.items; return; }
  btn.setAttribute("aria-busy", "true"); btn.textContent = "Generando orden…";
  try {
    const r = await apiPost({
      action: "order", origen: TABLET ? "tableta" : "celular",
      nombre, celular: cel, entrega: f.entrega.value, direccion: ship ? dir : "", esperaEnvio: ship,
      autoriza: true, novedades: $("#coNews").checked,
      items: s.it.map(x => ({ id: x.id, qty: x.n }))
    });
    if (r.estado) applyState(r.estado);
    if (!r.ok) {
      if (r.error === "sin_stock") {
        (r.items || []).forEach(x => { if (x.disponibles > 0) S.cart[x.id] = x.disponibles; else delete S.cart[x.id]; });
      }
      if (r.error === "modo_catalogo") { await refresh(true); close(); toast(ERR.modo_catalogo); return; }
      render(); updateCart(); paintCheckout();
      err.textContent = ERR[r.error] || "No se pudo generar la orden. Intenta de nuevo.";
      return;
    }
    const o = r.orden; o.savedAt = Date.now();
    S.lastOrder = o; if (!TABLET) store.set("mimOrden", o);
    S.cart = {}; saveCart();
    f.reset(); $("#coOk").checked = false; $("#coNews").checked = false;
    render(); updateCart(); paintMode();
    showOrder(o);
  } catch (e) {
    err.textContent = ERR.red;
  } finally {
    btn.removeAttribute("aria-busy"); btn.textContent = "Generar orden de pago";
  }
}
function orderWaText(o) {
  let m = "¡Hola Carolina! Esta es mi orden " + o.id + ":\n\n";
  m += o.items.map(i => "• " + i.cantidad + " × " + i.vela + (i.variante ? " (" + i.variante + ")" : "") + (i.tipo === "Encargo" ? " [por encargo]" : "") + " — " + money(i.subtotal)).join("\n");
  if (o.envio) m += "\nEnvío: " + money(o.envio);
  m += "\nTotal: " + money(o.total);
  if (o.direccion) m += "\nDirección: " + o.direccion;
  m += "\n\nYa hice el pago. Te envío el comprobante.";
  return m;
}
function showOrder(o) {
  const c = S.cfg, qr = (c.pagoQr || "").trim();
  const qrOk = qr && (/^https:\/\//.test(qr) || /^[\w./-]+$/.test(qr));
  const li = o.items.map(i => "<li><span>" + i.cantidad + " × " + esc(i.vela) + (i.variante ? " <small>(" + esc(i.variante) + ")</small>" : "") +
    (i.tipo === "Encargo" ? ' <small class="tagenc">· por encargo</small>' : "") + "</span><span>" + money(i.subtotal) + "</span></li>").join("") +
    (o.envio ? "<li><span>Envío</span><span>" + money(o.envio) + "</span></li>" : "");
  const pay = '<div class="pay"><h4>Paga con Bre-B o Nequi</h4>' +
    (qrOk ? '<img class="qr" src="' + esc(qr) + '" alt="Código QR de pago" onerror="this.remove()">' : "") +
    (c.pagoLlave ? '<div class="key"><span class="mute">Llave</span><code id="llave">' + esc(c.pagoLlave) + '</code><button type="button" data-copy="' + esc(c.pagoLlave) + '">Copiar</button></div>' : "") +
    (c.pagoTitular ? '<p class="mute" style="margin:2px 0">A nombre de ' + esc(c.pagoTitular) + "</p>" : "") +
    '<ol class="steps"><li>' + esc(c.pagoInstrucciones || "Escanea el QR con la app de tu banco o Nequi.") + "</li>" +
    "<li>Valor exacto: <b>" + money(o.total) + "</b>. Referencia: <b>" + esc(o.id) + "</b>.</li>" +
    "<li>" + (TABLET ? "Muéstrale el pago a Carolina y listo." : "Envía el comprobante por WhatsApp con el botón de abajo.") + "</li></ol>" +
    '<p class="note" style="margin-top:10px">¿Prefieres tarjeta o efectivo? Muéstrale esta pantalla a Carolina en el stand.</p></div>';
  $("#orBody").innerHTML =
    '<p class="ordno">Tu número de orden<b>' + esc(o.id) + "</b></p>" +
    '<div class="bigtot"><span>Total a pagar</span><b>' + money(o.total) + "</b></div>" +
    '<ul class="oitems">' + li + "</ul>" +
    (o.entrega === "envio" ? '<p class="note">Envío a: ' + esc(o.direccion) + "</p>" : "") +
    pay +
    '<p class="reserva">Tus velas quedan apartadas ' + (o.minutosReserva || c.minutosReserva || 20) + " minutos mientras pagas.</p>" +
    (TABLET ? "" : '<a class="send wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(c.whatsapp) + "?text=" + encodeURIComponent(orderWaText(o)) + '">Ya pagué: enviar comprobante por WhatsApp</a>') +
    '<button class="send soft" type="button" id="orDone">' + (TABLET ? "Listo, nueva compra" : "Volver al catálogo") + "</button>";
  open("order");
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Llave copiada"); }
  catch (e) { toast("Mantén presionada la llave para copiarla"); }
}

/* ---------------------------------------------------------- tableta */
let idleT, idleCount, idleLeft = 0;
function resetAll() {
  close(); S.cart = {}; S.q = ""; S.cat = "Todas"; S.pick = {}; S.lastOrder = null;
  $("#q").value = ""; $("#coForm").reset(); $("#coOk").checked = false; $("#coNews").checked = false; $("#nm").value = ""; $("#nt").value = "";
  $("#coErr").textContent = "";
  render(); updateCart(); window.scrollTo(0, 0);
}
function armIdle() {
  if (!TABLET || document.body.classList.contains("admin")) return;
  clearTimeout(idleT);
  const onOrder = $("#order").classList.contains("on");
  idleT = setTimeout(() => {
    const dirty = Object.keys(S.cart).length || document.querySelector(".sheet.on") || window.scrollY > 200 || S.q;
    if (!dirty) return armIdle();
    idleLeft = 15; $("#idleN").textContent = idleLeft; $("#idle").hidden = false;
    idleCount = setInterval(() => {
      idleLeft--; $("#idleN").textContent = idleLeft;
      if (idleLeft <= 0) { clearInterval(idleCount); $("#idle").hidden = true; resetAll(); armIdle(); }
    }, 1000);
  }, onOrder ? 240000 : 90000);
}
function stayIdle() { clearInterval(idleCount); $("#idle").hidden = true; armIdle(); }

/* ------------------------------------------------------------- eventos */
document.addEventListener("click", e => {
  const b = e.target.closest("button,[data-close],a[data-copy]"); if (!b) return;
  const d = b.dataset;
  if ("close" in d) return close();
  if (d.copy) return copy(d.copy);
  if (d.cat) { S.cat = d.cat; render(); window.scrollTo({ top: $("#list").offsetTop - 120, behavior: "smooth" }); return; }
  if (d.var) { S.pick[d.var] = +d.i; refreshCard(d.var); return; }
  if (d.inc) return bump(d.inc + "|" + visIndex(byKey[d.inc]), 1);
  if (d.dec) return bump(d.dec + "|" + visIndex(byKey[d.dec]), -1);
  if (d.linc) return bump(d.linc, 1);
  if (d.ldec) return bump(d.ldec, -1);
  if (d.zoom) return zoom(d.zoom);
  if (b.id === "openCart") { updateCart(); return open("sheet"); }
  if (b.id === "toCheckout") { paintCheckout(); open("checkout"); setTimeout(() => $("#coName").focus(), 50); return; }
  if (b.id === "clear") { S.cart = {}; render(); updateCart(); close(); return; }
  if (b.id === "myOrder" && S.lastOrder) return showOrder(S.lastOrder);
  if (b.id === "orClose" || b.id === "orDone") { if (TABLET && b.id === "orDone") return resetAll(); return close(); }
  if (b.id === "idleStay") return stayIdle();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !document.body.classList.contains("admin")) close(); });
$("#q").addEventListener("input", e => { S.q = e.target.value; render(); });
["nm", "nt"].forEach(id => document.getElementById(id).addEventListener("input", () => { $("#send").href = "https://wa.me/" + (S.cfg.whatsapp || CFG.WHATSAPP) + "?text=" + encodeURIComponent(waMsg()); }));
$("#coForm").addEventListener("change", e => { if (e.target.name === "entrega") paintCheckout(); });
$("#coForm").addEventListener("submit", submitOrder);
["pointerdown", "keydown", "scroll", "touchstart"].forEach(t => window.addEventListener(t, () => { if (!$("#idle").hidden) return; armIdle(); }, { passive: true }));
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

/* --------------------------------------------------------- panel admin */
const A = { pin: "", data: null, filter: "abiertos", tab: "ped", timer: null, invQ: "" };
try { A.pin = sessionStorage.getItem("mimPin") || ""; } catch (e) {}
function route() {
  const isAdmin = location.hash === "#admin";
  document.body.classList.toggle("admin", isAdmin);
  $("#admin").hidden = !isAdmin;
  if (isAdmin) {
    close(); clearTimeout(idleT);
    if (!API) { $("#admLogin").hidden = false; $("#admMain").hidden = true; $("#pinErr").textContent = "La página todavía no está conectada a la hoja de Google (falta la URL en config.js)."; return; }
    if (A.pin) adminLoad(); else { $("#admLogin").hidden = false; $("#admMain").hidden = true; setTimeout(() => $("#pin").focus(), 50); }
  } else {
    clearInterval(A.timer); A.timer = null; armIdle();
  }
}
async function admin(body) {
  const r = await apiPost(Object.assign({ action: "admin", pin: A.pin }, body));
  if (!r.ok && (r.error === "pin" || r.error === "bloqueado")) {
    A.pin = ""; try { sessionStorage.removeItem("mimPin"); } catch (e) {}
    $("#admLogin").hidden = false; $("#admMain").hidden = true;
    $("#pinErr").textContent = r.error === "bloqueado" ? "Demasiados intentos. Espera 10 minutos." : "PIN incorrecto.";
    throw new Error(r.error);
  }
  return r;
}
async function adminLoad(body) {
  try {
    const r = await admin(body || { op: "list" });
    if (!r.ok) { toast("No se pudo: " + (r.error || "error")); return; }
    A.data = r;
    $("#admLogin").hidden = true; $("#admMain").hidden = false;
    $("#admWhen").textContent = "· actualizado " + new Date().toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
    paintAdmin();
    if (!A.timer) A.timer = setInterval(() => { if (!document.hidden && !document.querySelector(".ord-a select:focus")) adminLoad(); }, 15000);
  } catch (e) {
    if (e.message !== "pin" && e.message !== "bloqueado") toast("Sin conexión con la hoja. Reintentando…");
  }
}
function stClass(s) { return s === "Pagado" ? "pagado" : s === "Anulado" ? "anulado" : "porpagar"; }
function paintAdmin() {
  const d = A.data; if (!d) return;
  document.querySelectorAll("#admTabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === A.tab));
  ["ped", "inv", "res"].forEach(t => { $("#tab-" + t).hidden = t !== A.tab; });
  const F = [["abiertos", "Por pagar"], ["entregar", "Por entregar"], ["hoy", "Hoy"]];
  const cnt = { abiertos: d.pedidos.filter(p => p.estado === "Por pagar").length, entregar: d.pedidos.filter(p => p.estEntrega === "Por entregar").length, hoy: d.pedidos.filter(p => p.fecha.slice(0, 10) === d.hoy).length };
  $("#admFilter").innerHTML = F.map(([k, l]) => '<button class="chip" type="button" data-af="' + k + '" aria-pressed="' + (A.filter === k) + '">' + l + " (" + cnt[k] + ")</button>").join("");
  const list = d.pedidos.filter(p => A.filter === "abiertos" ? p.estado === "Por pagar" : A.filter === "entregar" ? p.estEntrega === "Por entregar" : p.fecha.slice(0, 10) === d.hoy);
  const metOpts = (d.metodos || []).map(m => "<option>" + esc(m) + "</option>").join("");
  $("#admOrders").innerHTML = list.length ? list.map(p => {
    const cel = String(p.celular).replace(/\D/g, "");
    return '<article class="ord"><div class="ord-h"><div><b>' + esc(p.orden) + '</b><span class="st ' + stClass(p.estado) + '">' + esc(p.estado) + "</span>" +
      (p.estEntrega === "Por entregar" ? '<span class="st entregar">Por entregar</span>' : "") + "</div><b>" + money(p.total) + "</b></div>" +
      '<div class="meta">' + esc(p.fecha.slice(11)) + " · " + esc(p.origen) + " · " + esc(p.nombre) + " · " + esc(cel) + (p.metodo ? " · " + esc(p.metodo) : "") + "</div>" +
      "<pre>" + esc(p.items) + (p.envio ? "\nEnvío " + money(p.envio) : "") + "</pre>" +
      (p.entrega === "Envío" ? '<div class="meta">Envío a: ' + esc(p.direccion) + "</div>" : "") +
      (p.notas ? '<div class="meta">' + esc(p.notas) + "</div>" : "") +
      '<div class="ord-a">' +
      (p.estado === "Por pagar" ? '<select aria-label="Método de pago" data-met="' + esc(p.orden) + '">' + metOpts + '</select><button class="pri" type="button" data-pay="' + esc(p.orden) + '">Pagado</button><button class="warn" type="button" data-void="' + esc(p.orden) + '">Anular</button>' : "") +
      (p.estado === "Pagado" && p.estEntrega === "Por entregar" ? '<button class="pri" type="button" data-deliv="' + esc(p.orden) + '">Entregado</button>' : "") +
      (cel ? '<a target="_blank" rel="noopener" href="https://wa.me/57' + esc(cel) + "?text=" + encodeURIComponent("Hola " + p.nombre + ", te escribe Carolina de MIM casa sobre tu orden " + p.orden + ".") + '">WhatsApp</a>' : "") +
      "</div></article>";
  }).join("") : '<p class="empty">No hay pedidos en esta lista.</p>';

  const q = norm(A.invQ);
  const inv = d.inventario.filter(x => !q || norm(x.vela + " " + x.variante + " " + x.cat).includes(q));
  $("#admInv").innerHTML = '<table class="inv"><thead><tr><th>Vela</th><th class="n">Disponible</th><th class="n">Apartadas</th><th class="n">Vendidas</th></tr></thead><tbody>' +
    inv.map(x => '<tr class="' + (x.disp <= 0 ? "zero" : x.disp <= 2 ? "low" : "") + '"><td>' + esc(x.vela) + (x.variante ? ' <span class="mute">(' + esc(x.variante) + ")</span>" : "") +
      (!x.visible ? ' <span class="mute">· oculta</span>' : "") + (!x.encargo ? ' <span class="mute">· sin encargo</span>' : "") +
      '</td><td class="n"><button type="button" data-stock="' + esc(x.id) + '" data-cur="' + x.disp + '" aria-label="Cambiar disponible de ' + esc(x.vela) + '">' + x.disp + '</button></td><td class="n">' + x.apart + '</td><td class="n">' + x.vend + "</td></tr>").join("") +
    "</tbody></table>";

  const pag = d.pedidos.filter(p => p.estado === "Pagado" && p.fecha.slice(0, 10) === d.hoy);
  const tot = pag.reduce((a, p) => a + p.total, 0);
  const porMet = {}; pag.forEach(p => { const m = p.metodo || "Sin método"; porMet[m] = (porMet[m] || 0) + p.total; });
  const pend = d.pedidos.filter(p => p.estado === "Por pagar");
  $("#admRes").innerHTML = '<div class="kpis"><div class="kpi"><span>Vendido hoy (pagado)</span><b>' + money(tot) + '</b></div><div class="kpi"><span>Órdenes pagadas hoy</span><b>' + pag.length +
    '</b></div><div class="kpi"><span>Por pagar ahora</span><b>' + pend.length + " · " + money(pend.reduce((a, p) => a + p.total, 0)) + '</b></div><div class="kpi"><span>Por entregar</span><b>' + cnt.entregar + "</b></div></div>" +
    "<h2>Por método de pago, hoy</h2>" + (Object.keys(porMet).length ? '<table class="rtable">' + Object.entries(porMet).map(([m, v]) => "<tr><td>" + esc(m) + "</td><td>" + money(v) + "</td></tr>").join("") + "</table>" : '<p class="mute">Todavía no hay ventas pagadas hoy.</p>') +
    '<button class="send dark" type="button" id="admCsv">Descargar reporte completo (Excel)</button>' +
    (d.hojaUrl && /^https:\/\//.test(d.hojaUrl) ? '<a class="send soft" target="_blank" rel="noopener" href="' + esc(d.hojaUrl) + '">Abrir la hoja de Google</a>' : "");
}
function csvCell(v) { v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
async function downloadCsv() {
  toast("Preparando reporte…");
  try {
    const r = await admin({ op: "list", todo: true });
    const ped = Object.fromEntries(r.pedidos.map(p => [p.orden, p]));
    const head = ["Orden", "Fecha", "Origen", "Nombre", "Celular", "Entrega", "Dirección", "Acepta novedades", "ID", "Vela", "Variante", "Cantidad", "Tipo", "Precio unitario", "Subtotal", "Envío de la orden", "Total de la orden", "Estado pago", "Método de pago", "Estado entrega"];
    const rows = r.detalle.map(dt => { const p = ped[dt[0]] || {}; return [dt[0], dt[1], p.origen, p.nombre, p.celular, p.entrega, p.direccion, p.novedades, dt[2], dt[3], dt[4], dt[5], dt[6], dt[7], dt[8], p.envio, p.total, dt[9], p.metodo, p.estEntrega]; });
    const csv = "﻿" + [head, ...rows].map(row => row.map(csvCell).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "ventas-mim-" + r.hoy + ".csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { if (e.message !== "pin") toast("No se pudo descargar. Intenta de nuevo."); }
}
$("#pinForm").addEventListener("submit", e => {
  e.preventDefault();
  A.pin = $("#pin").value.trim(); $("#pin").value = ""; $("#pinErr").textContent = "";
  try { sessionStorage.setItem("mimPin", A.pin); } catch (er) {}
  adminLoad();
});
$("#admExit").addEventListener("click", e => { e.preventDefault(); A.pin = ""; try { sessionStorage.removeItem("mimPin"); } catch (er) {} history.replaceState(null, "", location.pathname + location.search); route(); });
$("#invQ").addEventListener("input", e => { A.invQ = e.target.value; paintAdmin(); });
$("#admin").addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.tab) { A.tab = d.tab; return paintAdmin(); }
  if (d.af) { A.filter = d.af; return paintAdmin(); }
  if (b.id === "admCsv") return downloadCsv();
  if (d.pay) {
    const sel = document.querySelector('select[data-met="' + CSS.escape(d.pay) + '"]');
    b.disabled = true; await adminLoad({ op: "set", orden: d.pay, estado: "Pagado", metodo: sel ? sel.value : "" }); toast(d.pay + " pagada");
    return;
  }
  if (d.void) {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Anular? Toca otra vez"; setTimeout(() => { b.dataset.sure = ""; b.textContent = "Anular"; }, 4000); return; }
    b.disabled = true; await adminLoad({ op: "set", orden: d.void, estado: "Anulado" }); toast(d.void + " anulada; las velas volvieron al inventario");
    return;
  }
  if (d.deliv) { b.disabled = true; await adminLoad({ op: "set", orden: d.deliv, entrega: "Entregado" }); return; }
  if (d.stock) {
    const td = b.parentElement;
    td.innerHTML = '<form class="stockf" style="display:flex;gap:6px;justify-content:flex-end"><input type="number" inputmode="numeric" min="0" max="9999" value="' + esc(d.cur) + '" style="width:72px;height:36px;border-radius:8px;border:1px solid var(--line);background:var(--card);padding:0 8px;text-align:right" aria-label="Nuevo disponible"><button type="submit">OK</button></form>';
    const fm = td.querySelector("form"), inp = fm.querySelector("input"); inp.focus(); inp.select();
    fm.addEventListener("submit", async ev => { ev.preventDefault(); const n = Math.max(0, Math.floor(+inp.value || 0)); await adminLoad({ op: "stock", id: d.stock, disponible: n }); toast("Inventario actualizado"); });
  }
});
window.addEventListener("hashchange", route);

/* --------------------------------------------------------------- inicio */
paintMode(); render(); updateCart(); route();
if (API) { refresh(true); setInterval(() => { if (!document.hidden && !document.body.classList.contains("admin")) refresh(); }, 30000); }
armIdle();
if (TABLET) {
  document.documentElement.dataset.tablet = "1";
  // Evita que la pantalla de la tableta se apague durante la feria
  const awake = async () => { try { if ("wakeLock" in navigator) await navigator.wakeLock.request("screen"); } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) awake(); });
  awake();
}
})();
