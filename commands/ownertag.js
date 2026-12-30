"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - OWNERTAG        ║
// ║     PURPLE OWNER - HIGHER THAN      ║
// ║            GOLD ADMIN               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

const ownerTags = {};

module.exports = {
  name: "ownertag",
  aliases: ["ownertag"],
  desc: "Set Owner tag - Purple, higher than Admin",
  category: "Group",
  ownerOnly: true,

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

    const chatId = from;
    const arg = args.join(" ").trim();

    if (!chatId.endsWith("@g.us")) {
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Group command only.\n┊ Run inside the group.\n┊ .ownertag\n╰────────────────────⬢`);
    }

    if (/^off$/i.test(arg)) {
      ownerTags[chatId] = { label: "" };
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Owner tag cleared.\n┊ .ownertag — set again\n╰────────────────────⬢`);
    }

    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(chatId);
      const digits = (v) => String(v || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, "");
      const me = [sock.user?.id, sock.user?.lid].map(digits).filter(Boolean);
      const part = (meta.participants || []).find(p =>
        [p.id, p.lid, p.phoneNumber].some(v => me.includes(digits(v)))
      );
      isAdmin = !!part?.admin;
    } catch {}

    ownerTags[chatId] = { label: "Owner", at: Date.now() };

    return reply(
      `╭─〔 OWNER TAG 〕─⬢\n` +
      `┊ Tag: Owner\n` +
      `┊ Colour: Purple\n` +
      `┊ Rank: Owner - Higher than Admin\n` +
      `┊ Admin = Gold\n` +
      `┊ Owner = Purple\n` +
      `┊ Bot Admin: ${isAdmin ? "YES" : "NO - make bot admin first"}\n` +
      `┊ Note: Real Rank is WhatsApp feature.\n` +
      `┊ It shows under your name in group.\n` +
      `┊ Set it in WhatsApp: Group > Your Name > Member Tag\n` +
      `┊ .ownertag off — remove\n` +
      `╰────────────────────⬢`
    );
  }
};
