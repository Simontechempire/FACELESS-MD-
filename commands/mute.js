function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function getAdmins(sock, chat) {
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

function parseDuration(str) {
  if (!str) return 0;
  const m = String(str).toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!m) return 0;
  const n = parseInt(m[1]);
  const mult = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return n * mult[m[2]];
}

function getDbFile(botNumber) {
  const fs = require("fs");
  const path = require("path");
  const file = path.join("./database", `mute_${digits(botNumber)}.json`);
  return { fs, path, file };
}

function loadDb(botNumber) {
  const { fs, file } = getDbFile(botNumber);
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  return {};
}
function saveDb(botNumber, db) {
  const { fs, path, file } = getDbFile(botNumber);
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

// ===== REAL ENFORCEMENT - hooks directly to sock, not via onMessage guessing =====
let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  // Listen to ALL messages, delete muted user's message for real
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          const sender = m.key.participant || from;
          const me = digits(sender);
          const botNumber = digits(sock.user?.id);
          const db = loadDb(botNumber);
          const muted = db[from] || {};
          const entry = muted[me];
          if (!entry) continue;

          // Expired? Auto-unmute for real
          if (entry.expires && Date.now() > entry.expires) {
            delete muted[me];
            db[from] = muted;
            saveDb(botNumber, db);
            continue;
          }

          // Admin / Owner bypass - check for real
          const { admins } = await getAdmins(sock, from);
          if (admins.has(me)) continue;

          // REAL DELETE - if this fails, bot is not admin, log it
          await sock.sendMessage(from, { delete: m.key });
        } catch (e) { console.log(`[MUTE-DELETE-FAIL] ${e.message}`); }
      }
    } catch {}
  });
  console.log(`✅ MUTE ENGINE ATTACHED - real delete active`);
}

module.exports = {
  name: "mute",
  aliases: ["mutemember", "silence"],
  desc: "Mute a member - bot deletes their messages",
  category: "Group",
  ownerOnly: false,
  attachEngine,

  // Keep onMessage for compat, but attachEngine is the real one
  // Supports BOTH calling styles: onMessage(sock,m) and onMessage({sock,m,...})
  onMessage: async (a, b) => {
    try {
      const sock = a?.sock || a;
      const m = b || a?.m;
      if (!sock || !m) return;
      // Enforcement is done in attachEngine, this is just fallback if engine not attached
      attachEngine(sock);
    } catch {}
  },

  // Supports BOTH calling styles:
  // 1) connection.js style: execute(sock, m, {args, from, sender, reply, isOwner, config})
  // 2) object style: execute({sock, m, args, from, sender, reply, isOwner, config})
  execute: async (a, b, c) => {
    // Normalize args
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) {
      // Object style
      ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    } else {
      // connection.js style: (sock, m, ctx)
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const botNumber = digits(sock.user?.id);

    // REAL CHECK: Bot must be admin to mute/delete
    if (!botAdmin) return reply("❌ I need to be *group admin* to mute. Make me admin first.");

    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can mute members.");
    }

    // Get target: reply / tag / number
    let target = null;
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo;
    if (ctxInfo?.participant) target = digits(ctxInfo.participant);
    if (!target && ctxInfo?.mentionedJid?.length) target = digits(ctxInfo.mentionedJid[0]);
    if (!target) {
      for (const a of args) {
        if (/^\d+(s|m|h|d)$/i.test(a)) continue;
        if (a.includes("@")) { target = digits(a); break; }
        if (/^\d{10,}$/.test(digits(a))) { target = digits(a); break; }
      }
    }

    let durationStr = "";
    let durationMs = 0;
    for (const a of args) {
      if (/^\d+(s|m|h|d)$/i.test(a)) { durationStr = a; durationMs = parseDuration(a); break; }
    }
    const reason = args.filter(a => !/^\d+(s|m|h|d)$/i.test(a) && digits(a) !== target && !a.includes("@")).join(" ") || "No reason";

    if (!target || target.length < 10) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Usage:\n┃ ├╼⟡ .mute @user\n┃ ├╼⟡ .mute @user 10m\n┃ ├╼⟡ .mute @user 1h No spam\n┃ ├╼⟡ Reply + .mute 30m\n┃ ├╼⟡ .unmute @user\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    if (target === botNumber || config.mainOwner.includes(target)) {
      return reply("❌ Cannot mute bot owner.");
    }
    if (target === digits(sock.user?.id)) return reply("❌ Cannot mute bot.");
    if (admins.has(target) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Cannot mute another admin. Only bot owner can mute admins.");
    }

    const db = loadDb(botNumber);
    if (!db[chat]) db[chat] = {};
    db[chat][target] = {
      mutedBy: me,
      reason,
      mutedAt: Date.now(),
      expires: durationMs ? Date.now() + durationMs : 0,
      duration: durationStr || "permanent"
    };
    saveDb(botNumber, db);

    if (durationMs > 0) {
      setTimeout(async () => {
        try {
          let cur = loadDb(botNumber);
          if (cur[chat]?.[target]) {
            delete cur[chat][target];
            saveDb(botNumber, cur);
            await sock.sendMessage(chat, { text: `🔊 @${target} auto-unmuted after ${durationStr}.`, mentions: [target + "@s.whatsapp.net"] });
          }
        } catch {}
      }, durationMs);
    }

    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Member muted\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Duration: ${durationStr || "Permanent"}\n┃ ├╼⟡ Reason: ${reason}\n┃ ├╼⟡ Muted by: @${me}\n┃ ├╼⟡ Their messages will be deleted\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .unmute @user to unmute\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
