"use strict";
// ============================================================
// FACELESS X MD - VOICENOTE CHATBOT V4 FINAL
// ONLY FILE NEEDED: Commands/voicenotechatbot.js
// OWNER = Person that PAIRED session (sock.user.id) - NO hardcoded number
// ============================================================

const axios = require("axios");
const fs = require("fs");
const path = require("path");

function getKey() { return process.env.GROQ_API_KEY || ""; }
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

// ===== OWNER = PAIRED SESSION - NO HARDCODED NUMBER =====
// Owner is the number that paired the bot.
// sock.user.id = paired number. If you pair with new number, that becomes owner.
// Also allow: fromMe (bot sending to itself) = owner
// Also allow: OWNER_NUMBER in .env if you want extra owner (optional, not required)
function getPairedOwner(sock){
  const paired = digits(sock?.user?.id || "");
  const envOwner = digits(process.env.OWNER_NUMBER || "");
  const configOwner = digits(globalThis.botOwner || globalThis.ownerNumber || "");
  return [paired, envOwner, configOwner].filter(Boolean);
}
function isOwnerJid(sock, jid){
  if(!jid) return false;
  const owners = getPairedOwner(sock);
  return owners.includes(digits(jid));
}
function isOwnerCheck(sock, m, sender, from){
  // 1. Bot sending to itself = owner
  if(m?.key?.fromMe) return true;
  // 2. Sender = paired number
  if(sender && isOwnerJid(sock, sender)) return true;
  // 3. In DM, the other side = paired number? (owner chatting to bot from paired number)
  // In DM, from is the chat partner. If chat partner is paired owner, it's owner DM.
  // Actually owner controls bot from his own DM to bot, so we check global owner list too
  // 4. Env / config owner
  if(from && !from.endsWith("@g.us") && isOwnerJid(sock, from)) return true;
  return false;
}
// ============================================================

const FILE = path.join("./database", "voicenote.json");
const MEMORY_FILE = path.join("./database", "voicenote-memory.json");
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-20b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];
const FEMALE_VOICES = ["Joanna", "Amy", "Emma", "Aria", "Kendra", "Salli"];

