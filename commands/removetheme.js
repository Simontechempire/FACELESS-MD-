"use strict";
// Commands/group/removetheme.js - .removetheme - ONLY remove group theme, no sub
// Group Admin only
// FACELESS TECH - 2348071569915 | 2348122029123

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }

module.exports = {
  name: "removetheme",
  aliases: ["deltheme", "remtheme", "deletetheme", "cleartheme"],
  desc: "Remove group theme - admin only",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a?.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // 1. Group only
    if (!from?.endsWith("@g.us")) {
      return reply("❌ This command na for group only.");
    }

    // 2. Admin only - everyone no fit remove theme again
    let isAdmin = false;
    let isOwner = false;
    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;
      const me = digits(sender || m?.sender || m?.key?.participant);
      const botId = digits(sock.user?.id);

      const p = meta.participants.find(x =>
        digits(x.id) === me || digits(x.lid) === me || digits(x.phoneNumber) === me
      );
      if (p?.admin === "admin" || p?.admin === "superadmin") isAdmin = true;
      if (["2348071569915", "2348122029123"].includes(me)) isOwner = true;

      const botP = meta.participants.find(x => digits(x.id) === botId || digits(x.lid) === botId);
      if (!botP || (botP.admin !== "admin" && botP.admin !== "superadmin")) {
        return reply("❌ Bot must be Admin first to remove group theme.\n\nMake bot admin, then try again.");
      }
    } catch {
      return reply("❌ No fit load group info. Try again.");
    }

    if (!isAdmin && !isOwner) {
      return reply(
        `🔒 *GROUP ADMIN ONLY*\n\n` +
        `Only group admin fit remove group theme.\n` +
        `Everyone no fit remove am again.\n\n` +
        `Ask admin make e type .removetheme`
      );
    }

    // 3. Remove theme (group picture)
    try {
      await reply("⏳ Removing group theme...");

      await sock.removeProfilePicture(from);

      return reply(
        `✅ *GROUP THEME REMOVED*\n\n` +
        `Group: ${groupName}\n` +
        `Theme don comot, group don go back to default.\n\n` +
        `To add new one:\n` +
        `Reply to image + .addtheme\n\n` +
        `🏢 FACELESS TECH`
      );
    } catch (e) {
      console.error("[REMOVETHEME ERROR]", e);
      return reply("❌ Failed to remove theme.\n\nMake sure:\n• Bot na Admin\n• Group get theme before");
    }
  }
};
