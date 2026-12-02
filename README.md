# Burger Match — sitio web

Sitio one-page para **Burger Match** (smash burgers, Santa Cruz de la Sierra, Bolivia).

- Estático (HTML + CSS + JS, sin build). Todo vive en `public/`.
- Fotos y videos son contenido real de [@burgermatch_bo](https://www.instagram.com/burgermatch_bo/), optimizados (WebP / H.264 sin audio).
- Menú y precios tomados del menú oficial de BM Equipetrol (Linktree).
- Botones de pedido abren el WhatsApp de cada sucursal.

## Local

```bash
npx serve public
```

## Deploy

Proyecto de Vercel `burgermatchbolivia-new` (sin framework, `outputDirectory: public`, ver `vercel.json`).
