"use strict";
// Original lines in Burger Match's voice. One line, playful, then back to ordering.
const LINES = {
  greeting: [
    "¡Hola! Soy Match·IA 🍔 ¿Qué se te antoja hoy?",
    "¡Buenas! La plancha ya está caliente (!!!) ¿Qué te armo?",
    "¡Hola! Decime qué burger querés y yo me encargo del resto.",
  ],
  order_confirmed: [
    "¡Listo! Tocá el botón verde y tu pedido vuela a la sucursal 🔥",
    "¡Match perfecto! Solo falta que lo envíes por WhatsApp.",
  ],
  big_order: ["¡Eso es un banquete! Lo armamos con todo cariño."],
  late_night: ["Antojo nocturno detectado 🌙 Cerramos a las 23:00, vamos rápido."],
  rain: ["Día de lluvia = día de burger y delivery. Te lo llevamos."],
  voice_listening: ["Te escucho, decime tu pedido."],
};
const EGGS = {
  robot: "Soy una IA, sí, pero con corazón de cheddar derretido. ¿Seguimos con tu pedido?",
  joke: "¿Por qué la burger no fue al gimnasio? Porque ya estaba bien smasheada 😅 ¿Te armo una?",
  favorite: "No puedo elegir, pero la Big Match tiene a medio Santa Cruz enamorado. ¿Te tienta?",
  sing: "Yo no canto, pero la plancha hace un tsss que es música pura 🎶 ¿Qué pedimos?",
  sad: "Una burger no arregla todo, pero ayuda bastante. ¿Te preparo algo rico?",
};
function pick(tag, seen = []) {
  const list = LINES[tag] || [];
  const fresh = list.filter((l) => !seen.includes(l));
  return (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))] || "";
}
module.exports = { LINES, EGGS, pick };
