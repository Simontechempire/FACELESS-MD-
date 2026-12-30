"use strict";

// ╔══════════════════════════════════════╗
// ║        FACELESS MD - INSULT         ║
// ║           1000 ROASTS               ║
// ║       .insult @user - TAG ROAST     ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const INSULT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = INSULT_PFP;

const baseInsults = [
  "Your WiFi is faster than your brain.",
  "You are the reason the group is quiet.",
  "Your jokes need a joke to be funny.",
  "You bring zero vibes to the group.",
  "Even your phone ignores your messages.",
  "Your DP is the best part of you.",
  "You talk too much, say too little.",
  "You are like a loading screen that never loads.",
  "Your brain has 1% battery always.",
  "You are the extra character nobody asked for.",
  "Your confidence is bigger than your talent.",
  "You are the human version of buffering.",
  "Even Google can't find your sense.",
  "You are the reason we need a mute button.",
  "Your energy is low battery mode.",
  "You are a notification nobody wants to open.",
  "Your ideas need an update.",
  "You are the slow mode of this group.",
  "Your brain went on vacation and never came back.",
  "You are proof that zero can still talk.",
  "Your phone is smarter than you.",
  "You are the ad before the real video.",
  "Your talent is sleeping all day.",
  "You are a group member by mistake.",
  "Your chat is just airtime waste.",
  "You are the last in everything except eating.",
  "Your brain is on airplane mode.",
  "You are the reason for the group silence.",
  "Your jokes are like your network - no service.",
  "You are a full-time sleeper, part-time human.",
  "You are the human version of low volume.",
  "Your sense of humour is on 2G network.",
  "You are the loading error of this group.",
  "Your brain is still buffering since birth.",
  "You are the background noise nobody needs.",
  "Your face is the reason for face ID failure.",
  "You are the extra load in this group.",
  "Your thoughts need a password, even you can't access them.",
  "You are the reason we say 'seen' and run.",
  "Your energy is like NEPA - always off.",
  "You are the demo version of a human.",
  "Your brain is like a cracked screen, still working but painful to look at.",
  "You are the group clown without the funny part.",
  "Your mouth moves faster than your brain.",
  "You are the human version of spam.",
  "Your ideas are like your data - finished.",
  "You are the reason for 'typing...' then nothing.",
  "Your brain is on silent mode.",
  "You are the last person we want to hear from.",
  "Your confidence is not matching your results.",
  "You are a walking airplane mode.",
  "Your jokes are like your battery - always low.",
  "You are the person we mute first.",
  "Your presence is like ads, annoying but we manage.",
  "You are the human version of a broken charger.",
  "Your brain is a 1GB memory card, full already.",
  "You are the reason for group left.",
  "Your talk is like free data, useless.",
  "You are the only person who fails at sleeping.",
  "Your sense is on holiday.",
  "You are the group member we forget to tag.",
  "Your brain is like a closed shop.",
  "You are the human version of 'try again later'.",
  "Your energy is like expired food.",
  "You are the reason for blue ticks.",
  "Your voice is the group's punishment.",
  "You are a full-time talker, zero-time thinker.",
  "Your brain is like a phone without charger.",
  "You are the person who laughs at their own joke alone.",
  "Your ideas are like your network - no bars.",
  "You are the human version of a boring ad.",
  "Your face is the reason for 'camera off'.",
  "You are the group project member who does nothing.",
  "Your brain is on 1% and still lagging.",
  "You are the reason we need block button.",
  "Your chat is like a broken record.",
  "You are the human version of 'no internet'.",
  "Your talent is making people go offline.",
  "You are the only person who can bore a wall.",
  "Your brain is like a locked phone, no access.",
];

const extras = ["- FACELESS MD", "- Roasted", "- No offence", "- Just jokes", "- Group Roast", "- Light Roast", "- Savage", "- Funny Only", "- Don't cry", "- Next"];
const insults = [];
let i = 0;
while (insults.length < 1000) {
  const b = baseInsults[i % baseInsults.length];
  const e = extras[Math.floor(i / baseInsults.length) % extras.length];
  const n = Math.floor(i / (baseInsults.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!insults.includes(q)) insults.push(q);
  i++;
}

module.exports = {
  name: "insult",
  aliases: ["insult"],
  desc: "1000 Roasts - .insult @user to roast someone",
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

    // --- Get target: mention, reply, or self ---
    let targetJid = null;
    let targetName = "You";

    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length > 0) {
      targetJid = mentioned[0];
      targetName = `@${targetJid.split('@')[0]}`;
    }
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) {
      targetJid = m.message.extendedTextMessage.contextInfo.participant;
      targetName = `@${targetJid.split('@')[0]}`;
    }
    else {
      targetJid = m?.key?.participant || m?.key?.remoteJid;
      targetName = "You";
    }

    const pick = insults[Math.floor(Math.random() * insults.length)];
    const num = insults.indexOf(pick) + 1;

    const caption = targetName === "You"
      ? `╭─〔 INSULT / ROAST 〕─⬢\n┊ Roast #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .insult @user to roast someone\n╰────────────────────⬢`
      : `╭─〔 INSULT / ROAST 〕─⬢\n┊ Roast #${num} / 1000\n┊ Target: ${targetName}\n┊\n┊ ${targetName} ${pick}\n┊\n┊ Type .insult @user to roast someone\n╰────────────────────⬢`;

    return sock.sendMessage(from, {
      image: { url: INSULT_PFP },
      caption,
      mentions: targetJid ? [targetJid] : []
    }, { quoted: m });
  }
};
