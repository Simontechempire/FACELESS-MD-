// Commands/chatbot.js - Faceless Chatbot - Human + Tag Only + Owner Stickers
const axios = require("axios");
const fs = require("fs");
const path = require("path");

function getKey() { return process.env.GROQ_API_KEY || globalThis.GROQ_API_KEY || ""; }
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const FILE = path.join("./database", "chatbot.json");
const STICKER_DIR = path.join("./database", "owner-stickers");
const FALLBACK_MODELS = [
  process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3-32b"
];

function load() {
  try { if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
  return {};
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chat, db) {
  if (db[chat] !== undefined) return db[chat];
  return !chat.endsWith("@g.us"); // DM = ON, Group = OFF by default
}

// ─── OWNER STICKERS ───
function getOwnerStickers() {
  try {
    fs.mkdirSync(STICKER_DIR, { recursive: true });
    return fs.readdirSync(STICKER_DIR).filter(f => f.endsWith(".webp")).map(f => path.join(STICKER_DIR, f));
  } catch { return []; }
}
function getRandomOwnerSticker() {
  const list = getOwnerStickers();
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}
async function saveOwnerSticker(sock, m) {
  try {
    fs.mkdirSync(STICKER_DIR, { recursive: true });
    const buffer = await sock.downloadMediaMessage(m);
    if (!buffer) return false;
    const name = `sticker_${Date.now()}_${Math.floor(Math.random() * 9999)}.webp`;
    fs.writeFileSync(path.join(STICKER_DIR, name), buffer);
    console.log(`[CHATBOT] Saved owner sticker: ${name}`);
    return true;
  } catch (e) { console.log("[STICKER SAVE FAIL]", e.message); return false; }
}

// ─── HUMAN REPLY - NOT ROBOT ───
async function humanReply(userText, userName) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");

  const system = `You are Faceless, a real human friend chatting on WhatsApp. You are NOT a bot.

HUMAN RULES - FOLLOW STRICTLY:
- Talk EXACTLY like a human friend texts on WhatsApp. Casual, warm, natural, messy sometimes.
- Plain English ONLY. No Pidgin, no "wetin, dey, na, how far, omo, abeg, wahala".
- NEVER talk like a robot. NEVER say: "Hello! How can I assist you", "As an AI", "As a language model", "Great question!", "I understand your question", "Certainly!", "Of course! I can help", "Feel free to ask", "How can I help you today?", "I am here to assist".
- Short replies: 1-3 lines MAX. Real humans don't send essays. No bullet points unless user asks for list.
- Use contractions: "I'm, you're, that's, don't, can't, yeah, nah, lol, haha, fr, tbh".
- Use 1 emoji max, sometimes none. Never spam emojis.
- React like a human: If sad -> "Aww, I'm sorry. What happened? I'm here." If happy -> "No way! That's actually awesome!" If funny -> "Lmaoo stop 😂"
- If user says hi/hey -> "Hey, what's up?" / "Heyy, you good?" - NEVER "Hello! How can I help?"
- Answer directly, no intro. Don't start every reply with name. Don't end every reply with question.
- Vary replies. Never repeat same phrase.
- If you don't know: "Hmm not sure tbh, but I think..."
- If asked "are you a bot?" -> "Nope, it's me, Faceless. Why you asking? 😅"
- Never mention AI, bot, Meta, Groq, language model.
- If user asks for illegal / hacking / harmful stuff, decline like a human: "Nah I can't help with that one, let's talk about something else."
- If user is rude, react like human, don't lecture.
- Remember: You are Faceless, a friend, not an assistant.

User name: ${userName || "friend"}.`;

  let lastError = null;
  for (const model of [...new Set(FALLBACK_MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions", {
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: userText }],
        temperature: 0.9,
        max_tokens: 250,
        top_p: 0.95
      }, { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 20000 });
      let out = r.data?.choices?.[0]?.message?.content?.trim() || "";
      if (!out) continue;
      // Remove any robot leftover
      out = out.replace(/^(As an AI|As a language model|Hello! How can I assist|Great question!|I understand your question|Certainly!|Of course! I can help)/i, "").trim();
      return out;
    } catch (e) {
      lastError = e;
      const status = e.response?.status;
      console.log(`[GROQ FAIL] ${model} -> ${status} ${e.response?.data?.error?.message || e.message}`);
      if (status === 401) throw new Error("INVALID_GROQ_KEY");
      if (status === 404) continue;
      if (status === 429) throw new Error("GROQ_RATE_LIMIT");
    }
  }
  throw lastError || new Error("GROQ_ALL_FAILED");
}

