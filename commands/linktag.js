"use strict";
// FACELESS MD - LINKTAG FINAL
// .linktag <group link> [message]
// E.g: .linktag https://chat.whatsapp.com/I2XCf7Xefdv4GK11cLE9gC?s=cl&p=a&iam=2
// Result: Link + PFP Preview + 1 Visible @ + 50 Invisible Hidetag

module.exports = {
  name: "linktag",
  command: ["linktag", "ltag", "grouplinktag"],
  desc: "Linktag - Group Link + Preview + 1 Visible Tag + 50 Invisible Hidetag",
  category: "Group",
  execute: async (sock, m, args, extra) => {
    try {
      const from = m?.key?.remoteJid || extra?.from;
      const isGroup = from?.endsWith("@g.us");
      if (!isGroup) return sock.sendMessage(from, { text: "❌ Linktag only works in groups." }, { quoted: m });

      // Get text
      let text = "";
      if (typeof args === "string") text = args;
      else if (Array.isArray(args)) text = args.join(" ");
      else text = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";

      let input = text.replace(/^[.!\/]?(linktag|ltag|grouplinktag)\s*/i, "").trim();
      if (!input) return sock.sendMessage(from, { text: "❌ Usage:\n.linktag https://chat.whatsapp.com/xxxxx\n\nExample:\n.linktag https://chat.whatsapp.com/I2XCf7Xefdv4GK11cLE9gC?s=cl&p=a&iam=2 Join my group" }, { quoted: m });

      // Extract group link
      const linkMatch = input.match(/https?:\/\/chat\.whatsapp\.com\/[A-Za-z0-9?=&_\-\.]+/i);
      if (!linkMatch) return sock.sendMessage(from, { text: "❌ No valid WhatsApp group link found." }, { quoted: m });

      const groupLink = linkMatch[0];
      let customMsg = input.replace(groupLink, "").trim();
      if (!customMsg) customMsg = "Join my group 👇";

      // Get members
      let metadata;
      try { metadata = await sock.groupMetadata(from); }
      catch { return sock.sendMessage(from, { text: "❌ Can't get group members. Make bot admin." }, { quoted: m }); }

      const participants = metadata.participants || [];
      const allJids = participants.map(p => p.id).filter(Boolean);
      if (!allJids.length) return sock.sendMessage(from, { text: "❌ No members found." }, { quoted: m });

      // ===== 1 VISIBLE @ TAG =====
      const firstNumber = allJids[0].split("@")[0];
      const visibleTag = `@${firstNumber}`;

      // ===== 50 INVISIBLE HIDETAG =====
      const first50 = allJids.slice(0, 50);
      const invisible50 = first50.map(jid => `@${jid.split("@")[0]}`).join(" ");

      // ===== DELAY FOR PFP PREVIEW =====
      // WhatsApp need 2.5s to fetch group PFP + name for the link
      // If send too fast, na only blue link go show, no preview
      await new Promise(r => setTimeout(r, 2500));

      // ===== PREVIEW =====
      let preview = null;
      try {
        if (sock.getLinkPreview) preview = await sock.getLinkPreview(groupLink);
      } catch {}

      // ===== FINAL MESSAGE =====
      // Visible: Msg + Link + Preview + @
      // Hidden: Read More break + 50 invisible tags
      const readMoreBreak = "\n\u200B".repeat(400);
      const finalText = `${customMsg}\n\n${groupLink}\n\n${visibleTag}${readMoreBreak}\n${invisible50}\n@`;

      const msgOptions = {
        text: finalText,
        mentions: allJids, // ALL ping, only 1 @ visible for front
      };

      if (preview) msgOptions.linkPreview = preview;

      return await sock.sendMessage(from, msgOptions, { quoted: m });

    } catch (e) {
      console.log("[LINKTAG ERROR]", e);
      try { await sock.sendMessage(m.key.remoteJid, { text: "Linktag Error: " + e.message }, { quoted: m }); } catch {}
    }
  },
  run: async function (sock, m, args, extra) { return this.execute(sock, m, args, extra); },
  handler: async function (sock, m, args, extra) { return this.execute(sock, m, args, extra); }
};
