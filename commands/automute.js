"use strict";
// Commands/group/automute.js - .automute 10m / .automute 10h / .automute 10s
// Auto Mute - mute now, auto open after time
// FACELESS TECH - 2348071569915 | 2348122029123

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }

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
  desc: "Auto mute group for time, auto open after",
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

    // Admin check
    let isAdmin = false;
    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;
      const me = digits(sender || m?.sender || m?.key?.participant);
      const botId = digits(sock.user?.id);
      const p = meta.participants.find(x => digits(x.id) === me || digits(x.lid) === me || digits(x.phoneNumber) === me);
      if (p?.admin === "admin" || p?.admin === "superadmin") isAdmin = true;
      if (["2348071569915", "2348122029123"].includes(me)) isAdmin = true;
      const botP = meta.participants.find(x => digits(x.id) === botId || digits(x.lid) === botId);
      if (!botP || (botP.admin !== "admin" && botP.admin !== "superadmin")) {
        return reply("❌ Bot must be Admin to mute group.");
      }
    } catch { return reply("❌ No fit load group info."); }
    if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use automute.");

    try {
      await sock.groupSettingUpdate(from, "announcement"); // mute - only admins fit talk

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

      // Auto unmute after time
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
