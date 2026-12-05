/* Match·IA deterministic tools. The model proposes calls; this file validates and executes them.
   Every price, total, combo saving, opening hour and order is computed here from js/data.js. */
"use strict";
const crypto = require("crypto");
const B = require("../js/data.js");

const CAT = B.catalog();
const IDS = Object.keys(CAT);
const BURGER_FAMILIES = B.menu.find((c) => c.id === "burgers").items.map((i) => i.id);
const COMBO = B.combos.find((c) => c.id === "combo"); // +22: papas-r + gaseosa
const MAX_LINES = 30;

/* ---------------- text helpers ---------------- */
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9/#&+ ]/g, " ").replace(/\s+/g, " ").trim();
const bs = (n) => "Bs " + n;

// local words, English and slang → menu words. Two-word keys consume both words.
const SYNONYMS = {
  "coca cola": "gaseosa", "coca": "gaseosa", "soda": "gaseosa", "sodas": "gaseosa", "coke": "gaseosa", "agua": "gaseosa", "bebida": "gaseosa", "drink": "gaseosa",
  "jugo": "refresco", "natural": "refresco",
  "fries": "papas", "papitas": "papas", "french fries": "papas",
  "onion rings": "aros", "anillos": "aros",
  "batido": "milkshake", "malteada": "milkshake", "shake": "milkshake", "licuado": "milkshake",
  "fresa": "frutilla", "strawberry": "frutilla", "vanilla": "vainilla", "oreo": "cookies",
  "pollo": "chicken", "tenders": "tenders", "nuggets": "tenders", "ensalada": "cesar", "salad": "cesar",
  "tocino": "bacon", "panceta": "bacon", "queso": "cheddar", "cheese": "cheese", "huevo": "huevo", "egg": "huevo",
  "picante": "jalapenos", "spicy": "jalapenos", "jalapeno": "jalapenos",
  "hamburguesa": "burger", "hamburguesas": "burger", "burgers": "burger", "hamburgesa": "burger",
  "postre": "pie", "pastel": "pie", "tarta": "pie",
  "cuarto": "1/4", "quarter": "1/4", "libra": "libra",
  "miel": "honey", "doble": "doble", "double": "doble", "simple": "simple", "single": "simple",
};
const STOP = new Set(["un", "una", "uno", "el", "la", "los", "las", "de", "del", "con", "y", "a", "al", "por", "para", "quiero", "dame", "me", "mi", "que", "hay", "tienen", "tenes", "algo", "the", "a", "and", "with", "i", "want", "porfa", "favor"]);

function tokens(q) {
  let words = norm(q).split(" ").filter(Boolean);
  const out = [], without = [];
  for (let i = 0; i < words.length; i++) {
    const two = words[i] + " " + (words[i + 1] || "");
    let w = words[i];
    if (SYNONYMS[two]) { w = SYNONYMS[two]; i++; }
    else if (SYNONYMS[w]) w = SYNONYMS[w];
    if (words[i - 1] === "sin" || words[i - 1] === "without" || words[i - 1] === "no") { without.push(w); continue; }
    if (w === "sin" || w === "without" || STOP.has(w)) continue;
    out.push(w);
  }
  return { want: out, without };
}
const hayWords = (it) => norm(it.name + " " + (it.desc || "") + " " + it.cat + " " + (it.kind === "main" && it.cat === "burgers" ? "burger" : "") + (it.cat === "shakes" ? " milkshake" : "")).split(" ");
const wordHit = (words, t) => words.some((w) => w.startsWith(t));
const KIND_RANK = { main: 0, combo: 1, side: 2, dessert: 3, drink: 4 };

function search(query, { limit = 8 } = {}) {
  const { want, without } = tokens(query);
  const size = want.includes("doble") ? "doble" : want.includes("simple") ? "simple" : null;
  const terms = want.filter((t) => t !== "doble" && t !== "simple");
  const scored = [];
  for (const it of Object.values(CAT)) {
    const words = hayWords(it);
    if (without.some((t) => wordHit(words, t))) continue;
    if (size && it.size && it.size !== size) continue;
    let score = 0;
    const nameWords = norm(it.name).split(" ");
    for (const t of terms) { if (wordHit(nameWords, t)) score += 3; else if (wordHit(words, t)) score += 1; }
    if (!terms.length && size) score = 1;
    if (score > 0) scored.push({ it, score });
  }
  scored.sort((a, b) => b.score - a.score || KIND_RANK[a.it.kind] - KIND_RANK[b.it.kind] || (a.it.price || 0) - (b.it.price || 0));
  // when something matches by name, drop description-only matches ("pie" ≠ "piezas")
  const best = scored.length ? scored[0].score : 0;
  const kept = best >= 3 ? scored.filter((x) => x.score >= 3) : scored;
  return kept.slice(0, limit).map((s) => s.it);
}

