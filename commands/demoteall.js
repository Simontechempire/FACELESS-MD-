"use strict";
// Commands/demoteall.js - FACELESS X MD - DEMOTE ALL
// .demoteall - demote all admins to normal members (except bot + owner)
// Group admin only. Bot must be admin.

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

module.exports = {
  name: "demoteall",
  aliases: ["demote-all", "removealladmin"],
  desc: "Demote all admins",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};

    if (!from.endsWith("@g.us")) return reply("❌ Only in groups");

    // Confirm - prevent accidental demote
    const confirm = (args[0] || "").toLowerCase();
    if (confirm !== "yes") {
      return reply(
        `⚠️ *DEMOTE ALL?*\n\nThis will demote ALL admins to normal members.\nExcept bot + owner.\n\nTo confirm, type:\n.demoteall yes`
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
    if (!isBotAdmin) return reply("❌ Bot must be admin to demote");

    const botId = digits(sock.user?.id);
    const ownerIds = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);

    // All admins except bot + owner + yourself (the command sender)
    const targets = meta.participants
      .filter(x => x.admin === "admin" || x.admin === "superadmin")
      .map(x => x.id)
      .filter(id => digits(id) !== botId && !ownerIds.includes(digits(id)) && digits(id) !== digits(sender));

    if (!targets.length) return reply("❌ No admins to demote (only bot / owner / you are admin)");

    await reply(`⏳ Demoting ${targets.length} admin(s)...`);

    let done = 0, failed = 0;
    for (const id of targets) {
      try {
        await sock.groupParticipantsUpdate(from, [id], "demote");
        done++;
        await new Promise(r => setTimeout(r, 500)); // avoid rate limit
      } catch { failed++; }
    }

    return reply(`✅ *DEMOTE ALL DONE*\n\nDemoted: ${done}\nFailed: ${failed}\nRemaining admins: Bot + Owner + You`);
  }
};
