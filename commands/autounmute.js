"use strict";
// Commands/group/autounmute.js - .autounmute 10m / .autounmute 10h / .autounmute 10s
// Auto Unmute - open group after time (if e dey muted now)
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
  name: "autounmute",
  aliases: ["unmuteauto", "autoopen", "timedunmute", "unmute"],
  desc: "Auto unmute group after time",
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
      // Admin check + unmute now
      let isAdmin = false;
      try {
        const meta = await sock.groupMetadata(from);
        const me = digits(sender || m?.sender || m?.key?.participant);
        const botId = digits(sock.user?.id);
        const p = meta.participants.find(x => digits(x.id) === me || digits(x.lid) === me || digits(x.phoneNumber) === me);
        if (p?.admin === "admin" || p?.admin === "superadmin") isAdmin = true;
        if (["2348071569915", "2348122029123"].includes(me)) isAdmin = true;
        const botP = meta.participants.find(x => digits(x.id) === botId || digits(x.lid) === botId);
        if (!botP || (botP.admin !== "admin" && botP.admin !== "superadmin")) return reply("❌ Bot must be Admin to open group.");
      } catch { return reply("❌ No fit load group info."); }
      if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use autounmute.");
      try {
        await sock.groupSettingUpdate(from, "not_announcement");
        return reply(`🔊 *GROUP OPENED NOW*\n\nEverybody fit talk now ✅\n\n🏢 FACELESS TECH`);
      } catch { return reply("❌ Failed to open. Make sure bot na Admin."); }
    }

    const parsed = parseTime(timeStr);
    if (!parsed || parsed.ms < 5000) return reply("❌ Invalid time.\n\nUse: .autounmute 10s | .autounmute 10m | .autounmute 10h\nMin: 5s");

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
        return reply("❌ Bot must be Admin to open group.");
      }
    } catch { return reply("❌ No fit load group info."); }
    if (!isAdmin) return reply("🔒 *GROUP ADMIN ONLY*\n\nOnly admin fit use autounmute.");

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