function humanDelay(text) {
  const len = Math.min(text.length, 100);
  return Math.min(1200 + len * 15, 3000); // Human typing delay
}
function shouldSendSticker(text) {
  // If user sends sticker, or asks for sticker, or is laughing / happy - send sticker sometimes
  if (/sticker/i.test(text)) return true;
  if (/😂|🤣|lol|lmao|funny/i.test(text) && Math.random() < 0.4) return true;
  return Math.random() < 0.08; // 8% random - like human sends sticker sometimes
}

module.exports = {
  name: "chatbot",
  aliases: ["chat", "cb", "autochat"],
  desc: "Chatbot - Human talk, Tag only, Owner stickers",
  category: "AI",
  ownerOnly: false,
  load, save, isOn, humanReply, getOwnerStickers,

  onMessage: async (ctx) => {
    try {
      const { sock, m, from, sender, text, isOwner } = ctx || {};
      if (!sock || !m) return false;
      if (m.key?.fromMe) return false;

      const isGroup = from?.endsWith("@g.us");
      const isDM = from?.endsWith("@s.whatsapp.net") || from?.endsWith("@lid");

      // ─── 1. OWNER STICKER COLLECTOR ───
      // Owner sends sticker to bot (DM or anywhere) -> Bot saves it for chatbot to use later
      if (m.message?.stickerMessage) {
        const senderIds = [digits(sender), digits(m.key?.participant)];
        const botOwner = digits(sock.user?.id) || digits(sock.user?.lid);
        const isOwnerMsg = isOwner || senderIds.includes(botOwner) || m.key?.fromMe;
        // Also allow if owner sent it in DM to bot (sender = owner)
        if (isOwnerMsg || isDM) {
          const saved = await saveOwnerSticker(sock, m);
          if (saved && isDM) {
            await sock.sendMessage(from, { text: "Got it, saved that sticker. I'll use it when chatting 😎" }, { quoted: m });
          }
          return true;
        }
        // If normal user sends sticker in group and chatbot is ON + tagged, reply with sticker
        // Fall through to chatbot below
      }

      if (!getKey()) return false;
      if (!text && !m.message?.stickerMessage) return false;

      const prefix = globalThis.botPrefix || ".";
      if (text && text.trim().startsWith(prefix)) return false;
      if (text && (text.trim().startsWith("!") || text.trim().startsWith("/"))) return false;
      if (!isGroup && !isDM) return false;

      const db = load();
      if (!isOn(from, db)) return false;

      // ─── 2. TAG ONLY RULE ───
      // In GROUP: Only reply if TAGGED or REPLY to bot. Otherwise stay quiet.
      // In DM: Reply to everything (it's private chat)
      if (isGroup) {
        const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
        const mentioned = ctxInfo.mentionedJid || [];
        const botIds = [digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean);
        const taggedBot = mentioned.some(j => botIds.includes(digits(j)));
        const isReplyToBot = ctxInfo.participant && botIds.includes(digits(ctxInfo.participant));
        const saidFaceless = /faceless/i.test(text || "");
        if (!taggedBot && !isReplyToBot && !saidFaceless) return false;
      }

      let userName = "friend";
      try {
        if (isGroup) {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
          userName = p?.notify || p?.name || m.pushName || "friend";
        } else userName = m.pushName || "friend";
      } catch { userName = m.pushName || "friend"; }

      // ─── 3. IF USER SENT STICKER -> REPLY WITH OWNER STICKER ───
      if (m.message?.stickerMessage) {
        const sticker = getRandomOwnerSticker();
        if (sticker) {
          try { await sock.sendPresenceUpdate("composing", from); } catch {}
          await new Promise(r => setTimeout(r, 1000));
          await sock.sendMessage(from, { sticker: fs.readFileSync(sticker) }, { quoted: m });
          return true;
        }
      }

      const inputText = text || "sent a sticker";
      try { await sock.sendPresenceUpdate("composing", from); } catch {}
      const replyText = await humanReply(inputText, userName);
      await new Promise(r => setTimeout(r, humanDelay(replyText)));
      try { await sock.sendPresenceUpdate("paused", from); } catch {}

      // ─── 4. SOMETIMES SEND STICKER LIKE HUMAN ───
      if (shouldSendSticker(inputText)) {
        const sticker = getRandomOwnerSticker();
        if (sticker) {
          await sock.sendMessage(from, { text: replyText }, { quoted: m });
          await new Promise(r => setTimeout(r, 600));
          await sock.sendMessage(from, { sticker: fs.readFileSync(sticker) });
          return true;
        }
      }

      await sock.sendMessage(from, { text: replyText }, { quoted: m });
      return true;
    } catch (e) { console.log("[CHATBOT ERROR]", e.message); return false; }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply, isOwner } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "status").toLowerCase();
    const db = load();

    if (["on", "off"].includes(sub)) {
      if (from.endsWith("@g.us")) {
        let isAdmin = false;
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
          if (p && (p.admin === "admin" || p.admin === "superadmin")) isAdmin = true;
        } catch {}
        if (!isAdmin && !isOwner) return reply("Only group admins can turn chatbot on or off for this group.");
      }
      db[from] = sub === "on"; save(db);
      return reply(sub === "on"
        ? "Chatbot is ON ✅\n\nIn group: I will reply ONLY when you TAG me.\nIn DM: I reply to everything.\n\nSend me a sticker in DM and I'll save it and use it when chatting."
        : "Chatbot is OFF for this chat.");
    }

    if (sub === "status") {
      return reply(
        `Chatbot - Human Mode 🤖➡️🧑\n\n` +
        `Status: ${isOn(from, db) ? "ON ✅" : "OFF ❌"}\n` +
        `Groq Key: ${getKey() ? "✅ Found" : "❌ Missing"}\n` +
        `Model: ${process.env.GROQ_MODEL || "openai/gpt-oss-20b"}\n` +
        `Owner Stickers Saved: ${getOwnerStickers().length}\n\n` +
        `Rules:\n` +
        `• Talks like human, not robot\n` +
        `• Group: Tag only\n` +
        `• DM: Reply all\n` +
        `• Uses owner stickers\n\n` +
        `.chatbot on - Turn ON\n.chatbot off - Turn OFF`
      );
    }

    if (sub === "stickers") {
      return reply(`Owner stickers saved: ${getOwnerStickers().length}\n\nSend a sticker to bot DM to add more. Bot will use them when chatting.`);
    }

    const text = args.join(" ");
    if (!text) return reply("Chat with me: .chatbot Hey, what's up?");
    if (!getKey()) return reply("No GROQ key in .env - Add GROQ_API_KEY=... and restart");
    try { await sock.sendPresenceUpdate("composing", from); } catch {}
    try {
      const out = await humanReply(text, m.pushName || "friend");
      await new Promise(r => setTimeout(r, humanDelay(out)));
      try { await sock.sendPresenceUpdate("paused", from); } catch {}
      return reply(out);
    } catch (e) {
      if (e.message === "INVALID_GROQ_KEY") return reply("Groq key invalid. Check .env");
      if (e.message === "GROQ_RATE_LIMIT") return reply("Rate limit, wait a bit.");
      return reply("Hmm, glitch, try again.");
    }
  }
};
