"use strict";
// Commands/linktag.js - LINKTAG FINAL - FIXED - NOW RESPONDS
// FIX: Loader mismatch (name vs command), execute signature, preview, args
// .linktag <group link> [message]
// E.g: .linktag https://chat.whatsapp.com/I2XCf7Xefdv4GK11cLE9gC?s=cl&p=a&iam=2 Join my group

async function runLinktag(sock, m, args, from, reply) {
  try {
    if (!from) from = m?.key?.remoteJid;
    if (!reply) reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });

    const isGroup = from?.endsWith("@g.us");
    if (!isGroup) return reply("Linktag only works in groups.");

    // ===== FIX ARGS - Works for all loaders =====
    // Loader 1: args = ["https://...", "Join"]
    // Loader 2: args = "https://... Join"
    // Loader 3: args = [] but text is in m.message
    let input = "";
    if (typeof args === "string") input = args;
    else if (Array.isArray(args) && args.length) input = args.join(" ");
    else input = m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || "";

    // Remove command prefix if still there: .linktag / !linktag / linktag
    input = String(input).replace(/^[.!\/]?(linktag|ltag|grouplinktag)\s*/i, "").trim();

    if (!input) return reply("Usage:\n.linktag https://chat.whatsapp.com/xxxxx\n\nExample:\n.linktag https://chat.whatsapp.com/I2XCf7Xefdv4GK11cLE9gC?s=cl&p=a&iam=2 Join my group");

    const linkMatch = input.match(/https?:\/\/chat\.whatsapp\.com\/[A-Za-z0-9?=&_\-\.]+/i);
    if (!linkMatch) return reply("No valid WhatsApp group link found.\nSend like:\n.linktag https://chat.whatsapp.com/xxxxx");

    const groupLink = linkMatch[0];
    let customMsg = input.replace(groupLink, "").trim();
    if (!customMsg) customMsg = "Join my group";

    // Get members
    let metadata;
    try { metadata = await sock.groupMetadata(from); }
    catch { return reply("Cannot get group members. Make bot admin."); }

    const participants = metadata.participants || [];
    const allJids = participants.map(p => p.id).filter(Boolean);
    if (!allJids.length) return reply("No members found.");

    const firstNumber = allJids[0].split("@")[0];
    const visibleTag = `@${firstNumber}`;
    const first50 = allJids.slice(0, 50);
    const invisible50 = first50.map(jid => `@${jid.split("@")[0]}`).join(" ");

    // Delay for PFP preview - 2.5s
    await new Promise(r => setTimeout(r, 2500));

    // ===== FINAL MESSAGE =====
    const readMoreBreak = "\n\u200B".repeat(400);
    const finalText = `${customMsg}\n\n${groupLink}\n\n${visibleTag}${readMoreBreak}\n${invisible50}\n@`;

    // FIX: Do NOT use linkPreview - Baileys does not have sock.getLinkPreview
    // That was causing silent fail. Just send text + mentions, WhatsApp will generate PFP preview by itself.
    await sock.sendMessage(from, {
      text: finalText,
      mentions: allJids
    }, { quoted: m });

  } catch (e) {
    console.log("[LINKTAG ERROR]", e);
    try { await sock.sendMessage(from || m?.key?.remoteJid, { text: "Linktag Error: " + e.message }, { quoted: m }); } catch {}
  }
}

module.exports = {
  // FIX: Provide BOTH name and command as STRING so any loader can find it
  name: "linktag",
  command: "linktag",
  commands: ["linktag", "ltag", "grouplinktag"],
  aliases: ["ltag", "grouplinktag"],
  desc: "Linktag - Group Link + Preview + 1 Visible Tag + 50 Invisible Hidetag",
  category: "Group",
  ownerOnly: false,

  // FIX: Universal execute - supports (sock,m,args) AND ({sock,m,args,from,reply})
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    // Style 1: execute({sock,m,args,from,reply})
    if (a && a.sock) {
      ({ sock, m, args = [], from, reply } = a);
      if (!from) from = m?.key?.remoteJid;
    }
    // Style 2: execute(sock, m, args, extra)
    else {
      sock = a; m = b;
      const extra = c || {};
      args = extra.args || [];
      from = extra.from || m?.key?.remoteJid;
      reply = extra.reply;
      // If 3rd arg is array (args), use it
      if (Array.isArray(c)) args = c;
    }
    // Fallback from
    if (!from) from = m?.key?.remoteJid;
    return runLinktag(sock, m, args, from, reply);
  },
  run: async function (a, b, c) { return this.execute(a, b, c); },
  handler: async function (a, b, c) { return this.execute(a, b, c); }
};
