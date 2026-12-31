"use strict";
// FACELESS MD - INVISIBLETAG - ZERO TAG SHOWING
// .invisibletag <message> - Everybody gets ping, NO tag shows at all
// Different from hidetag.js - hidetag shows 1 tag, this shows 0

module.exports = {
  name: "invisibletag",
  command: ["invisibletag", "itag", "invistag", "notag"],
  desc: "Invisible Tag - No Tag Showing, All Members Pinged",
  category: "Group",
  execute: async (sock, m, args, extra) => {
    try {
      const from = m?.key?.remoteJid || extra?.from;
      const isGroup = from?.endsWith("@g.us");
      if (!isGroup) return sock.sendMessage(from, { text: "❌ Invisibletag only works in groups." }, { quoted: m });

      // Get message text
      let text = "";
      if (typeof args === "string") text = args;
      else if (Array.isArray(args)) text = args.join(" ");
      else text = m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || "";

      // Remove command prefix
      let msg = text.replace(/^[.!\/]?(invisibletag|itag|invistag|notag)\s*/i, "").trim();
      if (!msg) msg = "Group members are good";

      // Get all members
      let metadata;
      try { metadata = await sock.groupMetadata(from); }
      catch { return sock.sendMessage(from, { text: "❌ Can't get group members. Make bot admin." }, { quoted: m }); }

      const participants = metadata.participants || [];
      if (!participants.length) return sock.sendMessage(from, { text: "❌ No members found." }, { quoted: m });

      const allJids = participants.map(p => p.id).filter(Boolean);

      // ===== INVISIBLE - NO @ IN TEXT AT ALL =====
      // Mentions array carries ALL members, so everybody gets ping
      // But text has zero @, so zero tag shows
      return await sock.sendMessage(from, {
        text: msg,
        mentions: allJids
      }, { quoted: m });

    } catch (e) {
      console.log("[INVISIBLETAG ERROR]", e);
      try { await sock.sendMessage(m.key.remoteJid, { text: "Invisibletag Error: " + e.message }, { quoted: m }); } catch {}
    }
  },
  run: async function (sock, m, args, extra) { return this.execute(sock, m, args, extra); },
  handler: async function (sock, m, args, extra) { return this.execute(sock, m, args, extra); }
};
