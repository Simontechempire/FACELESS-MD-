"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - ADMINTAG        ║
// ║              𖥂  V2  𖥂               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

// Simple store - saved in memory per group
// You can replace with your sessionStore if you have one
const tags = {}; // { groupJid: { label, badge } }

module.exports = {
  name: "admintag",
  aliases: ["admintag"],
  desc: "Set member tag for this group",
  category: "Group",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a;
      m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) {
      reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    }

    const p = ".";
    const chatId = from;
    const cmd = (m?.body || "").toLowerCase().split(" ")[0].replace(p, "").replace(".", "");
    const arg = args.join(" ").trim();

    // Must be group
    if (!chatId.endsWith("@g.us")) {
      return reply(`╭─〔 ✦ MEMBER TAG ✦ 〕─⬢\n┊ ✕ Group command only.\n┊ Run it INSIDE the group\n┊ .admintag · .ownertag · .membertag <text>\n╰────────────────────⬢`);
    }

    const cur = tags[chatId] || { label: "", badge: false };

    // Check if bot is admin in this group
    let isAdmin = false;
    let botFound = false;
    try {
      const meta = await sock.groupMetadata(chatId);
      const digits = (v) => String(v || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
      const me = [sock.user?.id, sock.user?.lid].map(digits).filter(Boolean);
      const part = (meta.participants || []).find(p =>
        [p.id, p.lid, p.phoneNumber].some(v => me.includes(digits(v)))
      );
      botFound = !!part;
      isAdmin = !!part?.admin;
    } catch {}

    // .tagstatus
    if (cmd === "tagstatus") {
      return reply(
        `╭─〔 ✦ 🏷️ TAG STATUS ✦ 〕─⬢\n` +
        `┊ Label: *${cur.label || "(none)"}* · Admin badge: *${cur.badge ? "ON" : "OFF"}*\n` +
        `┊ Bot in group: ${botFound ? (isAdmin ? "🛡️ ADMIN" : "member (not admin)") : "⚠️ not found"}\n` +
        `┊ Badge shows only if bot is real group admin\n` +
        `┊ .admintag — Admin label\n` +
        `┊ .ownertag — Owner label\n` +
        `┊ .membertag <text> · .membertag off\n` +
        `╰────────────────────⬢`
      );
    }

    let label = cur.label || "";
    let badge = !!cur.badge;

    if (/^off$/i.test(arg)) { label = ""; badge = false; }
    else if (/^badge\s+(on|off)$/i.test(arg)) badge = /on$/i.test(arg);
    else if (cmd === "admintag") { label = "Admin"; badge = true; }
    else if (cmd === "ownertag") { label = "Owner"; badge = true; }
    else if (cmd === "membertag" && arg) label = arg.slice(0, 30);
    else if (cmd === "membertag" && !arg) {
      return reply(
        `╭─〔 ✦ 🏷️ MEMBER TAG ✦ 〕─⬢\n` +
        `┊ Current: *${cur.label || "(none)"}* · badge *${cur.badge ? "ON" : "OFF"}*\n` +
        `┊ .membertag <text> — set your tag\n` +
        `┊ .admintag — Admin · .ownertag — Owner\n` +
        `┊ .membertag off — remove tag\n` +
        `╰────────────────────⬢`
      );
    }
    else if (arg) label = arg.slice(0, 30);

    tags[chatId] = { label, badge, at: Date.now() };

    const lines = [
      label ? `🏷️ Tag: *${label}*` : `🏷️ Tag cleared`,
      `Admin badge setting: *${badge ? "ON" : "OFF"}*`,
    ];
    if (badge && !isAdmin) {
      lines.push(`⚠️ *Bot is NOT group admin*`);
      lines.push(`Make this bot number a group admin first,`);
      lines.push(`then WhatsApp will show the real admin badge.`);
      lines.push(`Bot cannot fake the badge — WhatsApp controls it.`);
    } else if (badge && isAdmin) {
      lines.push(`✅ Bot is admin — WhatsApp will show real admin badge.`);
    }
    lines.push(`👉 Tag saved for this group.`);
    lines.push(`.membertag <text> · .membertag off · .tagstatus`);

    return reply(
      `╭─〔 ✦ 🏷️ TAG SET ✦ 〕─⬢\n` +
      lines.map(l => `┊ ${l}`).join("\n") +
      `\n╰────────────────────⬢`
    );
  }
};
