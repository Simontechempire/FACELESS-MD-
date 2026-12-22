// Commands/autoreact.js - .autoreact on/off + 100 emojis - FIXED
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

// FIX 2: Absolute path, works no matter where you start the bot from
const FILE = path.join(__dirname, "..", "database", "auto.json");

function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chat) {
  const db = load();
  return !!(db[chat]?.autoreact || db["global"]?.autoreact);
}

const REACT_EMOJIS = ["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","💖","💗","💓","💞","💕","💘","💝","✨","🔥","💥","⭐","🌟","💫","⚡","🌈","☀️","🌙","🎉","🎊","🎈","🎁","🏆","🥇","🥰","😍","😘","😜","🤪","😎","🤩","🥳","😂","🤣","😅","😊","😇","😉","🙃","😋","😛","🤗","🤔","🤨","😐","🙄","😴","🤯","🥵","🥶","😱","😨","😰","😢","😭","😤","😡","🤬","👍","👎","👏","🙏","🙌","👋","✌️","🤞","🤟","👌","👊","✊","💪","🦾","👀","👁️","🧠","💀","👻","👽","🤖","🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🙈","🙉","🙊","🐔","🐧","🐦","🦄","🐝","🦋","🌸","🌹","🌻","🌼","🍕","🍔","🍟","🌮","🍩","🍪","🍫","🍿","🥤","🍻","🥂","🍾","🎂","🍰","🧁","🍦","🍭","🍬","⚽","🏀","🏈","⚾","🎾","🎮","🎲","🎯","🎸","🎹","🎤","🎧","🎬","📸","💎","👑","💰","🤑","🚀","🛸","🌍","🔮","🧸","🎀"];

function getRandomEmoji() { return REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)]; }
function getChatEmoji(chat) {
  const db = load();
  return db[chat]?.autoreactEmoji || db["global"]?.autoreactEmoji || null;
}

// FIX 3: Strict emoji check - must be ONLY emoji, no numbers / letters
function isSingleEmoji(str) {
  if (!str || typeof str !== "string") return false;
  // Remove variation selectors / ZWJ, must leave 1 emoji grapheme
  const cleaned = str.replace(/[\uFE0F\u200D]/g, "");
  return /^\p{Extended_Pictographic}$/u.test(cleaned);
}

function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) { if (p.admin === "admin" || p.admin === "superadmin") { for (const id of getAllParticipantIds(p)) admins.add(id); } }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

// FIX 1: REAL ENGINE HOOK - This is what was missing
// Call this from lib/auto-engine.js on EVERY incoming message:
// const autoreact = require("../Commands/autoreact.js");
// await autoreact.handleAutoReact(sock, m, from);
async function handleAutoReact(sock, m, chat) {
  try {
    if (!sock || !m || !chat) return false;
    if (!isOn(chat)) return false;
    if (m.key?.fromMe) return false; // Do not react to own messages
    if (!m.key?.id) return false;
    const emoji = getChatEmoji(chat) || getRandomEmoji();
    await sock.sendMessage(chat, { react: { text: emoji, key: m.key } });
    return true;
  } catch (e) {
    console.log("[autoreact] react failed:", e.message);
    return false;
  }
}

module.exports = {
  name: "autoreact",
  aliases: ["auto-react", "reactauto"],
  desc: "Auto react with 100 different emojis",
  category: "Auto",
  ownerOnly: false,
  REACT_EMOJIS, getRandomEmoji, getChatEmoji, isOn, handleAutoReact, isSingleEmoji,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    const action = (args[0] || "").toLowerCase();
    let scope = "group";
    let customEmoji = null;

    for (const arg of args.slice(1)) {
      if (arg.toLowerCase() === "global") scope = "global";
      else if (arg.toLowerCase() === "random") customEmoji = "random";
      else if (isSingleEmoji(arg)) customEmoji = arg;
    }
    const key = scope === "global" ? "global" : chat;

    if (!action) {
      const saved = getChatEmoji(chat);
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOREACT* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Auto React - 100 Emojis*\n` +
        `┃ ╼⟡ This Group: ${isOn(chat) ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Global: ${(() => { const db = load(); return db["global"]?.autoreact ? "✅ ON" : "❌ OFF"; })()}\n` +
        `┃ ╼⟡ Emoji: ${saved ? saved : "🎲 Random (100 emojis)"}\n` +
        `┃ ╼⟡ Turn On: .autoreact on\n` +
        `┃ ╼⟡ Fixed Emoji: .autoreact on 🔥\n` +
        `┃ ╼⟡ Random Emoji: .autoreact on random\n` +
        `┃ ╼⟡ Change Emoji: .autoreact emoji 😍\n` +
        `┃ ╼⟡ Turn Off: .autoreact off\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (action === "emoji") {
      const newEmoji = args[1];
      if (!newEmoji || (!isSingleEmoji(newEmoji) && newEmoji.toLowerCase() !== "random")) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOREACT FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Usage: .autoreact emoji 🔥\n┃ ╼⟡ Or: .autoreact emoji random\n┗━━━━━━━━━━━━━━━━━❍`);
      }
      const db = load(); if (!db[key]) db[key] = {};
      if (newEmoji.toLowerCase() === "random") delete db[key].autoreactEmoji;
      else db[key].autoreactEmoji = newEmoji;
      save(db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOREACT EMOJI* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Emoji Updated*\n┃ ╼⟡ New Emoji: ${newEmoji.toLowerCase() === "random" ? "🎲 Random (100 emojis)" : newEmoji}\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    if (!["on", "off"].includes(action)) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOREACT FAILED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Usage*\n` +
        `┃ ╼⟡ .autoreact on\n` +
        `┃ ╼⟡ .autoreact on 🔥\n` +
        `┃ ╼⟡ .autoreact on random\n` +
        `┃ ╼⟡ .autoreact off\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (scope === "global") {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autoreact.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    } else {
      if (!chat || !chat.endsWith("@g.us")) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOREACT FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Use in group for group autoreact,\n┃ ╼⟡ or add 'global' at end.\n┗━━━━━━━━━━━━━━━━━❍`);
      }
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *ADMIN ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only group admins and bot owners can set autoreact.\n┃ ╼⟡ ⛔ You are not admin\n┗━━━━━━━━━━━━━━━━━❍`);
        }
      }
    }

    const db = load(); if (!db[key]) db[key] = {};
    db[key]["autoreact"] = action === "on";
    if (customEmoji === "random") delete db[key].autoreactEmoji;
    else if (customEmoji) db[key].autoreactEmoji = customEmoji;
    save(db);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOREACT ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Auto React - 100 Emojis*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Scope: ${scope === "global" ? "ALL chats" : "THIS group"}\n` +
      `┃ ╼⟡ Emoji: ${customEmoji ? (customEmoji === "random" ? "🎲 Random (100 emojis)" : customEmoji) : "🎲 Random (100 emojis)"}\n` +
      `┃ ╼⟡ Bot will react different emoji each time\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
