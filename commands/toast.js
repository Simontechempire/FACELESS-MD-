"use strict";

// ╔══════════════════════════════════════╗
// ║         FACELESS MD - TOAST         ║
// ║    TOAST = TRYING TO DATE SOMEONE   ║
// ║  .toast @user - SHOOT YOUR SHOT     ║
// ║  ACCEPT / REJECT BUTTONS            ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const TOAST_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = TOAST_PFP;

global.toastRequests = global.toastRequests || {};
global.datingCouples = global.datingCouples || {};
const toastRequests = global.toastRequests;
const datingCouples = global.datingCouples;

const baseToasts = [
  "I have been watching you in this group, can I toast you? Let me take you on a date.",
  "You are the only reason I open this group chat. Can we date?",
  "I am not here to waste your time, I want to date you for real.",
  "Your vibe is different. Can I toast you? Let's go on a date.",
  "I have been thinking about you too much. Can we date?",
  "You are too fine to be just a group member. Let me date you.",
  "I want to know you beyond this group. Can I take you out?",
  "I am shooting my shot now. Will you let me date you?",
  "You make this group sweet. Imagine what you will do to my life. Date me?",
  "I don't want to be just your group mate, I want to be your person. Can we date?",
  "Your smile has been disturbing me. Let me take you on a date and fix it.",
  "I like you. No lie. Can we date?",
  "I have been crushing on you quietly. Today I am saying it. Date me?",
  "You are the only person I want to talk to every day. Can we date?",
  "Let me toast you properly. One date, if you don't like me, I will go.",
  "You are my type, my spec, my everything. Can we date?",
  "I want to be the reason you smile at your phone. Date me?",
  "I am not playing, I really like you. Can we date?",
  "Your presence is making me fall. Please catch me. Date me?",
  "I want to take you out, spoil you small, and know you better. Can we date?",
  // --- HARD DATING TOAST ---
  "Abeg, make I toast you. I no go stress you, I just want to date you.",
  "Na you be the reason I dey stay for this group. Allow me date you.",
  "I don look you tire for this group, make we date abeg.",
  "You fine reach to make me forget my ex. Date me?",
  "I no be player, I just want one person, and na you. Date me?",
  "If you give me one chance, I go show you say I serious. Date me?",
  "You be the jollof, I be the chicken. We suppose mix. Date me?",
  "I wan toast you with full chest. No hiding. Date me?",
  "Your DP don make me screenshot 10 times. Make we date make I see real face.",
  "I no go lie, I dey feel you. Make we date?",
  "You are the only one I want to give my data to. Date me?",
  "I want to be your 11pm call. Date me?",
  "Let me be your person. No stress, just vibes and love. Date me?",
  "I have been single because I was waiting for you. Date me?",
  "You are too fine to be single. Let me change that. Date me?",
  "I want to be the one you tell your friends about. Date me?",
  "If you say yes, I promise to treat you right. Date me?",
  "I am ready to be serious, and na you I want. Date me?",
  "You are the peace I have been looking for. Date me?",
  "One date is all I am asking. If you no like me, I go leave.",
];

