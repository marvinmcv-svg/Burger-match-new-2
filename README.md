# Burger Match · sitio web + Match·IA

Sitio de **Burger Match** (smash burgers, Santa Cruz de la Sierra) con carrito, embudo de pedidos por WhatsApp en 4 pasos y **Match·IA**, un asistente de pedidos con herramientas y modo voz.

Producción: https://burgermatchbolivia-new.vercel.app

## Stack

- Sitio estático sin build: `index.html`, `css/styles.css`, `js/app.js`.
- `js/data.js`: **única fuente de verdad** (menú, precios, sucursales, horarios, WhatsApp, historia). La usan el sitio, el asistente y los tests, con la fuente pública de cada dato comentada al lado.
- `api/matchia.js`: función serverless de Vercel (Node ≥ 20) con el loop del asistente.
- Fotos y videos: contenido real de [@burgermatch_bo](https://www.instagram.com/burgermatch_bo/), descargado y optimizado en `assets/`. Nada generado por IA ni de stock.

## Funciones

- **Marca en amarillo y negro** (`#FFDF01` del logo + negro). El rojo de la Big Bag queda solo como acento puntual (etiqueta "Nueva", errores).
- **Hero sin carrusel**: titular gigante, reel de la Big Match smasheándose, torre de clásicas y una barra rápida "Delivery / Pick-up + sucursal".
- **Lo nuevo** en grilla tipo bento: Big Bag, La Melosa, Hacela combo y Big Match.
- **Menú con fotos reales** (Cheese, Bacon Cheese, Americana, Big Match, La Melosa, Chicken Tenders, Papas) sacadas de los reels; el resto con tarjeta tipográfica de marca.
- **Pestaña Combos**: cada burger en combo (papas regular + gaseosa, +Bs 22) con su precio simple y doble listo para agregar.
- **Ficha de producto**: simple/doble, "Hacela combo", cantidad y total en vivo.
- **Checkout en una sola pantalla**: carrito con sugerencia de combo, delivery o pick-up, sucursal con estado en vivo, horarios disponibles (lo antes posible o cada 30 min dentro del horario), nombre, WhatsApp, dirección o ubicación GPS, nota. Recuerda tus datos si lo aceptás. Abre WhatsApp de la sucursal con el pedido y un código `BM-XXXXX`.
- **Barra flotante de pedido** con cantidad y total; "Repetir lo de siempre".
- **Mesa o evento**: formulario corto que va al WhatsApp de la sucursal.
- **Sucursales** con mapa (OpenStreetMap), estado, "Pedir acá", WhatsApp y "Cómo llegar"; fotos de adentro de BM.
- **Avisos y legal**: banner de privacidad que pide consentimiento, páginas `/terminos` y `/privacidad`, avisos de precios, imágenes referenciales, alérgenos, delivery/pagos, IA y WhatsApp/Meta en menú, checkout, chat y footer.
- **Rendimiento**: sin listeners de scroll (IntersectionObserver), barra de progreso con CSS scroll-driven, sin backdrop-filter ni blend modes en áreas grandes, videos solo mientras se ven. Scroll medido a 60 fps (p95 16 ms) en desktop.

## Match·IA

`POST /api/matchia` con `{ messages, state, channel: "text" | "voice" }`. Responde NDJSON, un evento por línea:

| Evento | Qué hace la página |
|---|---|
| `text` | agrega texto a la burbuja del bot |
| `cart` | reemplaza el carrito de la página (drawer, contador, embudo) |
| `options` | botones de respuesta rápida |
| `readback` | tarjeta-recibo + "Sí, confirmar / Cambiar algo" |
| `location` | botón "📍 Compartir mi ubicación" |
| `order` | botón verde "Enviar por WhatsApp a BM …" y guarda en Mi Match |
| `handoff` | botón "Hablar con BM …" por WhatsApp |
| `state` | guarda el estado de la conversación |
| `error` | mensaje amable con links al menú y al embudo |

- Las herramientas (`api/_tools.js`) calculan **todo** precio, total, ahorro de combo, horario y pedido. El modelo nunca hace cuentas.
- El servidor decide cuándo se envía un pedido: solo después de mostrar el resumen y recibir un "sí" claro en el turno siguiente. Un segundo "sí" no duplica el pedido.
- Modelos: `claude-sonnet-5-5` para texto y `claude-haiku-5-5` para voz, con prompt caching del prompt estático.
- Voz: Web Speech API del navegador (es-BO), manos libres, interrumpir tocando el mic.
- **Sin API key, el chat muestra "Match·IA se está preparando 🛠️"** y el sitio funciona igual.

### Variables de entorno (Vercel → Project → Settings → Environment Variables, luego redeploy)

| Variable | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` | key de Claude (activa Match·IA) |
| `MATCHIA_MODEL` / `MATCHIA_VOICE_MODEL` | opcional, cambia los modelos de texto / voz |
| `NVIDIA_API_KEY` + `MATCHIA_NVIDIA_MODEL` | opcional, usar NVIDIA NIM en lugar de Claude |
| `MATCHIA_PROVIDER` | opcional, fuerza `anthropic` o `nvidia` |

### Enseñarle palabras nuevas

Cada búsqueda sin resultado queda en los logs de la función como `{"evt":"matchia_miss",...}`. Agregá la palabra a `SYNONYMS` en `api/_tools.js` y un caso en `tests/tools.test.js`.

## Correr local

```bash
npm install
npm test
npx vercel dev
```

## Actualizar contenido

Editá `js/data.js` (precios, ítems, sucursales, horarios). Los precios que aparecen escritos en los banners del carrusel (`index.html`: Big Match 68, combo +22) se actualizan a mano.

## Necesita datos del dueño

Esto no es público, así que no está en el sitio ni en el asistente:

- **Precio de La Melosa** y del **Combo Big Bag** (y qué 3 burgers trae). Hoy se piden "con precio a confirmar". Agregalos en `js/data.js`.
- **Precio de la Salty Pie / La Champi** si vuelven al menú.
- **Costo de delivery** y zonas de cobertura.
- **Medios de pago** aceptados.
- **Número de call center** general (hoy las consultas generales van a BM Equipetrol).
- **Fotos de cada local** (fachada o interior) para las tarjetas de sucursales: agregalas como `photo` en `js/data.js`.
- **Razón social / NIT** si querés que figuren en Términos y Privacidad, y una revisión legal de esos textos.
- **Alérgenos** de cada producto.
- Si los precios del menú (tomados del menú de BM Equipetrol) son iguales en todas las sucursales.

## Próximos pasos sugeridos

1. Backend Supabase: pedidos con código, página "Seguí tu burger" y panel `/admin` (cocina, sucursales, CRM). Ya está todo preparado para enchufarlo.
2. Pagos con QR en el chat.
3. Bot de WhatsApp Business con el mismo cerebro de Match·IA.
