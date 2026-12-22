
"use strict";
// Commands/addtheme.js - FACELESS X MD - REAL SHARED THEME - STOCK BAILLEYS ONLY
// .addtheme emerald - sets wallpaper + bubble color for EVERYONE. NOT pfp.
// Reply to image + .addtheme pfp - changes group icon only

const { proto } = require("@whiskeysockets/baileys");
let generateID;
try { ({ generateMessageIDV2: generateID } = require("@whiskeysockets/baileys")); } catch {}
if (!generateID) { try { ({ generateMessageID: generateID } = require("@whiskeysockets/baileys")); } catch {} }

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}
function getQuoted(m) { return getContext(m).quotedMessage || null; }

const THEMES = {
  "default": "Default-Blue@Minimal",
  "blue": "Default-Blue@Minimal",
  "default-blue": "Default-Blue@Minimal",
  "emerald": "Emerald@Minimal",
  "green": "WhatsApp-Green@Minimal",
  "whatsapp-green": "WhatsApp-Green@Minimal",
  "pink": "Pink@Minimal",
  "red": "Red@Minimal",
  "royal-blue": "Royal-Blue@Minimal",
  "royalblue": "Royal-Blue@Minimal",
  "purple": "Tyrian-Purple@Minimal",
  "tyrian": "Tyrian-Purple@Minimal",
  "tonal-blue": "Default-Blue@Tonal@Minimal",
  "tonal-emerald": "Emerald@Tonal@Minimal",
  "tonal-pink": "Pink@Tonal",
  "tonal-red": "Red@Tonal",
  "tonal-purple": "Tyrian-Purple@Tonal",
  "tonal-green": "WhatsApp-Green@Tonal",
  "newyear": "New-Year@Minimal",
  "gryffindor": "Gryffindor@Minimal",
  "hufflepuff": "Hufflepuff@Minimal",
  "ravenclaw": "Ravenclaw@Minimal",
  "slytherin": "Slytherin@Minimal",
};

async function setSharedThemeStock(sock, jid, themeId) {
  const messageId = generateID ? generateID(sock.user?.id) : `3EB0${Date.now().toString(16).toUpperCase()}${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
  const key = { remoteJid: jid, fromMe: true, id: messageId };
  const protocolMessage = {
    key: key,
    type: proto.ProtocolMessage.Type.CHAT_THEME_SETTING,
    chatThemeSetting: { themeId: themeId },
  };
  await sock.relayMessage(jid, { protocolMessage }, { messageId: messageId });
  return true;
}

module.exports = {
  name: "addtheme",
  aliases: ["settheme", "grouptheme", "theme", "sharedtheme"],
  desc: "Set REAL shared group theme - stock Baileys only",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    if (!from?.endsWith("@g.us")) return reply("❌ Group only.\n\nGo group, type:\n.addtheme emerald");

    const input = (args.join(" ").trim().toLowerCase().split(/\s+/)[0] || "");
    const quoted = getQuoted(m);
    const quotedImage = quoted?.imageMessage;
    const quotedDocImage = quoted?.documentMessage?.mimetype?.startsWith("image/") ? quoted.documentMessage : null;

    if (!input && !quotedImage && !quotedDocImage) {
      return reply(
        `🎨 *SHARED GROUP THEME - REAL*\n` +
        `Theme = wallpaper + bubble color for EVERYONE. NOT pfp.\n\n` +
        `*Preset:*\n.addtheme emerald\n.addtheme blue\n.addtheme pink\n.addtheme red\n.addtheme purple\n.addtheme green\n.addtheme royal-blue\n.addtheme gryffindor\n\n` +
        `*Group icon only:*\n[reply image] .addtheme pfp`
      );
    }

    let groupName = "This Group";
    try { const meta = await sock.groupMetadata(from); groupName = meta.subject || groupName; } catch {}

    try {
      if (input === "pfp") {
        if (!quotedImage && !quotedDocImage) return reply("❌ For pfp, reply to image + .addtheme pfp");
        await reply("⏳ Changing group icon (PFP only, NOT theme)...");
        const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
        let stream = quotedImage ? await downloadContentFromMessage(quotedImage, "image") : await downloadContentFromMessage(quotedDocImage, "image");
        let buffer = Buffer.alloc(0);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        if (!buffer.length) return reply("❌ No fit download image.");
        await sock.updateProfilePicture(from, buffer);
        return reply(`✅ *GROUP ICON UPDATED*\nGroup: ${groupName}\nNote: This na only icon, no be theme.\nFor real theme: .addtheme emerald`);
      }

      if (input === "wallpaper" || input === "wall" || (!input && (quotedImage || quotedDocImage))) {
        return reply(`❌ Custom wallpaper image no fit with stock Baileys.\n\nUse preset instead:\n.addtheme emerald\n.addtheme pink\n.addtheme blue`);
      }

      const themeId = THEMES[input];
      if (!themeId) return reply(`❌ Unknown theme: ${input}\n\nTry: emerald, blue, pink, red, purple, green, royal-blue, gryffindor, hufflepuff, newyear\n\nExample: .addtheme emerald`);

      await reply(`⏳ Sharing theme *${input}* to EVERYONE...\nWallpaper + bubble color, NOT pfp.`);
      await setSharedThemeStock(sock, from, themeId);
      return reply(`✅ *SHARED THEME SENT FOR EVERYONE*\n\nGroup: ${groupName}\nTheme: ${input} (${themeId})\nScope: Everyone\nMethod: stock Baileys protocolMessage (CHAT_THEME_SETTING)\n\nEvery member with new WhatsApp version go see new wallpaper + bubble color.\nGroup icon (pfp) no change.\n\n🏢 FACELESS TECH`);
    } catch (e) {
      console.error("[ADDTHEME ERROR]", e);
      return reply(`❌ Failed to change theme.\n\n${String(e.message || "").slice(0, 200)}\n\nTry:\n• .addtheme emerald\n• Update bot, redeploy`);
    }
  }
};
