"use strict";
// Commands/group/automute.js - .automute 10m / 10h / 10s - FIXED LID/JID
// Bot was admin but code dey check LID vs JID, so e fail.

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

module.exports = {
  name: "automute",
  aliases: ["muteauto", "autoclose", "timedmute", "mute"],
  desc: "Auto mute group for time, auto open after - FIXED LID/JID",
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
    if (!timeStr) {
      return reply(
        `🔇 *AUTO MUTE*\n\n` +
        `Usage:\n` +
        `.automute 10s - mute for 10 seconds\n` +
        `.automute 10m - mute for 10 minutes\n` +
        `.automute 10h - mute for 10 hours\n` +
        `.automute 1d - mute for 1 day\n\n` +
        `Bot go mute now, auto open after time reach.`
      );
    }

    const parsed = parseTime(timeStr);
    if (!parsed || parsed.ms < 5000) return reply("❌ Invalid time.\n\nUse: .automute 10s | .automute 10m | .automute 10h\nMin: 5s");

    // ===== FIXED ADMIN CHECK - LID + JID + phone =====
    let isAdmin = false;
    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;

      const botIds = getBotIds(sock);
      const senderIds = getSenderIds(sender, m);
      console.log("[AUTOMUTE] Bot IDs:", botIds, "| Sender IDs:", senderIds);

      const p = meta.participants.find(x => matchParticipant(x, senderIds));
      if (isAdminParticipant(p)) isAdmin = true;
      if (senderIds.some(id => ["2348071569915", "2348122029123"].includes(id))) isAdmin = true;
      if (["2348071569915", "2348122029123"].some(n => String(sender || "").includes(n))) isAdmin = true;

      const botP = meta.participants.find(x => matchParticipant(x, botIds));
      console.log("[AUTOMUTE] Bot participant found:", !!botP, "admin:", botP?.admin, "id:", botP?.id, "lid:", botP?.lid);
      if (!botP || !isAdminParticipant(botP)) {
        return reply("❌ Bot must be Admin to mute group.\n\nIf bot don be admin already, remove bot and add am again - WhatsApp LID go refresh.");
      }
    } catch (e) {
      console.error("[AUTOMUTE META]", e);
      return reply("❌ No fit load group info.");
    }
    if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use automute.");

    try {
      await sock.groupSettingUpdate(from, "announcement");

      await reply(
        `🔇 *GROUP MUTED*\n\n` +
        `Group: ${groupName}\n` +
        `Duration: ${parsed.label}\n` +
        `Auto open: After ${parsed.label}\n` +
        `Muted by: Admin\n\n` +
        `Only admins fit talk now.\n` +
        `Bot go auto open am after ${parsed.label}.\n\n` +
        `🏢 FACELESS TECH`
      );

      setTimeout(async () => {
        try {
          await sock.groupSettingUpdate(from, "not_announcement");
          await sock.sendMessage(from, {
            text: `🔊 *GROUP AUTO OPENED*\n\nGroup: ${groupName}\nMuted for: ${parsed.label}\nTime don reach, everybody fit talk now ✅\n\n🏢 FACELESS TECH`
          });
        } catch {}
      }, parsed.ms);

    } catch (e) {
      console.error("[AUTOMUTE ERROR]", e);
      return reply("❌ Failed to mute. Make sure bot na Admin.");
    }
  }
};
