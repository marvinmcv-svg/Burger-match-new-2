/* =====================================================================
   BURGER MATCH · single source of truth
   Read by the website (js/app.js), the assistant (api/_tools.js) and tests.
   Every fact carries its public source. Nothing here is invented: if a
   fact isn't public (delivery fee, payment methods, allergens, a price) it
   is left out and listed as "needs owner input" in the README.

   Sources
   [MENU]  Official menu, BM Equipetrol (Linktree → "MENU BURGER MATCH EQUIPETROL")
           https://drive.google.com/file/d/1cHcZsbsKMA-pwAWGwDqM6ik3kCBnjVIh
   [LT]    https://linktr.ee/BurgerMatch  (WhatsApp per branch; wa.link resolved to numbers)
   [BIO]   https://www.instagram.com/burgermatch_bo/  (bio)
   [HOURS] https://instagram.com/p/DgOONFDPevg  (6 pm–11 pm; Equipetrol 11 am–11 pm continuo)
   [ADDR]  https://instagram.com/p/Deagi6FuKaH  (reel "Abiertos hoy. Mañana. Y todos los días")
   ===================================================================== */
(function (root, factory) {
  const BRAND = factory();
  if (typeof module === "object" && module.exports) module.exports = BRAND;
  else root.BURGERMATCH = BRAND;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const BRAND = {
    name: "Burger Match",
    slogan: "Making burgers great again", // [MENU] header + IG posters
    since: 2020, // [MENU] "SINCE 2020" badge
    city: "Santa Cruz de la Sierra",
    config: {
      callCenter: null, // not public → needs owner input. General questions go to BM Equipetrol (only branch with continuous hours).
      general: "59177616377", // [LT] WhatsApp BM Equipetrol
      instagram: "https://www.instagram.com/burgermatch_bo/",
      youtube: "https://youtube.com/@burgermatch", // [LT]
      linktree: "https://linktr.ee/BurgerMatch",
      menuPdf: "https://drive.google.com/file/d/1cHcZsbsKMA-pwAWGwDqM6ik3kCBnjVIh/view",
      timezone: "America/La_Paz",
      currency: "Bs",
      locale: "es-BO",
      phonePrefix: "591",
      phoneDigits: 8,
    },

    // What every burger has [MENU]: "Medallón smasheado" + pan; the posters say "Pan brioche, medallón de carne de 120 g"
    // (https://instagram.com/p/DeIROABEWjI, https://instagram.com/p/DdRvx8to2Gg)
    base: "pan brioche y medallón de carne de 120 g smasheado en la plancha",
    sizes: { simple: "Simple · 1 medallón", doble: "Doble · 2 medallones" },

    /* ---------------- MENU [MENU] ---------------- */
    menu: [
      {
        id: "burgers", name: "Burgers", sized: true,
        items: [
          { id: "cheese", name: "Cheese Burger", desc: "Cheddar y salsa Match.", simple: 45, doble: 55, img: "assets/menu/cheese.webp" }, // photo: reel Df3InxzvRgw ("cheeseburger")
          { id: "bacon-cheese", name: "Bacon Cheese Burger", desc: "Cheddar, bacon y salsa Match.", simple: 52, doble: 62, img: "assets/menu/bacon-cheese.webp" }, // photo: reel Df3InxzvRgw ("bacon cheese")
          { id: "americana", name: "Americana", desc: "Cheddar, lechuga, tomate y salsa Match.", simple: 52, doble: 62, img: "assets/menu/americana.webp" }, // photo: reel Df3InxzvRgw ("americana")
          { id: "munchies", name: "Munchies", desc: "Cheddar, bacon, cebolla crispy, salsa Match y salsa Smoke.", simple: 55, doble: 65 },
          { id: "la-bomba", name: "La Bomba", desc: "Cheddar, bacon, cebolla crispy, lechuga, tomate, salsa Match y salsa Smoke.", simple: 58, doble: 68 },
          { id: "fried-onion", name: "Fried Onion", desc: "Medallón smasheado, cheddar y cebolla smasheada.", simple: 49, doble: 59 },
          { id: "cuarto-libra", name: "1/4 de Libra", desc: "Cheddar, cebolla picada, pepinillos, mostaza y ketchup.", simple: 52, doble: 62 },
          { id: "mfcker", name: "M&F#cker", desc: "Cheddar, bacon, aros de cebolla y salsa Barbacoa, regular o picante.", simple: 58, doble: 68, spicy: true },
          { id: "big-match", name: "Big Match", desc: "Cheddar, lechuga, pepinillos, cebolla picada y salsa Big Match.", doble: 68, img: "assets/menu/big-match.webp", star: true }, // photo: reel DgOONFDPevg
          { id: "eggsplosion", name: "Eggsplosion", desc: "Cheddar, bacon, huevo poché, cebollita verde, salsa Baconnaise y pimienta molida.", simple: 55, doble: 65 },
          { id: "hey-honey", name: "Hey Honey", desc: "Cheddar, bacon, miel y pimienta molida.", simple: 55, doble: 65 },
          { id: "valverde-jr", name: "Valverde Jr.", desc: "Cheddar, jalapeños y salsa Valverde.", simple: 49, doble: 59, spicy: true },
          // New burger, Sep 2026: https://instagram.com/p/DdRvx8to2Gg + https://instagram.com/p/Dc9u85lvq_y
          // Price not public → shown as "precio en sucursal", not addable to the cart.
          { id: "melosa", name: "La Melosa", desc: "Pan brioche, medallón de 120 g, mozzarella, mermelada de tocino y mayo japonesa. Con o sin jalapeños.", hot: true, ask: true, img: "assets/menu/melosa.webp" },
        ],
      },
      {
        id: "chicken", name: "Chicken Series", tagline: "In chicken we trust",
        items: [
          { id: "honey-chick", name: "Honey Chick", desc: "3 piezas de chicken tenders, cheddar, bacon, pepinillos y salsa Miel Mostaza.", price: 47 },
          { id: "chicken-tenders", name: "Chicken Tenders", desc: "5 piezas de chicken tenders y porción de papas regular.", price: 49, img: "assets/menu/chicken-tenders.webp" }, // photo: reel DcRfbBAPCNJ
          { id: "cesar-salad", name: "Chicken César Salad", desc: "Lechuga fresca, chicken tenders, queso parmesano, cebolla crispy y salsa César.", price: 45 },
        ],
      },
      {
        id: "sides", name: "Heartbreakers",
        items: [
          { id: "papas-r", name: "Papas fritas · regular", desc: "Porción regular.", price: 15, img: "assets/menu/papas.webp" }, // photo: reel DcRfbBAPCNJ
          { id: "papas-c", name: "Papas fritas · para compartir", desc: "Porción para compartir.", price: 28, img: "assets/menu/papas.webp" },
          { id: "aros-r", name: "Aros de cebolla · regular", desc: "Porción regular.", price: 25 },
          { id: "aros-c", name: "Aros de cebolla · para compartir", desc: "Porción para compartir.", price: 48 },
        ],
      },
      {
        id: "shakes", name: "Milkshakes",
        items: [
          { id: "shake-frutilla", name: "Milkshake de frutilla", desc: "", price: 35 },
          { id: "shake-vainilla", name: "Milkshake de vainilla", desc: "", price: 35 },
          { id: "shake-chocolate", name: "Milkshake de chocolate", desc: "", price: 35 },
          { id: "shake-cookies", name: "Milkshake Cookies n' Cream", desc: "", price: 35 },
        ],
      },
      {
        id: "postres", name: "Postres",
        items: [
          { id: "apple-pie", name: "Apple Pie", desc: "1 unidad.", price: 19 },
          { id: "apple-pie-2", name: "Promo Apple Pie", desc: "2 unidades.", price: 29 },
        ],
      },
      {
        id: "bebidas", name: "Bebidas",
        items: [
          { id: "gaseosa", name: "Gaseosa / agua", desc: "", price: 12 },
          { id: "refresco", name: "Refresco natural", desc: "", price: 15 },
        ],
      },
    ],

    /* ---------------- COMBOS ---------------- */
    combos: [
      // [MENU] "HACELA COMBO (PAPAS + GASEOSA) +22 Bs" — added to any burger.
      { id: "combo", name: "Hacela combo", price: 22, note: "Papas regular + gaseosa, para sumar a tu burger.", parts: ["papas-r", "gaseosa"], star: true },
      // https://instagram.com/p/DfsFRgipV7m + https://instagram.com/p/DfqQLbqPJfo — three classics in one bag. Price not public.
      { id: "big-bag", name: "Combo Big Bag", price: null, note: "Tres de nuestras clásicas en una sola bolsa. Para compartir o para no tener que elegir.", img: "assets/img/crop-bigbag.webp", hot: true, ask: true },
    ],

    weekly: [], // no weekday promos published
    special: null, // no monthly special published
    partner: null, // OSO collab ended 01/11/2026 (https://instagram.com/p/DfDhKFZvWcO) → story only

    offers: [
      { img: "assets/img/poster-bigbag.webp", href: "https://instagram.com/p/DfsFRgipV7m", alt: "Combo Big Bag: the classics all together" },
      { img: "assets/img/poster-melosa.webp", href: "https://instagram.com/p/DdRvx8to2Gg", alt: "La Melosa: mozzarella, mermelada de tocino y mayo japonesa" },
      { img: "assets/img/poster-tbmc.webp", href: "https://instagram.com/p/DcwxH6gIwCc", alt: "Cómo ser miembro de The Burger Matchers Club" },
    ],

    featured: [
      { ref: "big-match-d", name: "Big Match", tag: "La firma de la casa", video: "assets/hero/bigmatch-hd", desc: "Doble medallón, cheddar, lechuga, pepinillos, cebolla picada y salsa Big Match." },
      { ref: "melosa", name: "La Melosa", tag: "Nueva en el menú", img: "assets/img/crop-melosa.webp", desc: "Mozzarella, mermelada de tocino y mayo japonesa. Con o sin jalapeños." },
      { ref: "big-bag", name: "The classics", tag: "Good Deal Department", video: "assets/video/gooddeal", desc: "Nuestras clásicas, todas juntas en la Big Bag." },
    ],

    /* ---------------- BRANCHES [ADDR] [HOURS] [LT] ---------------- */
    branches: [
      { id: "equipetrol", name: "Equipetrol", open: "11:00", close: "23:00", whatsapp: "59177616377", address: "Barrio Brígida, calle Dra. María de Boland", note: "Horario continuo", lat: -17.7549851, lng: -63.1967699, map: "assets/maps/equipetrol.webp" }, // coords: OpenStreetMap node "Burger Match - Equipetrol"
      { id: "beni", name: "Beni", open: "18:00", close: "23:00", whatsapp: "59177670931", address: "Av. Beni, entre 3er y 4to anillo, Plaza Hamacas Foodie" },
      { id: "radial-19", name: "Radial 19", open: "18:00", close: "23:00", whatsapp: "59169009600", address: "Av. Radial 19 casi 4to anillo" },
      { id: "la-chonta", name: "La Chonta", open: "18:00", close: "23:00", whatsapp: "59169130399", address: "Carretera Norte Km 8,5, entrada a La Chonta" },
    ],

    // [BIO] "Dine-In, Delivery & Pick up · Lunes a Lunes"; PedidosYa named in https://instagram.com/p/DdaGXriI0A_
    delivery: { apps: ["PedidosYa"], text: "Delivery por WhatsApp de cada sucursal o por PedidosYa. Algunas promos no aplican en PedidosYa." },

    facts: [
      "Burger Match es una hamburguesería de smash burgers en Santa Cruz de la Sierra, Bolivia, desde 2020.",
      "Atendemos dine-in, delivery y pick up, todos los días (lunes a lunes).",
      "Horario: todas las sucursales de 18:00 a 23:00. BM Equipetrol tiene horario continuo de 11:00 a 23:00.",
      "Sucursales: Equipetrol, Beni, Radial 19 y La Chonta.",
      "Cada burger lleva pan brioche y medallón de carne de 120 g smasheado; la doble lleva dos medallones.",
      "Cualquier burger se puede hacer combo con papas regular + gaseosa por 22 Bs más.",
      "La Big Match solo viene en doble.",
      "La Melosa es la burger más nueva del menú (septiembre 2026); su precio se confirma con la sucursal.",
      "El Combo Big Bag junta tres de nuestras clásicas en una sola bolsa; su precio se confirma con la sucursal.",
      "Nuestra producción rota cada 3 días porque se nos acaba.",
      "The Burger Matchers Club: subí un video comiendo tu burger favorita de BM etiquetándonos en TikTok o Instagram; los seleccionados prueban primero los lanzamientos y reciben merch.",
      "No tenemos información de alérgenos publicada: ante cualquier alergia hay que consultar con la sucursal.",
      "También estamos en PedidosYa; algunas promos no aplican ahí.",
    ],

    story: {
      eyebrow: "Since 2020",
      title: "Making burgers great again",
      paragraphs: [
        "Empezamos en 2020 con una idea simple: medallón smasheado contra la plancha, costra perfecta, cheddar derretido y salsa Match. Hoy somos cuatro sucursales en Santa Cruz, abiertas de lunes a lunes.",
        "Hacemos todo en casa y en pocas cantidades: nuestra producción rota cada 3 días porque se nos acaba (!!!). Y cuando nos animamos a algo nuevo, lo prueban primero los miembros de The Burger Matchers Club.",
      ],
      timeline: [
        { year: "2020", text: "Nace Burger Match en Santa Cruz de la Sierra." },
        { year: "Sep 2026", text: "Después de años, una burger nueva: La Melosa. Nace The Burger Matchers Club." }, // Dc9u85lvq_y, DcmctuNh8OA
        { year: "Oct 2026", text: "Burger Week con la Salty Pie y La Champi, y la HamburgOSA junto a @oso.bolivia." }, // DeIROABEWjI, DfDhKFZvWcO
        { year: "Nov 2026", text: "Llevamos la Salty Pie al MVD Burger Show en Montevideo y lanzamos la Big Bag." }, // DfhjNQABxf2, DfsFRgipV7m
      ],
      video: "assets/video/process",
    },

    club: {
      title: "The Burger Matchers Club",
      steps: [ // https://instagram.com/p/DcwxH6gIwCc
        "Hacé un video comiendo tu burger favorita de BM y subilo a TikTok o Instagram etiquetándonos 🍔",
        "Esperá a ser seleccionado.",
        "Disfrutá de probar nuestra nueva hamburguesa y recibir tu merch 🦺",
      ],
    },

    reels: [
      { src: "assets/video/process", caption: "Behind the scenes", url: "https://instagram.com/p/DcZfBCCvOfE" },
      { src: "assets/video/open", caption: "Abiertos hoy. Mañana. Siempre.", url: "https://instagram.com/p/Deagi6FuKaH" },
      { src: "assets/video/bigbag", caption: "What's in my Big Bag???", url: "https://instagram.com/p/Df3InxzvRgw" },
      { src: "assets/video/mama", caption: "Mamá, ya sé qué quiero cenar", url: "https://instagram.com/p/DcRfbBAPCNJ" },
      { src: "assets/video/saltychampi", caption: "Dos burgers. Un lugar en tu corazón", url: "https://instagram.com/p/DeQBVBfhg88" },
      { src: "assets/video/teorias", caption: "Queremos leer sus teorías 🧐", url: "https://instagram.com/p/De2p_prPyVA" },
      { src: "assets/video/melosa", caption: "Después de años, una nueva burger", url: "https://instagram.com/p/Dc9u85lvq_y" },
      { src: "assets/video/question", caption: "?????", url: "https://instagram.com/p/De0Hsayv7oc" },
    ],

    feed: [
      { img: "assets/img/poster-bigbag.webp", url: "https://instagram.com/p/DfsFRgipV7m", alt: "Combo Big Bag" },
      { img: "assets/img/poster-melosa.webp", url: "https://instagram.com/p/DdRvx8to2Gg", alt: "La Melosa" },
      { img: "assets/img/poster-burgerweek.webp", url: "https://instagram.com/p/DeIROABEWjI", alt: "Salty Pie, Burger Week" },
      { img: "assets/img/poster-hamburgosa.webp", url: "https://instagram.com/p/DfFhZLEIS_K", alt: "La HamburgOSA con OSO" },
      { img: "assets/img/poster-tbmc.webp", url: "https://instagram.com/p/DcwxH6gIwCc", alt: "The Burger Matchers Club" },
      { img: "assets/img/poster-burgerweek-last.webp", url: "https://instagram.com/p/DenCuUoI65u", alt: "Últimas horas de Burger Week" },
      { img: "assets/video/saltychampi.webp", url: "https://instagram.com/p/DeQBVBfhg88", alt: "Salty Pie y La Champi" },
      { img: "assets/video/process.webp", url: "https://instagram.com/p/DcZfBCCvOfE", alt: "Así hacemos nuestras burgers" },
    ],
  };

  /* catalog(): id → item, shared by site and assistant so prices/ids never disagree */
  BRAND.catalog = function () {
    const out = {};
    for (const cat of BRAND.menu) {
      for (const it of cat.items) {
        const base = { name: it.name, desc: it.desc, cat: cat.id, hot: !!it.hot, spicy: !!it.spicy, img: it.img || null };
        if (it.ask) { out[it.id] = Object.assign({ id: it.id, price: null, kind: "main", size: null, ask: true }, base); continue; }
        if (cat.sized) {
          if (it.simple != null) out[it.id + "-s"] = Object.assign({ id: it.id + "-s", price: it.simple, kind: "main", size: "simple", family: it.id }, base, { name: it.name + " simple" });
          if (it.doble != null) out[it.id + "-d"] = Object.assign({ id: it.id + "-d", price: it.doble, kind: "main", size: "doble", family: it.id }, base, { name: it.name + " doble" });
        } else {
          const kind = cat.id === "bebidas" ? "drink" : cat.id === "sides" ? "side" : cat.id === "postres" || cat.id === "shakes" ? "dessert" : "main";
          out[it.id] = Object.assign({ id: it.id, price: it.price, kind, size: null }, base);
        }
      }
    }
    for (const c of BRAND.combos) {
      out[c.id] = { id: c.id, name: c.name, price: c.price, kind: "combo", cat: "combos", desc: c.note, parts: c.parts || [], ask: c.price == null, hot: !!c.hot };
    }
    return out;
  };

  /* One WhatsApp order format for the funnel and for Match·IA */
  BRAND.serviceLabel = { delivery: "Delivery", pickup: "Pick-up", mesa: "Mesa / evento", consulta: "Consulta" };
  BRAND.orderText = function (o) {
    const L = [];
    L.push("¡Hola Burger Match! 🍔 " + (o.channel === "matchia" ? "Pedido con Match·IA" : "Pedido web") + (o.code ? " " + o.code : ""));
    L.push("Servicio: " + (BRAND.serviceLabel[o.service] || o.service));
    if (o.branch) L.push("Sucursal: BM " + o.branch);
    if (o.name) L.push("Nombre: " + o.name + (o.phone ? " · WhatsApp: " + o.phone : ""));
    if (o.lines && o.lines.length) {
      L.push("—");
      for (const l of o.lines) L.push(l.qty + "× " + l.name + (l.price != null ? " — Bs " + l.price * l.qty : " — precio a confirmar"));
      L.push("Total: Bs " + o.total + (o.lines.some((l) => l.price == null) ? " + ítems a confirmar" : ""));
    }
    if (o.service === "delivery") {
      if (o.address) L.push("Dirección: " + o.address + (o.reference ? " (Ref: " + o.reference + ")" : ""));
      if (o.location) L.push("📍 Ubicación: https://maps.google.com/?q=" + o.location.lat + "," + o.location.lng);
    }
    if (o.when) L.push("Para: " + (o.when === "asap" ? "lo antes posible" : "las " + o.when));
    if (o.event) L.push("Evento: " + o.event);
    if (o.note) L.push("Nota: " + o.note);
    return L.join("\n");
  };

  return BRAND;
});
