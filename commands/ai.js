"use strict";
// ============================================================
// FACELESS X MD - AI with Groq - 30 Commands
// Arranged: Chat | Write | Code | Fun | Help | Image
// Key: GROQ_API_KEY in .env only - never inside file
// ============================================================

const axios = require("axios");

// ------------------------------------------------------------
// 1. CONFIG
// ------------------------------------------------------------
function getKey() {
  return process.env.GROQ_API_KEY || globalThis.GROQ_API_KEY || "";
}

const FALLBACK_MODELS = [
  process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3-32b",
];

const DEFAULT_SYSTEM =
  "You are FACELESS X MD, a helpful WhatsApp bot. Reply short, clear, in simple English. Use emojis.";

// ------------------------------------------------------------
// 2. GROQ CALL - Tries models in order
// ------------------------------------------------------------
async function groq(prompt, system = DEFAULT_SYSTEM) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");

  let lastError = null;
  for (const model of [...new Set(FALLBACK_MODELS)]) {
    try {
      const r = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 800,
        },
        {
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          timeout: 30000,
        }
      );
      const out = r.data?.choices?.[0]?.message?.content?.trim();
      if (!out) continue;
      console.log(`[AI OK] Model: ${model}`);
      return out;
    } catch (e) {
      lastError = e;
      const status = e.response?.status;
      console.log(`[AI FAIL] ${model} -> ${status} ${e.response?.data?.error?.message || e.message}`);
      if (status === 401) throw new Error("INVALID_GROQ_KEY");
      if (status === 404 || status === 400) continue;
      if (status === 429) throw new Error("GROQ_RATE_LIMIT");
    }
  }
  throw lastError || new Error("GROQ_ALL_FAILED");
}

// ------------------------------------------------------------
// 3. COMMANDS - Grouped, one place only
// ------------------------------------------------------------
// Format: name: { group, prompt: (text) => string, system?, needText: true/false }
const COMMANDS = {

  // ----- 💬 CHAT -----
  ai:       { group: "Chat", prompt: (t) => t },
  gpt:      { group: "Chat", prompt: (t) => t },
  ask:      { group: "Chat", prompt: (t) => t },
  explain:  { group: "Chat", prompt: (t) => `Explain this in simple way, step by step: ${t}` },

  // ----- ✍️ WRITE -----
  story:    { group: "Write", prompt: (t) => `Write a short interesting story about: ${t}. Max 300 words.` },
  poem:     { group: "Write", prompt: (t) => `Write a beautiful short poem about: ${t}` },
  essay:    { group: "Write", prompt: (t) => `Write a short school essay about: ${t}. Simple English, 250 words.` },
  caption:  { group: "Write", prompt: (t) => `Give 5 cool WhatsApp / Instagram captions for: ${t}. With emojis and hashtags.` },
  letter:   { group: "Write", prompt: (t) => `Write a formal / friendly letter about: ${t}` },
  email:    { group: "Write", prompt: (t) => `Write a professional email about: ${t}` },
  cv:       { group: "Write", prompt: (t) => `Write a short CV / bio for a person named: ${t}. For WhatsApp bot user.` },
  business: { group: "Write", prompt: (t) => `Give a business plan idea for: ${t}. In Nigeria, low budget, step by step.` },

  // ----- 💻 CODE -----
  code:       { group: "Code", prompt: (t) => `Write code for: ${t}. Give only code + short explanation.`, system: "You are a coding expert. Reply with clean code." },
  debug:      { group: "Code", prompt: (t) => `Find bug and fix this code:\n${t}`, system: "You are a coding expert." },
  summarize:  { group: "Code", prompt: (t) => `Summarize this in short bullet points:\n${t}` },
  translate:  { group: "Code", prompt: (t) => `Translate this to English, Pidgin, and Yoruba if possible:\n${t}` },

  // ----- 🎉 FUN -----
  roast:   { group: "Fun", prompt: (t) => `Roast this person playfully, funny, NO slur, NO hate, NO insult about body/race/family: ${t}. Keep it funny and light.` },
  pickup:  { group: "Fun", prompt: () => `Give 5 funny sweet pickup lines. Clean, no dirty.`, needText: false },
  song:    { group: "Fun", prompt: (t) => `Write short song lyrics about: ${t}. Catchy chorus.` },
  rap:     { group: "Fun", prompt: (t) => `Write a short funny rap about: ${t}. 8 bars.` },
  joke:    { group: "Fun", prompt: () => `Tell one funny clean joke.`, needText: false },

  // ----- 🧠 HELP -----
  advice: { group: "Help", prompt: (t) => `Give good practical advice about: ${t}. Short, real, helpful.` },
  idea:   { group: "Help", prompt: (t) => `Give 10 creative ideas for: ${t}` },
  name:   { group: "Help", prompt: (t) => `Give 10 cool names for: ${t}` },
  quiz:   { group: "Help", prompt: (t) => `Make a 5 question quiz about: ${t}. With answers at end.` },
  test:   { group: "Help", prompt: (t) => `Make a 5 question test about: ${t}. With answers.` },
  tutor:  { group: "Help", prompt: (t) => `Teach me like a teacher, step by step, simple: ${t}` },

  // ----- 🖼️ IMAGE PROMPT (text only) -----
  imagine: { group: "Image", prompt: (t) => `Describe an image in detail for AI image generator: ${t}. No real image, only description.` },
  image:   { group: "Image", prompt: (t) => `Describe an image in detail for AI image generator: ${t}. No real image, only description.` },
};