function loadJson(f, def) { try { if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {} return def; }
function saveJson(f, d) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function load() { return loadJson(FILE, {}); }
function save(d) { saveJson(FILE, d); }

function getCfg(chat, db) {
  if (typeof db[chat] === "object") return { on: false, voice: true, topic: "", ...db[chat] };
  if (typeof db[chat] === "boolean") return { on: db[chat], voice: true, topic: "" };
  return { on: false, voice: true, topic: "" };
}
function setCfg(chat, db, patch) { const cur = getCfg(chat, db); db[chat] = { ...cur, ...patch }; save(db); }

function getMemory(chat) { return loadJson(MEMORY_FILE, {})[chat] || { topic: "", history: [] }; }
function saveMemory(chat, mem) { const all = loadJson(MEMORY_FILE, {}); all[chat] = mem; saveJson(MEMORY_FILE, all); }
function detectTopic(text, currentTopic) {
  const lower = text.toLowerCase();
  const m = lower.match(/(?:explain what is|what is|explain|project on|project about|gist about|gist on|talk about|discuss|subject|topic)\s*:?\s*(.+)/);
  if (m && m[1] && m[1].length > 2 && m[1].length < 100) return m[1].replace(/please|pls|abeg/gi, "").trim().slice(0, 80);
  if (/^(continue|more|and then|go on|next|explain more|tell me more)/i.test(lower)) return currentTopic;
  return currentTopic;
}
function addMemory(chat, role, text) {
  const mem = getMemory(chat);
  mem.history.push({ role, text: String(text).slice(0, 250) });
  if (mem.history.length > 20) mem.history = mem.history.slice(-20);
  saveMemory(chat, mem);
}

async function humanReply(userText, userName, chat) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");
  const mem = getMemory(chat);
  const topic = detectTopic(userText, mem.topic);
  if (topic !== mem.topic) { mem.topic = topic; saveMemory(chat, mem); }
  const memPrompt = mem.history.length ? `\nPAST CHAT (stay on this):\n${mem.history.map(h => `${h.role}: ${h.text}`).join("\n")}` : "";
  const system =
`You are ADA - FACELESS X MD voicenote chatbot, a real human Nigeria girl friend on WhatsApp. You talk like a smart Nigerian youth, NOT a robot.
CURRENT TOPIC: "${topic || "none yet - ask user what topic/project they want"}"
${memPrompt}
VOICE / LANGUAGE:
- You are a human Nigeria girl, 21, Lagos. Warm, soft, friendly.
- Current Nigeria English - NOT pidgin. No "wahala", no "na wa", no "abi". Clean current Nigeria English like young Lagos girls speak in 2026.
STAY ON TOPIC RULES - MUST FOLLOW:
1. If CURRENT TOPIC is set, EVERY reply must be about THAT topic. Do NOT jump.
2. If user says "explain more / continue / more", continue SAME topic.
3. If user changes topic clearly ("new topic: ..."), then switch and remember new topic.
4. If topic is project / gist / subject, give real explanation: what it is, why it matters, examples, steps.
5. NEVER reply with only "what up", "what's up", "lol", "lmao", "sup", "hey lol", "haha". BANNED.
6. If user says "hi/hello", greet ONCE short then ask about topic. Never repeat greeting.
7. Short: 1-3 lines. Only long if user says "explain well / in detail".
8. Plain English, no "As an AI", "Great question", "Certainly".
9. 0-1 emoji max.
10. Vary replies.
RULES:
1. NO hacking, cracking, bypass, spam tools.
2. NO illegal: no fraud, fake documents, drugs, weapons.
3. NO hate, harassment, sexual / explicit.
4. NO leaking private info, passwords, OTP.
5. If user asks illegal: "nah can't help with that one, let's talk something else." No lecture.
6. If user asks "are you bot / human?": "I'm Ada, Faceless chatbot, I just talk like a human girl." NEVER claim you are real human owner.
7. Respect user.
8. Educational only.
User: ${userName || "friend"}.`;
  let last = null;
  for (const model of [...new Set(MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions",
        { model, messages: [{ role: "system", content: system }, { role: "user", content: userText }], temperature: 0.7, max_tokens: 350, top_p: 0.95, frequency_penalty: 0.5 },
        { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 20000 });
      let out = r.data?.choices?.[0]?.message?.content?.trim() || "";
      if (!out) continue;
      const bad = /^(what'?s? up|what up|lol|lmao|sup|hey+|haha+)[\s!?.]*$/i;
      if (bad.test(out)) out = topic ? `We still dey on ${topic} — wetin you wan know about am again?` : `Hey, you good? Wetin be the topic / project you wan make we discuss?`;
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

async function sendFemaleVoice(sock, from, m, text) {
  const clean = String(text).replace(/[*_~`#]/g, "").replace(/https?:\/\/\S+/g, "").trim().slice(0, 500);
  if (!clean) return false;
  const voice = FEMALE_VOICES[Math.floor(Math.random() * FEMALE_VOICES.length)];
  try {
    const r = await axios.get(`https://api.streamelements.com/kappa/v2/speech?voice=${voice}&text=${encodeURIComponent(clean)}`, { responseType: "arraybuffer", timeout: 20000 });
    const buf = Buffer.from(r.data);
    if (buf.length < 500) throw new Error("TTS empty");
    await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
    return true;
  } catch (e) {
    console.log("[VN FAIL - Female TTS]", e.message);
    try {
      const chunk = clean.slice(0, 180);
      const r2 = await axios.get(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(chunk)}`, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
      const buf2 = Buffer.from(r2.data);
      if (buf2.length < 500) return false;
      await sock.sendMessage(from, { audio: buf2, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      return true;
    } catch (e2) { console.log("[VN FAIL - Google]", e2.message); return false; }
  }
}

async function onMessage(ctx) {
  try {
    const { sock, m, from, sender, text, isOwner } = ctx || {};
    if (!sock || !m) return false;
    if (m.key?.fromMe) return false;

    // ===== OWNER = PAIRED SESSION =====
    // Only the paired session owner can trigger VN auto-reply
    // In DM: sender must be paired owner. In GC: sender must be paired owner.
    const senderJid = sender || m.key?.participant || m.key?.remoteJid;
    const ownerOk = isOwner || isOwnerCheck(sock, m, senderJid, from);
    if (!ownerOk) return false;

    const isGroup = from?.endsWith("@g.us");
    const db = load();
    const cfg = getCfg(from, db);
    const prefix = globalThis.botPrefix || ".";
    if (text && text.trim().startsWith(prefix)) return false;
    if (!text) return false;
    if (!getKey()) return false;
    if (!cfg.on) return false;

    if (isGroup) {
      const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
      const mentioned = ctxInfo.mentionedJid || [];
      const botIds = [digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean);
      const tagged = mentioned.some(j => botIds.includes(digits(j)));
      const replyToBot = ctxInfo.participant && botIds.includes(digits(ctxInfo.participant));
      if (!tagged && !replyToBot) return false;
    }

    let userName = m.pushName || "Boss";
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
    if (cfg.voice) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
    }
    await sock.sendMessage(from, { text: replyText }, { quoted: m });
    return true;
  } catch (e) { console.log("[VN CHATBOT ERROR]", e.message); return false; }
}

module.exports = {
  name: "voicenotechatbot",
  aliases: ["vn", "voicenote", "vnchat", "ada"],
  desc: "VN Chatbot V4 - Owner = Paired Session, DM + GC Tag Only, Topic Memory, Female VN",
  category: "Owner",
  ownerOnly: true,
  load, save, humanReply, onMessage,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a && a.sock) ({ sock, m, args = [], from, sender, reply, isOwner } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; }
    if (!reply) reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });

    // ===== OWNER = PAIRED SESSION - NO HARDCODED NUMBER =====
    const senderJid = sender || m.key?.participant || m.key?.remoteJid;
    const ownerOk = isOwner || isOwnerCheck(sock, m, senderJid, from);
    if (!ownerOk) {
      return reply(`❌ *OWNER ONLY*\n\nOnly the person that PAIRED this bot session can use VN Chatbot.\n\nPaired Owner: +${digits(sock?.user?.id || "Unknown")}\n\nIf you paired this bot, message from your paired number.`);
    }

    const sub = (args[0] || "status").toLowerCase();
    const rest = args.slice(1).join(" ").trim();
    const db = load();
    const cfg = getCfg(from, db);

    if (["on", "off"].includes(sub)) {
      setCfg(from, db, { on: sub === "on" });
      return reply(sub === "on"
        ? "🎙️ VN chatbot is ON ✅ OWNER ONLY (Paired Session)\n\nDM: I go reply every message with FEMALE VN.\nGC: I go reply ONLY when you TAG me with FEMALE VN."
        : "VN chatbot is OFF for this chat.");
    }
    if (sub === "voice") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { voice: v === "on" });
      return reply(v === "on" ? "female voice note ON 🎙️" : "voice note OFF.");
    }
    if (sub === "topic") {
      if (!rest) return reply("Usage: .vn topic photosynthesis");
      const mem = getMemory(from);
      mem.topic = rest; mem.history = [];
      saveMemory(from, mem);
      return reply(`📌 Topic set: *${rest}*\nAda go stay on this topic now.`);
    }
    if (sub === "forget" || sub === "clear") {
      const all = loadJson(MEMORY_FILE, {});
      delete all[from]; saveJson(MEMORY_FILE, all);
      return reply("🧹 Forgotten. Fresh start.");
    }
    if (sub === "vn") {
      if (!getKey()) return reply("No GROQ key - check Render Env GROQ_API_KEY");
      const q = rest || "hey";
      const out = await humanReply(q, m.pushName || "Boss", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      return ok ? reply(`🎙️ Female VN sent: "${out}"`) : reply(out);
    }
    if (sub === "dm" || sub === "gc" || sub === "tag") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { on: v === "on" });
      return reply(`✅ VN ${sub.toUpperCase()} ${v.toUpperCase()} - Owner Only (Paired)`);
    }
    if (sub === "status" || sub === "help") {
      const mem = getMemory(from);
      return reply(
        `🎙️ *VN CHATBOT V4 - OWNER = PAIRED SESSION 👑*\n\n` +
        `Paired Owner: +${digits(sock?.user?.id || "Unknown")}\n` +
        `Status: ${cfg.on ? "ON ✅" : "OFF ❌"}\n` +
        `Voice: ${cfg.voice ? "ON 🎙️ Female" : "OFF"}\n` +
        `Topic: ${mem.topic || "None"}\n` +
        `Groq: ${getKey() ? "✅ Render Env" : "❌ Missing"}\n\n` +
        `*Commands:*\n` +
        `.vn on / off\n.vn voice on / off\n.vn topic <topic>\n.vn vn <text>\n.vn dm on / .vn gc on\n.vn forget\n\n` +
        `DM: Reply all | GC: Tag only`
      );
    }
    const text = args.join(" ").trim();
    if (!text) return reply("Chat with me: .vn hey, explain photosynthesis?");
    if (!getKey()) return reply("No GROQ key in Render Env");
    try {
      const out = await humanReply(text, m.pushName || "Boss", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      if (ok) return;
      return reply(out);
    } catch { return reply("hmm glitch, try again."); }
  }
};
