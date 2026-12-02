(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Hero title: split into letters for a staggered rise */
  const title = $("[data-split]");
  if (title && !reduce) {
    const text = title.textContent;
    title.setAttribute("aria-label", text);
    title.innerHTML = [...text]
      .map((c, i) => c === " " ? " " : `<span class="char" aria-hidden="true" style="animation-delay:${i * 40}ms">${c}</span>`)
      .join("");
  }

  /* Sticky nav shadow + mobile order bar */
  const nav = $(".nav");
  const mobile = $(".mobile-order");
  const hero = $(".hero");
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle("is-scrolled", y > 10);
    if (mobile) mobile.classList.toggle("is-visible", y > hero.offsetHeight * 0.6);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Hero reel subtle tilt following the pointer */
  const reel = $("[data-tilt]");
  if (reel && !reduce && matchMedia("(pointer:fine)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      reel.style.transform = `rotate(${-4 + x * 6}deg) translate(${x * 18}px, ${y * 12}px)`;
    });
    hero.addEventListener("pointerleave", () => (reel.style.transform = ""));
  }

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el) => io.observe(el));

  /* Lazy videos: only play while visible */
  const vio = new IntersectionObserver((entries) => {
    entries.forEach(({ target: v, isIntersecting }) => {
      if (isIntersecting) {
        if (v.preload === "none") v.preload = "auto";
        if (!reduce) v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, { threshold: 0.25 });
  $$("video[data-lazy-video]").forEach((v) => vio.observe(v));
  if (reduce) $$("video[autoplay]").forEach((v) => v.pause());

  /* Menu tabs (keyboard accessible) */
  const tabs = $$('[role="tab"]');
  const select = (tab) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      const p = document.getElementById(t.getAttribute("aria-controls"));
      p.hidden = !on;
      p.classList.toggle("is-active", on);
    });
    $(".size-toggle").style.visibility = tab.id === "t-burgers" ? "visible" : "hidden";
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length];
      n.focus(); select(n);
    });
  });

  /* Simple / Doble price toggle */
  const toggle = $(".size-toggle");
  const setSize = (size) => {
    toggle.dataset.size = size;
    $$("button", toggle).forEach((b) => b.setAttribute("aria-checked", b.dataset.size === size));
    $$("[data-sized] b").forEach((b) => {
      const only = b.dataset.only;
      b.innerHTML = `${b.dataset[size]} Bs${only && only !== size ? `<small>solo ${only}</small>` : ""}`;
      if (!reduce) { b.classList.remove("is-flip"); void b.offsetWidth; b.classList.add("is-flip"); }
    });
  };
  $$("button", toggle).forEach((b) => b.addEventListener("click", () => setSize(b.dataset.size)));
  setSize("simple");

  /* Order dialog */
  const dlg = $("#order");
  $$("[data-order]").forEach((b) => b.addEventListener("click", () => {
    if (typeof dlg.showModal === "function") dlg.showModal();
    else location.hash = "sucursales";
  }));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /* Live open/closed status in Santa Cruz time (America/La_Paz, UTC-4) */
  const nowBO = () => {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
    const h = +parts.find((p) => p.type === "hour").value;
    const m = +parts.find((p) => p.type === "minute").value;
    return h + m / 60;
  };
  const paint = () => {
    const t = nowBO();
    $$(".loc").forEach((loc) => {
      const open = +loc.dataset.open, close = +loc.dataset.close;
      const s = $("[data-status]", loc);
      const isOpen = t >= open && t < close;
      s.classList.toggle("is-open", isOpen);
      s.textContent = isOpen ? "Abierto ahora" : `Abre ${String(open).padStart(2, "0")}:00`;
    });
  };
  paint();
  setInterval(paint, 60_000);

  const yr = $("[data-year]");
  if (yr) yr.textContent = new Date().getFullYear();
})();
