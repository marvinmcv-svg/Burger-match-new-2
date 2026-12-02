/* Burger Match · site app: rendering, cart, carousel, WhatsApp funnel, branches, motion, Match·IA chat + voice */
(function () {
  "use strict";
  const B = window.BURGERMATCH;
  const CAT = B.catalog();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bs = (n) => "Bs " + n;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, d, s = localStorage) { try { const v = s.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v, s = localStorage) { try { s.setItem(k, JSON.stringify(v)); } catch {} },
  };

  /* ================= time & branches ================= */
  function nowLocal() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: B.config.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
    const h = +p.find((x) => x.type === "hour").value % 24, m = +p.find((x) => x.type === "minute").value;
    return { h, m, mins: h * 60 + m, label: String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") };
  }
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  function branchStatus(b, mins = nowLocal().mins) {
    const o = toMin(b.open), c = toMin(b.close);
    if (mins >= o && mins < c) return c - mins <= 30 ? { key: "soon", label: "Cierra pronto", open: true } : { key: "open", label: "Abierto", open: true };
    if (mins < o) return { key: "closed", label: "Abre " + b.open, open: false, opensToday: true };
    return { key: "closed", label: "Cerrado · mañana " + b.open, open: false };
  }
  const branchById = (id) => B.branches.find((b) => b.id === id);
  function openCount() { return B.branches.filter((b) => branchStatus(b).open).length; }

  function paintBranches() {
    const now = nowLocal();
    const n = openCount(), N = B.branches.length;
    $$("[data-open-count]").forEach((el) => (el.textContent = n + " de " + N + " abiertas"));
    $("[data-clock]").innerHTML = esc(now.label) + " en Santa Cruz · <b>" + n + " de " + N + "</b> abiertas";
    const line = $("[data-open-line]");
    if (n) line.innerHTML = '<i class="pulse"></i> <b>' + n + " de " + N + "</b> sucursales abiertas ahora";
    else {
      const next = B.branches.map((b) => b.open).sort()[0];
      line.innerHTML = '<i class="pulse pulse--off"></i> ' + (now.mins < toMin(next) ? "Abrimos hoy a las " + next : "Volvemos mañana desde las " + next);
    }
    $("[data-branches]").innerHTML = B.branches.map((b) => {
      const s = branchStatus(b);
      const maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Burger Match " + b.name + " " + (b.address || "") + " Santa Cruz de la Sierra");
      const num = b.whatsapp.replace(/^591/, "").replace(/(\d{4})(\d{4})/, "$1 $2");
      return `<article class="bcard reveal"><header><h3>${esc(b.name)}</h3><span class="status status--${s.key}">${s.key === "open" ? '<i class="pulse"></i>' : ""}${esc(s.label)}</span></header>
        <p>${esc(b.address || "")}</p><p class="bcard__hours">${esc(b.open)} – ${esc(b.close)}${b.note ? " · " + esc(b.note.toLowerCase()) : ""}</p>
        <div class="bcard__acts"><a class="btn btn--wa btn--sm" href="https://wa.me/${b.whatsapp}?text=${encodeURIComponent("¡Hola BM " + b.name + "! 🍔")}" target="_blank" rel="noopener">WhatsApp ${esc(num)}</a>
        <a class="btn btn--outline btn--sm" href="${maps}" target="_blank" rel="noopener">Cómo llegar ↗</a></div></article>`;
    }).join("");
    $$("[data-branch-select]").forEach((sel) => {
      const v = sel.value;
      sel.innerHTML = B.branches.map((b) => `<option value="${b.id}">BM ${esc(b.name)} · ${esc(branchStatus(b).label)}</option>`).join("");
      if (v) sel.value = v;
    });
    observeReveals();
  }

  /* ================= toast ================= */
  let toastT;
  function toast(msg) {
    const t = $("[data-toast]");
    t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 2600);
  }

  /* ================= cart ================= */
  let cart = sanitizeCart(store.get("bm_cart", {}));
  function sanitizeCart(c) {
    const out = {};
    for (const [id, q] of Object.entries(c || {})) if (CAT[id] && CAT[id].price != null) out[id] = Math.max(1, Math.min(50, q | 0));
    return out;
  }
  const cartLines = () => Object.entries(cart).map(([id, qty]) => ({ id, qty, name: CAT[id].name, price: CAT[id].price }));
  const cartTotal = () => cartLines().reduce((s, l) => s + l.price * l.qty, 0);
  const cartCount = () => Object.values(cart).reduce((s, q) => s + q, 0);
  function setCart(next, silent) { cart = sanitizeCart(next); store.set("bm_cart", cart); renderCart(silent); }
  function addToCart(ids, qty = 1) {
    const next = Object.assign({}, cart); const names = [];
    for (const id of ids) { if (!CAT[id] || CAT[id].price == null) continue; next[id] = (next[id] || 0) + qty; names.push(CAT[id].name); }
    setCart(next);
    if (names.length) toast("✓ " + names.join(" + ") + " al pedido");
  }
  function lineHTML(l) {
    return `<div class="line"><div><b>${esc(l.name)}</b><small>${bs(l.price)} c/u</small></div>
      <div class="qty"><button aria-label="Quitar uno" data-q="${l.id}" data-d="-1">−</button><span>${l.qty}</span><button aria-label="Agregar uno" data-q="${l.id}" data-d="1">+</button></div><b>${bs(l.price * l.qty)}</b></div>`;
  }
  function renderCart(silent) {
    const lines = cartLines(), n = cartCount(), tot = cartTotal();
    $$("[data-cart-count]").forEach((el) => { el.textContent = n; el.hidden = !n; if (!silent) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); } });
    $("[data-cart-lines]").innerHTML = lines.length ? lines.map(lineHTML).join("") : '<div class="drawer__empty"><p><b>Tu pedido está vacío</b></p><p>Agregá algo del menú o pedile a Match·IA 🍔</p></div>';
    $("[data-cart-total]").textContent = bs(tot);
    $("[data-mbar-count]").textContent = n; $("[data-mbar-total]").textContent = bs(tot);
    $(".mbar__cart").hidden = !n;
    $("[data-funnel-cart]").innerHTML = lines.length ? lines.map(lineHTML).join("") + `<div class="line"><b>Total</b><span></span><b>${bs(tot)}</b></div>` : '<div class="fcart__empty">Tu pedido está vacío. Buscá abajo o volvé al menú.</div>';
    updatePhone();
  }
  document.addEventListener("click", (e) => {
    const q = e.target.closest("[data-q]");
    if (q) { const next = Object.assign({}, cart); next[q.dataset.q] = (next[q.dataset.q] || 0) + +q.dataset.d; if (next[q.dataset.q] <= 0) delete next[q.dataset.q]; setCart(next, true); return; }
    const add = e.target.closest("[data-add]");
    if (add) { addToCart(add.dataset.add.split(",")); return; }
  });

  // drawer
  let lastFocus;
  function openDrawer() { lastFocus = document.activeElement; $("[data-drawer]").hidden = false; $("[data-scrim]").hidden = false; $("[data-cart-close]").focus(); updateMbar(); }
  function closeDrawer() { $("[data-drawer]").hidden = true; $("[data-scrim]").hidden = true; lastFocus && lastFocus.focus(); updateMbar(); }
  $$("[data-cart-open]").forEach((b) => b.addEventListener("click", openDrawer));
  $("[data-cart-close]").addEventListener("click", closeDrawer);
  $("[data-scrim]").addEventListener("click", closeDrawer);
  $("[data-cart-continue]").addEventListener("click", () => { closeDrawer(); gotoFunnel(2); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!$("[data-drawer]").hidden) closeDrawer(); else if (!$("[data-chat]").hidden) closeChat(); } });

  /* ================= ticker ================= */
  (function ticker() {
    const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 5 0 0 1 16 0z"/><path d="M3.5 13.5h17M4.5 16.5h15a1.5 1.5 0 0 1-1.5 2h-12a1.5 1.5 0 0 1-1.5-2z"/></svg>';
    const items = [
      "<b>Hacela combo</b> con papas + gaseosa por <b>Bs 22</b> más",
      "Nueva en el menú: <b>La Melosa</b> ❤️‍🔥",
      "<b>Combo Big Bag</b>: 3 clásicas en una bolsa",
      "Pedí por <b>WhatsApp</b> o con <b>Match·IA ✨</b>",
      "Abiertos <b>lunes a lunes</b> · 4 sucursales",
    ];
    const html = items.map((t) => `<span class="tick__item">${icon}<span>${t}</span></span>`).join("");
    $("[data-ticker]").innerHTML = html + html;
  })();

  /* ================= header ================= */
  const hdr = $("#hdr");
  function onScroll() {
    const y = scrollY;
    hdr.classList.toggle("is-solid", y > parseInt(getComputedStyle(document.documentElement).getPropertyValue("--tick")) + 10);
    const h = document.documentElement.scrollHeight - innerHeight;
    document.documentElement.style.setProperty("--p", h > 0 ? (y / h).toFixed(4) : 0);
    $(".progress span").style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
    updateMbar();
  }
  addEventListener("scroll", onScroll, { passive: true });
  const mnav = $("#mnav"), burger = $("[data-mnav]");
  burger.addEventListener("click", () => { const open = mnav.hidden; mnav.hidden = !open; burger.setAttribute("aria-expanded", open); document.body.style.overflow = open ? "hidden" : ""; });
  mnav.addEventListener("click", (e) => { if (e.target.closest("a,button")) { mnav.hidden = true; burger.setAttribute("aria-expanded", false); document.body.style.overflow = ""; } });

  /* ================= hero carousel ================= */
  const slides = $$(".slide"), dots = $("[data-dots]");
  let cur = 0, timer, paused = false, heroVisible = true;
  slides.forEach((s, i) => {
    const b = document.createElement("button");
    b.setAttribute("role", "tab"); b.setAttribute("aria-label", s.getAttribute("aria-label"));
    b.addEventListener("click", () => { go(i); restart(); });
    dots.appendChild(b);
  });
  function go(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { const on = k === cur; s.classList.toggle("is-active", on); s.inert = !on; });
    $$("button", dots).forEach((d, k) => { d.setAttribute("aria-selected", k === cur); d.tabIndex = k === cur ? 0 : -1; });
    hdr.classList.toggle("on-light", slides[cur].dataset.tone === "light");
    syncHeroVideos();
    countUp(slides[cur]);
  }
  function syncHeroVideos() {
    slides.forEach((s, k) => $$("video", s).forEach((v) => { if (k === cur && heroVisible && !reduce) v.play().catch(() => {}); else v.pause(); }));
  }
  function restart() { clearInterval(timer); if (!reduce) timer = setInterval(() => { if (!paused && !document.hidden) go(cur + 1); }, 6500); }
  const heroEl = $(".hero");
  heroEl.addEventListener("mouseenter", () => (paused = true));
  heroEl.addEventListener("mouseleave", () => (paused = false));
  heroEl.addEventListener("focusin", () => (paused = true));
  heroEl.addEventListener("focusout", () => (paused = false));
  dots.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { go(cur + d); $$("button", dots)[cur].focus(); restart(); } });
  let sx = null;
  heroEl.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  heroEl.addEventListener("touchend", (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { go(cur + (dx < 0 ? 1 : -1)); restart(); } sx = null; });
  new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; syncHeroVideos(); }).observe(heroEl);
  document.addEventListener("visibilitychange", syncHeroVideos);

  // QR
  if (sessionStorage.getItem("bm_qr") === "0") $("[data-qr]").hidden = true;
  $("[data-qr-close]").addEventListener("click", () => { $("[data-qr]").hidden = true; sessionStorage.setItem("bm_qr", "0"); });

  /* ================= order box ================= */
  let obService = "delivery";
  $$(".seg button").forEach((b) => b.addEventListener("click", () => {
    obService = b.dataset.service;
    $$(".seg button").forEach((x) => x.setAttribute("aria-checked", x === b));
  }));
  $("[data-orderbox]").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = $("[data-funnel]");
    f.intent.value = obService; f.branch.value = $("#ob-branch").value;
    applyIntent(); gotoFunnel(2);
  });

  /* ================= offers rail ================= */
  $("[data-offers]").innerHTML = B.offers.map((o, i) => `<a class="offer" style="--d:${i}" href="${o.href}" target="_blank" rel="noopener"><img src="/${o.img}" alt="${esc(o.alt)}" width="900" height="1125" loading="lazy" /></a>`).join("");
  (function rail() {
    const r = $("[data-offers]"), prev = $("[data-rail-prev]"), next = $("[data-rail-next]");
    const upd = () => { prev.hidden = r.scrollLeft < 10; next.hidden = r.scrollLeft + r.clientWidth >= r.scrollWidth - 10; };
    r.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
    prev.addEventListener("click", () => r.scrollBy({ left: -r.clientWidth * 0.8, behavior: "smooth" }));
    next.addEventListener("click", () => r.scrollBy({ left: r.clientWidth * 0.8, behavior: "smooth" }));
  })();

  /* ================= menu ================= */
  let size = "simple", activeTab = B.menu[0].id;
  const tabs = $("[data-tabs]");
  tabs.innerHTML = B.menu.map((c, i) => `<button role="tab" id="tab-${c.id}" aria-controls="panel-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-tab="${c.id}">${esc(c.name)}</button>`).join("");
  function renderMenu() {
    const c = B.menu.find((x) => x.id === activeTab);
    const mobile = matchMedia("(max-width: 860px)").matches;
    const items = c.items;
    const lim = mobile && !renderMenu.all ? 6 : items.length;
    const rows = items.slice(0, lim).map((it) => {
      let id, price, note = "";
      if (it.ask) return `<li class="mitem"><div><h3>${esc(it.name)}${it.hot ? '<span class="badge badge--hot">Nueva</span>' : ""}</h3></div><p>${esc(it.desc)}</p><span class="mitem__price"><small>Precio en</small>sucursal</span><button class="btn btn--outline btn--sm ask" data-chat-ask="¿Cuánto cuesta ${esc(it.name)}?">Preguntar</button></li>`;
      if (c.sized) {
        const want = it[size] != null ? size : size === "simple" ? "doble" : "simple";
        id = it.id + (want === "simple" ? "-s" : "-d"); price = it[want];
        if (want !== size) note = "<small>solo " + want + "</small>";
      } else { id = it.id; price = it.price; }
      return `<li class="mitem"><div><h3>${esc(it.name)}${it.spicy ? ' <span title="Picante">🌶</span>' : ""}</h3></div>${it.desc ? `<p>${esc(it.desc)}</p>` : "<p></p>"}
        <span class="mitem__price" data-price>${bs(price)}${note}</span><button class="plus" data-add="${id}" aria-label="Agregar ${esc(CAT[id].name)}">+</button></li>`;
    }).join("");
    $("[data-menu-panels]").innerHTML = `<div class="mpanel" role="tabpanel" id="panel-${c.id}" aria-labelledby="tab-${c.id}">${c.tagline ? `<p class="mpanel__tag">${esc(c.tagline)}</p>` : ""}<ul class="mlist">${rows}</ul>
      ${lim < items.length ? `<button class="btn btn--ink mmore" data-menu-all>Ver las ${items.length} ↓</button>` : ""}</div>`;
    $(".coins").style.visibility = c.sized ? "visible" : "hidden";
  }
  function selectTab(id) {
    activeTab = id; renderMenu.all = false;
    $$("button", tabs).forEach((b) => { const on = b.dataset.tab === id; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    renderMenu();
  }
  tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) selectTab(b.dataset.tab); });
  tabs.addEventListener("keydown", (e) => {
    const list = $$("button", tabs), i = list.findIndex((b) => b.dataset.tab === activeTab);
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (d) { const n = list[(i + d + list.length) % list.length]; n.focus(); selectTab(n.dataset.tab); }
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-menu-all]")) { renderMenu.all = true; renderMenu(); }
    const tg = e.target.closest("[data-tab-go]"); if (tg) selectTab(tg.dataset.tabGo);
  });
  $$(".coin").forEach((b) => b.addEventListener("click", () => {
    size = b.dataset.size; $$(".coin").forEach((x) => x.setAttribute("aria-checked", x === b)); renderMenu();
  }));
  renderMenu();

  /* ================= combos + featured ================= */
  $("[data-combos]").innerHTML = B.combos.map((c) => `
    <article class="ccard ${c.star ? "ccard--star" : ""} reveal">
      <div class="ccard__media">${c.img ? `<img src="/${c.img}" alt="${esc(c.name)}" width="1400" height="1090" loading="lazy" />` : `<div class="ccard__type">+22<small>papas + gaseosa</small></div>`}<span class="ccard__badge">${c.star ? "Favorito" : "Para compartir"}</span></div>
      <div class="ccard__body"><h3>${esc(c.name)}</h3><p>${esc(c.note)}</p>
        <div class="ccard__foot">${c.price != null ? `<span class="price-xl"><small>+Bs</small>${c.price}</span><button class="plus" data-add="${c.id}" aria-label="Agregar ${esc(c.name)}">+</button>` : `<span class="price-xl" style="font-size:1.4rem">Precio por WhatsApp</span><button class="btn btn--yellow btn--sm" data-funnel-note="Quiero el ${esc(c.name)}">Pedir</button>`}</div>
      </div></article>`).join("");
  $("[data-featured]").innerHTML = B.featured.map((f) => {
    const it = CAT[f.ref];
    const media = f.video ? `<video data-lazy-video src="/${f.video}.mp4" poster="/${f.video}.webp" muted loop playsinline preload="none" aria-label="${esc(f.name)}"></video>` : `<img src="/${f.img}" alt="${esc(f.name)}" loading="lazy" width="1200" height="756" />`;
    const act = it && it.price != null ? `<span class="price-xl">${bs(it.price)}</span><button class="plus" data-add="${it.id}" aria-label="Agregar ${esc(f.name)}">+</button>` : `<span class="fcard__tag">Precio en sucursal</span><button class="btn btn--yellow btn--sm" data-funnel-note="Quiero ${esc(f.name)}">Pedir</button>`;
    return `<article class="fcard reveal"><div class="fcard__media">${media}</div><div class="fcard__body"><span class="fcard__tag">${esc(f.tag)}</span><h3>${esc(f.name)}</h3><p>${esc(f.desc)}</p><div class="fcard__foot">${act}</div></div></article>`;
  }).join("");

  /* ================= reels ================= */
  $("[data-reels]").innerHTML = B.reels.map((r) => `<a class="reel" href="${r.url}" target="_blank" rel="noopener"><video data-lazy-video data-th="0.35" src="/${r.src}.mp4" poster="/${r.src}.webp" muted loop playsinline preload="none"></video><span>${esc(r.caption)}</span></a>`).join("");
  $("[data-reel-prev]").addEventListener("click", () => $("[data-reels]").scrollBy({ left: -320, behavior: "smooth" }));
  $("[data-reel-next]").addEventListener("click", () => $("[data-reels]").scrollBy({ left: 320, behavior: "smooth" }));

  /* ================= club, story, feed, footer ================= */
  $("[data-club]").innerHTML = B.club.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  $("[data-story-eyebrow]").textContent = B.story.eyebrow;
  $("[data-story-text]").innerHTML = B.story.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  $("[data-timeline]").innerHTML = B.story.timeline.map((t) => `<li class="reveal"><b>${esc(t.year)}</b>${esc(t.text)}</li>`).join("");
  $("[data-feed]").innerHTML = B.feed.map((f, i) => `<a href="${f.url}" target="_blank" rel="noopener" style="--d:${i}"><img src="/${f.img}" alt="${esc(f.alt)}" loading="lazy" width="900" height="1125" /></a>`).join("");
  $("[data-feed]").classList.add("stagger");
  $("[data-foot-branches]").innerHTML = B.branches.map((b) => `<li><a href="https://wa.me/${b.whatsapp}" target="_blank" rel="noopener">BM ${esc(b.name)}</a></li>`).join("");
  $("[data-delivery-text]").textContent = B.delivery.text;
  $("[data-year]").textContent = new Date().getFullYear();
  $$(".foot__groups details").forEach((d) => d.addEventListener("toggle", () => { if (d.open && matchMedia("(min-width: 861px)").matches) $$(".foot__groups details").forEach((o) => o !== d && (o.open = false)); }));
  document.addEventListener("click", (e) => { if (!e.target.closest(".foot__groups") && matchMedia("(min-width: 861px)").matches) $$(".foot__groups details").forEach((d) => (d.open = false)); });

  /* ================= WhatsApp funnel ================= */
  const F = $("[data-funnel]");
  let step = 1;
  const intent = () => F.intent.value;
  function applyIntent() {
    $$("[data-when-intent]", F).forEach((el) => (el.hidden = !el.dataset.whenIntent.split(" ").includes(intent())));
    updatePhone();
  }
  function showStep(n) {
    step = n;
    $$(".fstep", F).forEach((s) => s.classList.toggle("is-active", +s.dataset.step === n));
    $$("[data-steps] li").forEach((li, i) => { li.classList.toggle("is-active", i === n - 1); li.classList.toggle("is-done", i < n - 1); });
    if (n === 4) renderReview();
  }
  function gotoFunnel(n) { showStep(n); $("#pedir").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
  $$("[data-goto-funnel]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); gotoFunnel(cartCount() ? 2 : 1); }));
  document.addEventListener("click", (e) => {
    const n = e.target.closest("[data-funnel-note]");
    if (n) { F.note.value = n.dataset.funnelNote; if (!["delivery", "pickup"].includes(intent())) F.intent.value = "delivery"; applyIntent(); gotoFunnel(2); toast("Anotado: " + n.dataset.funnelNote); }
  });
  $$("input[name=intent]", F).forEach((r) => r.addEventListener("change", applyIntent));
  $$("input[name=when]", F).forEach((r) => r.addEventListener("change", () => { $("[data-time]").hidden = F.when.value !== "later"; updatePhone(); }));
  F.addEventListener("input", updatePhone);
  F.addEventListener("click", (e) => {
    if (e.target.closest("[data-next]")) { if (validate(step)) showStep(step + 1); }
    if (e.target.closest("[data-prev]")) showStep(step - 1);
  });
  const phoneOk = (p) => /^[67]\d{7}$/.test(String(p).replace(/\D/g, "").replace(/^591/, ""));
  function validate(n) {
    const err = $("[data-ferr]"); err.textContent = "";
    if (n === 2 && ["delivery", "pickup"].includes(intent()) && !cartCount() && !F.note.value.trim()) { toast("Agregá algo a tu pedido o escribí una nota 🍔"); return false; }
    if (n === 3) {
      if (!F.name.value.trim()) { err.textContent = "¿Cómo te llamás?"; F.name.focus(); return false; }
      if (!phoneOk(F.phone.value)) { err.textContent = "Tu WhatsApp debe tener 8 dígitos y empezar con 6 o 7."; F.phone.focus(); return false; }
      if (intent() === "delivery" && !F.address.value.trim()) { err.textContent = "Necesitamos la dirección para el delivery."; F.address.focus(); return false; }
      if (F.when.value === "later" && !F.time.value && ["delivery", "pickup"].includes(intent())) { err.textContent = "Elegí la hora."; return false; }
      const b = branchById(F.branch.value);
      if (["delivery", "pickup"].includes(intent())) {
        const t = F.when.value === "later" ? toMin(F.time.value) : nowLocal().mins;
        if (t < toMin(b.open) || t >= toMin(b.close)) { err.textContent = "BM " + b.name + " atiende de " + b.open + " a " + b.close + ". Programá dentro de ese horario o elegí otra sucursal."; return false; }
      }
    }
    return true;
  }
  function funnelOrder(code) {
    const b = branchById(F.branch.value) || B.branches[0];
    const it = intent();
    const o = { code, service: it, branch: b.name, name: F.name.value.trim(), phone: F.phone.value.replace(/\D/g, "").replace(/^591/, ""), note: F.note.value.trim() };
    if (it === "delivery" || it === "pickup") {
      o.lines = cartLines(); o.total = cartTotal();
      o.when = F.when.value === "later" ? F.time.value : "asap";
      if (it === "delivery") { o.address = F.address.value.trim(); o.reference = F.reference.value.trim(); }
    } else if (it === "mesa") {
      o.event = [F.eventDate.value, F.guests.value && F.guests.value + " personas", F.occasion.value].filter(Boolean).join(" · ");
    } else o.note = "[" + F.topic.value + "] " + o.note;
    return { o, b };
  }
  function updatePhone() {
    if (!F) return;
    const { o, b } = funnelOrder();
    $("[data-phone-to]").textContent = "BM " + b.name;
    const m = $("[data-phone-msg]");
    m.textContent = B.orderText(o);
    m.classList.remove("flash"); void m.offsetWidth; m.classList.add("flash");
  }
  function renderReview() {
    const { o, b } = funnelOrder();
    const lines = (o.lines || []).map((l) => `<div class="row" style="display:flex;justify-content:space-between"><span>${l.qty}× ${esc(l.name)}</span><b>${bs(l.price * l.qty)}</b></div>`).join("");
    $("[data-review]").innerHTML = `<h3>${esc(B.serviceLabel[o.service])} · BM ${esc(b.name)}</h3>${lines}${o.lines ? `<div class="rtotal"><span>Total</span><span>${bs(o.total)}</span></div>` : ""}
      <dl><dt>Nombre</dt><dd>${esc(o.name)}</dd><dt>WhatsApp</dt><dd>${esc(o.phone)}</dd>${o.address ? `<dt>Dirección</dt><dd>${esc(o.address)}${o.reference ? " · " + esc(o.reference) : ""}</dd>` : ""}${o.when ? `<dt>Para</dt><dd>${o.when === "asap" ? "Lo antes posible" : esc(o.when)}</dd>` : ""}${o.event ? `<dt>Evento</dt><dd>${esc(o.event)}</dd>` : ""}${o.note ? `<dt>Nota</dt><dd>${esc(o.note)}</dd>` : ""}</dl>
      <p style="margin:12px 0 0;font-size:.85rem;opacity:.7">El costo de delivery y la forma de pago se coordinan por WhatsApp con la sucursal.</p>`;
  }
  const newCode = () => "BM-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
  F.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validate(3)) { showStep(3); return; }
    const code = newCode();
    const { o, b } = funnelOrder(code);
    const url = "https://wa.me/" + b.whatsapp + "?text=" + encodeURIComponent(B.orderText(o));
    if (o.lines && o.lines.length) saveMiMatch({ id: code, at: Date.now(), branch: b.id, service: o.service, cart: Object.assign({}, cart) });
    const s = $("[data-success]");
    s.hidden = false;
    s.innerHTML = `<h3>¡Pedido ${esc(code)} listo!</h3><p>Se abrió WhatsApp con tu pedido para BM ${esc(b.name)}. Si no se abrió, tocá acá:</p><a class="btn btn--ink" href="${url}" target="_blank" rel="noopener">Abrir WhatsApp</a>`;
    window.open(url, "_blank", "noopener");
  });
  function saveMiMatch(entry) { const h = store.get("bm_mimatch", []); h.unshift(entry); store.set("bm_mimatch", h.slice(0, 3)); }

  // compact menu picker
  const pq = $("[data-picker-q]"), plist = $("[data-picker-list]");
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  pq.addEventListener("input", () => {
    const q = norm(pq.value.trim());
    if (!q) { plist.innerHTML = ""; return; }
    const hits = Object.values(CAT).filter((it) => it.price != null && norm(it.name + " " + (it.desc || "")).includes(q)).slice(0, 8);
    plist.innerHTML = hits.length ? hits.map((it) => `<button type="button" data-pick="${it.id}"><span>${esc(it.name)}</span><b>${bs(it.price)}</b></button>`).join("") : '<button type="button" disabled>Sin resultados. Probá con Match·IA ✨</button>';
  });
  plist.addEventListener("click", (e) => { const b = e.target.closest("[data-pick]"); if (b) { addToCart([b.dataset.pick]); pq.value = ""; plist.innerHTML = ""; pq.focus(); } });
  document.addEventListener("click", (e) => { if (!e.target.closest(".picker")) plist.innerHTML = ""; });
  applyIntent();

  /* ================= mobile bar visibility ================= */
  const hiders = [$(".hero"), $("#pedir"), $(".foot")];
  const vis = new Map();
  const mio = new IntersectionObserver((es) => { es.forEach((e) => vis.set(e.target, e.isIntersecting)); updateMbar(); }, { threshold: 0.15 });
  hiders.forEach((el) => mio.observe(el));
  function updateMbar() {
    const anyHider = [...vis.values()].some(Boolean);
    const overlay = !$("[data-chat]").hidden || !$("[data-drawer]").hidden;
    $("[data-mbar]").classList.toggle("is-hidden", anyHider || overlay);
    $(".chatfab").classList.toggle("is-hidden", !!vis.get($(".foot")) || !$("[data-chat]").hidden);
  }

  /* ================= motion ================= */
  // split words
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("i"); inner.style.setProperty("--i", i++); inner.textContent = part;
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  });
  const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); rio.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  function observeReveals() { $$("[data-split]:not(.is-in), .reveal:not(.is-in), .reveal-clip:not(.is-in), .stagger:not(.is-in)").forEach((el) => rio.observe(el)); }
  $$(".offer").forEach((el) => el.classList.add("reveal"));
  $$(".reel").forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = (i % 4) * 70 + "ms"; });
  $$(".mitem").forEach((el) => el.classList.add("reveal"));
  observeReveals();
  if (reduce) $$("[data-split], .reveal, .reveal-clip, .stagger").forEach((el) => el.classList.add("is-in"));

  // lazy videos
  const vio = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) { if (v.preload === "none") v.preload = "auto"; if (!reduce) v.play().catch(() => {}); } else v.pause();
  }), { threshold: 0.35 });
  const observeVideos = () => $$("video[data-lazy-video]").forEach((v) => vio.observe(v));
  observeVideos();

  // big moving line + parallax
  const bigline = $("[data-bigline]");
  function frame() {
    const r = bigline.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) bigline.style.setProperty("--x", ((innerHeight - r.top) * 0.6).toFixed(1));
    $$("[data-parallax]").forEach((el) => {
      const rr = el.getBoundingClientRect();
      if (rr.bottom < -200 || rr.top > innerHeight + 200) return;
      const off = Math.max(-40, Math.min(40, (rr.top + rr.height / 2 - innerHeight / 2) * -(+el.dataset.parallax)));
      el.style.translate = "0 " + off.toFixed(1) + "px";
    });
  }
  if (!reduce) { let ticking = false; addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } }, { passive: true }); frame(); }
  $$(".club__img, .story__video").forEach((el) => (el.dataset.parallax = "0.06"));

  // count up prices on the active banner
  function countUp(scope) {
    $$("[data-count]", scope).forEach((el) => {
      const to = +el.dataset.count; if (reduce) { el.textContent = to; return; }
      const t0 = performance.now(), d = 900;
      const tick = (t) => { const k = Math.min(1, (t - t0) / d); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }

  // magnetic buttons + tilt cards (fine pointers only)
  if (!reduce && matchMedia("(pointer:fine)").matches) {
    document.addEventListener("pointermove", (e) => {
      const b = e.target.closest(".btn--lg, .plus, .chatfab");
      if (b) { const r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.25).toFixed(1) + "px"; }
      const c = e.target.closest(".fcard, .ccard, .bcard, .offer");
      if (c) { const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; c.style.transform = `perspective(900px) rotateY(${(x * 6).toFixed(2)}deg) rotateX(${(-y * 6).toFixed(2)}deg) translateY(-6px)`; }
    });
    document.addEventListener("pointerout", (e) => {
      const b = e.target.closest(".btn--lg, .plus, .chatfab"); if (b && !b.contains(e.relatedTarget)) b.style.translate = "";
      const c = e.target.closest(".fcard, .ccard, .bcard, .offer"); if (c && !c.contains(e.relatedTarget)) c.style.transform = "";
    });
  }

  /* ================= Match·IA chat ================= */
  const chat = $("[data-chat]"), log = $("[data-chat-log]"), input = $("[data-chat-input]"), chipsEl = $("[data-chat-chips]");
  let history = store.get("bm_ai_msgs", [], sessionStorage);
  let aiState = store.get("bm_ai_state", {}, sessionStorage);
  let busy = false;
  const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split(/\n{2,}/).map((p) => /^\s*[-•] /m.test(p) ? "<ul>" + p.split("\n").filter(Boolean).map((l) => "<li>" + l.replace(/^\s*[-•] /, "") + "</li>").join("") + "</ul>" : "<p>" + p.replace(/\n/g, "<br/>") + "</p>").join("");
  function bubble(role, text) { const d = document.createElement("div"); d.className = "msg msg--" + role; d.innerHTML = md(text); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function card(html, cls = "") { const d = document.createElement("div"); d.className = "card " + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function setChips(opts) { chipsEl.innerHTML = (opts || []).slice(0, 4).map((o) => `<button type="button">${esc(o)}</button>`).join(""); }
  chipsEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) send(b.textContent); });
  function starter() {
    const mi = store.get("bm_mimatch", []);
    const chips = ["¿Qué promos hay hoy?", "Quiero pedir", "¿Qué sucursales están abiertas?", "¿Qué hay de pollo?"];
    if (mi.length) chips.unshift("🍔 Lo de siempre");
    return chips;
  }
  function renderHistory() {
    log.innerHTML = "";
    if (!history.length) bubble("bot", "¡Hola! Soy **Match·IA** 🍔 Te ayudo a armar tu pedido de Burger Match en un toque. ¿Qué se te antoja?");
    history.forEach((m) => bubble(m.role === "user" ? "user" : "bot", m.content));
    setChips(starter());
  }
  function openChat(prefill) {
    chat.hidden = false; renderHistory(); updateMbar();
    $(".toast").classList.add("lift");
    setTimeout(() => input.focus(), 50);
    if (prefill) send(prefill);
  }
  function closeChat() { chat.hidden = true; stopVoice(); updateMbar(); $(".toast").classList.remove("lift"); }
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-chat-open]"); if (o) { e.preventDefault(); openChat(); }
    const a = e.target.closest("[data-chat-ask]"); if (a) openChat(a.dataset.chatAsk);
  });
  $("[data-chat-close]").addEventListener("click", closeChat);
  $("[data-chat-form]").addEventListener("submit", (e) => { e.preventDefault(); const t = input.value.trim(); if (t) { input.value = ""; send(t); } });

  const safeWa = (u) => typeof u === "string" && u.startsWith("https://wa.me/");
  async function send(text, channel = "text") {
    if (busy) return;
    busy = true; setChips([]);
    bubble("user", text);
    history.push({ role: "user", content: text });
    aiState.cart = Object.assign({}, cart);
    aiState.history = store.get("bm_mimatch", []);
    const typing = document.createElement("div"); typing.className = "msg msg--bot typing"; typing.innerHTML = "<i></i><i></i><i></i>"; log.appendChild(typing); log.scrollTop = log.scrollHeight;
    if (voice.active) voice.setState("thinking");
    let botEl = null, botText = "", cartCard = null, spoken = "";
    try {
      const res = await fetch("/api/matchia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-16), state: aiState, channel }) });
      if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
          if (!line) continue;
          let ev; try { ev = JSON.parse(line); } catch { continue; }
          typing.remove();
          switch (ev.type) {
            case "text": if (!botEl) botEl = bubble("bot", ""); botText += ev.text; botEl.innerHTML = md(botText); log.scrollTop = log.scrollHeight; break;
            case "cart": setCart(ev.cart); { const lines = cartLines(); const html = `<h4>🛒 Tu pedido</h4>${lines.map((l) => `<div class="row"><span>${l.qty}× ${esc(l.name)}</span><b>${bs(l.price * l.qty)}</b></div>`).join("") || "<p>Vacío</p>"}<div class="row tot"><span>Total</span><b>${bs(cartTotal())}</b></div>`; if (cartCard) cartCard.innerHTML = html; else cartCard = card(html); } break;
            case "options": setChips(ev.options); break;
            case "readback": card(`<h4>Confirmá tu pedido</h4><pre style="white-space:pre-wrap;margin:0;font:inherit">${esc(ev.summary)}</pre>`, "card--receipt"); setChips(["Sí, confirmar", "Cambiar algo"]); break;
            case "location": { const c = card('<button class="btn btn--ink btn--sm">📍 Compartir mi ubicación</button>'); $("button", c).addEventListener("click", () => {
              navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => { aiState.location = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }; store.set("bm_ai_state", aiState, sessionStorage); c.remove(); send("📍 Ubicación compartida"); }, () => toast("No pudimos leer tu ubicación. Escribí tu dirección.")) : toast("Tu navegador no comparte ubicación."); }); } break;
            case "order": if (safeWa(ev.url)) { card(`<h4>Pedido ${esc(ev.id)} listo ✅</h4><p>Total ${bs(ev.total)} · BM ${esc(ev.branch)}</p><a class="btn btn--ink btn--sm" href="${esc(ev.url)}" target="_blank" rel="noopener">Enviar por WhatsApp a BM ${esc(ev.branch)}</a>`, "card--order"); if (ev.entry) saveMiMatch(ev.entry); } break;
            case "handoff": if (safeWa(ev.url)) card(`<a class="btn btn--wa btn--sm" href="${esc(ev.url)}" target="_blank" rel="noopener">💬 Hablar con ${esc(ev.to || "la sucursal")}</a>`); break;
            case "state": aiState = ev.state || {}; store.set("bm_ai_state", aiState, sessionStorage); break;
            case "error": throw Object.assign(new Error("ev"), { kind: ev.kind });
          }
        }
      }
      typing.remove();
      if (botText) { history.push({ role: "assistant", content: botText }); spoken = botText; }
      history = history.slice(-20);
      store.set("bm_ai_msgs", history, sessionStorage);
    } catch (err) {
      typing.remove();
      history.pop();
      const st = err.status;
      const msg = st === 429 ? "Muchas preguntas seguidas 😅 Esperá un minuto y seguimos." : [503, 404, 501, 405].includes(st) || err.kind === "not_configured" ? "Match·IA se está preparando 🛠️ ¡Muy pronto vas a poder pedirle tu burger! Mientras tanto:" : "Se cortó la conexión. Probá de nuevo o usá:";
      card(`<p style="margin:0 0 8px">${msg}</p><a class="btn btn--yellow btn--sm" href="#menu">Ver menú</a> <a class="btn btn--ink btn--sm" href="#pedir">Pedir por WhatsApp</a>`);
      $$("a", log.lastChild).forEach((a) => a.addEventListener("click", () => { if (matchMedia("(max-width:760px)").matches) closeChat(); }));
    } finally {
      busy = false;
      if (!chipsEl.children.length && !history.length) setChips(starter());
      if (voice.active) { if (spoken) voice.speak(spoken); else voice.setState("idle"); }
    }
  }

  /* ---------- voice mode (Web Speech API) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("[data-mic]"), vbar = $("[data-voicebar]"), vstatus = $("[data-voice-status]"), hf = $("[data-handsfree]");
  const voice = { active: false, rec: null, lock: null,
    setState(s) {
      mic.classList.remove("is-listening", "is-thinking", "is-speaking");
      if (s !== "idle") mic.classList.add("is-" + s);
      vstatus.textContent = { idle: "Tocá el mic y hablá", listening: "Escuchando…", thinking: "Pensando…", speaking: "Hablando… tocá para interrumpir" }[s];
    },
    clean(t) { return t.replace(/\*\*/g, "").replace(/https?:\/\/\S+/g, "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/Bs\s?(\d+)/g, "$1 bolivianos").replace(/^\s*[-•]\s*/gm, ""); },
    speak(t) {
      if (!("speechSynthesis" in window)) { this.setState("idle"); return; }
      const u = new SpeechSynthesisUtterance(this.clean(t));
      u.lang = "es-BO";
      const vs = speechSynthesis.getVoices();
      u.voice = vs.find((v) => v.lang === "es-BO") || vs.find((v) => /^es-(419|US|MX|AR)/.test(v.lang)) || vs.find((v) => v.lang.startsWith("es")) || null;
      u.onend = () => { this.setState("idle"); if (hf.checked && this.active) this.listen(); };
      this.setState("speaking"); speechSynthesis.speak(u);
    },
    listen() {
      if (!SR) return;
      speechSynthesis && speechSynthesis.cancel();
      const r = new SR(); this.rec = r;
      r.lang = "es-BO"; r.interimResults = true; r.maxAlternatives = 1;
      let final = "";
      r.onresult = (e) => { let t = ""; for (const res of e.results) { t += res[0].transcript; if (res.isFinal) final = t; } input.value = t; };
      r.onerror = (e) => { this.setState("idle"); if (e.error === "not-allowed") toast("Sin permiso de micrófono. Escribí tu pedido 🙌"); };
      r.onend = () => { if (final.trim()) { input.value = ""; send(final.trim(), "voice"); } else if (mic.classList.contains("is-listening")) this.setState("idle"); };
      this.setState("listening");
      try { r.start(); } catch { this.setState("idle"); }
    },
  };
  function stopVoice() { voice.active = false; try { voice.rec && voice.rec.abort(); } catch {} if ("speechSynthesis" in window) speechSynthesis.cancel(); voice.setState("idle"); if (voice.lock) { voice.lock.release().catch(() => {}); voice.lock = null; } }
  if (SR) {
    mic.hidden = false; vbar.hidden = false;
    mic.addEventListener("click", async () => {
      if (mic.classList.contains("is-speaking")) { speechSynthesis.cancel(); }
      if (mic.classList.contains("is-listening")) { voice.rec && voice.rec.stop(); return; }
      voice.active = true;
      if ("wakeLock" in navigator && !voice.lock) { try { voice.lock = await navigator.wakeLock.request("screen"); } catch {} }
      voice.listen();
    });
  }

  /* ================= boot ================= */
  go(0); restart();
  renderCart(true);
  paintBranches();
  setInterval(paintBranches, 60000);
  onScroll();
  updatePhone();
})();
