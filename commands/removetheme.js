"use strict";
// Commands/group/removetheme.js - .removetheme - FIXED LID/JID
// Bot was admin but code dey check LID vs JID

function norm(v) {
  if (!v) return "";
  let s = String(v).trim();
  if (s.includes(":")) s = s.split(":")[0];
  s = s.replace(/@.*$/, "");
  return s.replace(/\D/g, "");
}

function getBotIds(sock) {
  const ids = new Set();
  const u = sock?.user || {};
  for (const raw of [u.id, u.lid, u.jid, u.phoneNumber, sock?.authState?.creds?.me?.id, sock?.authState?.creds?.me?.lid]) {
    const n = norm(raw);
    if (n) ids.add(n);
  }
  return [...ids].filter(Boolean);
}

function getSenderIds(sender, m) {
  const ids = new Set();
  for (const raw of [sender, m?.sender, m?.key?.participant, m?.key?.participantAlt, m?.key?.remoteJidAlt]) {
    const n = norm(raw);
    if (n) ids.add(n);
  }
  return [...ids].filter(Boolean);
}

function matchParticipant(p, ids) {
  if (!p || !ids.length) return false;
  const pIds = [p.id, p.lid, p.phoneNumber, p.jid].map(norm).filter(Boolean);
  return pIds.some(pid => ids.includes(pid));
}

function isAdminParticipant(p) {
  if (!p) return false;
  return p.admin === "admin" || p.admin === "superadmin" || p.isAdmin === true || p.isSuperAdmin === true;
}

module.exports = {
  name: "removetheme",
  aliases: ["deltheme", "remtheme", "deletetheme", "cleartheme"],
  desc: "Remove group theme - admin only - FIXED LID/JID",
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

    if (!from?.endsWith("@g.us")) {
      return reply("❌ This command na for group only.");
    }

    let isAdmin = false;
    let isOwner = false;
    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;

      const botIds = getBotIds(sock);
      const senderIds = getSenderIds(sender, m);
      console.log("[REMOVETHEME] Bot IDs:", botIds, "| Sender IDs:", senderIds);

      const p = meta.participants.find(x => matchParticipant(x, senderIds));
      if (isAdminParticipant(p)) isAdmin = true;
      if (senderIds.some(id => ["2348071569915", "2348122029123"].includes(id))) isOwner = true;
      if (["2348071569915", "2348122029123"].some(n => String(sender || "").includes(n))) isOwner = true;

      const botP = meta.participants.find(x => matchParticipant(x, botIds));
      console.log("[REMOVETHEME] Bot participant found:", !!botP, "admin:", botP?.admin, "id:", botP?.id, "lid:", botP?.lid);
      if (!botP || !isAdminParticipant(botP)) {
        return reply("❌ Bot must be Admin first to remove group theme.\n\nMake bot admin, then try again.\n\nIf bot don be admin already, remove bot and add am again - WhatsApp LID go refresh.");
      }
    } catch (e) {
      console.error("[REMOVETHEME META]", e);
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
