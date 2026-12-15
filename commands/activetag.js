const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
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
    // Save under BOTH digits + raw id if different, so LID/JID mismatch no lose am
    db[groupId][userDigits] = time;
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  } catch {}
}

async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    const botLid = digits(sock.user?.lid);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      const lid = digits(p.lid);
      if (p.admin === "admin" || p.admin === "superadmin") {
        admins.add(id);
        if (lid) admins.add(lid);
      }
      if ((id === botId || (botLid && id === botLid) || lid === botId || (botLid && lid === botLid)) && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

// ===== REAL TRACKER - this is what was missing =====
// Every message in every group = activity. Without this, activetag can never work.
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
          if (m.key.fromMe) {
            // Bot's own message = bot active, skip tracking bot
            continue;
          }
          const sender = m.key.participant || from;
          const senderDigits = digits(sender);
          if (!senderDigits) continue;
          // ALSO track by LID if present in message (WhatsApp sometimes sends lid)
          // m.key.participantAlt is LID in newer Baileys
          const alt = digits(m.key.participantAlt);
          const now = Date.now();
          saveActivity(botId, from, senderDigits, now);
          if (alt && alt !== senderDigits) saveActivity(botId, from, alt, now);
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
    try {
      const sock = a?.sock || a;
      if (sock) attachEngine(sock);
    } catch {}
  },

  // Supports BOTH: execute(sock,m,ctx) and execute({sock,m,args...})
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];
    if (!number) number = digits(sock.user?.id);

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, metadata } = await getGroupAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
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

    // Helper: get last activity for a participant, checking BOTH JID digits + LID digits
    const getLast = (p) => {
      const id = digits(p.id);
      const lid = digits(p.lid);
      return Math.max(activity[id] || 0, lid ? (activity[lid] || 0) : 0, activity[p.id] || 0);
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
      // Use real JID for mentions - p.id is the correct JID, not just digits
      // If p.id is LID, use lid for mention, WhatsApp accepts both
      const members = chunk.map(p => {
        const id = p.id || (digits(p.id) + "@s.whatsapp.net");
        return id.includes("@") ? id : digits(id) + "@s.whatsapp.net";
      });
      const names = chunk.map(p => `@${digits(p.id)}`).join("\n┃ ├╼⟡ ");

      const header = chunks.length > 1
        ? `🟢 *ACTIVE TAG* (${ci + 1}/${chunks.length})`
        : `🟢 *ACTIVE TAG*`;

      const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ ${header}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡  🧸 ${msgText}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Active: ${active.length}/${metadata.participants.length} in last ${days}d\n┃ ├╼⟡ Showing: ${chunk.length}\n┃ ├╼⟡ ${names}\n┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(chat, { text: msg, mentions: members }, { quoted: ci === 0 ? m : undefined });
      if (ci < chunks.length - 1) await new Promise(r => setTimeout(r, 800));
    }
  }
};