const extras = ["- FACELESS MD", "- Shoot Your Shot", "- Real Talk", "- No Lie", "- Be Mine", "- Date Me", "- Toast", "- Serious", "- No Cap", "- One Chance"];
const toasts = [];
let i = 0;
while (toasts.length < 1000) {
  const b = baseToasts[i % baseToasts.length];
  const e = extras[Math.floor(i / baseToasts.length) % extras.length];
  const n = Math.floor(i / (baseToasts.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!toasts.includes(q)) toasts.push(q);
  i++;
}

module.exports = {
  name: "toast",
  aliases: ["toast", "date", "shootshot", "askout"],
  desc: "Toast = Try to date someone - Accept/Reject buttons",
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

    // ---------- BUTTON CLICK ----------
    const btnId = m?.message?.buttonsResponseMessage?.selectedButtonId
      || m?.message?.listResponseMessage?.singleSelectReply?.selectedRowId
      || m?.message?.templateButtonReplyMessage?.selectedId
      || "";
    const rawText = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").toLowerCase().trim();
    const cmd = rawText.split(" ")[0].replace(".", "");

    let isAccept = btnId.startsWith("toast_yes_") || cmd === "yes";
    let isReject = btnId.startsWith("toast_no_") || cmd === "no";

    if (isAccept || isReject) {
      const req = toastRequests[chatId];
      if (!req) return reply(`╭─〔 TOAST 〕─⬢\n┊ No active toast in this group.\n╰────────────────────⬢`);

      // 🔒 ONLY THE TOASTED PERSON CAN CLICK
      if (senderJid !== req.to) {
        return sock.sendMessage(from, {
          text: `╭─〔 TOAST 〕─⬢\n┊ ❌ @${senderJid.split('@')[0]} you cannot click this!\n┊ This toast is only for @${req.to.split('@')[0]}\n┊ Only she/he can Accept or Reject.\n╰────────────────────⬢`,
          mentions: [senderJid, req.to]
        }, { quoted: m });
      }

      const toaster = `@${req.from.split('@')[0]}`;
      if (isAccept) {
        datingCouples[chatId] = datingCouples[chatId] || {};
        datingCouples[chatId][`${req.from}|${req.to}`] = true;
        delete toastRequests[chatId];
        return sock.sendMessage(from, {
          image: { url: TOAST_PFP },
          caption: `╭─〔 TOAST ACCEPTED ❤️ 〕─⬢\n┊ ${senderName} clicked ✅ ACCEPT!\n┊\n┊ ${toaster} ❤️ ${senderName}\n┊ Are now DATING!\n┊\n┊ Congratulations! Toast don enter! 🥂\n╰────────────────────⬢`,
          mentions: [req.from, req.to]
        }, { quoted: m });
      }
      if (isReject) {
        delete toastRequests[chatId];
        return sock.sendMessage(from, {
          image: { url: TOAST_PFP },
          caption: `╭─〔 TOAST REJECTED 💔 〕─⬢\n┊ ${senderName} clicked ❌ REJECT!\n┊\n┊ Sorry ${toaster}, she/he said NO.\n┊ Try someone else.\n╰────────────────────⬢`,
          mentions: [req.from, req.to]
        }, { quoted: m });
      }
    }

    // ---------- .toast PROPOSE DATE ----------
    let targetJid = null;
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) targetJid = mentioned[0];
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) targetJid = m.message.extendedTextMessage.contextInfo.participant;

    if (!targetJid) {
      return sock.sendMessage(from, {
        image: { url: TOAST_PFP },
        caption: `╭─〔 TOAST 🥂 〕─⬢\n┊ Toast = Try to date someone\n┊\n┊ How to toast:\n┊ 1. Reply to someone + .toast\n┊ 2. Or .toast @user\n┊\n┊ Then she/he clicks ✅ ACCEPT or ❌ REJECT\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (targetJid === senderJid) return reply(`╭─〔 TOAST 〕─⬢\n┊ You can't toast yourself 😅\n╰────────────────────⬢`);

    if (datingCouples[chatId]?.[`${senderJid}|${targetJid}`] || datingCouples[chatId]?.[`${targetJid}|${senderJid}`]) {
      return reply(`╭─〔 TOAST 〕─⬢\n┊ You two are already dating! ❤️\n╰────────────────────⬢`);
    }

    const targetName = `@${targetJid.split('@')[0]}`;
    const pick = toasts[Math.floor(Math.random() * toasts.length)];
    const num = toasts.indexOf(pick) + 1;
    toastRequests[chatId] = { from: senderJid, to: targetJid, at: Date.now() };

    return sock.sendMessage(from, {
      image: { url: TOAST_PFP },
      caption: `╭─〔 TOAST 🥂 - DATE ME? 〕─⬢\n┊ Toast #${num} / 1000\n┊ ${senderName} 🥂 ${targetName}\n┊\n┊ ${senderName} is toasting ${targetName}\n┊\n┊ ${pick}\n┊\n┊ ${targetName} click below:\n┊ Only you can Accept or Reject\n╰────────────────────⬢`,
      footer: "FACELESS MD - TOAST / DATE",
      buttons: [
        { buttonId: `toast_yes_${targetJid}`, buttonText: { displayText: "✅ ACCEPT DATE" } },
        { buttonId: `toast_no_${targetJid}`, buttonText: { displayText: "❌ REJECT" } },
      ],
      headerType: 4,
      mentions: [senderJid, targetJid]
    }, { quoted: m });
  }
};
