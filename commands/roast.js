"use strict";

// ╔══════════════════════════════════════╗
// ║         FACELESS MD - ROAST         ║
// ║           1000 ROASTS               ║
// ║        .roast @user - TAG ROAST     ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const ROAST_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = ROAST_PFP;

const baseRoasts = [
  "You are the reason this group needs a mute button.",
  "Your brain is still loading since 1999.",
  "You are not dumb, you are just uniquely confused.",
  "Your face is the reason cameras have filters.",
  "You talk like you know everything, you know nothing.",
  "You are the human version of a bad network.",
  "Your jokes are so dry, Sahara is jealous.",
  "You are the extra character in a movie nobody watches.",
  "Your IQ is lower than your shoe size.",
  "You are the reason we say 'seen' and run away.",
  "Your confidence is louder than your talent.",
  "You are a full-time confusion, part-time human.",
  "Your brain is on 1% and still lagging.",
  "You are the ad nobody wants to skip fast enough.",
  "Your presence makes silence look good.",
  "You are the human version of 'try again'.",
  "Your sense of humour expired long ago.",
  "You are the group member we all pretend to forget.",
  "Your ideas are like your data - always finished.",
  "You are proof that talking is not thinking.",
  "Your phone is the only smart thing about you.",
  "You are a walking low battery warning.",
  "Your energy is like NEPA, always off when needed.",
  "You are the human version of buffering.",
  "Your brain went on holiday and forgot to return.",
  "You are the reason for group silence.",
  "Your talent is making people go offline.",
  "You are the demo version of a person.",
  "Your mouth is faster than your brain, and both are slow.",
  "You are the spam of this group.",
  "You are the reason God created block button.",
  "Your face is a 144p video in a 4K world.",
  "You are the human version of a cracked screen.",
  "Your brain is like a locked phone, even you can't access it.",
  "You are the loading error of life.",
  "Your jokes need a joke to be funny.",
  "You are the person we mute in real life too.",
  "Your energy is like expired bread.",
  "You are the group project member who does nothing and still fails.",
  "Your sense is on airplane mode permanently.",
  "You are the human version of 'no service'.",
  "Your confidence is not matching your results at all.",
  "You are the reason we have 'left group' button.",
  "Your brain is a 1GB card, full of nothing.",
  "You are the background noise of this group.",
  "Your voice is the punishment for the group.",
  "You are a full-time sleeper, zero-time achiever.",
  "Your ideas are like your battery, always low.",
  "You are the human version of a boring ad.",
  "Your face is the reason for camera off.",
  "You are the only person who can bore a wall.",
  "Your talk is like free data, useless and slow.",
  "You are the human version of 'please try again later'.",
  "Your brain is on silent mode forever.",
  "You are the last person we want to hear from.",
  "Your presence is like spam, annoying but we manage.",
  "You are the human version of a broken charger.",
  "Your jokes are like your network, no bars.",
  "You are the person who laughs at their own joke alone.",
  "Your brain is like a closed shop, nothing inside.",
  "You are the human version of low volume.",
  "Your sense of humour is on 2G.",
  "You are the loading screen that never loads.",
  "Your face is the reason for face ID failure.",
  "You are the extra load in this group.",
  "Your thoughts need a password, even you forgot it.",
  "You are the reason for blue ticks.",
  "Your energy is like a phone without charger.",
  "You are a full-time talker, zero-time thinker.",
  "Your brain is like a phone on 0%.",
  "You are the human version of 'no internet'.",
  "Your talent is making people disappear.",
  "You are the only person who fails at sleeping.",
  "Your sense is on holiday since birth.",
  "You are the group member we forget to tag.",
  "Your brain is like a closed door.",
  "You are the human version of 'try again later'.",
  "Your energy is like expired food.",
  "You are the reason for 'typing...' then nothing.",
  "Your voice is the group's alarm, everyone runs.",
  "You are a full-time talker, part-time human.",
  "Your brain is like a phone without network.",
  "You are the person who bores even themselves.",
  "Your ideas are like your network, no service.",
  "You are the human version of a boring lecture.",
  "Your face is the reason for 'video off'.",
  "You are the group project member who only says 'hi'.",
  "Your brain is on 1% and still not working.",
  "You are the reason we need a block button.",
  "Your chat is like a broken record, same thing.",
  "You are the human version of 'no data'.",
  "Your talent is making the group quiet.",
  "You are the only person who can make silence loud.",
  "Your brain is like a locked door, no key.",
  "You are the human version of a slow loader.",
  "Your energy is like a dead battery.",
  "You are the reason we say 'who added this person?'.",
  "Your jokes are like your data, finished before they start.",
  "You are the person who types 'lol' without laughing.",
  "Your brain is like a phone in a river.",
  "You are the human version of a spam call.",
  "Your presence is like a pop-up ad.",
  "You are the reason for 'admin please remove'.",
  "Your talk is like a radio with no signal.",
  "You are the human version of a bad joke.",
];

const extras = ["- FACELESS MD", "- Roasted", "- Savage", "- No offence", "- Just jokes", "- Group Roast", "- Light Roast", "- Don't cry", "- Next victim", "- Burn"];
const roasts = [];
let i = 0;
while (roasts.length < 1000) {
  const b = baseRoasts[i % baseRoasts.length];
  const e = extras[Math.floor(i / baseRoasts.length) % extras.length];
  const n = Math.floor(i / (baseRoasts.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!roasts.includes(q)) roasts.push(q);
  i++;
}

module.exports = {
  name: "roast",
  aliases: ["roast", "roastme", "savage"],
  desc: "1000 Roasts - .roast @user to roast someone",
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

    // 1. Mentioned user
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid
      || m?.message?.extendedTextMessage?.contextInfo?.mentionedJid
      || [];
    if (mentioned.length > 0) {
      targetJid = mentioned[0];
      targetName = `@${targetJid.split('@')[0]}`;
    }
    // 2. Replied message
    else if (m?.message?.extendedTextMessage?.contextInfo?.participant) {
      targetJid = m.message.extendedTextMessage.contextInfo.participant;
      targetName = `@${targetJid.split('@')[0]}`;
    }
    // 3. Self if .roastme or no tag
    else {
      targetJid = m?.key?.participant || m?.key?.remoteJid;
      targetName = "You";
    }

    const pick = roasts[Math.floor(Math.random() * roasts.length)];
    const num = roasts.indexOf(pick) + 1;

    const caption = targetName === "You"
      ? `╭─〔 ROAST 〕─⬢\n┊ Roast #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .roast @user to roast someone\n╰────────────────────⬢`
      : `╭─〔 ROAST 〕─⬢\n┊ Roast #${num} / 1000\n┊ Target: ${targetName}\n┊\n┊ ${targetName} ${pick}\n┊\n┊ Type .roast @user to roast someone\n╰────────────────────⬢`;

    return sock.sendMessage(from, {
      image: { url: ROAST_PFP },
      caption,
      mentions: targetJid ? [targetJid] : []
    }, { quoted: m });
  }
};
