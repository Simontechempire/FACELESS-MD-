"use strict";
// Commands/group/autounmute.js - .autounmute 10m / 10h / 10s - FIXED LID/JID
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

function parseTime(str) {
  if (!str) return null;
  const m = String(str).toLowerCase().trim().match(/^(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)?$/);
  if (!m) return null;
  const num = parseInt(m[1]);
  const unit = m[2] || "m";
  let ms = 0;
  let label = "";
  if (["s", "sec", "secs", "second", "seconds"].includes(unit)) { ms = num * 1000; label = `${num} second${num > 1 ? "s" : ""}`; }
  else if (["m", "min", "mins", "minute", "minutes"].includes(unit)) { ms = num * 60 * 1000; label = `${num} minute${num > 1 ? "s" : ""}`; }
  else if (["h", "hr", "hrs", "hour", "hours"].includes(unit)) { ms = num * 60 * 60 * 1000; label = `${num} hour${num > 1 ? "s" : ""}`; }
  else if (["d", "day", "days"].includes(unit)) { ms = num * 24 * 60 * 60 * 1000; label = `${num} day${num > 1 ? "s" : ""}`; }
  return { ms, label, num };
}

// Shared admin check - used for both "open now" and "timed" paths
async function checkAdmin(sock, m, from, sender) {
  const meta = await sock.groupMetadata(from);
  const botIds = getBotIds(sock);
  const senderIds = getSenderIds(sender, m);
  console.log("[AUTOUNMUTE] Bot IDs:", botIds, "| Sender IDs:", senderIds);

  let isAdmin = false;
  const p = meta.participants.find(x => matchParticipant(x, senderIds));
  if (isAdminParticipant(p)) isAdmin = true;
  if (senderIds.some(id => ["2348071569915", "2348122029123"].includes(id))) isAdmin = true;
  if (["2348071569915", "2348122029123"].some(n => String(sender || "").includes(n))) isAdmin = true;

  const botP = meta.participants.find(x => matchParticipant(x, botIds));
  console.log("[AUTOUNMUTE] Bot participant found:", !!botP, "admin:", botP?.admin, "id:", botP?.id, "lid:", botP?.lid);
  const botIsAdmin = botP && isAdminParticipant(botP);

  return { meta, isAdmin, botIsAdmin };
}

module.exports = {
  name: "autounmute",
  aliases: ["unmuteauto", "autoopen", "timedunmute", "unmute"],
  desc: "Auto unmute group after time - FIXED LID/JID",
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

    if (!from?.endsWith("@g.us")) return reply("❌ Group only.");

    const timeStr = args[0];
    // If no time, unmute NOW
    if (!timeStr) {
      try {
        const { isAdmin, botIsAdmin } = await checkAdmin(sock, m, from, sender);
        if (!botIsAdmin) return reply("❌ Bot must be Admin to open group.\n\nIf bot don be admin already, remove bot and add am again - WhatsApp LID go refresh.");
        if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use autounmute.");
      } catch (e) { console.error("[AUTOUNMUTE META]", e); return reply("❌ No fit load group info."); }
      try {
        await sock.groupSettingUpdate(from, "not_announcement");
        return reply(`🔊 *GROUP OPENED NOW*\n\nEverybody fit talk now ✅\n\n🏢 FACELESS TECH`);
      } catch { return reply("❌ Failed to open. Make sure bot na Admin."); }
    }

    const parsed = parseTime(timeStr);
    if (!parsed || parsed.ms < 5000) return reply("❌ Invalid time.\n\nUse: .autounmute 10s | .autounmute 10m | .autounmute 10h\nMin: 5s");

    let groupName = "This Group";
    try {
      const { meta, isAdmin, botIsAdmin } = await checkAdmin(sock, m, from, sender);
      groupName = meta.subject || groupName;
      if (!botIsAdmin) return reply("❌ Bot must be Admin to open group.\n\nIf bot don be admin already, remove bot and add am again - WhatsApp LID go refresh.");
      if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use autounmute.");
    } catch (e) { console.error("[AUTOUNMUTE META]", e); return reply("❌ No fit load group info."); }

    try {
      await reply(
        `⏳ *AUTO UNMUTE SET*\n\n` +
        `Group: ${groupName}\n` +
        `Group go open after: ${parsed.label}\n` +
        `If group dey muted now, e go still stay muted till time reach.\n\n` +
        `Bot go auto open am after ${parsed.label}.\n\n` +
        `🏢 FACELESS TECH`
      );

      setTimeout(async () => {
        try {
          await sock.groupSettingUpdate(from, "not_announcement");
          await sock.sendMessage(from, {
            text: `🔊 *GROUP AUTO OPENED*\n\nGroup: ${groupName}\nWait time: ${parsed.label} don reach\nEverybody fit talk now ✅\n\n🏢 FACELESS TECH`
          });
        } catch {}
      }, parsed.ms);

    } catch (e) {
      console.error("[AUTOUNMUTE ERROR]", e);
      return reply("❌ Failed. Make sure bot na Admin.");
    }
  }
};
