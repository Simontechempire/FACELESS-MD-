"use strict";
// FACELESS X MD - CHATBOT V5
// - Correct Nigerian English, NO Pidgin
// - No repeated words / sentences
// - Very short: Max 10 lines, Max 60 words
// - DM = reply all | GC = TAG ONLY
// - Female voice note only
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
  if (typeof db[chat] === "object") return { on: false, voice: false, topic: "", ...db[chat] };
  if (typeof db[chat] === "boolean") return { on: db[chat], voice: false, topic: "" };
  return { on: false, voice: false, topic: "" };
}
function setCfg(chat, db, patch) { const cur = getCfg(chat, db); db[chat] = { ...cur, ...patch }; save(db); }

function getMemory(chat) { return loadJson(MEMORY_FILE, {})[chat] || { topic: "", history: [] }; }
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
  mem.history.push({ role, text: String(text).slice(0, 250) });
  if (mem.history.length > 20) mem.history = mem.history.slice(-20);
  saveMemory(chat, mem);
}

// ===== FIX REPEAT + FIX LENGTH =====
function cleanReply(text) {
  let t = String(text || "").trim();
  // Remove repeated words: "very very", "good good"
  t = t.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
  // Remove repeated sentences
  const sentences = t.split(/(?<=[.!?])\s+/);
  const seen = new Set();
  const unique = sentences.filter(s => {
    const key = s.toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  t = unique.join(" ");
  // Max 10 lines
  let lines = t.split("\n").filter(l => l.trim() !== "").slice(0, 10);
  t = lines.join("\n");
  // Max 60 words - keep it very short
  const words = t.split(/\s+/);
  if (words.length > 60) t = words.slice(0, 60).join(" ") + ".";
  return t.trim();
}

async function humanReply(userText, userName, chat) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");
  const mem = getMemory(chat);
  const topic = detectTopic(userText, mem.topic);
  if (topic !== mem.topic) { mem.topic = topic; saveMemory(chat, mem); }
  const memPrompt = mem.history.length ? `\nPAST CHAT:\n${mem.history.map(h => `${h.role}: ${h.text}`).join("\n")}` : "";

  const system = `You are FACELESS X MD chatbot, a friendly Nigerian assistant on WhatsApp.

CURRENT TOPIC: "${topic || "none yet"}"
${memPrompt}

STYLE - MUST FOLLOW:
1. Speak correct Nigerian English. NOT Pidgin. Do NOT use: dey, go, wan, abeg, fit, na, e, o, sha, lol as language.
2. Example correct: "We are still on photosynthesis. What part do you want me to explain?" NOT "We still dey on photosynthesis".
3. Very short: Maximum 10 lines, maximum 60 words. Never write long paragraphs.
4. Use simple, clear English. 0-1 emoji max. Most replies no emoji.
5. Stay on CURRENT TOPIC. If user says continue/more, continue same topic.
6. If user says hi, greet once, then ask for their topic. Do not repeat greeting.
7. Never repeat same word twice in a row. Never repeat same sentence twice.
8. Never say "As an AI", "Great question", "Certainly".
9. Never reply with only "what is up", "lol", "sup", "hey".

RULES:
1. No hacking, fraud, drugs, weapons, fake documents.
2. No hate, harassment, sexual content.
3. No private info, passwords, OTP.
4. If user asks illegal: "I cannot help with that. Let us discuss something else."
5. If user asks if you are human: "I am Faceless chatbot. I only sound human." Never claim you are the owner.
6. If unsure: "I am not sure about that."

User: ${userName || "friend"}.`;

  let last = null;
  for (const model of [...new Set(MODELS)]) {
    try {
      const r = await axios.post("https://api.groq.com/openai/v1/chat/completions",
        { model, messages: [{ role: "system", content: system }, { role: "user", content: userText }], temperature: 0.6, max_tokens: 200, top_p: 0.9, frequency_penalty: 0.8, presence_penalty: 0.6 },
        { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, timeout: 20000 });
      let out = r.data?.choices?.[0]?.message?.content?.trim() || "";
      if (!out) continue;
      out = cleanReply(out);
      const bad = /^(what'?s? up|what up|lol|lmao|sup|hey+|haha+)[\s!?.]*$/i;
      if (bad.test(out)) out = topic ? `We are still on ${topic}. What part do you want me to explain?` : `Hello, how are you? What topic do you want us to discuss?`;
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
    console.log("[VN FAIL]", e.message);
    try {
      const chunk = clean.slice(0, 180);
      const r2 = await axios.get(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(chunk)}`, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
      const buf2 = Buffer.from(r2.data);
      if (buf2.length < 500) return false;
      await sock.sendMessage(from, { audio: buf2, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      return true;
    } catch (e2) { console.log("[VN FAIL Google]", e2.message); return false; }
  }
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
    try { await sock.sendPresenceUpdate("composing", from); } catch {}
    await new Promise(r => setTimeout(r, 600 + Math.random() * 800));
    const replyText = await humanReply(text, userName, from);
    addMemory(from, "bot", replyText);
    try { await sock.sendPresenceUpdate("paused", from); } catch {}
    const wantsVN = cfg.voice && /voice note|voice-note|send vn|do vn|vn please/i.test(text);
    if (wantsVN) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
    }
    await sock.sendMessage(from, { text: replyText }, { quoted: m });
    return true;
  } catch (e) { console.log("[CHATBOT ERROR]", e.message); return false; }
}

module.exports = {
  name: "chatbot",
  aliases: ["chat", "cb", "autochat"],
  desc: "Chatbot V5 - Nigerian English, Short, No Repeat",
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
      return reply(sub === "on" ? "Chatbot is ON.\nDM: I will reply to every message.\nGC: I will reply only when you tag me." : "Chatbot is OFF for this chat. Turn it on with .chatbot on");
    }
    if (sub === "voice") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { voice: v === "on" });
      return reply(v === "on" ? "Female voice note is ON. Say: Do voice note, explain photosynthesis." : "Voice note is OFF.");
    }
    if (sub === "topic") {
      if (!rest) return reply("Usage: .chatbot topic photosynthesis");
      const mem = getMemory(from);
      mem.topic = rest; mem.history = [];
      saveMemory(from, mem);
      return reply(`Topic set: ${rest}\nI will stay on this topic.`);
    }
    if (sub === "forget" || sub === "clear") {
      const all = loadJson(MEMORY_FILE, {});
      delete all[from]; saveJson(MEMORY_FILE, all);
      return reply("Memory cleared. Tell me a new topic.");
    }
    if (sub === "vn") {
      if (!getKey()) return reply("No GROQ key. Check Render Env GROQ_API_KEY");
      const q = rest || "Hello";
      const out = await humanReply(q, m.pushName || "friend", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      return ok ? reply(`Voice note sent: ${out}`) : reply(out);
    }
    if (sub === "status" || sub === "help") {
      const mem = getMemory(from);
      return reply(`Chatbot Controls\nStatus: ${cfg.on ? "ON" : "OFF"}\nVoice: ${cfg.voice ? "ON Female" : "OFF"}\nTopic: ${mem.topic || "None"}\nGroq: ${getKey() ? "Connected" : "Missing"}\n\nCommands:\n.chatbot on / off\n.chatbot voice on / off\n.chatbot topic <topic>\n.chatbot vn <text>\n.chatbot forget\n\nRules: No illegal, hate or sexual content.\nGC: Reply only when tagged.`);
    }
    const text = args.join(" ").trim();
    if (!text) return reply("Chat with me: .chatbot explain photosynthesis?");
    if (!getKey()) return reply("No GROQ key in Render Env. Add GROQ_API_KEY and restart.");
    try {
      const out = await humanReply(text, m.pushName || "friend", from);
      return reply(out);
    } catch { return reply("There was a glitch. Please try again."); }
  }
};
