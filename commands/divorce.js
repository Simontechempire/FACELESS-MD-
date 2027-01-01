"use strict";

// ╔══════════════════════════════════════╗
// ║        FACELESS MD - DIVORCE        ║
// ║  REAL BUTTON CONFIRM / CANCEL       ║
// ║ ONLY MARRIED PARTNER CAN CLICK      ║
// ╚══════════════════════════════════════╝
// FIXED: Old buttons:[] no dey show again for WhatsApp.
// New: nativeFlowMessage quick_reply = REAL clickable buttons below.

const DIVORCE_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

global.marriedCouples = global.marriedCouples || {};
global.divorceRequests = global.divorceRequests || {};
const married = global.marriedCouples;
const divorceRequests = global.divorceRequests;

// ===== FIX: GET BUTTON CLICK - NEW + OLD FORMAT =====
function getButtonId(m) {
  const msg = m?.message || {};
  let cur = msg;
  for (let i = 0; i < 5; i++) {
    if (cur?.viewOnceMessage?.message) cur = cur.viewOnceMessage.message;
    else if (cur?.viewOnceMessageV2?.message) cur = cur.viewOnceMessageV2.message;
    else if (cur?.ephemeralMessage?.message) cur = cur.ephemeralMessage.message;
    else break;
  }
  // 1. NEW Baileys v7 - interactiveResponseMessage (real button click)
  if (cur?.interactiveResponseMessage?.body?.paramsJson) {
    try {
      const j = JSON.parse(cur.interactiveResponseMessage.body.paramsJson);
      if (j?.id) return j.id;
      if (j?.display_text) return j.display_text;
    } catch {}
  }
  if (cur?.interactiveResponseMessage?.body?.text) return cur.interactiveResponseMessage.body.text;
  // 2. OLD
  if (cur?.buttonsResponseMessage?.selectedButtonId) return cur.buttonsResponseMessage.selectedButtonId;
  if (cur?.listResponseMessage?.singleSelectReply?.selectedRowId) return cur.listResponseMessage.singleSelectReply.selectedRowId;
  if (cur?.templateButtonReplyMessage?.selectedId) return cur.templateButtonReplyMessage.selectedId;
  return "";
}

function norm(j) { return String(j || "").split(":")[0].replace(/\D/g, ""); }

async function sendDivorceProposal(sock, from, m, senderJid, senderName, partnerJid, partnerName) {
  const caption = `╭─〔 DIVORCE 💔 〕─⬢\n┊ ${senderName} wants to divorce ${partnerName}\n┊\n┊ ${partnerName} click below:\n┊ Only you can Confirm or Cancel\n╰────────────────────⬢`;

  // ===== REAL BUTTONS - nativeFlowMessage quick_reply =====
  const { generateWAMessageFromContent, proto } = require("@whiskeysockets/baileys");

  const interactiveMsg = {
    viewOnceMessage: {
      message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: proto.Message.InteractiveMessage.create({
          body: proto.Message.InteractiveMessage.Body.create({ text: caption }),
          footer: proto.Message.InteractiveMessage.Footer.create({ text: "FACELESS MD - DIVORCE" }),
          header: proto.Message.InteractiveMessage.Header.create({
            title: "💔 DIVORCE REQUEST",
            subtitle: "",
            hasMediaAttachment: false,
          }),
          nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
            buttons: [
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({ display_text: "✅ CONFIRM DIVORCE", id: `divorce_yes_${partnerJid}` })
              },
              {
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({ display_text: "❌ CANCEL", id: `divorce_no_${partnerJid}` })
              },
            ],
          }),
          contextInfo: {
            mentionedJid: [senderJid, partnerJid],
            forwardingScore: 0,
            isForwarded: false,
          }
        })
      }
    }
  };

  const waMsg = generateWAMessageFromContent(from, interactiveMsg, { userJid: sock.user?.id, quoted: m });
  await sock.relayMessage(from, waMsg.message, { messageId: waMsg.key.id });
  return waMsg;
}

module.exports = {
  name: "divorce",
  aliases: ["divorce", "breakup", "unmarry"],
  desc: "Divorce your partner - only partner can confirm",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const chatId = from;
    const senderJid = m?.key?.participant || m?.sender || m?.key?.remoteJid || from;
    const senderName = `@${String(senderJid).split('@')[0]}`;

    // ---------- BUTTON CLICK HANDLER - FIXED ----------
    const btnId = getButtonId(m);
    const rawText = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").toLowerCase().trim();
    const cmd = rawText.split(" ")[0].replace(".", "");

    let isConfirm = btnId.startsWith("divorce_yes_") || btnId.includes("CONFIRM") || cmd === "yesdivorce";
    let isCancel = btnId.startsWith("divorce_no_") || btnId.includes("CANCEL") || cmd === "nodivorce";

    if (isConfirm || isCancel) {
      const req = divorceRequests[chatId];
      if (!req) return reply(`╭─〔 DIVORCE 〕─⬢\n┊ No active divorce request.\n╰────────────────────⬢`);

      // 🔒 ONLY THE PARTNER CAN CONFIRM / CANCEL - LID SAFE
      if (norm(senderJid) !== norm(req.to)) {
        return sock.sendMessage(from, {
          text: `╭─〔 DIVORCE 〕─⬢\n┊ ❌ @${senderJid.split('@')[0]} you cannot click this!\n┊ This divorce is only for @${req.to.split('@')[0]}\n┊ Only she/he can Confirm or Cancel.\n╰────────────────────⬢`,
          mentions: [senderJid, req.to]
        }, { quoted: m });
      }

      const partner = `@${req.from.split('@')[0]}`;
      if (isConfirm) {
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
    let partnerJid = null;
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) partnerJid = mentioned[0];
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) partnerJid = m.message.extendedTextMessage.contextInfo.participant;
    else if (married[chatId]) {
      for (const key of Object.keys(married[chatId])) {
        const [a1, b1] = key.split("|");
        if (norm(a1) === norm(senderJid)) partnerJid = b1;
        if (norm(b1) === norm(senderJid)) partnerJid = a1;
      }
    }

    if (!partnerJid) {
      return sock.sendMessage(from, {
        image: { url: DIVORCE_PFP },
        caption: `╭─〔 DIVORCE 〕─⬢\n┊ You are not married to anyone in this group.\n┊\n┊ How to divorce:\n┊ 1. Reply to partner + .divorce\n┊ 2. Or .divorce @partner\n┊ 3. Or just .divorce if you are married\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (norm(partnerJid) === norm(senderJid)) return reply(`╭─〔 DIVORCE 〕─⬢\n┊ You can't divorce yourself 😅\n╰────────────────────⬢`);

    // Check they are actually married - LID safe
    let isMarried = false;
    if (married[chatId]) {
      for (const key of Object.keys(married[chatId])) {
        const [a1, b1] = key.split("|");
        if ((norm(a1) === norm(senderJid) && norm(b1) === norm(partnerJid)) || (norm(a1) === norm(partnerJid) && norm(b1) === norm(senderJid))) isMarried = true;
      }
    }
    if (!isMarried) return reply(`╭─〔 DIVORCE 〕─⬢\n┊ You are not married to @${partnerJid.split('@')[0]}\n╰────────────────────⬢`);

    const partnerName = `@${partnerJid.split('@')[0]}`;
    divorceRequests[chatId] = { from: senderJid, to: partnerJid, at: Date.now() };

    // ---------- SEND REAL BUTTONS ----------
    return await sendDivorceProposal(sock, from, m, senderJid, senderName, partnerJid, partnerName);
  }
};