// ------------------------------------------------------------
// 4. ALIASES - Arranged, no clash with chatbot.js
// ------------------------------------------------------------
// Old confusing names (translate2, roast2, joke2, song2) -> clean names
const ALIASES = {
  chat: "ai",        // .ai chat <q> -> ai
  translate2: "translate",
  roast2: "roast",
  joke2: "joke",
  song2: "song",
};

function resolveSub(raw) {
  const sub = String(raw || "list").toLowerCase();
  if (COMMANDS[sub]) return sub;
  if (ALIASES[sub]) return ALIASES[sub];
  return sub;
}

// ------------------------------------------------------------
// 5. HELP MENU - Arranged by group
// ------------------------------------------------------------
const LIST = `┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *AI MENU - 30 CMDS*
┃ ✧ *FACELESS X MD - GROQ*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *💬 CHAT*
┃ ├╼ .ai ai <q>
┃ ├╼ .ai gpt <q>
┃ ├╼ .ai ask <q>
┃ ├╼ .ai explain <topic>
┃
┃ *✍️ WRITE*
┃ ├╼ .ai story <topic>
┃ ├╼ .ai poem <topic>
┃ ├╼ .ai essay <topic>
┃ ├╼ .ai caption <topic>
┃ ├╼ .ai letter <topic>
┃ ├╼ .ai email <topic>
┃ ├╼ .ai cv <name>
┃ └╼ .ai business <idea>
┃
┃ *💻 CODE*
┃ ├╼ .ai code <task>
┃ ├╼ .ai debug <code>
┃ ├╼ .ai summarize <text>
┃ └╼ .ai translate <text>
┃
┃ *🎉 FUN AI*
┃ ├╼ .ai roast @user
┃ ├╼ .ai pickup
┃ ├╼ .ai song <topic>
┃ ├╼ .ai rap <topic>
┃ └╼ .ai joke
┃
┃ *🧠 HELP*
┃ ├╼ .ai advice <topic>
┃ ├╼ .ai idea <topic>
┃ ├╼ .ai name <topic>
┃ ├╼ .ai quiz <topic>
┃ ├╼ .ai test <topic>
┃ └╼ .ai tutor <topic>
┃
┃ *🖼️ IMAGE PROMPT (text only)*
┃ ├╼ .ai imagine <prompt>
┃ └╼ .ai image <prompt>
┗━━━━━━━━━━━━━━━━━❍
┃ ⚠️ .ai imagine no generate real image - only write prompt
┗━━━━━━━━━━━━━━━━━❍`;

// ------------------------------------------------------------
// 6. MAIN
// ------------------------------------------------------------
module.exports = {
  name: "ai",
  // File aliases - clean, no "chat" clash with chatbot.js
  aliases: ["gpt", "ask", "groq"],
  desc: "AI cmds with Groq - 30 cmds",
  category: "AI",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = resolveSub(args[0]);
    const text = args.slice(1).join(" ").trim();

    if (sub === "list" || sub === "help" || sub === "menu") return reply(LIST);

    const cmd = COMMANDS[sub];
    if (!cmd) return reply(`❌ Unknown AI command.\n${LIST}`);
    if (cmd.needText !== false && !text) return reply(`Usage: .ai ${sub} <your text>\n\n${LIST}`);
    if (!getKey()) {
      return reply(
        "❌ No GROQ key.\n" +
        "1. Go to console.groq.com\n" +
        "2. Create API key\n" +
        "3. Put in .env: GROQ_API_KEY=gsk_...\n" +
        "4. Restart bot\n" +
        "⚠️ Never paste key inside file - use .env only."
      );
    }

    try {
      await reply("⏳ Thinking...");
      const out = await groq(cmd.prompt(text), cmd.system);

      if (sub === "imagine" || sub === "image") {
        return reply(`🖼️ *IMAGE PROMPT (text only)*\n\n${out}\n\n⚠️ Copy this prompt to an image generator to get real image.`);
      }
      return reply(`🤖 *FACELESS X AI*\n\n${out}`);
    } catch (e) {
      console.log("[GROQ ERROR]", e.response?.data || e.message);
      if (e.message === "INVALID_GROQ_KEY") return reply("❌ Groq key invalid. Get new key at console.groq.com, put in .env, restart.");
      if (e.message === "GROQ_RATE_LIMIT") return reply("❌ Groq rate limit, wait 1 min and try again.");
      if (e.message === "NO_GROQ_KEY") return reply("❌ No GROQ key in .env");
      return reply(`❌ Groq error: ${e.response?.data?.error?.message || e.message}\nCheck your GROQ_API_KEY in .env`);
    }
  },
};
