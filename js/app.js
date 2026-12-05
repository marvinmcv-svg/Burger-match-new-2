/* Burger Match · site app v2: menu + product sheet, one-page checkout, branches, consent, motion, Match·IA chat + voice.
   Performance: no scroll listeners. Header state and reveals use IntersectionObserver; progress bar is CSS. */
(function () {
  "use strict";
  const B = window.BURGERMATCH;
  const CAT = B.catalog();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bs = (n) => "Bs " + n;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COMBO = CAT.combo; // +22 papas regular + gaseosa
  const COMBO_SAVE = CAT["papas-r"].price + CAT.gaseosa.price - COMBO.price;

  /* ================= storage + consent ================= */
  const store = {
    get(k, d, s = localStorage) { try { const v = s.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v, s = localStorage) { try { s.setItem(k, JSON.stringify(v)); } catch {} },
    del(k, s = localStorage) { try { s.removeItem(k); } catch {} },
  };
  const consent = () => store.get("bm_consent", null);
  function showConsent() { $("[data-consent]").hidden = false; }
  if (!consent()) setTimeout(showConsent, 1200);
  document.addEventListener("click", (e) => {
    const s = e.target.closest("[data-consent-set]");
    if (s) {
      store.set("bm_consent", s.dataset.consentSet);
      if (s.dataset.consentSet !== "all") store.del("bm_me");
      $("[data-consent]").hidden = true; syncRemember();
      toast(s.dataset.consentSet === "all" ? "¡Listo! Guardamos tus preferencias 🍔" : "Solo guardamos lo esencial para tu pedido.");
    }
    if (e.target.closest("[data-consent-open]")) showConsent();
  });

  /* ================= time & branches ================= */
  function nowLocal() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: B.config.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
    const h = +p.find((x) => x.type === "hour").value % 24, m = +p.find((x) => x.type === "minute").value;
    return { mins: h * 60 + m, label: String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") };
  }
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const fromMin = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  function branchStatus(b, mins = nowLocal().mins) {
    const o = toMin(b.open), c = toMin(b.close);
    if (mins >= o && mins < c) return c - mins <= 30 ? { key: "soon", label: "Cierra pronto", open: true } : { key: "open", label: "Abierto", open: true };
    if (mins < o) return { key: "closed", label: "Abre " + b.open, open: false, today: true };
    return { key: "closed", label: "Mañana " + b.open, open: false };
  }
  const branchById = (id) => B.branches.find((b) => b.id === id) || B.branches[0];
  const openCount = () => B.branches.filter((b) => branchStatus(b).open).length;
  const firstOpen = () => (B.branches.find((b) => branchStatus(b).open) || B.branches.find((b) => branchStatus(b).today) || B.branches[0]).id;

  function paintBranches() {
    const now = nowLocal(), n = openCount(), N = B.branches.length;
    $$("[data-open-count]").forEach((el) => (el.textContent = n + " de " + N + " abiertas"));
    $("[data-clock]").innerHTML = esc(now.label) + " en Santa Cruz · <b>" + n + " de " + N + "</b> abiertas";
    const line = $("[data-open-line]");
    if (n) line.innerHTML = '<i class="pulse"></i> <b>' + n + " de " + N + "</b>&nbsp;sucursales abiertas ahora";
    else { const nx = B.branches.map((b) => b.open).sort()[0]; line.innerHTML = '<i class="pulse pulse--off"></i> ' + (now.mins < toMin(nx) ? "Abrimos hoy a las " + nx + " · podés programar tu pedido" : "Volvemos mañana desde las " + nx); }
    $("[data-branches]").innerHTML = B.branches.map((b) => {
      const s = branchStatus(b);
      const maps = b.lat ? `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}` : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Burger Match " + b.name + " " + (b.address || "") + " Santa Cruz de la Sierra");
      const num = b.whatsapp.replace(/^591/, "").replace(/(\d{4})(\d{4})/, "$1 $2");
      const media = b.photo ? `<img src="/${b.photo}" alt="Local de Burger Match ${esc(b.name)}" width="720" height="540" loading="lazy" />`
        : b.map ? `<img class="bcard__map" src="/${b.map}" alt="Mapa de la ubicación de BM ${esc(b.name)}" width="720" height="540" loading="lazy" /><span class="bcard__pin" aria-hidden="true"></span><span class="bcard__attr">© OpenStreetMap</span>`
        : `<div class="bcard__type">BM<br/>${esc(b.name)}<small>${esc(b.open)}–${esc(b.close)}</small></div>`;
      return `<article class="bcard reveal"><div class="bcard__media">${media}</div><div class="bcard__body">
        <header><h3>${esc(b.name)}</h3><span class="status status--${s.key}">${s.key === "open" ? '<i class="pulse"></i>' : ""}${esc(s.label)}</span></header>
        <p>${esc(b.address || "")}</p><p class="bcard__hours">${esc(b.open)} – ${esc(b.close)}${b.note ? " · " + esc(b.note.toLowerCase()) : ""}</p>
        <div class="bcard__acts"><button class="btn btn--ink btn--sm" data-checkout-open data-branch="${b.id}">Pedir acá</button>
        <div class="row"><a class="btn btn--wa btn--sm" href="https://wa.me/${b.whatsapp}?text=${encodeURIComponent("¡Hola BM " + b.name + "! 🍔")}" target="_blank" rel="noopener" aria-label="WhatsApp BM ${esc(b.name)} ${num}">WhatsApp</a>
        <a class="btn btn--line btn--sm" href="${maps}" target="_blank" rel="noopener">Cómo llegar</a></div></div></div></article>`;
    }).join("");
    $$("[data-branch-select]").forEach((sel) => {
      const v = sel.value || firstOpen();
      sel.innerHTML = B.branches.map((b) => `<option value="${b.id}">BM ${esc(b.name)} · ${esc(branchStatus(b).label)}</option>`).join("");
      sel.value = v;
    });
    if (!$("[data-drawer]").hidden) renderCheckout();
    observe();
  }

  /* ================= toast ================= */
  let toastT;
  function toast(msg) { const t = $("[data-toast]"); t.textContent = msg; t.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 2400); }

  /* ================= cart ================= */
  let cart = clean(store.get("bm_cart", {}));
  function clean(c) { const o = {}; for (const [id, q] of Object.entries(c || {})) if (CAT[id] && CAT[id].price != null) o[id] = Math.max(1, Math.min(50, q | 0)); return o; }
  const lines = () => Object.entries(cart).map(([id, qty]) => ({ id, qty, name: CAT[id].name, price: CAT[id].price, img: CAT[id].img }));
  const total = () => lines().reduce((s, l) => s + l.price * l.qty, 0);
  const count = () => Object.values(cart).reduce((s, q) => s + q, 0);
  const burgers = () => Object.entries(cart).filter(([id]) => CAT[id].cat === "burgers").reduce((s, [, q]) => s + q, 0);
  function setCart(next, quiet) { cart = clean(next); if ((cart.combo || 0) > burgers()) { if (burgers()) cart.combo = burgers(); else delete cart.combo; } store.set("bm_cart", cart); renderCart(quiet); }
  function add(map, label) {
    const next = Object.assign({}, cart);
    for (const [id, q] of Object.entries(map)) if (CAT[id] && CAT[id].price != null) next[id] = (next[id] || 0) + q;
    setCart(next); toast("✓ " + label);
  }
  const lineName = (l) => (l.id === "combo" ? "Combo: papas + gaseosa" : l.name);
  function lineHTML(l) {
    const img = l.img ? `<img class="line__img" src="/${l.img}" alt="" width="52" height="52" loading="lazy" />` : `<span class="line__img">${l.id === "combo" ? "+22" : "BM"}</span>`;
    return `<div class="line">${img}<div><b>${esc(lineName(l))}</b><small>${bs(l.price)} c/u</small></div><div class="line__end"><strong>${bs(l.price * l.qty)}</strong>
      <div class="qty"><button type="button" aria-label="Quitar uno de ${esc(lineName(l))}" data-q="${l.id}" data-d="-1">−</button><span>${l.qty}</span><button type="button" aria-label="Agregar uno de ${esc(lineName(l))}" data-q="${l.id}" data-d="1">+</button></div></div></div>`;
  }
  function renderCart(quiet) {
    const n = count(), t = total();
    $$("[data-cart-count]").forEach((el) => { el.textContent = n; el.hidden = !n; if (!quiet) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); } });
    $("[data-cart-total-h]").textContent = n ? bs(t) : "Pedido";
    $("[data-cartbar-n]").textContent = n; $("[data-cartbar-total]").textContent = bs(t);
    $("[data-cart-total]").textContent = bs(t);
    syncBars();
    renderPhone(); renderAgain();
    if (!$("[data-drawer]").hidden) renderCheckout();
  }
  document.addEventListener("click", (e) => {
    const q = e.target.closest("[data-q]");
    if (q) { const next = Object.assign({}, cart); next[q.dataset.q] = (next[q.dataset.q] || 0) + +q.dataset.d; if (next[q.dataset.q] <= 0) delete next[q.dataset.q]; setCart(next, true); }
  });

  /* ================= ticker + marquee ================= */
  (function () {
    const items = ["<b>Hacela combo</b> con papas + gaseosa por <b>Bs 22</b>", "Nueva: <b>La Melosa</b>", "<b>Combo Big Bag</b>: 3 clásicas en una bolsa", "Pedí por <b>WhatsApp</b> o con <b>Match·IA</b>", "Abiertos <b>lunes a lunes</b> · 4 sucursales"];
    const h = items.map((t) => `<span class="tick__item"><i>✦</i><span>${t}</span></span>`).join("");
    $("[data-ticker]").innerHTML = h + h;
    const names = ["Big Match", "La Melosa", "Munchies", "La Bomba", "Hey Honey", "Eggsplosion", "Cheese Burger", "Fried Onion", "Valverde Jr."];
    const m = names.map((n) => `<span>${n}</span><i>★</i>`).join("");
    $("[data-marquee]").innerHTML = m + m;
  })();

  /* ================= header (IntersectionObserver, no scroll listener) ================= */
  const hdr = $("#hdr");
  new IntersectionObserver(([en]) => hdr.classList.toggle("is-solid", !en.isIntersecting)).observe($(".hero__sentinel"));
  const mnav = $("#mnav"), burger = $("[data-mnav]");
  const setNav = (open) => { mnav.hidden = !open; burger.setAttribute("aria-expanded", open); document.documentElement.style.overflow = open ? "hidden" : ""; };
  burger.addEventListener("click", () => setNav(mnav.hidden));
  mnav.addEventListener("click", (e) => { if (e.target.closest("a,button")) setNav(false); });
  addEventListener("resize", () => { if (innerWidth > 760 && !mnav.hidden) setNav(false); });

  /* ================= hero quick bar ================= */
  let service = "delivery";
  $$(".qbar .seg button").forEach((b) => b.addEventListener("click", () => { service = b.dataset.service; $$(".qbar .seg button").forEach((x) => x.setAttribute("aria-checked", x === b)); }));
  $("[data-qbar]").addEventListener("submit", (e) => {
    e.preventDefault();
    co.service = service; co.branch = $("#qb-branch").value; co.time = null;
    if (count()) openCheckout(); else { goto("#menu"); toast("Elegí tus burgers y después confirmás 🍔"); }
  });

  /* ================= menu ================= */
  const CATS = [B.menu[0], { id: "combos", name: "Combos" }].concat(B.menu.slice(1));
  let tab = "burgers", size = "simple";
  const tabsEl = $("[data-tabs]");
  tabsEl.innerHTML = CATS.map((c, i) => `<button role="tab" id="tab-${c.id}" aria-controls="panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-tab="${c.id}">${esc(c.name)}</button>`).join("");
  const sizeEl = $("[data-size-toggle]");
  function priceFor(it) { const s = it[size] != null ? size : size === "simple" ? "doble" : "simple"; return { s, price: it[s], id: it.id + (s === "simple" ? "-s" : "-d") }; }
  function typeCard(name, sub) { return `<div class="mcard__type"><span>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></div>`; }
  function menuCard(it, cat) {
    const media = it.img ? `<img src="/${it.img}" alt="${esc(it.name)}" width="720" height="540" loading="lazy" />` : typeCard(it.name, cat.tagline || "Burger Match");
    const badges = [it.hot && '<span class="tag tag--red">Nueva</span>', it.star && '<span class="tag">Firma</span>', it.spicy && '<span class="tag tag--k">Picante 🌶</span>'].filter(Boolean).join("");
    let foot;
    if (it.ask) foot = `<span class="mcard__price"><small>Precio</small>en sucursal</span><button class="add" data-funnel-note="Quiero ${esc(it.name)}">Pedir</button>`;
    else if (cat.sized) { const p = priceFor(it); foot = `<span class="mcard__price"><small>${p.s}${p.s !== size ? " únicamente" : ""}</small>${bs(p.price)}</span><button class="add" data-product="${it.id}"><b>+</b> Agregar</button>`; }
    else foot = `<span class="mcard__price">${bs(it.price)}</span><button class="add" data-quick="${it.id}" aria-label="Agregar ${esc(it.name)}"><b>+</b> Agregar</button>`;
    return `<article class="mcard${it.ask ? " mcard--ask" : ""}"><div class="mcard__media">${media}<div class="mcard__badges">${badges}</div></div>
      <div class="mcard__body"><h3>${esc(it.name)}</h3>${it.desc ? `<p>${esc(it.desc)}</p>` : ""}<div class="mcard__foot">${foot}</div></div></article>`;
  }
  function combosPanel() {
    const fam = B.menu[0].items.filter((i) => !i.ask);
    const rows = fam.map((it) => {
      const btn = (s) => it[s] == null ? "" : `<button data-add-combo="${it.id + (s === "simple" ? "-s" : "-d")}"><small>${s}</small>${bs(it[s] + COMBO.price)}</button>`;
      const img = it.img ? `<img class="crow__img" src="/${it.img}" alt="" width="64" height="64" loading="lazy" />` : `<span class="crow__img">BM</span>`;
      return `<li class="crow">${img}<div><h4>${esc(it.name)} en combo</h4><p>${esc(it.desc)} + papas regular + gaseosa</p></div><div class="crow__btns">${btn("simple")}${btn("doble")}</div></li>`;
    }).join("");
    return `<div class="combohead"><div class="combohead__copy"><span class="tag tag--k">Hacela combo</span><h3>Burger + papas + gaseosa</h3>
      <p>Sumale a cualquier burger papas regular y gaseosa por <b>Bs ${COMBO.price}</b> más.</p>
      <div class="eq"><span>Papas Bs ${CAT["papas-r"].price}</span>+<span>Gaseosa Bs ${CAT.gaseosa.price}</span>=<s>Bs ${CAT["papas-r"].price + CAT.gaseosa.price}</s><span>Combo Bs ${COMBO.price}</span></div></div>
      <img src="/assets/menu/papas.webp" alt="Papas fritas de Burger Match" width="720" height="540" loading="lazy" /></div>
      <ul class="clist">${rows}</ul>
      <div class="bigbag-row"><div><b>Combo Big Bag</b><p style="margin:4px 0 0">Tres de nuestras clásicas en una bolsa. Precio a confirmar con la sucursal.</p></div><button class="btn btn--yellow" data-funnel-note="Quiero el Combo Big Bag 🍔🍔🍔">Pedir la Big Bag</button></div>`;
  }
  function renderMenu() {
    const panel = $("[data-menu-panels]");
    sizeEl.classList.toggle("is-off", tab !== "burgers");
    if (tab === "combos") { panel.innerHTML = `<div role="tabpanel" id="panel" aria-labelledby="tab-combos">${combosPanel()}</div>`; return; }
    const cat = B.menu.find((c) => c.id === tab);
    panel.innerHTML = `<div role="tabpanel" id="panel" aria-labelledby="tab-${cat.id}">${cat.tagline ? `<p class="eyebrow">${esc(cat.tagline)}</p>` : ""}<div class="mgrid stagger">${cat.items.map((it, i) => menuCard(it, cat).replace('<article class="mcard', `<article style="--d:${i % 9}" class="mcard`)).join("")}</div></div>`;
    requestAnimationFrame(() => $(".mgrid", panel).classList.add("is-in"));
  }
  function selectTab(id, focus) {
    tab = id;
    $$("button", tabsEl).forEach((b) => { const on = b.dataset.tab === id; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); if (on) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
    renderMenu();
  }
  tabsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) selectTab(b.dataset.tab); });
  tabsEl.addEventListener("keydown", (e) => {
    const list = $$("button", tabsEl), i = list.findIndex((b) => b.dataset.tab === tab);
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (d) { e.preventDefault(); selectTab(list[(i + d + list.length) % list.length].dataset.tab, true); }
  });
  $$("button", sizeEl).forEach((b) => b.addEventListener("click", () => { size = b.dataset.size; sizeEl.dataset.size = size; $$("button", sizeEl).forEach((x) => x.setAttribute("aria-checked", x === b)); renderMenu(); }));
  document.addEventListener("click", (e) => {
    const tg = e.target.closest("[data-tab-go]");
    if (tg) { e.preventDefault(); selectTab(tg.dataset.tabGo); goto("#menu"); }
    const qk = e.target.closest("[data-quick]");
    if (qk) add({ [qk.dataset.quick]: 1 }, CAT[qk.dataset.quick].name + " al pedido");
    const ac = e.target.closest("[data-add-combo]");
    if (ac) add({ [ac.dataset.addCombo]: 1, combo: 1 }, CAT[ac.dataset.addCombo].name + " en combo");
    const pr = e.target.closest("[data-product]");
    if (pr) openSheet(pr.dataset.product);
  });
  renderMenu();

  /* ================= product sheet ================= */
  const sheet = $("[data-sheet]");
  const sh = { fam: null, size: "simple", combo: false, qty: 1 };
  function famItem(id) { return B.menu[0].items.find((i) => i.id === id); }
  function sheetTotal() { const it = famItem(sh.fam); return ((it[sh.size] || 0) + (sh.combo ? COMBO.price : 0)) * sh.qty; }
  function paintSheet() {
    const it = famItem(sh.fam);
    $("[data-sheet-qty]").textContent = sh.qty;
    $("[data-sheet-total]").textContent = bs(sheetTotal());
    $$("[data-sheet-sizes] input").forEach((r) => (r.checked = r.value === sh.size));
    $("[data-sheet-combo] input").checked = sh.combo;
    void it;
  }
  function openSheet(fam) {
    const it = famItem(fam); if (!it) return;
    sh.fam = fam; sh.size = it[size] != null ? size : it.simple != null ? "simple" : "doble"; sh.combo = false; sh.qty = 1;
    $("[data-sheet-media]").innerHTML = it.img ? `<img src="/${it.img}" alt="${esc(it.name)}" width="720" height="540" />` : typeCard(it.name, "Burger Match");
    $("[data-sheet-title]").textContent = it.name;
    $("[data-sheet-desc]").textContent = B.base.charAt(0).toUpperCase() + B.base.slice(1) + ". " + it.desc;
    $("[data-sheet-sizes]").innerHTML = ["simple", "doble"].filter((s) => it[s] != null).map((s) => `<label class="opt"><input type="radio" name="size" value="${s}" /><span>${s === "simple" ? "Simple" : "Doble"} <em style="font-style:normal">${bs(it[s])}</em></span></label>`).join("");
    $("[data-sheet-combo] small").textContent = `Papas regular + gaseosa · ahorrás Bs ${COMBO_SAVE}`;
    paintSheet();
    sheet.showModal();
  }
  $("[data-sheet-sizes]").addEventListener("change", (e) => { sh.size = e.target.value; paintSheet(); });
  $("[data-sheet-combo] input").addEventListener("change", (e) => { sh.combo = e.target.checked; paintSheet(); });
  sheet.addEventListener("click", (e) => {
    const q = e.target.closest("[data-sq]"); if (q) { sh.qty = Math.max(1, Math.min(20, sh.qty + +q.dataset.sq)); paintSheet(); }
    if (e.target === sheet) sheet.close();
  });
  $("[data-sheet-add]").addEventListener("click", () => {
    const it = famItem(sh.fam), id = it.id + (sh.size === "simple" ? "-s" : "-d");
    const m = { [id]: sh.qty }; if (sh.combo) m.combo = sh.qty;
    add(m, `${sh.qty > 1 ? sh.qty + "× " : ""}${it.name} ${sh.size}${sh.combo ? " en combo" : ""}`);
    sheet.close();
  });

  /* ================= checkout ================= */
  const drawer = $("[data-drawer]"), coForm = $("[data-checkout]");
  const co = { service: "delivery", branch: null, time: null, location: null };
  let lastFocus;
  function remembered() { return consent() === "all" ? store.get("bm_me", null) : null; }
  function syncRemember() {
    const cb = coForm.remember; const ok = consent() === "all";
    cb.disabled = !ok; cb.parentElement.title = ok ? "" : "Aceptá las preferencias de datos para recordar tus datos";
    if (!ok) cb.checked = false;
  }
  function openCheckout(opts = {}) {
    if (opts.service) co.service = opts.service;
    if (opts.branch) co.branch = opts.branch;
    if (!co.branch) co.branch = firstOpen();
    const me = remembered();
    if (me) { ["name", "phone", "address", "reference"].forEach((k) => { if (!coForm[k].value && me[k]) coForm[k].value = me[k]; }); coForm.remember.checked = true; }
    syncRemember();
    lastFocus = document.activeElement;
    clearTimeout(toastT); $("[data-toast]").classList.remove("is-on");
    $("[data-co-done]").hidden = true; $("[data-co-foot]").hidden = false;
    drawer.hidden = false; $("[data-scrim]").hidden = false;
    document.documentElement.style.overflow = "hidden";
    renderCheckout(); syncBars();
    setTimeout(() => $("[data-cart-close]").focus(), 30);
  }
  function closeCheckout() { drawer.hidden = true; $("[data-scrim]").hidden = true; document.documentElement.style.overflow = ""; syncBars(); lastFocus && lastFocus.focus && lastFocus.focus(); }
  function slots(b) {
    const now = nowLocal().mins, o = toMin(b.open), c = toMin(b.close);
    const st = branchStatus(b);
    const out = [];
    if (st.open && c - now > 15) out.push({ v: "asap", label: "Lo antes posible" });
    let t = Math.max(o, Math.ceil((now + 30) / 30) * 30);
    if (!st.open && !st.today) return { list: [], closed: true };
    for (; t <= c - 30 && out.length < 9; t += 30) out.push({ v: fromMin(t), label: fromMin(t) });
    return { list: out, closed: !out.length };
  }
  function renderCheckout() {
    const ls = lines(), has = ls.length > 0;
    const note = coForm.note.value.trim();
    $("[data-cart-lines]").innerHTML = has ? ls.map(lineHTML).join("") : `<div class="empty"><b>Tu pedido está vacío</b><p>Agregá algo del menú${note ? " o enviá tu pedido con la nota de abajo" : ""}.</p><button type="button" class="btn btn--ink btn--sm" data-cart-close data-goto="#menu">Ver el menú</button></div>`;
    // upsell
    const up = $("[data-upsell]"), free = burgers() - (cart.combo || 0);
    if (free > 0) { up.hidden = false; up.innerHTML = `<p>¿Hacés combo ${free > 1 ? "tus burgers" : "tu burger"}? Papas + gaseosa y ahorrás Bs ${COMBO_SAVE}.</p><button type="button" class="btn btn--ink btn--sm" data-q="combo" data-d="1">+Bs ${COMBO.price}</button>`; }
    else if (has && !Object.keys(cart).some((id) => CAT[id].kind === "drink" || id === "combo")) { up.hidden = false; up.innerHTML = `<p>¿Algo para tomar? Gaseosa o agua bien helada.</p><button type="button" class="btn btn--ink btn--sm" data-q="gaseosa" data-d="1">+Bs ${CAT.gaseosa.price}</button>`; }
    else up.hidden = true;
    $$("[data-need-items]").forEach((el) => (el.hidden = !has && !note));
    $$("[data-co-service]").forEach((b) => b.setAttribute("aria-checked", b.dataset.coService === co.service));
    $("[data-co-delivery]").hidden = co.service !== "delivery";
    $("[data-co-branches]").innerHTML = B.branches.map((b) => { const s = branchStatus(b); return `<button type="button" role="radio" class="chip${s.open ? "" : " is-closed"}" aria-checked="${co.branch === b.id}" data-co-branch="${b.id}">BM ${esc(b.name)}<small>${esc(s.label)}</small></button>`; }).join("");
    const b = branchById(co.branch), sl = slots(b);
    if (!sl.list.some((x) => x.v === co.time)) co.time = sl.list[0] ? sl.list[0].v : null;
    $("[data-co-times]").innerHTML = sl.closed ? `<p style="margin:0">BM ${esc(b.name)} ya no recibe pedidos por hoy (${esc(b.open)}–${esc(b.close)}). Elegí otra sucursal o pedí mañana.</p>` : sl.list.map((x) => `<button type="button" role="radio" class="chip" aria-checked="${co.time === x.v}" data-co-time="${x.v}">${x.label}</button>`).join("");
    $("[data-cart-total]").textContent = bs(total());
    $("[data-co-send]").disabled = (!has && !note) || sl.closed;
    $("[data-co-send]").textContent = has ? `Enviar pedido · ${bs(total())}` : "Enviar por WhatsApp";
    $("[data-geo]").textContent = co.location ? "📍 Ubicación lista ✓" : "📍 Usar mi ubicación";
  }
  drawer.addEventListener("click", (e) => {
    const sv = e.target.closest("[data-co-service]"); if (sv) { co.service = sv.dataset.coService; renderCheckout(); }
    const br = e.target.closest("[data-co-branch]"); if (br) { co.branch = br.dataset.coBranch; renderCheckout(); }
    const tm = e.target.closest("[data-co-time]"); if (tm) { co.time = tm.dataset.coTime; renderCheckout(); }
    if (e.target.closest("[data-geo]")) {
      if (!navigator.geolocation) return toast("Tu navegador no comparte ubicación. Escribí tu dirección.");
      e.target.textContent = "Buscando…";
      navigator.geolocation.getCurrentPosition((p) => { co.location = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }; renderCheckout(); toast("📍 Ubicación agregada"); }, () => { renderCheckout(); toast("No pudimos leer tu ubicación. Escribí tu dirección."); }, { enableHighAccuracy: true, timeout: 10000 });
    }
  });
  coForm.addEventListener("input", (e) => { if (e.target.classList.contains("is-invalid")) { e.target.classList.remove("is-invalid"); $("[data-co-err]").textContent = ""; } });
  coForm.note.addEventListener("input", () => { const had = !$("[data-need-items]").hidden; if (!had || !coForm.note.value.trim()) renderCheckout(); });
  $$("[data-cart-close]").forEach((b) => b.addEventListener("click", closeCheckout));
  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-cart-close][data-goto]"); if (g) { closeCheckout(); goto(g.dataset.goto); }
  });
  $("[data-scrim]").addEventListener("click", closeCheckout);
  $$("[data-cart-open]").forEach((b) => b.addEventListener("click", () => openCheckout()));
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-checkout-open]");
    if (o) { e.preventDefault(); openCheckout({ service: ["delivery", "pickup"].includes(o.dataset.checkoutOpen) ? o.dataset.checkoutOpen : undefined, branch: o.dataset.branch }); }
    const n = e.target.closest("[data-funnel-note]");
    if (n) { coForm.note.value = n.dataset.funnelNote + " (precio a confirmar)"; openCheckout(); toast("Anotado en tu pedido ✍️"); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!drawer.hidden) closeCheckout(); else if (!$("[data-chat]").hidden) closeChat(); } });

  const phoneOk = (p) => /^[67]\d{7}$/.test(String(p).replace(/\D/g, "").replace(/^591/, ""));
  function orderObj(code) {
    const b = branchById(co.branch);
    return { code, service: co.service, branch: b.name, name: coForm.name.value.trim(), phone: coForm.phone.value.replace(/\D/g, "").replace(/^591/, ""),
      lines: lines().map((l) => ({ name: lineName(l), qty: l.qty, price: l.price })), total: total(), when: co.time,
      address: co.service === "delivery" ? coForm.address.value.trim() : "", reference: co.service === "delivery" ? coForm.reference.value.trim() : "",
      location: co.service === "delivery" ? co.location : null, note: coForm.note.value.trim() };
  }
  function invalid(field, msg) { $("[data-co-err]").textContent = msg; if (field) { field.classList.add("is-invalid"); field.focus(); field.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); } return false; }
  function validate() {
    $$(".is-invalid", coForm).forEach((x) => x.classList.remove("is-invalid")); $("[data-co-err]").textContent = "";
    if (!lines().length && !coForm.note.value.trim()) return invalid(null, "Agregá algo a tu pedido 🍔");
    if (!co.time) return invalid(null, "Elegí para cuándo lo querés.");
    if (!coForm.name.value.trim()) return invalid(coForm.name, "¿Cómo te llamás?");
    if (!phoneOk(coForm.phone.value)) return invalid(coForm.phone, "Tu WhatsApp debe tener 8 dígitos y empezar con 6 o 7.");
    if (co.service === "delivery" && !coForm.address.value.trim() && !co.location) return invalid(coForm.address, "Necesitamos tu dirección o tu ubicación para el delivery.");
    return true;
  }
  const newCode = () => "BM-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
  $("[data-co-send]").addEventListener("click", () => {
    if (!validate()) return;
    const code = newCode(), o = orderObj(code), b = branchById(co.branch);
    const url = "https://wa.me/" + b.whatsapp + "?text=" + encodeURIComponent(B.orderText(o));
    if (coForm.remember.checked && consent() === "all") store.set("bm_me", { name: o.name, phone: o.phone, address: coForm.address.value.trim(), reference: coForm.reference.value.trim() }); else store.del("bm_me");
    if (lines().length) { const h = store.get("bm_mimatch", []); h.unshift({ id: code, at: Date.now(), branch: b.id, service: co.service, cart: Object.assign({}, cart) }); store.set("bm_mimatch", h.slice(0, 3)); }
    window.open(url, "_blank", "noopener");
    const done = $("[data-co-done]");
    done.innerHTML = `<div class="co-done__check">✓</div><h3>¡Pedido ${esc(code)}!</h3><p>Abrimos WhatsApp con tu pedido para <b>BM ${esc(b.name)}</b>. Tocá <b>enviar</b> en WhatsApp y la sucursal te confirma por ahí.</p>
      <a class="btn btn--wa btn--lg" href="${url}" target="_blank" rel="noopener">Abrir WhatsApp de nuevo</a><br/><button type="button" class="btn btn--line" data-co-new>Hacer otro pedido</button>
      <p class="co-legal" style="margin-top:16px">Si WhatsApp no se abrió, revisá que tu navegador permita ventanas emergentes.</p>`;
    done.hidden = false; $("[data-co-foot]").hidden = true;
  });
  drawer.addEventListener("click", (e) => { if (e.target.closest("[data-co-new]")) { setCart({}, true); coForm.note.value = ""; co.location = null; closeCheckout(); goto("#menu"); } });

  /* ================= events dialog ================= */
  const evd = $("[data-event]"), evf = $("[data-event-form]");
  document.addEventListener("click", (e) => { if (e.target.closest("[data-event-open]")) { const me = remembered(); if (me) { evf.name.value ||= me.name || ""; evf.phone.value ||= me.phone || ""; } evf.date.min = new Date().toISOString().slice(0, 10); evd.showModal(); } });
  $("[data-event-close]").addEventListener("click", () => evd.close());
  evd.addEventListener("click", (e) => { if (e.target === evd) evd.close(); });
  evf.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("[data-ev-err]"); err.textContent = "";
    if (!evf.date.value || !evf.guests.value || !evf.name.value.trim()) { err.textContent = "Completá fecha, personas y nombre."; return; }
    if (!phoneOk(evf.phone.value)) { err.textContent = "Tu WhatsApp debe tener 8 dígitos y empezar con 6 o 7."; return; }
    const b = branchById(evf.branch.value);
    const text = B.orderText({ service: "mesa", branch: b.name, name: evf.name.value.trim(), phone: evf.phone.value.replace(/\D/g, ""), event: [evf.date.value, evf.guests.value + " personas", evf.occasion.value].filter(Boolean).join(" · ") });
    window.open("https://wa.me/" + b.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    evd.close(); toast("Abrimos WhatsApp con tu consulta 🍔");
  });

  /* ================= pedir section: live phone + repeat ================= */
  function renderPhone() {
    const ls = lines(), b = branchById(co.branch || firstOpen());
    $("[data-phone-to]").textContent = "BM " + b.name;
    $("[data-phone-msg]").textContent = ls.length ? B.orderText({ service: co.service, branch: b.name, lines: ls.map((l) => ({ name: lineName(l), qty: l.qty, price: l.price })), total: total(), when: "asap" }) : "Agregá algo del menú y tu pedido aparece acá 👀";
  }
  function renderAgain() {
    const h = store.get("bm_mimatch", [])[0], el = $("[data-again]");
    if (!h || !Object.keys(clean(h.cart)).length) { el.hidden = true; return; }
    const items = Object.entries(clean(h.cart)).map(([id, q]) => q + "× " + (id === "combo" ? "combo" : CAT[id].name)).join(", ");
    el.hidden = false; el.innerHTML = `<p><b>Lo de siempre:</b> ${esc(items)}</p><button class="btn btn--yellow btn--sm" data-repeat>Repetir</button>`;
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-repeat]")) { const h = store.get("bm_mimatch", [])[0]; if (h) { co.branch = h.branch; co.service = h.service || co.service; setCart(h.cart, true); openCheckout(); } } });

  /* ================= reels, club, story, feed, footer ================= */
  $("[data-reels]").innerHTML = B.reels.map((r) => `<a class="reel" href="${r.url}" target="_blank" rel="noopener"><video data-lazy-video src="/${r.src}.mp4" poster="/${r.src}.webp" muted loop playsinline preload="none"></video><span>${esc(r.caption)}</span></a>`).join("");
  $("[data-reel-prev]").addEventListener("click", () => $("[data-reels]").scrollBy({ left: -300, behavior: "smooth" }));
  $("[data-reel-next]").addEventListener("click", () => $("[data-reels]").scrollBy({ left: 300, behavior: "smooth" }));
  $("[data-club]").innerHTML = B.club.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  $("[data-story-eyebrow]").textContent = B.story.eyebrow;
  $("[data-story-text]").innerHTML = B.story.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  $("[data-timeline]").innerHTML = B.story.timeline.map((t) => `<li><b>${esc(t.year)}</b>${esc(t.text)}</li>`).join("");
  $("[data-feed]").innerHTML = B.feed.map((f, i) => `<a href="${f.url}" target="_blank" rel="noopener" style="--d:${i}"><img src="/${f.img}" alt="${esc(f.alt)}" loading="lazy" width="900" height="1125" /></a>`).join("");
  $("[data-feed]").classList.add("stagger");
  $("[data-foot-branches]").innerHTML = B.branches.map((b) => `<li><a href="https://wa.me/${b.whatsapp}" target="_blank" rel="noopener">BM ${esc(b.name)}</a></li>`).join("");
  $("[data-delivery-text]").textContent = B.delivery.text;
  $("[data-year]").textContent = new Date().getFullYear();

  /* ================= floating bars ================= */
  let footVisible = false;
  new IntersectionObserver(([en]) => { footVisible = en.isIntersecting; syncBars(); }, { threshold: 0.05 }).observe($(".foot"));
  function syncBars() {
    const overlay = !drawer.hidden || !$("[data-chat]").hidden;
    $("[data-cartbar]").hidden = !count() || overlay || footVisible;
    $(".chatfab").classList.toggle("is-hidden", overlay || footVisible);
  }

  /* ================= motion ================= */
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((p) => { if (!p) return; if (/^\s+$/.test(p)) return f.appendChild(document.createTextNode(p)); const w = document.createElement("span"); w.className = "w"; const k = document.createElement("i"); k.style.setProperty("--i", i++); k.textContent = p; w.appendChild(k); f.appendChild(w); });
        n.replaceWith(f);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
  });
  const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); rio.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  function observe() { $$("[data-split]:not(.is-in), .reveal:not(.is-in), .stagger:not(.is-in)").forEach((el) => rio.observe(el)); }
  if (reduce) $$("[data-split], .reveal, .stagger").forEach((el) => el.classList.add("is-in"));
  const vio = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting) { if (v.preload === "none") v.preload = "auto"; if (!reduce) v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.35 });
  $$("video[data-lazy-video]").forEach((v) => vio.observe(v));
  const heroVid = $(".hero__reel video");
  new IntersectionObserver(([en]) => { if (en.isIntersecting && !reduce) heroVid.play().catch(() => {}); else heroVid.pause(); }).observe(heroVid);
  function goto(sel) { const el = $(sel); if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }

  /* ================= Match·IA chat ================= */
  const chat = $("[data-chat]"), log = $("[data-chat-log]"), input = $("[data-chat-input]"), chipsEl = $("[data-chat-chips]");
  let history = store.get("bm_ai_msgs", [], sessionStorage), aiState = store.get("bm_ai_state", {}, sessionStorage), busy = false;
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split(/\n{2,}/).map((p) => /^\s*[-•] /m.test(p) ? "<ul>" + p.split("\n").filter(Boolean).map((l) => "<li>" + l.replace(/^\s*[-•] /, "") + "</li>").join("") + "</ul>" : "<p>" + p.replace(/\n/g, "<br/>") + "</p>").join("");
  function bubble(role, text) { const d = document.createElement("div"); d.className = "msg msg--" + role; d.innerHTML = md(text); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function card(html, cls = "") { const d = document.createElement("div"); d.className = "card " + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function setChips(o) { chipsEl.innerHTML = (o || []).slice(0, 4).map((x) => `<button type="button">${esc(x)}</button>`).join(""); }
  chipsEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) send(b.textContent); });
  const starter = () => { const c = ["¿Qué combos tienen?", "Quiero pedir", "¿Qué sucursales están abiertas?", "¿Qué hay de pollo?"]; if (store.get("bm_mimatch", []).length) c.unshift("🍔 Lo de siempre"); return c; };
  function renderHistory() { log.innerHTML = ""; if (!history.length) bubble("bot", "¡Hola! Soy **Match·IA** 🍔 Te ayudo a armar tu pedido de Burger Match en un toque. ¿Qué se te antoja?"); history.forEach((m) => bubble(m.role === "user" ? "user" : "bot", m.content)); setChips(starter()); }
  function openChat(prefill) { chat.hidden = false; renderHistory(); syncBars(); setTimeout(() => input.focus(), 50); if (prefill) send(prefill); }
  function closeChat() { chat.hidden = true; stopVoice(); syncBars(); }
  document.addEventListener("click", (e) => { const o = e.target.closest("[data-chat-open]"); if (o) { e.preventDefault(); openChat(); } const a = e.target.closest("[data-chat-ask]"); if (a) openChat(a.dataset.chatAsk); });
  $("[data-chat-close]").addEventListener("click", closeChat);
  $("[data-chat-form]").addEventListener("submit", (e) => { e.preventDefault(); const t = input.value.trim(); if (t) { input.value = ""; send(t); } });
  const safeWa = (u) => typeof u === "string" && u.startsWith("https://wa.me/");
  async function send(text, channel = "text") {
    if (busy) return; busy = true; setChips([]);
    bubble("user", text); history.push({ role: "user", content: text });
    aiState.cart = Object.assign({}, cart); aiState.history = store.get("bm_mimatch", []);
    const typing = document.createElement("div"); typing.className = "msg msg--bot typing"; typing.innerHTML = "<i></i><i></i><i></i>"; log.appendChild(typing); log.scrollTop = log.scrollHeight;
    if (voice.active) voice.setState("thinking");
    let botEl = null, botText = "", cartCard = null, spoken = "";
    try {
      const res = await fetch("/api/matchia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-16), state: aiState, channel }) });
      if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!line) continue;
          let ev; try { ev = JSON.parse(line); } catch { continue; }
          typing.remove();
          switch (ev.type) {
            case "text": if (!botEl) botEl = bubble("bot", ""); botText += ev.text; botEl.innerHTML = md(botText); log.scrollTop = log.scrollHeight; break;
            case "cart": { setCart(ev.cart, true); const ls = lines(); const html = `<h4>🛒 Tu pedido</h4>${ls.map((l) => `<div class="row"><span>${l.qty}× ${esc(lineName(l))}</span><b>${bs(l.price * l.qty)}</b></div>`).join("") || "<p>Vacío</p>"}<div class="row tot"><span>Total</span><b>${bs(total())}</b></div>`; if (cartCard) cartCard.innerHTML = html; else cartCard = card(html); break; }
            case "options": setChips(ev.options); break;
            case "readback": card(`<h4>Confirmá tu pedido</h4><pre style="white-space:pre-wrap;margin:0;font:inherit">${esc(ev.summary)}</pre>`, "card--receipt"); setChips(["Sí, confirmar", "Cambiar algo"]); break;
            case "location": { const c = card('<button class="btn btn--ink btn--sm">📍 Compartir mi ubicación</button>'); $("button", c).addEventListener("click", () => { navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { aiState.location = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }; store.set("bm_ai_state", aiState, sessionStorage); c.remove(); send("📍 Ubicación compartida"); }, () => toast("No pudimos leer tu ubicación. Escribí tu dirección.")) : toast("Tu navegador no comparte ubicación."); }); break; }
            case "order": if (safeWa(ev.url)) { card(`<h4>Pedido ${esc(ev.id)} listo ✅</h4><p>Total ${bs(ev.total)} · BM ${esc(ev.branch)}</p><a class="btn btn--ink btn--sm" href="${esc(ev.url)}" target="_blank" rel="noopener">Enviar por WhatsApp a BM ${esc(ev.branch)}</a>`, "card--order"); if (ev.entry) { const h = store.get("bm_mimatch", []); h.unshift(ev.entry); store.set("bm_mimatch", h.slice(0, 3)); } } break;
            case "handoff": if (safeWa(ev.url)) card(`<a class="btn btn--wa btn--sm" href="${esc(ev.url)}" target="_blank" rel="noopener">💬 Hablar con ${esc(ev.to || "la sucursal")}</a>`); break;
            case "state": aiState = ev.state || {}; store.set("bm_ai_state", aiState, sessionStorage); break;
            case "error": throw Object.assign(new Error("ev"), { kind: ev.kind });
          }
        }
      }
      typing.remove();
      if (botText) { history.push({ role: "assistant", content: botText }); spoken = botText; }
      history = history.slice(-20); store.set("bm_ai_msgs", history, sessionStorage);
    } catch (err) {
      typing.remove(); history.pop();
      const st = err.status;
      const msg = st === 429 ? "Muchas preguntas seguidas 😅 Esperá un minuto y seguimos." : [503, 404, 501, 405].includes(st) || err.kind === "not_configured" ? "Match·IA se está preparando 🛠️ ¡Muy pronto vas a poder pedirle tu burger! Mientras tanto:" : "Se cortó la conexión. Probá de nuevo o usá:";
      const c = card(`<p style="margin:0 0 8px">${msg}</p><a class="btn btn--yellow btn--sm" href="#menu">Ver menú</a> <button class="btn btn--ink btn--sm" data-checkout-open>Armar mi pedido</button>`);
      $$("a,button", c).forEach((a) => a.addEventListener("click", () => closeChat()));
    } finally {
      busy = false;
      if (!chipsEl.children.length && !history.length) setChips(starter());
      if (voice.active) { if (spoken) voice.speak(spoken); else voice.setState("idle"); }
    }
  }

  /* ---------- voice mode (Web Speech API) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("[data-mic]"), vstatus = $("[data-voice-status]"), hf = $("[data-handsfree]");
  const voice = { active: false, rec: null, lock: null,
    setState(s) { mic.classList.remove("is-listening", "is-thinking", "is-speaking"); if (s !== "idle") mic.classList.add("is-" + s); vstatus.textContent = { idle: "Tocá el mic y hablá", listening: "Escuchando…", thinking: "Pensando…", speaking: "Hablando… tocá para interrumpir" }[s]; },
    clean(t) { return t.replace(/\*\*/g, "").replace(/https?:\/\/\S+/g, "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/Bs\s?(\d+)/g, "$1 bolivianos").replace(/^\s*[-•]\s*/gm, ""); },
    speak(t) { if (!("speechSynthesis" in window)) { this.setState("idle"); return; } const u = new SpeechSynthesisUtterance(this.clean(t)); u.lang = "es-BO"; const vs = speechSynthesis.getVoices(); u.voice = vs.find((v) => v.lang === "es-BO") || vs.find((v) => /^es-(419|US|MX|AR)/.test(v.lang)) || vs.find((v) => v.lang.startsWith("es")) || null; u.onend = () => { this.setState("idle"); if (hf.checked && this.active) this.listen(); }; this.setState("speaking"); speechSynthesis.speak(u); },
    listen() { if (!SR) return; if ("speechSynthesis" in window) speechSynthesis.cancel(); const r = new SR(); this.rec = r; r.lang = "es-BO"; r.interimResults = true; let final = ""; r.onresult = (e) => { let t = ""; for (const res of e.results) { t += res[0].transcript; if (res.isFinal) final = t; } input.value = t; }; r.onerror = (e) => { this.setState("idle"); if (e.error === "not-allowed") toast("Sin permiso de micrófono. Escribí tu pedido 🙌"); }; r.onend = () => { if (final.trim()) { input.value = ""; send(final.trim(), "voice"); } else if (mic.classList.contains("is-listening")) this.setState("idle"); }; this.setState("listening"); try { r.start(); } catch { this.setState("idle"); } },
  };
  function stopVoice() { voice.active = false; try { voice.rec && voice.rec.abort(); } catch {} if ("speechSynthesis" in window) speechSynthesis.cancel(); voice.setState("idle"); if (voice.lock) { voice.lock.release().catch(() => {}); voice.lock = null; } }
  if (SR) {
    mic.hidden = false; $("[data-voicebar]").hidden = false;
    mic.addEventListener("click", async () => { if (mic.classList.contains("is-speaking")) speechSynthesis.cancel(); if (mic.classList.contains("is-listening")) { voice.rec && voice.rec.stop(); return; } voice.active = true; if ("wakeLock" in navigator && !voice.lock) { try { voice.lock = await navigator.wakeLock.request("screen"); } catch {} } voice.listen(); });
  }

  /* ================= boot ================= */
  co.branch = firstOpen();
  renderCart(true);
  paintBranches();
  setInterval(paintBranches, 60000);
  syncRemember();
})();
