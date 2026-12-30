"use strict";

// ╔══════════════════════════════════════╗
// ║         FACELESS MD - MARRY         ║
// ║  REAL BUTTON ACCEPT / REJECT        ║
// ║  ONLY PROPOSED PERSON CAN CLICK     ║
// ║  + SHARED WITH DIVORCE.JS           ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MARRY_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = MARRY_PFP;

// FIXED - SHARED WITH DIVORCE.JS
global.marriedCouples = global.marriedCouples || {};
global.divorceRequests = global.divorceRequests || {};
global.marryProposals = global.marryProposals || {};
const proposals = global.marryProposals; // { groupJid: { from, to, at } }
const married = global.marriedCouples; // { groupJid: { "from|to": true } }

const marryLines = [
  "Will you marry me? I want to spend forever with you.",
  "I choose you, today and forever. Will you marry me?",
  "You are my person. Let's make it official. Marry me?",
  "I don't need a perfect life, I just need you in it. Marry me?",
  "From this group chat to forever, will you marry me?",
  "You stole my heart, now I want to give you my last name.",
  "I want to wake up next to you every morning. Marry me?",
  "You are my home. Will you marry me?",
  "Let's turn this chat into a love story. Marry me?",
  "I am not just shooting my shot, I am proposing. Marry me?",
];

module.exports = {
  name: "marry",
  aliases: ["marry", "propose", "wedding", "yes", "no"],
  desc: "Marry with Accept/Reject buttons - only target can click",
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

    let isAccept = btnId.startsWith("marry_yes_") || cmd === "yes";
    let isReject = btnId.startsWith("marry_no_") || cmd === "no";

    if (isAccept || isReject) {
      const p = proposals[chatId];
      if (!p) {
        return reply(`╭─〔 MARRY 〕─⬢\n┊ No active proposal in this group.\n╰────────────────────⬢`);
      }

      // 🔒 ONLY THE PROPOSED PERSON CAN ACCEPT / REJECT
      if (senderJid !== p.to) {
        return sock.sendMessage(from, {
          text: `╭─〔 MARRY 〕─⬢\n┊ ❌ @${senderJid.split('@')[0]} you cannot click this!\n┊ This proposal is only for @${p.to.split('@')[0]}\n┊ Only she/he can Accept or Reject.\n╰────────────────────⬢`,
          mentions: [senderJid, p.to]
        }, { quoted: m });
      }

      const proposer = `@${p.from.split('@')[0]}`;

      if (isAccept) {
        married[chatId] = married[chatId] || {};
        married[chatId][`${p.from}|${p.to}`] = true;
        delete proposals[chatId];
        return sock.sendMessage(from, {
          image: { url: MARRY_PFP },
          caption: `╭─〔 MARRIED 💍❤️ 〕─⬢\n┊ ${senderName} clicked ✅ ACCEPT!\n┊\n┊ ${proposer} 💍 ${senderName}\n┊ Are now MARRIED in this group!\n┊\n┊ Congratulations! 🎉\n╰────────────────────⬢`,
          mentions: [p.from, p.to]
        }, { quoted: m });
      }

      if (isReject) {
        delete proposals[chatId];
        return sock.sendMessage(from, {
          image: { url: MARRY_PFP },
          caption: `╭─〔 MARRY 💔 〕─⬢\n┊ ${senderName} clicked ❌ REJECT!\n┊\n┊ Sorry ${proposer}, she/he said NO.\n┊ Try again with someone else.\n╰────────────────────⬢`,
          mentions: [p.from, p.to]
        }, { quoted: m });
      }
    }

    // ---------- .marry PROPOSE ----------
    let targetJid = null;
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) targetJid = mentioned[0];
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) targetJid = m.message.extendedTextMessage.contextInfo.participant;

    if (!targetJid) {
      return sock.sendMessage(from, {
        image: { url: MARRY_PFP },
        caption: `╭─〔 MARRY 〕─⬢\n┊ How to marry:\n┊\n┊ 1. Reply to someone + .marry\n┊ 2. Or .marry @user\n┊\n┊ Then she/he clicks ✅ ACCEPT or ❌ REJECT\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (targetJid === senderJid) {
      return reply(`╭─〔 MARRY 〕─⬢\n┊ You can't marry yourself 😅\n╰────────────────────⬢`);
    }

    if (married[chatId]?.[`${senderJid}|${targetJid}`] || married[chatId]?.[`${targetJid}|${senderJid}`]) {
      return reply(`╭─〔 MARRY 〕─⬢\n┊ You two are already married! 💍\n╰────────────────────⬢`);
    }

    const targetName = `@${targetJid.split('@')[0]}`;
    const line = marryLines[Math.floor(Math.random() * marryLines.length)];
    proposals[chatId] = { from: senderJid, to: targetJid, at: Date.now() };

    // ---------- BOX MENU - BUTTONS ----------
    return sock.sendMessage(from, {
      image: { url: MARRY_PFP },
      caption: `╭─〔 MARRY 💍 〕─⬢\n┊ ${senderName} 💍 ${targetName}\n┊\n┊ ${senderName} is proposing to ${targetName}\n┊\n┊ ${line}\n┊\n┊ ${targetName} click below:\n┊ Only you can Accept or Reject\n╰────────────────────⬢`,
      footer: "FACELESS MD - MARRY",
      buttons: [
        { buttonId: `marry_yes_${targetJid}`, buttonText: { displayText: "✅ ACCEPT" } },
        { buttonId: `marry_no_${targetJid}`, buttonText: { displayText: "❌ REJECT" } },
      ],
      headerType: 4,
      mentions: [senderJid, targetJid]
    }, { quoted: m });
  }
};
