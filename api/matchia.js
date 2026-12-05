/* POST /api/matchia — Match·IA agent loop. Streams NDJSON events (see README). */
"use strict";
const T = require("./_tools.js");
const { STATIC, live } = require("./_prompt.js");

const RATE = new Map(); // best-effort per-IP limit: 15/min
function limited(ip) {
  const now = Date.now(), w = (RATE.get(ip) || []).filter((t) => now - t < 60000);
  w.push(now); RATE.set(ip, w);
  if (RATE.size > 5000) RATE.clear();
  return w.length > 15;
}

function cleanMessages(raw) {
  const msgs = [];
  for (const m of (Array.isArray(raw) ? raw : []).slice(-16)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    const content = m.content.slice(0, 1200).trim(); if (!content) continue;
    const last = msgs[msgs.length - 1];
    if (last && last.role === m.role) last.content += "\n" + content; else msgs.push({ role: m.role, content });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  return msgs;
}

function provider() {
  const forced = process.env.MATCHIA_PROVIDER;
  if (forced === "nvidia" && process.env.NVIDIA_API_KEY) return "nvidia";
  if (forced === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (forced) return null;
  if (process.env.NVIDIA_API_KEY) return "nvidia";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  const prov = provider();
  if (!prov) return res.status(503).json({ error: "not_configured" });
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  if (limited(ip)) return res.status(429).json({ error: "rate_limited" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const channel = body.channel === "voice" ? "voice" : "text";
  const messages = cleanMessages(body.messages);
  if (!messages.length) return res.status(400).json({ error: "no_messages" });
  const state = T.sanitizeState(body.state);
  if (body.state && body.state.cart) state.cart = T.sanitizeState({ cart: body.state.cart }).cart; // the page cart is the source of truth

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Accel-Buffering", "no");
  const emit = (ev) => { try { res.write(JSON.stringify(ev) + "\n"); } catch {} };

  // ---- server guard: placing is decided here, not by the model ----
  const lastUser = messages[messages.length - 1].role === "user" ? messages[messages.length - 1].content : "";
  const tokenAtStart = state.stage === "awaiting_confirmation" ? state.token : null;
  const yes = T.isYes(lastUser);
  const ctx = { state, emit, allowPlace: false };
  if (tokenAtStart && yes) {
    ctx.allowPlace = true;
    const r = T.run("place_order", { token: tokenAtStart }, ctx);
    ctx.allowPlace = false;
    if (r.error) console.log(JSON.stringify({ evt: "matchia_place_failed", error: r.error }));
  }
  const guardedRun = (name, input) => {
    if (name === "place_order") {
      ctx.allowPlace = !!tokenAtStart && yes && state.token === tokenAtStart && state.stage === "awaiting_confirmation";
      const r = T.run(name, input, ctx); ctx.allowPlace = false; return r;
    }
    return T.run(name, input, ctx);
  };

  let wrote = "";
  const writeText = (t) => { if (!t) return; wrote += t; emit({ type: "text", text: t }); };
  const roundBreak = () => { if (wrote && /[.!?…)😀-🙏🍔🔥✨❤️]\s*$/u.test(wrote)) writeText("\n\n"); };

  try {
    if (prov === "anthropic") await runAnthropic();
    else await runNvidia();
  } catch (err) {
    console.error(JSON.stringify({ evt: "matchia_error", name: err && err.name, status: err && err.status, message: String(err && err.message).slice(0, 300) }));
    emit({ type: "error", kind: err && err.status === 429 ? "rate_limited" : "upstream" });
  }
  emit({ type: "state", state });
  res.end();

  async function runAnthropic() {
    const mod = require("@anthropic-ai/sdk");
    const Anthropic = mod.default || mod;
    const client = new Anthropic();
    const voice = channel === "voice";
    const model = voice ? process.env.MATCHIA_VOICE_MODEL || "claude-haiku-5-5" : process.env.MATCHIA_MODEL || "claude-sonnet-5-5";
    const tools = T.TOOLS.map((t, i) => (i === T.TOOLS.length - 1 ? Object.assign({}, t, { cache_control: { type: "ephemeral" } }) : t));
    const convo = messages.map((m) => ({ role: m.role, content: m.content }));
    for (let round = 0; round < 6; round++) {
      const params = {
        model, max_tokens: voice ? 1024 : 2048, tools,
        system: [{ type: "text", text: STATIC, cache_control: { type: "ephemeral" } }, { type: "text", text: live(state, channel) }],
        messages: convo,
        output_config: { effort: "low" },
      };
      if (/^claude-(sonnet-5-5|opus-5-5|fable)/.test(model)) { params.betas = ["server-side-fallback-2026-07-01"]; params.fallbacks = "default"; }
      if (round) roundBreak();
      const stream = params.betas ? client.beta.messages.stream(params) : client.messages.stream(params);
      stream.on("text", writeText);
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal") { if (!wrote) writeText("Uy, eso no lo puedo responder. ¿Te ayudo con tu pedido? 🍔"); return; }
      const uses = msg.content.filter((b) => b.type === "tool_use");
      if (msg.stop_reason !== "tool_use" || !uses.length) return;
      convo.push({ role: "assistant", content: msg.content });
      convo.push({ role: "user", content: uses.map((u) => ({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(guardedRun(u.name, u.input)) })) });
    }
  }

  async function runNvidia() {
    const mod = require("openai");
    const OpenAI = mod.default || mod;
    const client = new OpenAI({ apiKey: process.env.NVIDIA_API_KEY, baseURL: "https://integrate.api.nvidia.com/v1" });
    const model = process.env.MATCHIA_NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
    const tools = T.TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
    const convo = [{ role: "system", content: STATIC + "\n\n" + live(state, channel) }].concat(messages);
    for (let round = 0; round < 6; round++) {
      if (round) roundBreak();
      const stream = await client.chat.completions.create({ model, messages: convo, tools, stream: true, max_tokens: 1024, temperature: 0.4 });
      const calls = []; let text = "";
      for await (const chunk of stream) {
        const d = chunk.choices && chunk.choices[0] && chunk.choices[0].delta; if (!d) continue;
        if (d.content) { text += d.content; writeText(d.content); }
        for (const tc of d.tool_calls || []) {
          const c = (calls[tc.index] = calls[tc.index] || { id: "", name: "", args: "" });
          if (tc.id) c.id = tc.id; if (tc.function?.name) c.name += tc.function.name; if (tc.function?.arguments) c.args += tc.function.arguments;
        }
      }
      const real = calls.filter(Boolean);
      if (!real.length) return;
      convo.push({ role: "assistant", content: text || null, tool_calls: real.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: c.args || "{}" } })) });
      for (const c of real) {
        let input = {}; try { input = JSON.parse(c.args || "{}"); } catch { convo.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify({ error: "INVALID_JSON" }) }); continue; }
        convo.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(guardedRun(c.name, input)) });
      }
    }
  }
};
