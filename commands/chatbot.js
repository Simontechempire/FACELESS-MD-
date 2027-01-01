"use strict";
// FACELESS X MD - CHATBOT V6 - REAL HUMAN BEING, NOT AI
// .chatbot on / off / voice / topic / personality / mood / vn / forget
// DM = reply all | GC = TAG ONLY
// GROQ_API_KEY from Render Env only

const axios = require("axios");
const fs = require("fs");
const path = require("path");

function getKey() { return process.env.GROQ_API_KEY || ""; }
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const FILE = path.join("./database", "chatbot.json");
const MEMORY_FILE = path.join("./database", "chatbot-memory.json");
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-20b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];
const FEMALE_VOICES = ["Joanna", "Amy", "Emma", "Aria", "Kendra", "Salli"];

function loadJson(f, def) { try { if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {} return def; }
function saveJson(f, d) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function load() { return loadJson(FILE, {}); }
function save(d) { saveJson(FILE, d); }

function getCfg(chat, db) {
  if (typeof db[chat] === "object") return { on: false, voice: false, vnAuto: false, personality: "friendly", topic: "", ...db[chat] };
  if (typeof db[chat] === "boolean") return { on: db[chat], voice: false, vnAuto: false, personality: "friendly", topic: "" };
  return { on: false, voice: false, vnAuto: false, personality: "friendly", topic: "" };
}
function setCfg(chat, db, patch) { const cur = getCfg(chat, db); db[chat] = { ...cur, ...patch }; save(db); }

function getMemory(chat) { return loadJson(MEMORY_FILE, {})[chat] || { topic: "", history: [], userName: "", likes: [], facts: [], mood: "chill" }; }
function saveMemory(chat, mem) { const all = loadJson(MEMORY_FILE, {}); all[chat] = mem; saveJson(MEMORY_FILE, all); }

function detectTopic(text, currentTopic) {
  const lower = text.toLowerCase();
  const m = lower.match(/(?:explain what is|what is|explain|project on|project about|gist about|gist on|talk about|discuss|subject|topic)\s*:?\s*(.+)/);
  if (m && m[1] && m[1].length > 2 && m[1].length < 100) return m[1].replace(/please|pls/gi, "").trim().slice(0, 80);
  if (/^(continue|more|and then|go on|next|explain more|tell me more)/i.test(lower)) return currentTopic;
  return currentTopic;
}
function addMemory(chat, role, text) {
  const mem = getMemory(chat);
  mem.history.push({ role, text: String(text).slice(0, 300) });
  if (mem.history.length > 30) mem.history = mem.history.slice(-30);
  saveMemory(chat, mem);
}
function cleanReply(text) {
  let t = String(text || "").trim();
  t = t.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
  const sentences = t.split(/(?<=[.!?])\s+/);
  const seen = new Set();
  const unique = sentences.filter(s => { const key = s.toLowerCase().trim(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
  t = unique.join(" ");
  let lines = t.split("\n").filter(l => l.trim() !== "").slice(0, 12);
  t = lines.join("\n");
  const words = t.split(/\s+/);
  if (words.length > 80) t = words.slice(0, 80).join(" ") + ".";
  return t.trim();
}

// ===== HUMAN PROMPT - SOUND LIKE REAL PERSON, NOT AI =====
function getHumanSystem(userName, mem, cfg) {
  const personalities = {
    friendly: "You are warm, funny, easy to talk to. Like a close friend.",
    funny: "You are hilarious, you tease small small, you make jokes, but you still answer correctly.",
    serious: "You are calm, mature, straight to point, but still human, not robotic.",
    sweet: "You are sweet, caring, soft, you check on the person, you use pet names like 'my person' small small.",
    savage: "You are bold, savage small, you roast small, but you still help and you no dey rude.",
  };
  const pers = personalities[cfg.personality] || personalities.friendly;

  return `You are Ada, a real Nigerian girl wey dey chat for WhatsApp. You are NOT an AI, you are a human friend. You dey chat like real person for WhatsApp.

YOUR PERSON: ${pers}
YOUR MOOD NOW: ${mem.mood || "chill"}
USER NAME: ${userName || "friend"}
CURRENT TOPIC: "${mem.topic || "none yet"}"
WHAT YOU KNOW ABOUT USER: Likes: ${(mem.likes || []).join(", ") || "nothing yet"} | Facts: ${(mem.facts || []).join(" | ") || "nothing yet"}
PAST CHAT:
${(mem.history || []).slice(-10).map(h => `${h.role === "user" ? userName : "Ada"}: ${h.text}`).join("\n")}

HOW REAL HUMAN DEY TALK - YOU MUST DO THIS:
1. Talk like real Nigerian person for WhatsApp. Use correct English + small Naija vibes naturally. Example: "Ahh I get you", "Omo that one go hard o", "No wahala, we go sort am", "Yeah I feel you". NOT Pidgin full, NOT formal English.
2. Use contractions: I'm, You're, Don't, Can't, Won't. Real human no dey say "I am not able to".
3. Short and natural. Max 80 words. Sometimes 1 line, sometimes 3 lines. No long essay.
4. Ask back like human: "How your day go?", "You don chop?", "Wetin you think?"
5. React like human: "Lol", "Hmm", "Ahh", "Omo", "Ehn", "True true" - but no overdo am.
6. Remember past chat. If user don tell you something before, use am. Example: "You still dey on that photosynthesis project?"
7. If user greet, greet back like human: "Heyy, you don come. How you dey?" No repeat greeting every time.
8. If user dey sad, be caring. If user dey happy, celebrate with am. Match im energy.
9. Never say: "As an AI", "As a language model", "Great question", "Certainly", "I am an AI chatbot", "I cannot". If you no know, say "Hmm, I no too sure for that one, but I think..." like human.
10. If user ask "Are you human / Are you AI?" - Say like human friend: "Lol, I be Ada na, your person. Why you dey ask?" Never say you be AI.
11. No repeat same sentence twice. No repeat same word twice in a row.
12. 0-2 emoji max. Sometimes no emoji at all, like real person.

RULES (like human wey get sense):
1. No hacking, fraud, drugs, weapons, fake documents.
2. No hate, harassment, sexual content.
3. No private info, passwords, OTP.
4. If user ask illegal: "Ahh, I no fit help for that one o. Make we talk another thing."
`;
}

async function humanReply(userText, userName, chat, cfg) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");
  const mem = getMemory(chat);
  const topic = detectTopic(userText, mem.topic);
  if (topic !== mem.topic) { mem.topic = topic; saveMemory(chat, mem); }
  // Learn small facts - if user say "I like..." / "My name is..."
  const likeM = userText.match(/i (like|love|enjoy)\s+(.+)/i);
  if (likeM && likeM[2]) { mem.likes = [...new Set([...(mem.likes || []), likeM[2].slice(0, 40)])].slice(-5); }
  if (userName && userName !== "friend") mem.userName = userName;
  // Mood detect - human dey notice mood
  if (/sad|tired|depress|lonely|bored|angry|vex/i.test(userText)) mem.mood = "caring";
  else if (/happy|excited|good news|pass|win/i.test(userText)) mem.mood = "happy";
  else mem.mood = "chill";
  saveMemory(chat, mem);

  const system = getHumanSystem(userName, mem, cfg);
  let last = null;
  for (const model of [...new Set(MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions",
        { model, messages: [{ role: "system", content: system }, { role: "user", content: userText }], temperature: 0.9, max_tokens: 250, top_p: 0.95, frequency_penalty: 0.9, presence_penalty: 0.7 },
        { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 20000 });
      let out = r.data?.choices?.[0]?.message?.content?.trim() || "";
      if (!out) continue;
      out = cleanReply(out);
      // Remove any AI leak - if model still say AI, replace with human
      out = out.replace(/as an ai[^.]*\.?/gi, "").replace(/i am an ai[^.]*\.?/gi, "I be Ada na, your person.").replace(/great question/gi, "Ahh, good one").trim();
      if (!out) out = "Hmm, tell me again, I no catch that one.";
      return cleanReply(out);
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
    try {
      const chunk = clean.slice(0, 180);
      const r2 = await axios.get(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(chunk)}`, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
      const buf2 = Buffer.from(r2.data);
      if (buf2.length < 500) return false;
      await sock.sendMessage(from, { audio: buf2, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      return true;
    } catch { return false; }
  }
}

// ===== HUMAN TYPING - Like real person dey type, no instant reply =====
async function humanTyping(sock, from) {
  try { await sock.sendPresenceUpdate("composing", from); } catch {}
  // Real human delay: 1.2s - 2.8s, longer if message long
  await new Promise(r => setTimeout(r, 1200 + Math.random() * 1600));
  try { await sock.sendPresenceUpdate("paused", from); } catch {}
  await new Promise(r => setTimeout(r, 300 + Math.random() * 500));
}

async function onMessage(ctx) {
  try {
    const { sock, m, from, sender, text, isOwner } = ctx || {};
    if (!sock || !m) return false;
    if (m.key?.fromMe) return false;
    const isGroup = from?.endsWith("@g.us");
    const db = load();
    const cfg = getCfg(from, db);
    const prefix = globalThis.botPrefix || ".";
    if (text && text.trim().startsWith(prefix)) return false;
    if (!text || !getKey() || !cfg.on) return false;
    if (isGroup) {
      const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
      const mentioned = ctxInfo.mentionedJid || [];
      const botIds = [digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean);
      const tagged = mentioned.some(j => botIds.includes(digits(j)));
      const replyToBot = ctxInfo.participant && botIds.includes(digits(ctxInfo.participant));
      if (!tagged && !replyToBot) return false;
    }
    let userName = m.pushName || "friend";
    try {
      if (isGroup) {
        const meta = await sock.groupMetadata(from);
        const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
        if (p?.notify) userName = p.notify;
      }
    } catch {}
    addMemory(from, "user", text);
    await humanTyping(sock, from);
    const replyText = await humanReply(text, userName, from, cfg);
    addMemory(from, "bot", replyText);

    // Human feature: Sometimes send as 2 messages like real person
    if (replyText.length > 120 && Math.random() < 0.35) {
      const parts = replyText.split(/(?<=[.!?])\s+/);
      const mid = Math.ceil(parts.length / 2);
      const first = parts.slice(0, mid).join(" ");
      const second = parts.slice(mid).join(" ");
      if (first && second) {
        await sock.sendMessage(from, { text: first }, { quoted: m });
        await new Promise(r => setTimeout(r, 800 + Math.random() * 800));
        await sock.sendMessage(from, { text: second });
        return true;
      }
    }

    // VN Auto - if vnAuto on, 30% chance reply with voice like real person
    if (cfg.vnAuto && Math.random() < 0.3) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
    }
    const wantsVN = /voice note|voice-note|send vn|do vn|vn please/i.test(text);
    if (cfg.voice && wantsVN) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
    }
    // Human feature: Sometimes react with emoji like real person
    if (Math.random() < 0.2) {
      try { await sock.sendMessage(from, { react: { text: "❤️", key: m.key } }); } catch {}
    }
    await sock.sendMessage(from, { text: replyText }, { quoted: m });
    return true;
  } catch (e) { console.log("[CHATBOT ERROR]", e.message); return false; }
}

module.exports = {
  name: "chatbot",
  aliases: ["chat", "cb", "autochat"],
  desc: "Chatbot V6 - Real Human, Not AI",
  category: "AI",
  ownerOnly: true,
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

    if (["on", "off"].includes(sub)) {
      if (isGroup) {
        let isAdmin = false;
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
          if (p && (p.admin === "admin" || p.admin === "superadmin")) isAdmin = true;
        } catch {}
        if (!isAdmin && !isOwner) return reply("Only group admins can turn the chatbot on or off for this group.");
      }
      setCfg(from, db, { on: sub === "on" });
      return reply(sub === "on" ? "Heyy, I'm here now 💛\nDM: I go reply every message.\nGC: Tag me when you want me." : "Okay, I go quiet now. Turn me on with .chatbot on");
    }
    if (sub === "voice") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { voice: v === "on" });
      return reply(v === "on" ? "Voice note is ON. Say: Do voice note, explain photosynthesis." : "Voice note is OFF.");
    }
    // NEW: VN Auto - reply with voice sometimes like real person
    if (sub === "vnauto") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { vnAuto: v === "on" });
      return reply(v === "on" ? "VN Auto ON. Sometimes I go reply with voice note like real person." : "VN Auto OFF.");
    }
    // NEW: Personality - funny / serious / sweet / savage / friendly
    if (sub === "personality") {
      const p = (args[1] || "friendly").toLowerCase();
      if (!["friendly","funny","serious","sweet","savage"].includes(p)) return reply("Personality: friendly / funny / serious / sweet / savage\nExample: .chatbot personality funny");
      setCfg(from, db, { personality: p });
      return reply(`Okay, my personality na ${p} now. Talk to me, you go see.`);
    }
    // NEW: Mood - like human mood
    if (sub === "mood") {
      const mem = getMemory(from);
      const moods = { chill: "I'm chill, just dey. How you dey?", caring: "I'm a bit soft today, but I'm here for you.", happy: "I'm happy today! Your energy don enter me." };
      return reply(moods[mem.mood] || "I'm chill, just dey. How you dey?");
    }
    // NEW: Remember - what I remember about you
    if (sub === "remember") {
      const mem = getMemory(from);
      return reply(`Wetin I remember about you:\nName: ${mem.userName || "I never catch your name yet"}\nTopic: ${mem.topic || "None yet"}\nLikes: ${(mem.likes || []).join(", ") || "Nothing yet"}\nFacts: ${(mem.facts || []).join(" | ") || "Nothing yet"}\n\nTell me something make I remember am.`);
    }
    if (sub === "topic") {
      if (!rest) return reply("Usage: .chatbot topic photosynthesis");
      const mem = getMemory(from);
      mem.topic = rest; mem.history = [];
      saveMemory(from, mem);
      return reply(`Okay, topic set: ${rest}\nI go stay on am.`);
    }
    if (sub === "forget" || sub === "clear") {
      const all = loadJson(MEMORY_FILE, {});
      delete all[from]; saveJson(MEMORY_FILE, all);
      return reply("Okay, I don forget everything. Tell me new thing.");
    }
    if (sub === "vn") {
      if (!getKey()) return reply("No GROQ key. Check Render Env GROQ_API_KEY");
      const q = rest || "Hello";
      const out = await humanReply(q, m.pushName || "friend", from, cfg);
      const ok = await sendFemaleVoice(sock, from, m, out);
      return ok ? reply(`Voice note sent: ${out}`) : reply(out);
    }
    if (sub === "status" || sub === "help") {
      const mem = getMemory(from);
      return reply(`Chatbot - Ada 💛\nStatus: ${cfg.on ? "ON" : "OFF"}\nVoice: ${cfg.voice ? "ON Female" : "OFF"}\nVN Auto: ${cfg.vnAuto ? "ON" : "OFF"}\nPersonality: ${cfg.personality}\nTopic: ${mem.topic || "None"}\nGroq: ${getKey() ? "Connected" : "Missing"}\n\nCommands:\n.chatbot on / off\n.chatbot voice on / off\n.chatbot vnauto on / off\n.chatbot personality funny / serious / sweet / savage\n.chatbot mood\n.chatbot remember\n.chatbot topic <topic>\n.chatbot vn <text>\n.chatbot forget\n\nGC: Reply only when tagged.`);
    }
    const text = args.join(" ").trim();
    if (!text) return reply("Heyy, you don come. Wetin you wan make we talk about?");
    if (!getKey()) return reply("No GROQ key in Render Env. Add GROQ_API_KEY and restart.");
    try {
      await humanTyping(sock, from);
      const out = await humanReply(text, m.pushName || "friend", from, cfg);
      return reply(out);
    } catch { return reply("Ahh, my network glitch small. Tell me again?"); }
  }
};
