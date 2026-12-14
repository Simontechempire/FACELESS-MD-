function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
      if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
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

module.exports = {
  name: "mute",
  aliases: ["mutemember", "silence"],
  desc: "Mute a member - bot deletes their messages",
  category: "Group",
  ownerOnly: false,

  // ===== ENFORCEMENT - deletes muted user's messages =====
  onMessage: async ({ sock, m, from, sender, number, isOwner }) => {
    try {
      if (!from.endsWith("@g.us")) return;
      if (m.key.fromMe) return;
      const fs = require("fs");
      const path = require("path");
      const botId = digits(number);
      const file = path.join("./database", `mute_${botId}.json`);
      if (!fs.existsSync(file)) return;
      const db = JSON.parse(fs.readFileSync(file, "utf8"));
      const muted = db[from] || {};
      const me = digits(sender);
      const entry = muted[me];
      if (!entry) return;

      // Expired? Auto-unmute
      if (entry.expires && Date.now() > entry.expires) {
        delete muted[me];
        db[from] = muted;
        fs.writeFileSync(file, JSON.stringify(db, null, 2));
        return;
      }

      // Admins / Owner bypass mute - don't delete them
      try {
        const metadata = await sock.groupMetadata(from);
        const p = metadata.participants.find(x => digits(x.id) === me);
        if (p && (p.admin === "admin" || p.admin === "superadmin")) return;
      } catch {}
      if (isOwner) return;

      // Delete muted message
      try { await sock.sendMessage(from, { delete: m.key }); } catch {}
    } catch {}
  },

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can mute members.");
    }

    // Get target: reply / tag / number
    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    if (ctx?.participant) target = digits(ctx.participant);
    if (!target && ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
    if (!target && args[0] && !/^\d+(s|m|h|d)$/i.test(args[0])) target = digits(args[0]);

    // Duration: .mute @user 10m, .mute @user 1h, or .mute @user (permanent)
    let durationStr = "";
    let durationMs = 0;
    for (const a of args) {
      if (/^\d+(s|m|h|d)$/i.test(a)) { durationStr = a; durationMs = parseDuration(a); break; }
    }
    const reason = args.filter(a => a !== target && a !== durationStr && !a.includes("@")).join(" ") || "No reason";

    if (!target || target.length < 10) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔇 *MUTE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ .mute @user
┃ ├╼⟡ .mute @user 10m
┃ ├╼⟡ .mute @user 1h No spam
┃ ├╼⟡ Reply + .mute 30m
┃ ├╼⟡ .unmute @user
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Safety: Can't mute owner, bot, or admin (unless owner)
    if (target === digits(number) || config.mainOwner.includes(target)) {
      return reply("❌ Cannot mute bot owner.");
    }
    if (target === digits(sock.user?.id)) return reply("❌ Cannot mute bot.");
    if (admins.has(target) && !isOwner) {
      return reply("⛔ Cannot mute another admin. Only bot owner can mute admins.");
    }

    const fs = require("fs");
    const path = require("path");
    const botId = digits(number);
    const file = path.join("./database", `mute_${botId}.json`);
    let db = {};
    try { if (fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
    if (!db[chat]) db[chat] = {};

    db[chat][target] = {
      mutedBy: me,
      reason,
      mutedAt: Date.now(),
      expires: durationMs ? Date.now() + durationMs : 0,
      duration: durationStr || "permanent"
    };
    fs.mkdirSync("./database", { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2));

    // Auto-unmute timer
    if (durationMs > 0) {
      setTimeout(async () => {
        try {
          let cur = JSON.parse(fs.readFileSync(file, "utf8"));
          if (cur[chat]?.[target]) {
            delete cur[chat][target];
            fs.writeFileSync(file, JSON.stringify(cur, null, 2));
            await sock.sendMessage(chat, { text: `🔊 @${target} auto-unmuted after ${durationStr}.`, mentions: [target + "@s.whatsapp.net"] });
          }
        } catch {}
      }, durationMs);
    }

    return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔇 *MUTED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata?.subject || "Group"}*
┃ ╼⟡  🧸 Member muted
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Duration: ${durationStr || "Permanent"}
┃ ├╼⟡ Reason: ${reason}
┃ ├╼⟡ Muted by: @${me}
┃ ├╼⟡ Their messages will be deleted
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Use .unmute @user to unmute
┗━━━━━━━━━━━━━━━━━❍`);
  }
};