/* ---------------- time & branches ---------------- */
function nowLocal(clock) {
  const d = clock ? new Date(clock) : new Date();
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: B.config.timezone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t).value;
  const h = +g("hour") % 24, m = +g("minute");
  return { mins: h * 60 + m, hhmm: String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"), date: g("year") + "-" + g("month") + "-" + g("day"), weekday: g("weekday") };
}
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
function branchStatus(b, mins) {
  const o = toMin(b.open), c = toMin(b.close);
  if (mins >= o && mins < c) return c - mins <= 30 ? "cierra pronto (" + b.close + ")" : "abierto hasta las " + b.close;
  if (mins < o) return "cerrado, abre hoy a las " + b.open;
  return "cerrado, abre mañana a las " + b.open;
}
const isOpenAt = (b, mins) => mins >= toMin(b.open) && mins < toMin(b.close);
function findBranch(name) {
  if (!name) return null;
  const n = norm(name).replace(/^bm /, "");
  return B.branches.find((b) => b.id === n || norm(b.name) === n || norm(b.name).startsWith(n) || n.includes(norm(b.name)) || (n.includes("19") && b.id === "radial-19") || (n.includes("chonta") && b.id === "la-chonta")) || null;
}
const mapsLink = (b) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Burger Match " + b.name + " " + (b.address || "") + " Santa Cruz de la Sierra");

/* ---------------- state ---------------- */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function cleanCart(c) {
  const out = {}; let n = 0;
  for (const [id, q] of Object.entries(c && typeof c === "object" ? c : {})) {
    if (!CAT[id] || CAT[id].price == null || n >= MAX_LINES) continue;
    const qty = Math.max(1, Math.min(50, Math.floor(+q) || 0)); if (!qty) continue;
    out[id] = qty; n++;
  }
  return out;
}
function sanitizeState(s, clock) {
  s = s && typeof s === "object" ? s : {};
  const o = s.order && typeof s.order === "object" ? s.order : {};
  const str = (v, max = 160) => (typeof v === "string" ? v.slice(0, max).trim() : undefined);
  const order = {};
  if (["delivery", "pickup"].includes(o.service)) order.service = o.service;
  const br = findBranch(o.branch); if (br) order.branch = br.id;
  if (str(o.address, 200)) order.address = str(o.address, 200);
  if (str(o.reference, 160)) order.reference = str(o.reference, 160);
  if (o.when === "asap" || /^([01]\d|2[0-3]):[0-5]\d$/.test(o.when || "")) order.when = o.when;
  if (str(o.name, 60)) order.name = str(o.name, 60);
  if (validPhone(o.phone)) order.phone = validPhone(o.phone);
  if (str(o.notes, 200)) order.notes = str(o.notes, 200);
  if (str(o.payment, 40)) order.payment = str(o.payment, 40);
  const loc = s.location || o.location;
  if (loc && isFinite(loc.lat) && isFinite(loc.lng) && Math.abs(loc.lat) <= 90 && Math.abs(loc.lng) <= 180) order.location = { lat: +(+loc.lat).toFixed(6), lng: +(+loc.lng).toFixed(6) };
  const history = (Array.isArray(s.history) ? s.history : []).slice(0, 3).map((h) => ({
    id: str(h && h.id, 20), at: +(h && h.at) || 0, branch: findBranch(h && h.branch) ? findBranch(h.branch).id : undefined,
    service: ["delivery", "pickup"].includes(h && h.service) ? h.service : undefined, cart: cleanCart(h && h.cart),
    track: h && UUID.test(h.track || "") ? h.track : undefined,
  })).filter((h) => h.id && Object.keys(h.cart).length);
  return {
    cart: cleanCart(s.cart), prevCart: s.prevCart ? cleanCart(s.prevCart) : null, order,
    stage: ["browsing", "awaiting_confirmation", "placed"].includes(s.stage) ? s.stage : "browsing",
    token: typeof s.token === "string" && /^[a-f0-9]{16}$/.test(s.token) ? s.token : null,
    upsold: !!s.upsold, newsShown: !!s.newsShown, history,
    placed: s.placed && typeof s.placed === "object" && /^BM-[A-Z0-9]{5}$/.test(s.placed.id || "") ? { id: s.placed.id, token: s.placed.token, branch: str(s.placed.branch, 30), url: str(s.placed.url, 2000), total: +s.placed.total || 0 } : null,
  };
}
function validPhone(p) {
  const d = String(p || "").replace(/\D/g, "").replace(/^591/, "");
  return /^[67]\d{7}$/.test(d) ? d : null;
}

