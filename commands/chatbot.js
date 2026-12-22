"use strict";
// ============================================================
// FACELESS X MD - CHATBOT V4 FINAL
// ONLY FILE NEEDED: Commands/chatbot.js
// FIXES:
// 1. NO more "what up / lol" - stays on topic (project / gist / subject)
// 2. Real FEMALE voice note only - Joanna / Amy / Emma / Aria, no male voices
// 3. DM = reply all | GC = TAG ONLY
// 4. Rules & Regulations enforced
// 5. Controls per chat: .chatbot on / off / voice / topic / status
// GROQ_API_KEY from Render Env only
// ============================================================

const axios = require("axios");
const fs = require("fs");
const path = require("path");

// ---------------- 1. CONFIG ----------------
function getKey() { return process.env.GROQ_API_KEY || ""; }
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const FILE = path.join("./database", "chatbot.json");
const MEMORY_FILE = path.join("./database", "chatbot-memory.json");
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-20b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];

// FEMALE VOICES ONLY - no Brian / Matthew
const FEMALE_VOICES = ["Joanna", "Amy", "Emma", "Aria", "Kendra", "Salli"];

function loadJson(f, def) { try { if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {} return def; }
function saveJson(f, d) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function load() { return loadJson(FILE, {}); }
function save(d) { saveJson(FILE, d); }

// ---------------- 2. CONTROL - Per Chat ----------------
// DM and GC BOTH OFF by default. Only .chatbot on turns ON for that chat.
function getCfg(chat, db) {
  if (typeof db[chat] === "object") return { on: false, voice: false, topic: "", ...db[chat] };
  if (typeof db[chat] === "boolean") return { on: db[chat], voice: false, topic: "" };
  return { on: false, voice: false, topic: "" };
}
function setCfg(chat, db, patch) { const cur = getCfg(chat, db); db[chat] = { ...cur, ...patch }; save(db); }

// ---------------- 3. TOPIC MEMORY - Stay On Topic ----------------
// Memory shape: { topic, history: [{role, text}] }
function getMemory(chat) { return loadJson(MEMORY_FILE, {})[chat] || { topic: "", history: [] }; }
function saveMemory(chat, mem) { const all = loadJson(MEMORY_FILE, {}); all[chat] = mem; saveJson(MEMORY_FILE, all); }

function detectTopic(text, currentTopic) {
  const lower = text.toLowerCase();
  // "explain what is photosynthesis" / "my project on..." / "gist about..."
  const m = lower.match(/(?:explain what is|what is|explain|project on|project about|gist about|gist on|talk about|discuss|subject|topic)\s*:?\s*(.+)/);
  if (m && m[1] && m[1].length > 2 && m[1].length < 100) {
    return m[1].replace(/please|pls|abeg/gi, "").trim().slice(0, 80);
  }
  // If user says "continue / more / and then" - keep old topic
  if (/^(continue|more|and then|go on|next|explain more|tell me more)/i.test(lower)) return currentTopic;
  return currentTopic;
}
function addMemory(chat, role, text) {
  const mem = getMemory(chat);
  mem.history.push({ role, text: String(text).slice(0, 250) });
  if (mem.history.length > 20) mem.history = mem.history.slice(-20);
  saveMemory(chat, mem);
}

// ---------------- 4. AI REPLY - Stay On Topic, No "what up / lol" ----------------
async function humanReply(userText, userName, chat) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");

  const mem = getMemory(chat);
  const topic = detectTopic(userText, mem.topic);
  if (topic !== mem.topic) { mem.topic = topic; saveMemory(chat, mem); }

  const memPrompt = mem.history.length
    ? `\nPAST CHAT (stay on this):\n${mem.history.map(h => `${h.role}: ${h.text}`).join("\n")}`
    : "";

  const system =
`You are FACELESS X MD chatbot, a real human friend on WhatsApp. You talk like a smart Nigerian youth, NOT a robot.

CURRENT TOPIC: "${topic || "none yet - ask user what topic/project they want"}"
${memPrompt}

STAY ON TOPIC RULES - MUST FOLLOW:
1. If CURRENT TOPIC is set, EVERY reply must be about THAT topic. Do NOT jump to another topic.
2. If user says "explain more / continue / more", continue SAME topic, do not start new gist.
3. If user changes topic clearly ("new topic: ..."), then switch and remember new topic.
4. If topic is project / gist / subject, give real explanation: what it is, why it matters, examples, steps. No fake gist.
5. NEVER reply with only "what up", "what's up", "lol", "lmao", "sup", "hey lol", "haha". Those are BANNED as full replies.
6. If user says "hi/hello", greet ONCE short ("hey, you good?") then ask about their topic/project. Never repeat greeting every message.
7. Short: 1-3 lines most times. Only long if user says "explain well / in detail".
8. Plain English + light Pidgin like user. No "As an AI", "Great question", "Certainly", "How can I assist".
9. 0-1 emoji max. Most replies NO emoji.
10. Vary replies, don't repeat same phrase.

RULES & REGULATIONS - MUST FOLLOW:
1. NO hacking, cracking, bypass, spam tools, boom/crash commands.
2. NO illegal: no fraud, fake documents, drugs, weapons.
3. NO hate, harassment, sexual / explicit content.
4. NO leaking private info, passwords, OTP.
5. If user asks illegal/harmful: reply short human: "nah can't help with that one, let's talk something else." No lecture, no long moral talk.
6. If user asks "are you bot / human?": be honest: "I'm Faceless chatbot, I just talk like him." NEVER claim you are real human owner.
7. Respect user. If user rude, say "lol calm down" ONCE then change topic - do not insult back.
8. Educational purposes only. If unsure, say "hmm not sure tbh".

User: ${userName || "friend"}.`;

  let last = null;
  for (const model of [...new Set(MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions",
        {
          model,
          messages: [{ role: "system", content: system }, { role: "user", content: userText }],
          temperature: 0.7, max_tokens: 350, top_p: 0.95, frequency_penalty: 0.5,
        },
        { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 20000 });
      let out = r.data?.choices?.[0]?.message?.content?.trim() || "";
      if (!out) continue;
      // SAFETY: If AI still returns only "what up / lol", fix it
      const bad = /^(what'?s? up|what up|lol|lmao|sup|hey+|haha+)[\s!?.]*$/i;
      if (bad.test(out)) {
        out = topic
          ? `We still dey on ${topic} — wetin you wan know about am again? Explain more or ask specific question.`
          : `Hey, you good? Wetin be the topic / project you wan make we discuss?`;
      }
      return out;
    } catch (e) {
      last = e;
      const st = e.response?.status;
      if (st === 401) throw new Error("INVALID_GROQ_KEY");
      if (st === 404) continue;
      if (st === 429) throw new Error("GROQ_RATE_LIMIT");
    }
  }
  throw last || new Error("GROQ_ALL_FAILED");
}

// ---------------- 5. FEMALE VOICE NOTE - REAL, NO MALE ----------------
async function sendFemaleVoice(sock, from, m, text) {
  // Clean for TTS: no markdown, no links, max 500 chars
  const clean = String(text).replace(/[*_~`#]/g, "").replace(/https?:\/\/\S+/g, "").trim().slice(0, 500);
  if (!clean) return false;
  // Pick ONE female voice per message - stable, not random male
  const voice = FEMALE_VOICES[Math.floor(Math.random() * FEMALE_VOICES.length)];
  try {
    // StreamElements TTS - female voices
    const r = await axios.get(
      `https://api.streamelements.com/kappa/v2/speech?voice=${voice}&text=${encodeURIComponent(clean)}`,
      { responseType: "arraybuffer", timeout: 20000 }
    );
    const buf = Buffer.from(r.data);
    if (buf.length < 500) throw new Error("TTS empty");
    // ptt:true = VOICE NOTE, not normal audio
    await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
    return true;
  } catch (e) {
    console.log("[VN FAIL - Female TTS]", e.message);
    // Fallback: Google TTS - also female for en
    try {
      const chunk = clean.slice(0, 180);
      const r2 = await axios.get(
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(chunk)}`,
        { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } }
      );
      const buf2 = Buffer.from(r2.data);
      if (buf2.length < 500) return false;
      await sock.sendMessage(from, { audio: buf2, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      return true;
    } catch (e2) { console.log("[VN FAIL - Google]", e2.message); return false; }
  }
}

// ---------------- 6. AUTO-REPLY - DM + GC TAG ONLY ----------------
async function onMessage(ctx) {
  try {
    const { sock, m, from, sender, text, isOwner } = ctx || {};
    if (!sock || !m) return false;
    if (m.key?.fromMe) return false;

    const isGroup = from?.endsWith("@g.us");
    const isDM = !isGroup;
    const db = load();
    const cfg = getCfg(from, db);

    // Ignore commands
    const prefix = globalThis.botPrefix || ".";
    if (text && text.trim().startsWith(prefix)) return false;
    if (!text) return false;
    if (!getKey()) return false;

    // CONTROL: Must be ON, else NO reply
    if (!cfg.on) return false;

    // GC: TAG ONLY - no tag, no reply. This stops spam.
    if (isGroup) {
      const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
      const mentioned = ctxInfo.mentionedJid || [];
      const botIds = [digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean);
      const tagged = mentioned.some(j => botIds.includes(digits(j)));
      // Reply to bot's message also counts as tag
      const replyToBot = ctxInfo.participant && botIds.includes(digits(ctxInfo.participant));
      if (!tagged && !replyToBot) return false;
    }
    // DM: reply to every message (if ON) - no tag needed

    let userName = m.pushName || "friend";
    try {
      if (isGroup) {
        const meta = await sock.groupMetadata(from);
        const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
        if (p?.notify) userName = p.notify;
      }
    } catch {}

    addMemory(from, "user", text);
    try { await sock.sendPresenceUpdate("composing", from); } catch {}
    await new Promise(r => setTimeout(r, 600 + Math.random() * 800));

    const replyText = await humanReply(text, userName, from);
    addMemory(from, "bot", replyText);

    try { await sock.sendPresenceUpdate("paused", from); } catch {}

    // Voice note? Only if user asked OR voice ON + user said "voice note"
    const wantsVN = cfg.voice && /voice note|voice-note|send vn|do vn|vn please/i.test(text);
    if (wantsVN) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
    }
    await sock.sendMessage(from, { text: replyText }, { quoted: m });
    return true;
  } catch (e) { console.log("[CHATBOT ERROR]", e.message); return false; }
}

// ---------------- 7. COMMANDS - Controls ----------------
module.exports = {
  name: "chatbot",
  aliases: ["chat", "cb", "autochat"],
  desc: "Chatbot V4 - DM + GC Tag Only, Topic Memory, Female VN, Rules",
  category: "AI",
  ownerOnly: false,
  load, save, humanReply, onMessage,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a && a.sock) ({ sock, m, args = [], from, sender, reply, isOwner } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; }
    if (!reply) reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });

    const sub = (args[0] || "status").toLowerCase();
    const rest = args.slice(1).join(" ").trim();
    const db = load();
    const cfg = getCfg(from, db);
    const isGroup = from?.endsWith("@g.us");

    // ----- ON / OFF -----
    if (["on", "off"].includes(sub)) {
      if (isGroup) {
        let isAdmin = false;
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
          if (p && (p.admin === "admin" || p.admin === "superadmin")) isAdmin = true;
        } catch {}
        if (!isAdmin && !isOwner) return reply("Only group admins fit turn chatbot on/off for this group.");
      }
      setCfg(from, db, { on: sub === "on" });
      return reply(sub === "on"
        ? "chatbot is ON ✅\n\nDM: I go reply every message.\nGC: I go reply ONLY when you TAG me.\n\n.chatbot voice on = female VN replies\n.chatbot topic <topic> = stay on topic"
        : "chatbot is OFF for this chat. I no go reply again until you do .chatbot on");
    }

    // ----- VOICE -----
    if (sub === "voice") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { voice: v === "on" });
      return reply(v === "on" ? "female voice note ON 🎙️\nSay: 'Do voice note explain what is...' - I go send female VN." : "voice note OFF.");
    }

    // ----- TOPIC -----
    if (sub === "topic") {
      if (!rest) return reply("Usage: .chatbot topic photosynthesis\nBot go stay on that topic.");
      const mem = getMemory(from);
      mem.topic = rest; mem.history = [];
      saveMemory(from, mem);
      return reply(`📌 Topic set: *${rest}*\nBot go stay on this topic now. No jumping.`);
    }

    // ----- FORGET / CLEAR -----
    if (sub === "forget" || sub === "clear") {
      const all = loadJson(MEMORY_FILE, {});
      delete all[from]; saveJson(MEMORY_FILE, all);
      return reply("🧹 Forgotten. Fresh start. Tell me new topic.");
    }

    // ----- VN - Force female voice note -----
    if (sub === "vn") {
      if (!getKey()) return reply("No GROQ key - check Render Env GROQ_API_KEY");
      const q = rest || "hey";
      const out = await humanReply(q, m.pushName || "friend", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      return ok ? reply(`🎙️ Female VN sent: "${out}"`) : reply(out);
    }

    // ----- STATUS -----
    if (sub === "status" || sub === "help") {
      const mem = getMemory(from);
      return reply(
        `🤖 *CHATBOT V4 - Controls*\n\n` +
        `Status: ${cfg.on ? "ON ✅" : "OFF ❌"}\n` +
        `Voice: ${cfg.voice ? "ON 🎙️ Female" : "OFF"}\n` +
        `Topic: ${mem.topic || "None - set with .chatbot topic <topic>"}\n` +
        `Groq: ${getKey() ? "✅ Render Env" : "❌ Missing"}\n\n` +
        `*Rules:*\n` +
        `• DM: Reply every message (if ON)\n` +
        `• GC: Reply ONLY when you TAG me\n` +
        `• No illegal / hate / sexual / hacking\n` +
        `• Bot go stay on your topic, no "what up / lol"\n\n` +
        `*Commands:*\n` +
        `.chatbot on / off\n` +
        `.chatbot voice on / off\n` +
        `.chatbot topic <topic>\n` +
        `.chatbot vn <text> - force female VN\n` +
        `.chatbot forget - clear memory\n` +
        `.chatbot status\n\n` +
        `*Voice Example:*\n` +
        `Do voice note explain what is photosynthesis`
      );
    }

    // ----- .chatbot <question> - Direct chat -----
    const text = args.join(" ").trim();
    if (!text) return reply("Chat with me: .chatbot hey, explain photosynthesis?");
    if (!getKey()) return reply("No GROQ key in Render Env - add GROQ_API_KEY and restart");
    try {
      const out = await humanReply(text, m.pushName || "friend", from);
      return reply(out);
    } catch { return reply("hmm glitch, try again."); }
  }
};
