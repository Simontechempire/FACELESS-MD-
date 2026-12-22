"use strict";
// Commands/promoteall.js - FACELESS X MD - PROMOTE ALL
// .promoteall - promote ALL members to admin
// Group admin only. Bot must be admin.

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

module.exports = {
  name: "promoteall",
  aliases: ["promote-all", "makealladmin", "adminall"],
  desc: "Promote all members to admin",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};

    if (!from.endsWith("@g.us")) return reply("❌ Only in groups");

    // Confirm - prevent accidental promote
    const confirm = (args[0] || "").toLowerCase();
    if (confirm !== "yes") {
      return reply(
        `⚠️ *PROMOTE ALL?*\n\nThis will make ALL members admin.\n\nTo confirm, type:\n.promoteall yes`
      );
    }

    // Only group admin / owner can use
    let isAdmin = false, isBotAdmin = false, meta;
    try {
      meta = await sock.groupMetadata(from);
      const me = digits(sender);
      const p = meta.participants.find(x => digits(x.id) === me || digits(x.lid) === me);
      isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
      const bot = meta.participants.find(x => digits(x.id) === digits(sock.user?.id));
      isBotAdmin = !!(bot?.admin === "admin" || bot?.admin === "superadmin");
    } catch { return reply("❌ Could not get group info"); }

    const isOwnerCheck = isOwner || m?.key?.fromMe || [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(digits(sender));
    if (!isAdmin && !isOwnerCheck) return reply("❌ Only group admin can use this");
    if (!isBotAdmin) return reply("❌ Bot must be admin to promote");

    // All normal members (not already admin, not bot)
    const botId = digits(sock.user?.id);
    const targets = meta.participants
      .filter(x => !x.admin)
      .map(x => x.id)
      .filter(id => digits(id) !== botId);

    if (!targets.length) return reply("❌ Everyone is already admin");

    await reply(`⏳ Promoting ${targets.length} member(s) to admin...`);

    let done = 0, failed = 0;
    for (const id of targets) {
      try {
        await sock.groupParticipantsUpdate(from, [id], "promote");
        done++;
        await new Promise(r => setTimeout(r, 500)); // avoid rate limit
      } catch { failed++; }
    }

    return reply(`✅ *PROMOTE ALL DONE*\n\nPromoted: ${done}\nFailed: ${failed}\nNow everyone is admin`);
  }
};