/* ---------------- cart helpers ---------------- */
const lines = (cart) => Object.entries(cart).map(([id, qty]) => ({ id, qty, name: CAT[id].name, price: CAT[id].price, line: CAT[id].price * qty }));
const total = (cart) => lines(cart).reduce((s, l) => s + l.line, 0);
const view = (cart) => ({ items: lines(cart).map((l) => `${l.qty}× ${l.name} — ${bs(l.line)}`), total: bs(total(cart)) });
const burgerCount = (cart) => Object.entries(cart).filter(([id]) => CAT[id].cat === "burgers").reduce((s, [, q]) => s + q, 0);
function snapshot(ctx) { ctx.state.prevCart = Object.assign({}, ctx.state.cart); }
function cartChanged(ctx) {
  ctx.emit({ type: "cart", cart: ctx.state.cart });
  if (ctx.state.stage === "awaiting_confirmation") { ctx.state.stage = "browsing"; ctx.state.token = null; }
}

function resolveItem(ref, size) {
  if (!ref) return { error: "Falta el producto." };
  const r = String(ref).trim();
  if (CAT[r]) {
    const it = CAT[r];
    if (size && it.family) {
      const alt = CAT[it.family + (size === "doble" ? "-d" : "-s")];
      if (!alt) return { error: `${it.name.replace(/ (simple|doble)$/, "")} solo viene en ${it.size}.` };
      return { item: alt };
    }
    return { item: it };
  }
  const fam = BURGER_FAMILIES.find((f) => f === r || norm(r) === norm(f.replace(/-/g, " ")));
  const hits = fam ? [CAT[fam + "-s"], CAT[fam + "-d"], CAT[fam]].filter(Boolean) : search(r + (size ? " " + size : ""), { limit: 6 });
  if (!hits.length) return { error: `No encontré "${r}" en el menú.`, miss: true };
  const want = size || (/\bdoble\b|\bdouble\b/.test(norm(r)) ? "doble" : /\bsimple\b|\bsingle\b/.test(norm(r)) ? "simple" : null);
  let cand = hits;
  if (want) cand = hits.filter((h) => !h.size || h.size === want);
  // a family with only one size (Big Match) is unambiguous
  const fams = [...new Set(cand.map((h) => h.family || h.id))];
  if (fams.length === 1) {
    const famItems = cand.filter((h) => (h.family || h.id) === fams[0]);
    if (famItems.length === 1) return { item: famItems[0] };
    if (want === undefined || want === null) return { options: famItems.map((h) => `${h.name} (${h.price == null ? "precio en sucursal" : bs(h.price)})`), ids: famItems.map((h) => h.id), question: "¿Simple o doble?" };
  }
  const top = cand[0];
  const second = cand[1];
  // clear winner when the query names it (whole-word prefix of the name)
  const q = norm(r).split(" ").filter((w) => !STOP.has(w) && w !== "doble" && w !== "simple");
  const nameHit = (h) => q.length && q.every((w) => norm(h.name).split(" ").some((nw) => nw.startsWith(SYNONYMS[w] || w)));
  const named = cand.filter(nameHit);
  let namedFams = [...new Set(named.map((h) => h.family || h.id))];
  if (namedFams.length > 1) {
    // closest name wins: fewest extra words beyond the query ("cheese burger" → Cheese Burger, not Bacon Cheese Burger)
    const extra = (f) => norm(CAT[f + "-s"] ? CAT[f + "-s"].name : (CAT[f + "-d"] || CAT[f]).name).split(" ").filter((w) => w !== "simple" && w !== "doble").length - q.length;
    const min = Math.min(...namedFams.map(extra));
    const closest = namedFams.filter((f) => extra(f) === min);
    if (closest.length === 1) namedFams = closest;
  }
  if (namedFams.length === 1) {
    const f = cand.filter((h) => (h.family || h.id) === namedFams[0]);
    if (f.length === 1) return { item: f[0] };
    return { options: f.map((h) => `${h.name} (${bs(h.price)})`), ids: f.map((h) => h.id), question: "¿Simple o doble?" };
  }
  if (top && (!second || nameHit(top))) return { item: top };
  return { options: cand.slice(0, 4).map((h) => `${h.name} (${h.price == null ? "precio en sucursal" : bs(h.price)})`), ids: cand.slice(0, 4).map((h) => h.id), question: "¿Cuál de estas?" };
}

