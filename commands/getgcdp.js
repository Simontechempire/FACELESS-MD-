"use strict";
// Commands/getgcdp.js - FACELESS X MD - GET GC DP
// .getgcdp - in group, get that group DP
// .getgcdp <group link / group id>

module.exports = {
  name: "getgcdp",
  aliases: ["getgcpp", "gcdp", "groupdp", "gcpp"],
  desc: "Get group display picture",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    let target = from;
    const input = (args[0] || "").trim();

    // If user gave group link / id
    if (input) {
      if (input.includes("whatsapp.com/")) {
        const code = input.split("/").pop().split("?")[0];
        try {
          const gid = await sock.groupGetInviteInfo(code);
          target = gid.id;
        } catch { return reply("❌ Invalid group link"); }
      } else if (input.endsWith("@g.us")) {
        target = input;
      } else if (/^\d+$/.test(input)) {
        target = input + "@g.us";
      } else {
        return reply("❌ Give group link or group id\nExample: .getgcdp https://chat.whatsapp.com/xxxx");
      }
    }

    if (!target.endsWith("@g.us")) return reply("❌ Use this inside a group\nOr: .getgcdp <group link>");

    try {
      let groupName = "Group";
      try { const meta = await sock.groupMetadata(target); groupName = meta.subject || "Group"; } catch {}

      const pp = await sock.profilePictureUrl(target, "image");
      if (!pp) return reply(`❌ *${groupName}* has no group DP`);

      await sock.sendMessage(from, { image: { url: pp }, caption: `🖼️ *GROUP DP*\n\n👥 Group: ${groupName}\n🆔 ID: ${target}` }, { quoted: m });
    } catch (e) {
      return reply(`❌ No group DP found.\n${e.message}`);
    }
  }
};
