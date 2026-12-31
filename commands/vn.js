"use strict";
// FACELESS X MD - VOICENOTE CHATBOT V5 FINAL
// FIX: Real toggle (no fake ON), Real Voice Note (3 TTS fallback), Nigerian Female Voice
// Language: Correct Nigerian English, NO Pidgin, No Repeat, Max 10 lines / 60 words
// OWNER = Paired Session (sock.user.id)

const axios = require("axios");
const fs = require("fs");
const path = require("path");

function getKey() { return process.env.GROQ_API_KEY || ""; }
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const FILE = path.join("./database", "voicenote.json");
const MEMORY_FILE = path.join("./database", "voicenote-memory.json");
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-20b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];

// Nigerian female voice - Aria is closest to Nigerian English female
const NIGERIAN_FEMALE_VOICE = "Aria";

function loadJson(f, def) { try { if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {} return def; }
function saveJson(f, d) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function load() { return loadJson(FILE, {}); }
function save(d) { saveJson(FILE, d); }

function getCfg(chat, db) {
  if (typeof db[chat] === "object") return { on: false, voice: true, topic: "", ...db[chat] };
  if (typeof db[chat] === "boolean") return { on: db[chat], voice: true, topic: "" };
  return { on: false, voice: true, topic: "" };
}
function setCfg(chat, db, patch) { const cur = getCfg(chat, db); db[chat] = { ...cur, ...patch }; save(db); return db[chat]; }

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

// ===== FIX REPEAT + SHORT =====
function cleanReply(text) {
  let t = String(text || "").trim();
  t = t.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
  const sentences = t.split(/(?<=[.!?])\s+/);
  const seen = new Set();
  t = sentences.filter(s => { const k = s.toLowerCase().trim(); if (!k || seen.has(k)) return false; seen.add(k); return true; }).join(" ");
  let lines = t.split("\n").filter(l => l.trim() !== "").slice(0, 10);
  t = lines.join("\n");
  const words = t.split(/\s+/);
  if (words.length > 60) t = words.slice(0, 60).join(" ") + ".";
  return t.trim();
}

// ===== FIX OWNER - REAL CHECK, NO GUESSING =====
function getOwnerNumbers(sock) {
  const list = [];
  if (sock?.user?.id) list.push(digits(sock.user.id));
  if (sock?.user?.lid) list.push(digits(sock.user.lid));
  if (process.env.OWNER_NUMBER) list.push(digits(process.env.OWNER_NUMBER));
  if (globalThis.botOwner) list.push(digits(globalThis.botOwner));
  return [...new Set(list.filter(Boolean))];
}
function isOwnerCheck(sock, m, sender, from) {
  if (m?.key?.fromMe) return true;
  const owners = getOwnerNumbers(sock);
  if (!owners.length) return false;
  const candidates = [sender, m?.key?.participant, from, m?.key?.remoteJid].map(digits).filter(Boolean);
  // Also check LID inside participantAlt if Baileys provides it
  if (m?.key?.participantAlt) candidates.push(digits(m.key.participantAlt));
  return candidates.some(c => owners.includes(c));
}

async function humanReply(userText, userName, chat) {
  const key = getKey();
  if (!key) throw new Error("NO_GROQ_KEY");
  const mem = getMemory(chat);
  const topic = detectTopic(userText, mem.topic);
  if (topic !== mem.topic) { mem.topic = topic; saveMemory(chat, mem); }
  const memPrompt = mem.history.length ? `\nPAST CHAT:\n${mem.history.map(h => `${h.role}: ${h.text}`).join("\n")}` : "";
  const system = `You are ADA - FACELESS X MD voice note chatbot, a friendly Nigerian lady on WhatsApp.

CURRENT TOPIC: "${topic || "none yet"}"
${memPrompt}

STYLE - MUST FOLLOW:
1. Speak correct Nigerian English. NOT Pidgin. Do NOT use: dey, go, wan, abeg, fit, na, e, o, sha, wahala, abi.
2. Correct example: "We are still on photosynthesis. What part do you want me to explain?" NOT "We still dey on photosynthesis".
3. Very short: Maximum 10 lines, maximum 60 words. This is for voice note, so it must be short and clear.
4. Simple, clear English. 0-1 emoji max. Most replies no emoji.
5. Stay on CURRENT TOPIC. If user says continue/more, continue same topic.
6. Never repeat same word twice in a row. Never repeat same sentence twice.
7. Never say "As an AI", "Great question", "Certainly".
8. Never reply with only "what is up", "lol", "sup", "hey".

RULES:
1. No hacking, fraud, drugs, weapons, fake documents.
2. No hate, harassment, sexual content.
3. No private info, passwords, OTP.
4. If user asks illegal: "I cannot help with that. Let us discuss something else."
5. If user asks if you are human: "I am Ada, Faceless chatbot. I only sound like a human lady."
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

// ===== FIX VOICE NOTE - 3 REAL FALLBACKS, NIGERIAN FEMALE =====
async function trySendAudio(sock, from, m, buf) {
  if (!buf || buf.length < 1000) return false;
  // Reject HTML error page (TTS failed but returned HTML)
  if (buf.slice(0, 20).toString().toLowerCase().includes("<html")) return false;
  await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
  return true;
}

async function sendFemaleVoice(sock, from, m, text) {
  const clean = String(text).replace(/[*_~`#]/g, "").replace(/https?:\/\/\S+/g, "").replace(/\n+/g, " ").trim().slice(0, 400);
  if (!clean) { console.log("[VN] Empty text, cannot send VN"); return false; }
  console.log("[VN] Trying to send VN:", clean.slice(0, 80));

  // 1. StreamElements - Nigerian female Aria
  try {
    const r = await axios.get(`https://api.streamelements.com/kappa/v2/speech?voice=${NIGERIAN_FEMALE_VOICE}&text=${encodeURIComponent(clean)}`, { responseType: "arraybuffer", timeout: 25000, headers: { "User-Agent": "Mozilla/5.0" } });
    if (await trySendAudio(sock, from, m, Buffer.from(r.data))) { console.log("[VN] Sent via StreamElements Aria"); return true; }
  } catch (e) { console.log("[VN FAIL 1 StreamElements]", e.message); }

  // 2. Google TTS - Nigerian English en-NG, female
  try {
    const chunk = clean.slice(0, 180);
    const r2 = await axios.get(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-NG&q=${encodeURIComponent(chunk)}`, { responseType: "arraybuffer", timeout: 25000, headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Referer": "https://translate.google.com/" } });
    if (await trySendAudio(sock, from, m, Buffer.from(r2.data))) { console.log("[VN] Sent via Google en-NG"); return true; }
  } catch (e) { console.log("[VN FAIL 2 Google en-NG]", e.message); }

  // 3. Google TTS - fallback en-GB female
  try {
    const chunk = clean.slice(0, 180);
    const r3 = await axios.get(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-GB&q=${encodeURIComponent(chunk)}`, { responseType: "arraybuffer", timeout: 25000, headers: { "User-Agent": "Mozilla/5.0", "Referer": "https://translate.google.com/" } });
    if (await trySendAudio(sock, from, m, Buffer.from(r3.data))) { console.log("[VN] Sent via Google en-GB"); return true; }
  } catch (e) { console.log("[VN FAIL 3 Google en-GB]", e.message); }

  console.log("[VN] ALL TTS FAILED - will fall back to text");
  return false;
}

async function onMessage(ctx) {
  try {
    const { sock, m, from, sender, text, isOwner } = ctx || {};
    if (!sock || !m) return false;
    if (m.key?.fromMe) return false;

    // FIX: Owner check must pass, else log why
    const senderJid = sender || m.key?.participant || m.key?.remoteJid;
    const ownerOk = isOwner || isOwnerCheck(sock, m, senderJid, from);
    if (!ownerOk) {
      // Do not spam log for every group message
      return false;
    }

    const isGroup = from?.endsWith("@g.us");
    const db = load();
    const cfg = getCfg(from, db);
    const prefix = globalThis.botPrefix || ".";
    if (text && text.trim().startsWith(prefix)) return false;
    if (!text || !getKey()) return false;
    // FIX: Real toggle - read fresh from DB, no placeholder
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

    // FIX: Voice is default ON. Always try VN first if voice ON.
    if (cfg.voice) {
      const ok = await sendFemaleVoice(sock, from, m, replyText);
      if (ok) return true;
      // If VN fails, still send text so user is not left hanging
      console.log("[VN] VN failed, sending text fallback");
    }
    await sock.sendMessage(from, { text: replyText }, { quoted: m });
    return true;
  } catch (e) { console.log("[VN CHATBOT ERROR]", e.message); return false; }
}

module.exports = {
  name: "voicenotechatbot",
  aliases: ["vn", "voicenote", "vnchat", "ada"],
  desc: "VN Chatbot V5 - Real Toggle, Real Nigerian Female VN, No Pidgin",
  category: "Owner",
  ownerOnly: true,
  load, save, humanReply, onMessage,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a && a.sock) ({ sock, m, args = [], from, sender, reply, isOwner } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; }
    if (!reply) reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });

    const senderJid = sender || m.key?.participant || m.key?.remoteJid;
    const ownerOk = isOwner || isOwnerCheck(sock, m, senderJid, from);
    if (!ownerOk) return reply(`Owner only.\nPaired owner: +${digits(sock?.user?.id || "Unknown")}\nMessage from your paired number.`);

    const sub = (args[0] || "status").toLowerCase();
    const rest = args.slice(1).join(" ").trim();
    const db = load();
    const cfg = getCfg(from, db);

    if (["on", "off"].includes(sub)) {
      // FIX: Save, then RE-READ to confirm real status - no fake ON
      const saved = setCfg(from, db, { on: sub === "on" });
      const fresh = load()[from];
      const realOn = fresh?.on === true;
      if (sub === "on" && !realOn) return reply("Failed to turn ON. Try again.");
      return reply(sub === "on" ? "Voice note chatbot is ON.\nDM: I will reply with female voice note.\nGC: I will reply only when you tag me." : "Voice note chatbot is OFF for this chat.");
    }
    if (sub === "voice") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, db, { voice: v === "on" });
      return reply(v === "on" ? "Female voice note is ON." : "Voice note is OFF.");
    }
    if (sub === "topic") {
      if (!rest) return reply("Usage: .vn topic photosynthesis");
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
      const out = await humanReply(q, m.pushName || "Boss", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      if (ok) return reply(`Voice note sent: ${out}`);
      return reply(`Voice note failed, here is text: ${out}`);
    }
    if (sub === "testvn") {
      const ok = await sendFemaleVoice(sock, from, m, "Hello, I am Ada. This is a test of my Nigerian female voice. Can you hear me clearly?");
      return reply(ok ? "Test voice note sent. Did you hear it?" : "Test voice note failed. Check logs for VN FAIL.");
    }
    if (sub === "status" || sub === "help") {
      const mem = getMemory(from);
      const fresh = load()[from];
      return reply(`Voice Note Chatbot Controls\nOwner: +${digits(sock?.user?.id || "Unknown")}\nStatus: ${fresh?.on ? "ON" : "OFF"}\nVoice: ${cfg.voice ? "ON Female Nigerian" : "OFF"}\nTopic: ${mem.topic || "None"}\nGroq: ${getKey() ? "Connected" : "Missing"}\n\nCommands:\n.vn on / off\n.vn voice on / off\n.vn topic <topic>\n.vn vn <text>\n.vn testvn\n.vn forget`);
    }
    const text = args.join(" ").trim();
    if (!text) return reply("Chat with me: .vn explain photosynthesis?");
    if (!getKey()) return reply("No GROQ key in Render Env");
    try {
      const out = await humanReply(text, m.pushName || "Boss", from);
      const ok = await sendFemaleVoice(sock, from, m, out);
      if (ok) return;
      return reply(out);
    } catch { return reply("There was a glitch. Please try again."); }
  }
};
