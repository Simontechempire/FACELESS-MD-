// Commands/antibot.js - .antibot on/off - Strong antibot - Kicks bot accounts
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join(__dirname, "..", "database", "auto.json");

function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chat, key) { const db = load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }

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
function isWhitelisted(chat, jid) {
  const db = load();
  const list = db[chat]?.antibotWhitelist || db["global"]?.antibotWhitelist || [];
  return list.includes(jid) || list.includes(digits(jid));
}

// WhatsApp marks real bot accounts in 3 ways:
// 1. participant.isBot === true in groupMetadata
// 2. JID contains "bot" / bot LID format
// 3. Message sent from a bot API (messageContextInfo.isBotMessage / message has bot metadata)
function isBotAccount(participantObj, m) {
  if (participantObj?.isBot === true) return true;
  if (participantObj?.isbot === true) return true;
  const jid = participantObj?.id || participantObj?.jid || "";
  if (/@bot/i.test(jid)) return true;
  if (m?.message?.messageContextInfo?.isBotMessage === true) return true;
  // Baileys: bot messages often have botId in context
  if (m?.message?.extendedTextMessage?.contextInfo?.botId) return true;
  return false;
}

async function kickBot(sock, chat, jid, reason) {
  try {
    // Do not kick self or owner
    if (sock?.user && digits(sock.user.id) === digits(jid)) return false;
    await sock.sendMessage(chat, { text: `🤖 *ANTIBOT*\n\nBot detected: @${digits(jid)}\nReason: ${reason}\nRemoving...`, mentions: [jid] });
    await sock.groupParticipantsUpdate(chat, [jid], "remove");
    console.log(`[ANTIBOT] Kicked bot ${jid} from ${chat} - ${reason}`);
    return true;
  } catch (e) {
    console.log(`[ANTIBOT] Kick failed ${jid}:`, e.message);
    return false;
  }
}

async function handleAntiBot(sock, m, chat) {
  try {
    if (!sock || !m?.key || !chat) return false;
    if (!chat.endsWith("@g.us")) return false;
    if (!isOn(chat, "antibot")) return false;
    if (m.key.fromMe) return false;

    const senderJid = m.key.participant || m.key.remoteJid;
    if (!senderJid) return false;
    if (isWhitelisted(chat, senderJid)) return false;

    // Skip if sender is owner
    if (isAnyOwner(sock, m, senderJid, {})) return false;

    // Check 1: Message is from a bot API
    if (isBotAccount(null, m)) {
      return await kickBot(sock, chat, senderJid, "Bot message detected");
    }

    // Check 2: Look up sender in groupMetadata - isBot flag
    try {
      const metadata = await sock.groupMetadata(chat);
      const participant = metadata.participants.find(p => getAllParticipantIds(p).has(digits(senderJid)));
      if (participant && isBotAccount(participant, m)) {
        return await kickBot(sock, chat, participant.id || senderJid, "Bot account in group list");
      }
    } catch {}
    return false;
  } catch (e) {
    console.log("[antibot] failed:", e.message);
    return false;
  }
}

// SELF-ATTACH - Per-socket, survives reconnect
const attachedSockets = new WeakSet();
function attachEngine(sock) {
  if (!sock || attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  // 1. Check messages - kick bot when it talks
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          const from = m.key?.remoteJid;
          if (!from) continue;
          await handleAntiBot(sock, m, from);
        } catch {}
      }
    } catch {}
  });

  // 2. Check joins - kick bot the second it joins
  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    try {
      if (action !== "add") return;
      if (!isOn(id, "antibot")) return;
      const metadata = await sock.groupMetadata(id).catch(() => null);
      for (const jid of participants) {
        try {
          if (isWhitelisted(id, jid)) continue;
          const p = metadata?.participants?.find(x => getAllParticipantIds(x).has(digits(jid)));
          if (p && isBotAccount(p, null)) {
            await kickBot(sock, id, jid, "Bot account joined group");
          }
        } catch {}
      }
    } catch {}
  });

  console.log(`✅ ANTIBOT ENGINE ATTACHED`);
}

module.exports = {
  name: "antibot",
  aliases: ["anti-bot1", "nobots1", "antibots1"],
  desc: "Strong antibot - Kicks bot accounts from group",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  handleAntiBot,
  isOn,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    // SELF-ATTACH
    attachEngine(sock);

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const action = (args[0] || "").toLowerCase();
    const scope = (args[1] || "").toLowerCase() === "global" ? "global" : "chat";
    const key = scope === "global" ? "global" : chat;

    // .antibot whitelist @user - allow a specific bot
    if (action === "whitelist" || action === "allow") {
      const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      const target = mentioned[0] || args[1];
      if (!target) return reply("Usage: .antibot whitelist @user");
      const db = load(); if (!db[key]) db[key] = {};
      if (!db[key].antibotWhitelist) db[key].antibotWhitelist = [];
      if (!db[key].antibotWhitelist.includes(target)) db[key].antibotWhitelist.push(target);
      save(db);
      return reply(`✅ Whitelisted: ${target}\nThis bot will NOT be kicked.`);
    }
    if (action === "unwhitelist" || action === "remove") {
      const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      const target = mentioned[0] || args[1];
      const db = load(); if (!db[key]) db[key] = {};
      db[key].antibotWhitelist = (db[key].antibotWhitelist || []).filter(x => x !== target);
      save(db);
      return reply(`✅ Removed from whitelist: ${target}`);
    }

    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *ANTIBOT* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Strong Antibot - Kick Bots*\n` +
        `┃ ╼⟡ This Group: ${isOn(chat, "antibot") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Global: ${isOn("global", "antibot") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Turn On: .antibot on\n` +
        `┃ ╼⟡ Turn Off: .antibot off\n` +
        `┃ ╼⟡ Global: .antibot on global\n` +
        `┃ ╼⟡ Allow a bot: .antibot whitelist @user\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (!["on", "off"].includes(action)) {
      return reply("Usage: .antibot on / .antibot off / .antibot on global");
    }

    if (scope === "global") {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply("Only Main Owner can set global antibot.");
      }
    } else {
      if (!isGroup) return reply("Use this in a group, or add 'global'.");
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply("Only group admins and bot owners can set antibot.");
        }
      }
    }

    // Bot must be admin to kick
    const botAdmins = await getGroupAdmins(sock, chat).catch(() => ({ admins: new Set() }));
    const botIds = sock?.user ? getAllSenderIds({ key: { participant: sock.user.id } }, sock.user.id) : new Set();
    let botIsAdmin = false; for (const id of botIds) if (botAdmins.admins.has(id)) botIsAdmin = true;
    if (action === "on" && isGroup && !botIsAdmin) {
      return reply("❌ I need to be ADMIN in this group to kick bots.\nMake me admin first, then run .antibot on again.");
    }

    const db = load(); if (!db[key]) db[key] = {};
    db[key]["antibot"] = action === "on"; save(db);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *ANTIBOT ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Strong Antibot*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON - Bots will be kicked" : "❌ OFF"}\n` +
      `┃ ╼⟡ Scope: ${scope === "global" ? "ALL groups" : "THIS group"}\n` +
      `┃ ╼⟡ Kicks on join + on message\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
