// Commands/ai.js - AI with Groq - 30 cmds - Fixed models + key
const axios = require("axios");

// ─── FIX: Read key + model EVERY time, not once at top ───
function getKey() { return process.env.GROQ_API_KEY || globalThis.GROQ_API_KEY || ""; }
const FALLBACK_MODELS = [
  process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3-32b"
];

async function groq(prompt, system = "You are FACELESS X MD, a helpful WhatsApp bot. Reply short, clear, in simple English. Use emojis.") {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");

  let lastError = null;
  for (const model of [...new Set(FALLBACK_MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions", {
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        temperature: 0.7,
        max_tokens: 800
      }, { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 30000 });
      const out = r.data?.choices?.[0]?.message?.content?.trim();
      if (!out) continue;
      console.log(`[AI OK] Model: ${model}`);
      return out;
    } catch (e) {
      lastError = e;
      const status = e.response?.status;
      console.log(`[AI FAIL] ${model} -> ${status} ${e.response?.data?.error?.message || e.message}`);
      if (status === 401) throw new Error("INVALID_GROQ_KEY");
      if (status === 404 || status === 400) continue; // Model dead -> try next
      if (status === 429) throw new Error("GROQ_RATE_LIMIT");
    }
  }
  throw lastError || new Error("GROQ_ALL_FAILED");
}

