"use strict";
// Commands/group/addtheme.js - REAL SHARED THEME - STOCK BAILLEYS ONLY
// Uses @whiskeysockets/baileys ONLY. No toxic-baileys. No fork.
// Method: relayMessage -> protocolMessage -> chatThemeSetting
// Na same protocol WhatsApp app dey send when you pick Chat Theme -> Everyone
// Theme = wallpaper + bubble color for EVERYONE. NOT pfp.
// WhatsApp Dec 2026: any member fit share theme, no be admin only.

const { proto, generateMessageIDV2 } = require("@whiskeysockets/baileys");

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}
function getQuoted(m) {
  const ctx = getContext(m);
  return ctx.quotedMessage || null;
}

// Theme IDs wey WhatsApp dey understand
// Format: Name@Minimal / Name@Tonal - same as WhatsApp app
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
  // Build same protocolMessage WhatsApp app dey send for shared theme
  const messageId = generateMessageIDV2(sock.user?.id);
  const key = { remoteJid: jid, fromMe: true, id: messageId };

  // ChatThemeSetting proto - stock Baileys get am for proto
  const chatThemeSetting = {
    themeId: themeId,
    // WhatsApp expects theme to apply to everyone
    // Some versions use: themeId + isDefaultTheme false
  };

  const protocolMessage = {
    key: key,
    type: proto.ProtocolMessage.Type.CHAT_THEME_SETTING,
    chatThemeSetting: chatThemeSetting,
  };

  // relayMessage na stock Baileys function - e send raw protocol to group
  await sock.relayMessage(jid, { protocolMessage }, { messageId: messageId });
  return true;
}

module.exports = {
  name: "addtheme",
  aliases: ["settheme", "grouptheme", "theme", "sharedtheme"],
  desc: "Set REAL shared group theme - stock Baileys only, protocolMessage",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    if (!from?.endsWith("@g.us")) {
      return reply("❌ Group only.\n\nGo group, type:\n.addtheme emerald");
    }

    const rawArgs = args.join(" ").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const input = rawArgs[0] || "";
    const quoted = getQuoted(m);
    const quotedImage = quoted?.imageMessage;
    const quotedDocImage = quoted?.documentMessage?.mimetype?.startsWith("image/") ? quoted.documentMessage : null;

    if (!input && !quotedImage && !quotedDocImage) {
      return reply(
        `🎨 *SHARED GROUP THEME - REAL*\n` +
        `WhatsApp Dec 2026: theme = wallpaper + bubble color for EVERYONE.\n` +
        `No be pfp. Any member fit change am.\n\n` +
        `*Preset:*\n` +
        `.addtheme emerald\n` +
        `.addtheme blue\n` +
        `.addtheme pink\n` +
        `.addtheme red\n` +
        `.addtheme purple\n` +
        `.addtheme green\n` +
        `.addtheme royal-blue\n` +
        `.addtheme gryffindor\n\n` +
        `*Custom wallpaper:*\n` +
        `> [reply image] .addtheme wallpaper\n\n` +
        `*Old group icon only:*\n` +
        `> [reply image] .addtheme pfp`
      );
    }

    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;
    } catch {}

    try {
      // ===== PFP - only if explicit =====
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

      // ===== WALLPAPER - stock Baileys no fit do shared wallpaper image directly =====
      if (input === "wallpaper" || input === "wall" || (!input && (quotedImage || quotedDocImage))) {
        return reply(
          `❌ Custom wallpaper image no fit with stock Baileys.\n\n` +
          `Stock Baileys no get wallpaper upload protocol.\n` +
          `Use preset theme instead (works with stock):\n` +
          `.addtheme emerald\n` +
          `.addtheme pink\n` +
          `.addtheme blue\n\n` +
          `Preset theme dey change wallpaper + bubble color together.`
        );
      }

      // ===== PRESET SHARED THEME - STOCK PROTOCOL =====
      const themeId = THEMES[input];
      if (!themeId) {
        return reply(`❌ Unknown theme: ${input}\n\nTry: emerald, blue, pink, red, purple, green, royal-blue, gryffindor, hufflepuff, newyear\n\nExample: .addtheme emerald`);
      }

      await reply(`⏳ Sharing theme *${input}* to EVERYONE...\nWallpaper + bubble color, NOT pfp.`);

      await setSharedThemeStock(sock, from, themeId);

      return reply(
        `✅ *SHARED THEME SENT FOR EVERYONE*\n\n` +
        `Group: ${groupName}\n` +
        `Theme: ${input} (${themeId})\n` +
        `Scope: Everyone\n` +
        `Method: stock Baileys protocolMessage (CHAT_THEME_SETTING)\n\n` +
        `Every member with new WhatsApp version go see new wallpaper + bubble color.\n` +
        `If person WhatsApp old, e fit still see old look - make dem update WhatsApp.\n` +
        `Group icon (pfp) no change.\n\n` +
        `🏢 FACELESS TECH`
      );
    } catch (e) {
      console.error("[ADDTHEME ERROR]", e);
      return reply(
        `❌ Failed to change theme.\n\n` +
        `${String(e.message || "").slice(0, 200)}\n\n` +
        `Try:\n` +
        `• .addtheme emerald\n` +
        `• Update bot, redeploy\n` +
        `• Check Render log for [ADDTHEME ERROR]`
      );
    }
  }
};
