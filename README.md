# Burger Match · sitio web + Match·IA

Sitio de **Burger Match** (smash burgers, Santa Cruz de la Sierra) con carrito, embudo de pedidos por WhatsApp en 4 pasos y **Match·IA**, un asistente de pedidos con herramientas y modo voz.

Producción: https://burgermatchbolivia-new.vercel.app

## Stack

- Sitio estático sin build: `index.html`, `css/styles.css`, `js/app.js`.
- `js/data.js`: **única fuente de verdad** (menú, precios, sucursales, horarios, WhatsApp, historia). La usan el sitio, el asistente y los tests, con la fuente pública de cada dato comentada al lado.
- `api/matchia.js`: función serverless de Vercel (Node ≥ 20) con el loop del asistente.
- Fotos y videos: contenido real de [@burgermatch_bo](https://www.instagram.com/burgermatch_bo/), descargado y optimizado en `assets/`. Nada generado por IA ni de stock.

## Funciones

- Ticker, header con menú en píldora, carrusel de 4 promos (Big Bag, Big Match, La Melosa, Hacela combo) con autoplay, swipe y video solo en el banner activo.
- "¿Dónde querés tu pedido?" (delivery / pick-up + sucursal con estado en vivo).
- Menú oficial con pestañas, simple/doble y botón **+** al carrito.
- Combos, destacados, reels, Burger Matchers Club, historia y feed de Instagram.
- **Embudo de WhatsApp en 4 pasos** (delivery, pick-up, mesa/evento o consulta) con un celular que muestra el mensaje en vivo. Al enviar abre `wa.me/<número de la sucursal elegida>` con el pedido armado y un código `BM-XXXXX`.
- **Mi Match**: los últimos 3 pedidos quedan en el dispositivo; Match·IA los ofrece como "lo de siempre".
- Sucursales con estado (abierto / cierra pronto / abre HH:MM), refrescado cada minuto en hora de Bolivia.
- Animaciones: texto que entra palabra por palabra, imágenes con revelado por recorte, parallax, frase gigante que se mueve con el scroll, precios que cuentan, botones magnéticos, tarjetas con inclinación 3D. Todo respeta `prefers-reduced-motion`.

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
- **Alérgenos** de cada producto.
- Si los precios del menú (tomados del menú de BM Equipetrol) son iguales en todas las sucursales.

## Próximos pasos sugeridos

1. Backend Supabase: pedidos con código, página "Seguí tu burger" y panel `/admin` (cocina, sucursales, CRM). Ya está todo preparado para enchufarlo.
2. Pagos con QR en el chat.
3. Bot de WhatsApp Business con el mismo cerebro de Match·IA.