/* ---------------- deals ---------------- */
function deals(cart) {
  const hints = [];
  const n = burgerCount(cart), combos = cart.combo || 0;
  const papas = cart["papas-r"] || 0, gas = cart.gaseosa || 0;
  const sep = CAT["papas-r"].price + CAT.gaseosa.price; // 27
  const save = sep - COMBO.price; // 5
  const free = n - combos;
  if (free > 0 && papas > 0 && gas > 0) {
    const k = Math.min(free, papas, gas);
    hints.push({ type: "switch_to_combo", combo_id: "combo", times: k, text: `Tenés ${k} burger con papas regular + gaseosa sueltas: hecho combo te ahorrás ${bs(save * k)}.`, saving: save * k, total_if_accepted: total(cart) - save * k });
  } else if (free > 0 && papas > gas) {
    // missing part is the drink: only then suggest completing the combo
    const extra = COMBO.price - CAT["papas-r"].price; // 7
    hints.push({ type: "almost_combo", combo_id: "combo", text: `Por ${bs(extra)} más tu burger con papas pasa a combo y te llevás la gaseosa.`, extra, total_if_accepted: total(cart) + extra });
  }
  return hints;
}

/* ---------------- order ---------------- */
function missingDetails(st) {
  const o = st.order, miss = [];
  if (!Object.keys(st.cart).length) miss.push("productos");
  if (!o.service) miss.push("servicio (delivery o pick-up)");
  if (!o.branch) miss.push("sucursal");
  if (o.service === "delivery" && !o.address && !o.location) miss.push("dirección o ubicación");
  if (!o.when) miss.push("hora (lo antes posible o HH:MM)");
  if (!o.name) miss.push("nombre");
  if (!o.phone) miss.push("WhatsApp");
  return miss;
}
const hash = (obj) => crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 16);
const orderToken = (st) => hash({ c: Object.keys(st.cart).sort().map((k) => [k, st.cart[k]]), o: Object.keys(st.order).sort().map((k) => [k, st.order[k]]) });
const codeFrom = (token) => "BM-" + Array.from(Buffer.from(token, "hex").subarray(0, 5), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");

function orderPayload(st, code) {
  const b = B.branches.find((x) => x.id === st.order.branch);
  return {
    code, channel: "matchia", service: st.order.service, branch: b.name, name: st.order.name, phone: st.order.phone,
    lines: lines(st.cart).map((l) => ({ name: l.name, qty: l.qty, price: l.price })), total: total(st.cart),
    address: st.order.address, reference: st.order.reference, location: st.order.location, when: st.order.when,
    note: [st.order.notes, st.order.payment && "Pago: " + st.order.payment].filter(Boolean).join(" · "),
  };
}

/* ---------------- tool schemas ---------------- */
const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const TOOLS = [
  { name: "search_menu", description: "Busca en el menú por nombre, ingrediente o tipo (acepta sinónimos, inglés y 'sin X'). Devuelve ids y precios.", input_schema: obj({ query: { type: "string" } }, ["query"]) },
  { name: "get_item_details", description: "Precio, tamaños, ingredientes y combos de un producto. Siempre incluye el aviso de alérgenos.", input_schema: obj({ item: { type: "string", description: "id o nombre" } }, ["item"]) },
  { name: "get_whats_new", description: "Novedades: productos nuevos, combos y promos vigentes.", input_schema: obj({}) },
  { name: "get_branches", description: "Sucursales con horario, si están abiertas ahora, dirección, WhatsApp y mapa.", input_schema: obj({ name: { type: "string" } }) },
  { name: "get_deals", description: "Combos y ahorros aplicables, con pistas según el carrito y el total exacto si se acepta (total_if_accepted).", input_schema: obj({}) },
  { name: "cart_add", description: "Agrega productos al carrito. Si es ambiguo devuelve opciones.", input_schema: obj({ items: { type: "array", maxItems: 10, items: obj({ item: { type: "string" }, qty: { type: "integer", minimum: 1, maximum: 50 }, size: { type: "string", enum: ["simple", "doble"] } }, ["item"]) } }, ["items"]) },
  { name: "cart_remove", description: "Quita un producto del carrito.", input_schema: obj({ item: { type: "string" } }, ["item"]) },
  { name: "cart_set_qty", description: "Cambia la cantidad de un producto del carrito (0 lo quita).", input_schema: obj({ item: { type: "string" }, qty: { type: "integer", minimum: 0, maximum: 50 } }, ["item", "qty"]) },
  { name: "cart_clear", description: "Vacía el carrito.", input_schema: obj({}) },
  { name: "cart_view", description: "Muestra el carrito y el total.", input_schema: obj({}) },
  { name: "cart_undo", description: "Deshace el último cambio del carrito.", input_schema: obj({}) },
  { name: "cart_swap_to_combo", description: "Convierte papas regular + gaseosa de una burger en el combo de Bs 22 (o agrega la gaseosa si solo falta eso).", input_schema: obj({ combo_id: { type: "string", enum: ["combo"] } }, ["combo_id"]) },
  { name: "suggest_upsell", description: "Una sola sugerencia por conversación (combo, bebida o acompañamiento).", input_schema: obj({}) },
  { name: "get_my_orders", description: "Mi Match: los últimos pedidos de este dispositivo.", input_schema: obj({}) },
  { name: "reorder", description: "Carga en el carrito un pedido anterior de Mi Match (index 0 = el último).", input_schema: obj({ index: { type: "integer", minimum: 0, maximum: 2 } }, ["index"]) },
  { name: "set_order_details", description: "Guarda datos del pedido y devuelve lo que falta. Solo pasá lo que el cliente dijo.", input_schema: obj({ service: { type: "string", enum: ["delivery", "pickup"] }, branch: { type: "string" }, address: { type: "string" }, reference: { type: "string" }, when: { type: "string", description: "asap o HH:MM" }, name: { type: "string" }, phone: { type: "string" }, payment: { type: "string" }, notes: { type: "string" } }) },
  { name: "request_location", description: "Muestra el botón para compartir la ubicación (delivery con pin).", input_schema: obj({}) },
  { name: "prepare_order", description: "Verifica que todo esté completo y arma el resumen para confirmar. Después de esto, terminá el turno y esperá el sí del cliente.", input_schema: obj({}) },
  { name: "place_order", description: "Envía el pedido. SOLO después de que el cliente confirmó explícitamente el resumen.", input_schema: obj({ token: { type: "string" } }, ["token"]) },
  { name: "get_order_status", description: "Estado del último pedido de este dispositivo.", input_schema: obj({}) },
  { name: "handoff_to_human", description: "Pasa la conversación a una persona de la sucursal por WhatsApp.", input_schema: obj({ reason: { type: "string" }, summary: { type: "string" } }, ["reason"]) },
  { name: "show_options", description: "Muestra 2 a 4 botones de respuesta rápida.", input_schema: obj({ options: { type: "array", minItems: 2, maxItems: 4, items: { type: "string", maxLength: 40 } } }, ["options"]) },
  { name: "log_miss", description: "Registra algo que el cliente pidió y no supimos responder.", input_schema: obj({ text: { type: "string" }, reason: { type: "string" } }, ["text"]) },
];

/* ---------------- execution ---------------- */
function logMiss(text, reason) { console.log(JSON.stringify({ evt: "matchia_miss", text: String(text).slice(0, 200), reason })); }

function run(name, input, ctx) {
  const st = ctx.state; input = input && typeof input === "object" ? input : {};
  const now = nowLocal(ctx.clock);
  switch (name) {
    case "search_menu": {
      const r = search(input.query);
      if (!r.length) { logMiss(input.query, "search_empty"); return { results: [], note: "Sin resultados. No tenemos opciones sin carne ni vegetarianas publicadas." }; }
      return { results: r.map((it) => ({ id: it.id, name: it.name, price: it.price == null ? "precio en sucursal" : it.price, desc: it.desc, new: it.hot || undefined })) };
    }
    case "get_item_details": {
      const r = resolveItem(input.item);
      const it = r.item || (r.ids && CAT[r.ids[0]]);
      if (!it) return { error: r.error || "No encontré ese producto." };
      const fam = it.family ? [CAT[it.family + "-s"], CAT[it.family + "-d"]].filter(Boolean) : [it];
      return {
        name: it.name.replace(/ (simple|doble)$/, ""), sizes: fam.map((f) => ({ id: f.id, size: f.size || "única", price: f.price == null ? "precio en sucursal" : f.price })),
        ingredients: (it.cat === "burgers" ? B.base + ". " : "") + (it.desc || ""),
        combo: it.cat === "burgers" ? "Se puede hacer combo (papas regular + gaseosa) por Bs 22 más." : undefined,
        allergens: "No tenemos información de alérgenos publicada; ante cualquier alergia consultá con la sucursal.",
      };
    }
    case "get_whats_new": {
      st.newsShown = true;
      return { new_items: ["La Melosa (nueva en el menú; precio en sucursal): " + CAT.melosa.desc], combos: B.combos.map((c) => c.name + ": " + c.note + (c.price != null ? " +" + bs(c.price) : " (precio en sucursal)")), weekly_promo_today: null, club: B.club.title };
    }
    case "get_branches": {
      const list = input.name ? [findBranch(input.name)].filter(Boolean) : B.branches;
      if (!list.length) return { error: "No tenemos esa sucursal. Tenemos: " + B.branches.map((b) => b.name).join(", ") };
      return { local_time: now.hhmm, branches: list.map((b) => ({ id: b.id, name: "BM " + b.name, hours: b.open + "–" + b.close + (b.note ? " (" + b.note + ")" : ""), status: branchStatus(b, now.mins), open_now: isOpenAt(b, now.mins), address: b.address, whatsapp: "+" + b.whatsapp })) };
    }
    case "get_deals": {
      return { today_promo: null, combos: [{ id: "combo", name: COMBO.name, price: COMBO.price, includes: "papas regular + gaseosa", separately: CAT["papas-r"].price + CAT.gaseosa.price, saving: CAT["papas-r"].price + CAT.gaseosa.price - COMBO.price }, { id: "big-bag", name: "Combo Big Bag", price: "precio en sucursal", includes: "tres clásicas en una bolsa" }], hints: deals(st.cart), cart_total: total(st.cart) };
    }
    case "cart_add": {
      const items = Array.isArray(input.items) ? input.items.slice(0, 10) : [];
      const added = [], problems = [];
      const next = Object.assign({}, st.cart);
      for (const x of items) {
        const r = resolveItem(x && x.item, x && x.size);
        if (r.error) { problems.push(r.error); if (r.miss) logMiss(x.item, "cart_add"); continue; }
        if (r.options) { problems.push(r.question + " " + r.options.join(" / ")); ctx.emit({ type: "options", options: r.options.map((o) => o.replace(/ \(.*\)$/, "")).slice(0, 4) }); continue; }
        const it = r.item;
        if (it.price == null) { problems.push(`${it.name}: el precio se confirma con la sucursal, así que no lo puedo sumar al carrito. Puedo dejarlo en la nota del pedido.`); continue; }
        if (it.id === "combo" && (next.combo || 0) + 1 > burgerCount(next)) { problems.push("El combo se suma a una burger: agregá primero la burger."); continue; }
        if (!next[it.id] && Object.keys(next).length >= MAX_LINES) { problems.push("Llegaste al máximo de productos distintos."); break; }
        next[it.id] = Math.min(50, (next[it.id] || 0) + Math.max(1, Math.min(50, (x.qty | 0) || 1)));
        added.push(`${x.qty > 1 ? x.qty + "× " : ""}${it.name}`);
      }
      if (added.length) { snapshot(ctx); st.cart = next; cartChanged(ctx); }
      return { added, problems: problems.length ? problems : undefined, cart: view(st.cart), hints: deals(st.cart) };
    }
    case "cart_remove":
    case "cart_set_qty": {
      const r = resolveItem(input.item);
      const id = r.item ? r.item.id : (r.ids || []).find((i) => st.cart[i]);
      const key = id && st.cart[id] ? id : Object.keys(st.cart).find((k) => r.ids && r.ids.includes(k));
      if (!key) return { error: "Ese producto no está en tu carrito.", cart: view(st.cart) };
      snapshot(ctx);
      const q = name === "cart_remove" ? 0 : Math.max(0, Math.min(50, input.qty | 0));
      if (q === 0) delete st.cart[key]; else st.cart[key] = q;
      if ((st.cart.combo || 0) > burgerCount(st.cart)) { if (burgerCount(st.cart)) st.cart.combo = burgerCount(st.cart); else delete st.cart.combo; }
      cartChanged(ctx);
      return { cart: view(st.cart) };
    }
    case "cart_clear": snapshot(ctx); st.cart = {}; cartChanged(ctx); return { cart: view(st.cart) };
    case "cart_view": return { cart: view(st.cart), hints: deals(st.cart) };
    case "cart_undo": {
      if (!st.prevCart) return { error: "No hay nada para deshacer." };
      const cur = st.cart; st.cart = st.prevCart; st.prevCart = cur; cartChanged(ctx); return { cart: view(st.cart) };
    }
    case "cart_swap_to_combo": {
      const h = deals(st.cart).find((d) => d.type === "switch_to_combo" || d.type === "almost_combo");
      if (!h) return { error: "Tu carrito no tiene una burger con papas regular para hacer combo." };
      snapshot(ctx);
      const k = h.type === "switch_to_combo" ? h.times : 1;
      for (const part of ["papas-r", "gaseosa"]) { if (st.cart[part]) { st.cart[part] -= Math.min(k, st.cart[part]); if (st.cart[part] <= 0) delete st.cart[part]; } }
      st.cart.combo = (st.cart.combo || 0) + k;
      cartChanged(ctx);
      return { done: `Listo: ${k} combo(s) con papas regular + gaseosa.`, cart: view(st.cart), total: total(st.cart) };
    }
    case "suggest_upsell": {
      if (st.upsold) return { suggestion: null, note: "Ya sugeriste algo en esta conversación." };
      st.upsold = true;
      const d = deals(st.cart)[0];
      if (d) return { suggestion: d.text, total_if_accepted: d.total_if_accepted };
      const free = burgerCount(st.cart) - (st.cart.combo || 0);
      if (free > 0 && !st.cart["papas-r"] && !st.cart.gaseosa) return { suggestion: "¿La hacés combo? Papas regular + gaseosa por Bs 22 más.", total_if_accepted: total(st.cart) + COMBO.price };
      if (Object.keys(st.cart).length && !Object.keys(st.cart).some((id) => CAT[id].kind === "drink" || id === "combo")) return { suggestion: "¿Le sumás una gaseosa (Bs 12) o un refresco natural (Bs 15)?" };
      return { suggestion: null };
    }
    case "get_my_orders": return { orders: st.history.map((h, i) => ({ index: i, id: h.id, branch: (B.branches.find((b) => b.id === h.branch) || {}).name, service: h.service, items: view(h.cart).items, total: bs(total(h.cart)) })) };
    case "reorder": {
      const h = st.history[input.index | 0];
      if (!h) return { error: "No encontré pedidos anteriores en este dispositivo." };
      snapshot(ctx); st.cart = Object.assign({}, h.cart);
      if (h.branch) st.order.branch = h.branch; if (h.service) st.order.service = h.service;
      cartChanged(ctx);
      return { cart: view(st.cart), branch: h.branch, service: h.service };
    }
    case "set_order_details": {
      const errors = [];
      const o = st.order;
      const before = JSON.stringify(o);
      if (input.service) { if (["delivery", "pickup"].includes(input.service)) o.service = input.service; else errors.push("Servicio inválido."); }
      if (input.branch) { const b = findBranch(input.branch); if (b) o.branch = b.id; else errors.push("No tenemos la sucursal \"" + input.branch + "\". Opciones: " + B.branches.map((x) => x.name).join(", ") + "."); }
      if (input.address) o.address = String(input.address).slice(0, 200);
      if (input.reference) o.reference = String(input.reference).slice(0, 160);
      if (input.name) o.name = String(input.name).slice(0, 60);
      if (input.notes) o.notes = String(input.notes).slice(0, 200);
      if (input.payment) o.payment = String(input.payment).slice(0, 40);
      if (input.phone) { const p = validPhone(input.phone); if (p) o.phone = p; else errors.push("El WhatsApp debe tener 8 dígitos y empezar con 6 o 7."); }
      if (input.when) {
        const w = String(input.when).trim().toLowerCase();
        if (["asap", "ya", "ahora", "lo antes posible"].includes(w)) o.when = "asap";
        else if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(w)) { const t = w.padStart(5, "0"); if (toMin(t) <= now.mins) errors.push("Esa hora ya pasó (son las " + now.hhmm + ")."); else o.when = t; }
        else errors.push("La hora debe ser 'asap' o HH:MM.");
      }
      if (o.branch) {
        const b = B.branches.find((x) => x.id === o.branch);
        const t = o.when && o.when !== "asap" ? toMin(o.when) : now.mins;
        if (!isOpenAt(b, t)) errors.push(`BM ${b.name} atiende de ${b.open} a ${b.close}${o.when === "asap" || !o.when ? " y ahora está " + branchStatus(b, now.mins) : ""}. Elegí otra hora u otra sucursal.`);
      }
      if (JSON.stringify(o) !== before && st.stage === "awaiting_confirmation") { st.stage = "browsing"; st.token = null; }
      return { saved: o, errors: errors.length ? errors : undefined, missing: missingDetails(st) };
    }
    case "request_location": ctx.emit({ type: "location" }); return { shown: true };
    case "prepare_order": {
      const miss = missingDetails(st);
      if (miss.length) return { ready: false, missing: miss };
      const b = B.branches.find((x) => x.id === st.order.branch);
      const t = st.order.when === "asap" ? now.mins : toMin(st.order.when);
      if (!isOpenAt(b, t)) return { ready: false, error: `BM ${b.name} atiende de ${b.open} a ${b.close}.` };
      st.token = orderToken(st); st.stage = "awaiting_confirmation";
      const p = orderPayload(st);
      const summary = [
        ...p.lines.map((l) => `${l.qty}× ${l.name} — ${bs(l.price * l.qty)}`),
        `Total: ${bs(p.total)}${p.service === "delivery" ? " + delivery (lo confirma la sucursal)" : ""}`,
        `${B.serviceLabel[p.service]} · BM ${p.branch}`,
        p.service === "delivery" ? `Dirección: ${p.address || "ubicación compartida"}${p.reference ? " (" + p.reference + ")" : ""}` : null,
        `Para: ${p.when === "asap" ? "lo antes posible" : p.when}`,
        `${p.name} · ${p.phone}`,
        p.note ? `Nota: ${p.note}` : null,
      ].filter(Boolean).join("\n");
      ctx.emit({ type: "readback", summary });
      ctx.emit({ type: "options", options: ["Sí, confirmar", "Cambiar algo"] });
      return { ready: true, token: st.token, summary, instruction: "Mostrá el resumen y terminá el turno. No digas que está confirmado." };
    }
    case "place_order": {
      if (st.placed && st.placed.token === input.token) return { already_placed: true, id: st.placed.id, note: "El pedido ya está listo: el cliente tiene que tocar el botón verde de WhatsApp." };
      if (!ctx.allowPlace) return { error: "Todavía no podés enviar: mostrá el resumen y esperá que el cliente diga que sí." };
      if (st.stage !== "awaiting_confirmation" || !st.token || input.token !== st.token || orderToken(st) !== st.token) return { error: "El pedido cambió desde el resumen. Volvé a llamar a prepare_order." };
      const code = codeFrom(st.token);
      const p = orderPayload(st, code);
      const b = B.branches.find((x) => x.id === st.order.branch);
      const url = "https://wa.me/" + b.whatsapp + "?text=" + encodeURIComponent(B.orderText(p));
      const entry = { id: code, at: ctx.clock || Date.now(), branch: b.id, service: p.service, cart: Object.assign({}, st.cart) };
      st.placed = { id: code, token: st.token, branch: b.name, url, total: p.total };
      st.stage = "placed";
      st.history = [entry].concat(st.history).slice(0, 3);
      ctx.emit({ type: "order", id: code, url, branch: b.name, total: p.total, entry });
      return { placed: true, id: code, branch: "BM " + b.name, total: p.total, note: "Decile que toque el botón verde para enviar el pedido por WhatsApp a la sucursal. No pegues el link." };
    }
    case "get_order_status": {
      const last = st.placed || st.history[0];
      if (!last) return { error: "No hay pedidos de este dispositivo." };
      const b = st.placed ? B.branches.find((x) => x.name === st.placed.branch) : B.branches.find((x) => x.id === last.branch);
      if (b) ctx.emit({ type: "handoff", url: "https://wa.me/" + b.whatsapp + "?text=" + encodeURIComponent("¡Hola BM " + b.name + "! Consulto por mi pedido " + last.id), to: "BM " + b.name });
      return { id: last.id, branch: b ? "BM " + b.name : undefined, status: "enviado por WhatsApp a la sucursal", live_tracking: false, note: "Todavía no tenemos seguimiento en vivo. El estado lo confirma la sucursal por WhatsApp (botón abajo). No inventes tiempos." };
    }
    case "handoff_to_human": {
      const b = B.branches.find((x) => x.id === st.order.branch);
      const num = b ? b.whatsapp : B.config.general;
      const to = b ? "BM " + b.name : "BM Equipetrol";
      const text = "¡Hola Burger Match! Vengo de Match·IA. " + String(input.reason || "").slice(0, 200) + (input.summary ? "\n" + String(input.summary).slice(0, 400) : "");
      ctx.emit({ type: "handoff", url: "https://wa.me/" + num + "?text=" + encodeURIComponent(text), to });
      return { handed_off: true, to };
    }
    case "show_options": {
      const opts = (Array.isArray(input.options) ? input.options : []).map((o) => String(o).slice(0, 40)).filter(Boolean).slice(0, 4);
      if (opts.length >= 2) ctx.emit({ type: "options", options: opts });
      return { shown: opts.length >= 2 };
    }
    case "log_miss": logMiss(input.text, input.reason); return { logged: true };
    default: return { error: "Herramienta desconocida." };
  }
}

