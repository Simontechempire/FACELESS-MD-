"use strict";
// Commands/fun/reaction.js - .reaction hug @user - FIXED
// FACELESS TECH - 2348071569915 | 2348122029123

const axios = require("axios");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}

// FIXED: Get context from ANY message type, not only extendedText
function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage", "viewOnceMessage", "viewOnceMessageV2"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
    // ViewOnce wrapper
    if (msg[t]?.message?.extendedTextMessage?.contextInfo) return msg[t].message.extendedTextMessage.contextInfo;
    if (msg[t]?.message?.imageMessage?.contextInfo) return msg[t].message.imageMessage.contextInfo;
  }
  return {};
}

module.exports = {
  name: "reaction",
  aliases: ["react", "rxn"],
  desc: "30 reactions with GIF",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx2 = c || {}; args = ctx2.args || []; from = ctx2.from || m?.key?.remoteJid || m?.chat || m?.from; sender = ctx2.sender || m?.sender; reply = ctx2.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const REACTIONS = {
      // [emoji, verb, waifu.pics VALID action]
      hug: ["🤗", "hugs", "hug"],
      pat: ["👋", "pats", "pat"],
      poke: ["👉", "pokes", "poke"],
      highfive: ["✋", "high-fives", "highfive"],
      wave: ["👋", "waves at", "wave"],
      dance: ["💃", "dances with", "dance"],
      laugh: ["😂", "laughs at", "happy"],
      cry: ["😢", "cries with", "cry"],
      angry: ["😡", "is angry at", "smug"],
      sleep: ["😴", "sleeps with", "cuddle"],
      smile: ["😊", "smiles at", "smile"],
      wink: ["😉", "winks at", "wink"],
      clap: ["👏", "claps for", "happy"],
      cheer: ["🎉", "cheers for", "happy"],
      love: ["❤️", "loves", "cuddle"],
      like: ["👍", "likes", "happy"],
      dislike: ["👎", "dislikes", "smug"],
      hello: ["👋", "says hello to", "wave"],
      bye: ["👋", "says bye to", "wave"],
      goodmorning: ["🌅", "says good morning to", "wave"],
      goodnight: ["🌙", "says good night to", "cuddle"],
      congratulations: ["🎊", "congratulates", "happy"],
      sorry: ["🙏", "says sorry to", "cry"],
      thankyou: ["🙏", "thanks", "smile"],
      welcome: ["🎉", "welcomes", "wave"],
      birthday: ["🎂", "wishes happy birthday to", "happy"],
      boo: ["👻", "playfully scares", "smug"],
      tickle: ["😆", "playfully tickles", "happy"],
      slap: ["👋", "playfully slaps", "slap"],
      bonk: ["🔨", "playfully bonks", "bonk"],
      // Extra aliases wey people dey type
      kiss: ["😘", "kisses", "kiss"],
      cuddle: ["🥰", "cuddles", "cuddle"],
      kill: ["🔪", "playfully kills", "kill"],
      bite: ["😬", "bites", "bite"],
      blush: ["😳", "blushes at", "blush"],
      handhold: ["🤝", "holds hands with", "handhold"],
    };

    const list = `😀 *REACTIONS GIF - 30*\n\n` +
      Object.keys(REACTIONS).slice(0, 30).map((k, i) => `${i + 1}. .reaction ${k} @user`).join("\n") +
      `\n\nUsage:\n.reaction hug @user\n.reaction hug (reply to user)\n.reaction @user hug`;

    // FIXED: Find reaction name ANYWHERE in args, not only args[0]
    // So .reaction @user hug and .reaction hug @user both work
    let sub = null;
    let subIndex = -1;
    for (let i = 0; i < args.length; i++) {
      const clean = String(args[i] || "").toLowerCase().replace(/[@_]/g, "").replace(/\s/g, "");
      if (REACTIONS[clean]) { sub = clean; subIndex = i; break; }
      // Handle "high-five", "good-morning", "thank-you"
      const noDash = clean.replace(/-/g, "");
      if (REACTIONS[noDash]) { sub = noDash; subIndex = i; break; }
    }
    if (!sub) {
      if (!args.length || ["list", "help"].includes(String(args[0] || "").toLowerCase())) return reply(list);
      return reply(`❌ Unknown reaction.\n${list}`);
    }

    const ctx = getContext(m);

    // FIXED: Target - mention / reply / number - LID safe, any position
    let target = null;
    let targetDigits = null;
    if (ctx.mentionedJid?.length) { target = ctx.mentionedJid[0]; targetDigits = digits(target); }
    else if (ctx.participant) { target = ctx.participant; targetDigits = digits(target); }
    else if (ctx.participantAlt) { target = ctx.participantAlt; targetDigits = digits(target); }
    else {
      // Find number in args (skip the reaction word)
      for (let i = 0; i < args.length; i++) {
        if (i === subIndex) continue;
        const num = digits(args[i]);
        if (num.length >= 7) {
          targetDigits = num;
          try {
            if (from?.endsWith("@g.us")) {
              const md = await sock.groupMetadata(from);
              const found = md.participants.find(p => getAllParticipantIds(p).has(num));
              target = found ? found.id : num + "@s.whatsapp.net";
            } else target = num + "@s.whatsapp.net";
          } catch { target = num + "@s.whatsapp.net"; }
          break;
        }
      }
    }

    if (!target) return reply(`❌ Tag someone!\nUsage: .reaction ${sub} @user\nOr reply to user + .reaction ${sub}`);

    // FIXED: Self check - compare all IDs, LID + PN
    const senderIds = new Set();
    const addSender = (v) => { const d = digits(v); if (d) senderIds.add(d); };
    addSender(sender); addSender(m?.sender); addSender(m?.key?.participant); addSender(m?.key?.participantAlt); addSender(m?.key?.remoteJid);
    if (senderIds.has(targetDigits)) return reply(`❌ You no fit ${sub} yourself. Tag someone else 😅`);

    const [emoji, verb, gifAction] = REACTIONS[sub];
    const senderJid = sender || m?.sender || m?.key?.participant || m?.key?.participantAlt || m?.key?.remoteJid;
    const senderNum = digits(senderJid);
    const caption = `${emoji} @${senderNum} ${verb} @${targetDigits} ${emoji}`;

    let gifBuf = null;
    try {
      const r = await axios.get(`https://api.waifu.pics/sfw/${gifAction}`, { timeout: 8000 });
      if (r.data?.url) gifBuf = await fetchBuffer(r.data.url);
    } catch {}

    // Fallback if waifu.pics fail: try second API
    if (!gifBuf) {
      try {
        const r2 = await axios.get(`https://api.otakugifs.xyz/gif?reaction=${gifAction}`, { timeout: 8000 });
        if (r2.data?.url) gifBuf = await fetchBuffer(r2.data.url);
      } catch {}
    }

    if (gifBuf) {
      return await sock.sendMessage(from, {
        video: gifBuf,
        gifPlayback: true,
        caption,
        mentions: [senderJid, target],
        mimetype: "video/mp4"
      }, { quoted: m });
    }
    return await sock.sendMessage(from, { text: caption, mentions: [senderJid, target] }, { quoted: m });
  }
};
