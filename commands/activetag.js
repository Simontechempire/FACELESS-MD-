const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

// Get EVERY possible ID for a sender - JID + LID + Alt - so admin check no miss
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender);
  add(m?.sender);
  add(m?.key?.participant);
  add(m?.key?.participantAlt);
  add(m?.key?.remoteJidAlt);
  add(m?.participant);
  add(m?.participantAlt);
  // Baileys sometimes puts LID in pushName? No. But also check m.key.id? No.
  return ids;
}

function getActivityFile(botId) {
  return path.join("./database", `activity_${digits(botId)}.json`);
}
function loadAllActivity(botId) {
  try {
    const file = getActivityFile(botId);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return {}; }
}
function loadActivity(botId, groupId) {
  const db = loadAllActivity(botId);
  return db[groupId] || {};
}
function saveActivity(botId, groupId, userDigits, time) {
  try {
    const file = getActivityFile(botId);
    fs.mkdirSync("./database", { recursive: true });
    let db = {};
    try { if (fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
    if (!db[groupId]) db[groupId] = {};
    db[groupId][userDigits] = time;
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  } catch {}
}

// ===== REAL ADMIN CHECK - FIXED FOR LID =====
// Checks: p.id + p.lid + p.phoneNumber + p.jid against ALL sender IDs
async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      // Collect every ID this participant can have
      const pIds = [digits(p.id), digits(p.lid), digits(p.phoneNumber), digits(p.jid), digits(p.pn)];
      const isAdmin = (p.admin === "admin" || p.admin === "superadmin");
      if (isAdmin) {
        for (const id of pIds) if (id) admins.add(id);
        // Also if p.id itself is LID like "123@lid", keep full raw without @
        if (p.id) admins.add(String(p.id).split(":")[0].split("@")[0].replace(/\D/g, ""));
        if (p.lid) admins.add(String(p.lid).split(":")[0].split("@")[0].replace(/\D/g, ""));
      }
      // Bot admin check - any bot ID matches any participant ID
      if (isAdmin) {
        for (const pid of pIds) {
          if (pid && botIds.has(pid)) botAdmin = true;
        }
      }
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

function isSenderAdminCheck(admins, senderIds) {
  for (const id of senderIds) {
    if (admins.has(id)) return true;
  }
  return false;
}

let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      const botId = digits(sock.user?.id);
      if (!botId) return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          const sender = m.key.participant || from;
          const now = Date.now();
          // Save under ALL IDs so later lookup no miss
          const ids = getAllSenderIds(m, sender);
          for (const id of ids) saveActivity(botId, from, id, now);
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ ACTIVETAG ENGINE ATTACHED - real activity tracking active`);
}

module.exports = {
  name: "activetag",
  aliases: ["activet", "onlinetag", "activemembers", "active"],
  desc: "Tag members active in last X days",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => {
    try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {}
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number;
      // connection.js already sets m.isAdmin correctly - carry it
      if (m?.isAdmin !== undefined) ctx._mIsAdmin = m.isAdmin;
      var _mIsAdmin = m?.isAdmin;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];
    if (!number) number = digits(sock.user?.id);

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // ===== ADMIN CHECK - 3 LAYERS, NO FALSE "NOT ADMIN" AGAIN =====
    // Layer 1: Trust connection.js - it already checked admin with cached meta
    if (m?.isAdmin === true) {
      // You ARE admin, skip re-check
    } else {
      // Layer 2: Our own robust LID/JID check
      const { admins, metadata: meta2 } = await getGroupAdmins(sock, chat);
      const senderIds = getAllSenderIds(m, sender);
      const isSenderAdmin = isSenderAdminCheck(admins, senderIds);
      // Layer 3: Owner check with ALL IDs
      const isOwnerById = [...senderIds].some(id => config.mainOwner.includes(id) || digits("239166265317") === id);
      const finalIsOwner = isOwner || isOwnerById;

      if (!isSenderAdmin && !finalIsOwner) {
        // DEBUG - show what bot saw, so we no dey guess again
        return reply(`⛔ Only group admins and bot owners can use this.\n\n🔍 Debug:\nYour IDs seen: ${[...senderIds].join(", ")}\nAdmins in group: ${[...admins].slice(0,5).join(", ")}...\nIf you ARE admin, tell me this debug - I go fix the last ID mismatch.`);
      }
      // Save metadata for later use
      var _metadata = meta2;
    }
    // If we skipped re-check because m.isAdmin, we still need metadata
    let metadata = _metadata;
    if (!metadata) {
      try { metadata = await sock.groupMetadata(chat); } catch { metadata = null; }
    }
    if (!metadata) return reply("❌ Could not load group info. Try again.");

    let days = 7;
    let msgText = args.join(" ");
    if (args[0] && /^\d+$/.test(args[0])) {
      days = Math.min(parseInt(args[0]), 30);
      if (days < 1) days = 1;
      msgText = args.slice(1).join(" ");
    }
    if (!msgText) msgText = `Active members in last ${days}d, come here`;

    const botId = digits(number);
    const activity = loadActivity(botId, chat);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const botJidDigits = digits(sock.user?.id);
    const botLidDigits = digits(sock.user?.lid);

    const getLast = (p) => {
      const candidates = [digits(p.id), digits(p.lid), digits(p.phoneNumber), digits(p.jid)];
      let best = 0;
      for (const c of candidates) if (c && activity[c]) best = Math.max(best, activity[c]);
      return best;
    };

    const active = metadata.participants
      .filter(p => {
        const id = digits(p.id);
        const lid = digits(p.lid);
        if (id === botJidDigits || id === botLidDigits || lid === botJidDigits || lid === botLidDigits) return false;
        return getLast(p) >= cutoff;
      })
      .sort((a, b) => getLast(b) - getLast(a));

    if (!active.length) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🟢 *ACTIVE TAG*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ No active members in last ${days} days.\n┃ ├╼⟡ Bot tracks from when it joined / restarted.\n┃ ├╼⟡ Send messages and try again later.\n┃ ├╼⟡ Try: .activetag 30\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const CHUNK = 40;
    const chunks = [];
    for (let i = 0; i < active.length; i += CHUNK) chunks.push(active.slice(i, i + CHUNK));

    for (let ci = 0; ci < chunks.length; ci++) {
      const chunk = chunks[ci];
      const members = chunk.map(p => {
        const id = p.id || (digits(p.id) + "@s.whatsapp.net");
        return id.includes("@") ? id : digits(id) + "@s.whatsapp.net";
      });
      const names = chunk.map(p => `@${digits(p.id)}`).join("\n┃ ├╼⟡ ");
      const header = chunks.length > 1 ? `🟢 *ACTIVE TAG* (${ci + 1}/${chunks.length})` : `🟢 *ACTIVE TAG*`;
      const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ ${header}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡  🧸 ${msgText}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Active: ${active.length}/${metadata.participants.length} in last ${days}d\n┃ ├╼⟡ Showing: ${chunk.length}\n┃ ├╼⟡ ${names}\n┗━━━━━━━━━━━━━━━━━❍`;
      await sock.sendMessage(chat, { text: msg, mentions: members }, { quoted: ci === 0 ? m : undefined });
      if (ci < chunks.length - 1) await new Promise(r => setTimeout(r, 800));
    }
  }
};
