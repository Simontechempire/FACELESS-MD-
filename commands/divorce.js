"use strict";

// ╔══════════════════════════════════════╗
// ║        FACELESS MD - DIVORCE        ║
// ║  REAL BUTTON CONFIRM / CANCEL       ║
// ║ ONLY MARRIED PARTNER CAN CLICK      ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const DIVORCE_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = DIVORCE_PFP;

// Use global so marry.js + divorce.js share same married couples
// In marry.js change: const married = {} -> global.marriedCouples = global.marriedCouples || {}
global.marriedCouples = global.marriedCouples || {};
global.divorceRequests = global.divorceRequests || {};
const married = global.marriedCouples;
const divorceRequests = global.divorceRequests;

module.exports = {
  name: "divorce",
  aliases: ["divorce", "breakup", "unmarry"],
  desc: "Divorce your partner - only partner can confirm",
  category: "Fun",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const chatId = from;
    const senderJid = m?.key?.participant || m?.key?.remoteJid || from;
    const senderName = `@${String(senderJid).split('@')[0]}`;

    // ---------- BUTTON CLICK HANDLER ----------
    const btnId = m?.message?.buttonsResponseMessage?.selectedButtonId
      || m?.message?.listResponseMessage?.singleSelectReply?.selectedRowId
      || m?.message?.templateButtonReplyMessage?.selectedId
      || "";
    const rawText = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").toLowerCase().trim();
    const cmd = rawText.split(" ")[0].replace(".", "");

    let isConfirm = btnId.startsWith("divorce_yes_") || cmd === "yesdivorce";
    let isCancel = btnId.startsWith("divorce_no_") || cmd === "nodivorce";

    if (isConfirm || isCancel) {
      const req = divorceRequests[chatId];
      if (!req) {
        return reply(`╭─〔 DIVORCE 〕─⬢\n┊ No active divorce request.\n╰────────────────────⬢`);
      }

      // 🔒 ONLY THE PARTNER CAN CONFIRM / CANCEL
      if (senderJid !== req.to) {
        return sock.sendMessage(from, {
          text: `╭─〔 DIVORCE 〕─⬢\n┊ ❌ @${senderJid.split('@')[0]} you cannot click this!\n┊ This divorce is only for @${req.to.split('@')[0]}\n┊ Only she/he can Confirm or Cancel.\n╰────────────────────⬢`,
          mentions: [senderJid, req.to]
        }, { quoted: m });
      }

      const partner = `@${req.from.split('@')[0]}`;
      if (isConfirm) {
        // Remove marriage both ways
        if (married[chatId]) {
          delete married[chatId][`${req.from}|${req.to}`];
          delete married[chatId][`${req.to}|${req.from}`];
        }
        delete divorceRequests[chatId];
        return sock.sendMessage(from, {
          image: { url: DIVORCE_PFP },
          caption: `╭─〔 DIVORCED 💔 〕─⬢\n┊ ${senderName} clicked ✅ CONFIRM\n┊\n┊ ${partner} 💔 ${senderName}\n┊ Are now DIVORCED.\n┊\n┊ Marriage ended in this group.\n╰────────────────────⬢`,
          mentions: [req.from, req.to]
        }, { quoted: m });
      }
      if (isCancel) {
        delete divorceRequests[chatId];
        return sock.sendMessage(from, {
          image: { url: DIVORCE_PFP },
          caption: `╭─〔 DIVORCE CANCELLED ❤️ 〕─⬢\n┊ ${senderName} clicked ❌ CANCEL\n┊\n┊ ${partner} 💍 ${senderName}\n┊ Are still MARRIED!\n┊ Love wins!\n╰────────────────────⬢`,
          mentions: [req.from, req.to]
        }, { quoted: m });
      }
    }

    // ---------- .divorce - Find partner ----------
    // Find who sender is married to in this group
    let partnerJid = null;
    // 1. Mentioned / Replied
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) partnerJid = mentioned[0];
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) partnerJid = m.message.extendedTextMessage.contextInfo.participant;
    // 2. Auto-find from married list
    else if (married[chatId]) {
      for (const key of Object.keys(married[chatId])) {
        const [a1, b1] = key.split("|");
        if (a1 === senderJid) partnerJid = b1;
        if (b1 === senderJid) partnerJid = a1;
      }
    }

    if (!partnerJid) {
      return sock.sendMessage(from, {
        image: { url: DIVORCE_PFP },
        caption: `╭─〔 DIVORCE 〕─⬢\n┊ You are not married to anyone in this group.\n┊\n┊ How to divorce:\n┊ 1. Reply to partner + .divorce\n┊ 2. Or .divorce @partner\n┊ 3. Or just .divorce if you are married\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (partnerJid === senderJid) {
      return reply(`╭─〔 DIVORCE 〕─⬢\n┊ You can't divorce yourself 😅\n╰────────────────────⬢`);
    }

    // Check they are actually married
    const isMarried = married[chatId]?.[`${senderJid}|${partnerJid}`] || married[chatId]?.[`${partnerJid}|${senderJid}`];
    if (!isMarried) {
      return reply(`╭─〔 DIVORCE 〕─⬢\n┊ You are not married to @${partnerJid.split('@')[0]}\n╰────────────────────⬢`);
    }

    const partnerName = `@${partnerJid.split('@')[0]}`;
    divorceRequests[chatId] = { from: senderJid, to: partnerJid, at: Date.now() };

    return sock.sendMessage(from, {
      image: { url: DIVORCE_PFP },
      caption: `╭─〔 DIVORCE 💔 〕─⬢\n┊ ${senderName} wants to divorce ${partnerName}\n┊\n┊ ${partnerName} click below:\n┊ Only you can Confirm or Cancel\n╰────────────────────⬢`,
      footer: "FACELESS MD - DIVORCE",
      buttons: [
        { buttonId: `divorce_yes_${partnerJid}`, buttonText: { displayText: "✅ CONFIRM DIVORCE" } },
        { buttonId: `divorce_no_${partnerJid}`, buttonText: { displayText: "❌ CANCEL" } },
      ],
      headerType: 4,
      mentions: [senderJid, partnerJid]
    }, { quoted: m });
  }
};