const NO_WORDS = /\b(no|pero|cambi|quita|saca|agrega|suma|espera|mejor|wait|but|change|remove|add)/;
function isYes(text) {
  const t = norm(text);
  if (!t || t.length > 60 || NO_WORDS.test(t)) return false;
  return /^(si|sii+|sip|dale|ok|okay|okey|listo|confirmo|confirmar|si confirmar|si confirmo|de una|claro|va|vale|perfecto|yes|yep|sure|go ahead|confirm|correcto|eso|asi esta bien|esta bien|mandalo|envialo|hacelo)( .*)?$/.test(t);
}

/* compact id index for the prompt */
function menuIndex() {
  return B.menu.map((c) => c.name + ": " + c.items.map((it) => {
    if (it.ask) return `${it.name} [${it.id}] precio en sucursal`;
    if (c.sized) return `${it.name} [${it.simple != null ? it.id + "-s " + it.simple : ""}${it.simple != null && it.doble != null ? " / " : ""}${it.doble != null ? it.id + "-d " + it.doble : ""}]`;
    return `${it.name} [${it.id}] ${it.price}`;
  }).join("; ")).join("\n") + "\nCombos: Hacela combo [combo] +22 (papas regular + gaseosa, se suma a una burger); Combo Big Bag [big-bag] precio en sucursal.";
}

module.exports = { TOOLS, run, sanitizeState, isYes, search, resolveItem, deals, nowLocal, menuIndex, orderToken, validPhone, CAT, B };