module.exports = {
  name: "ai",
  // FIX: Removed "chat" alias - it was clashing with chatbot.js
  aliases: ["gpt", "ask", "groq"],
  desc: "AI cmds with Groq - 30 cmds",
  category: "AI",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const list = `┏━━━━━━━━━━━━━━━━━❍\n┃ 🤖 *AI MENU - 30 CMDS*\n┃ ✧ *FACELESS X MD - GROQ*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ *💬 CHAT*\n┃ ├╼⟡ .ai ai <q>\n┃ ├╼⟡ .ai gpt <q>\n┃ ├╼⟡ .ai chat <q>\n┃ ├╼⟡ .ai ask <q>\n┃ ├╼⟡ .ai explain <topic>\n┃\n┃ *✍️ WRITE*\n┃ ├╼⟡ .ai story <topic>\n┃ ├╼⟡ .ai poem <topic>\n┃ ├╼⟡ .ai essay <topic>\n┃ ├╼⟡ .ai caption <topic>\n┃ ├╼⟡ .ai letter <topic>\n┃ ├╼⟡ .ai email <topic>\n┃ ├╼⟡ .ai cv <name>\n┃ ├╼⟡ .ai business <idea>\n┃\n┃ *💻 CODE*\n┃ ├╼⟡ .ai code <task>\n┃ ├╼⟡ .ai debug <code>\n┃ ├╼⟡ .ai summarize <text>\n┃ ├╼⟡ .ai translate2 <text>\n┃\n┃ *🎉 FUN AI*\n┃ ├╼⟡ .ai roast2 @user\n┃ ├╼⟡ .ai pickup\n┃ ├╼⟡ .ai song2 <topic>\n┃ ├╼⟡ .ai rap <topic>\n┃ ├╼⟡ .ai joke2\n┃\n┃ *🧠 HELP*\n┃ ├╼⟡ .ai advice <topic>\n┃ ├╼⟡ .ai idea <topic>\n┃ ├╼⟡ .ai name <topic>\n┃ ├╼⟡ .ai quiz <topic>\n┃ ├╼⟡ .ai test <topic>\n┃ ├╼⟡ .ai tutor <topic>\n┃\n┃ *🖼️ IMAGE PROMPT (text only)*\n┃ ├╼⟡ .ai imagine <prompt> - Describe image\n┃ └╼⟡ .ai image <prompt> - Describe image\n┗━━━━━━━━━━━━━━━━━❍\n┃ ⚠️ .ai imagine NO generate real image - only write prompt for image generator\n┗━━━━━━━━━━━━━━━━━❍`;

    if (sub === "list" || sub === "help") return reply(list);
    if (!text && !["pickup", "joke2"].includes(sub)) return reply(`Usage: .ai ${sub} <your text>\n\n${list}`);
    if (!getKey()) return reply("❌ No GROQ key.\n1. Go to console.groq.com\n2. Create API key\n3. Put in .env: GROQ_API_KEY=gsk_...\n4. Restart bot\n⚠️ Never paste key inside file - use .env only.");

    try {
      await reply("⏳ Thinking...");
      let prompt = "", system = undefined;
      if (["ai", "gpt", "chat", "ask"].includes(sub)) prompt = text;
      else if (sub === "explain") prompt = `Explain this in simple way, step by step: ${text}`;
      else if (sub === "story") prompt = `Write a short interesting story about: ${text}. Max 300 words.`;
      else if (sub === "poem") prompt = `Write a beautiful short poem about: ${text}`;
      else if (sub === "essay") prompt = `Write a short school essay about: ${text}. Simple English, 250 words.`;
      else if (sub === "caption") prompt = `Give 5 cool WhatsApp / Instagram captions for: ${text}. With emojis and hashtags.`;
      else if (sub === "letter") prompt = `Write a formal / friendly letter about: ${text}`;
      else if (sub === "email") prompt = `Write a professional email about: ${text}`;
      else if (sub === "cv") prompt = `Write a short CV / bio for a person named: ${text}. For WhatsApp bot user.`;
      else if (sub === "business") prompt = `Give a business plan idea for: ${text}. In Nigeria, low budget, step by step.`;
      else if (sub === "code") { prompt = `Write code for: ${text}. Give only code + short explanation.`; system = "You are a coding expert. Reply with clean code."; }
      else if (sub === "debug") { prompt = `Find bug and fix this code:\n${text}`; system = "You are a coding expert."; }
      else if (sub === "summarize") prompt = `Summarize this in short bullet points:\n${text}`;
      else if (sub === "translate2") prompt = `Translate this to English, Pidgin, and Yoruba if possible:\n${text}`;
      else if (sub === "roast2") prompt = `Roast this person playfully, funny, NO slur, NO hate, NO insult about body/race/family: ${text}. Keep it funny and light.`;
      else if (sub === "pickup") prompt = `Give 5 funny sweet pickup lines. Clean, no dirty.`;
      else if (sub === "song2") prompt = `Write short song lyrics about: ${text}. Catchy chorus.`;
      else if (sub === "rap") prompt = `Write a short funny rap about: ${text}. 8 bars.`;
      else if (sub === "joke2") prompt = `Tell one funny clean joke.`;
      else if (sub === "advice") prompt = `Give good practical advice about: ${text}. Short, real, helpful.`;
      else if (sub === "idea") prompt = `Give 10 creative ideas for: ${text}`;
      else if (sub === "name") prompt = `Give 10 cool names for: ${text}`;
      else if (sub === "quiz") prompt = `Make a 5 question quiz about: ${text}. With answers at end.`;
      else if (sub === "test") prompt = `Make a 5 question test about: ${text}. With answers.`;
      else if (sub === "tutor") prompt = `Teach me like a teacher, step by step, simple: ${text}`;
      else if (sub === "imagine" || sub === "image") prompt = `Describe an image in detail for AI image generator: ${text}. No real image, only description.`;
      else return reply(`❌ Unknown AI.\n${list}`);

      const out = await groq(prompt, system);
      if (sub === "imagine" || sub === "image") return reply(`🖼️ *IMAGE PROMPT (text only)*\n\n${out}\n\n⚠️ Copy this prompt to an image generator to get real image.`);
      return reply(`🤖 *FACELESS X AI*\n\n${out}`);
    } catch (e) {
      console.log("[GROQ ERROR]", e.response?.data || e.message);
      if (e.message === "INVALID_GROQ_KEY") return reply("❌ Groq key invalid. Get new key at console.groq.com, put in .env, restart.");
      if (e.message === "GROQ_RATE_LIMIT") return reply("❌ Groq rate limit, wait 1 min and try again.");
      if (e.message === "NO_GROQ_KEY") return reply("❌ No GROQ key in .env");
      return reply(`❌ Groq error: ${e.response?.data?.error?.message || e.message}\nCheck your GROQ_API_KEY in .env`);
    }
  }
};
