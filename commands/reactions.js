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
module.exports = {
  name: "reaction",
  aliases: ["react", "rxn"],
  desc: "30 reactions with GIF",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};

    // FIX: Target - mention / reply / number - LID safe
    let target = null;
    let targetDigits = null;
    if (ctx.mentionedJid?.length) { target = ctx.mentionedJid[0]; targetDigits = digits(target); }
    else if (ctx.participant) { target = ctx.participant; targetDigits = digits(target); }
    else if (ctx.participantAlt) { target = ctx.participantAlt; targetDigits = digits(target); }
    else if (args[1]) {
      const num = digits(args[1]);
      targetDigits = num;
      try {
        if (from?.endsWith("@g.us")) {
          const md = await sock.groupMetadata(from);
          const found = md.participants.find(p => getAllParticipantIds(p).has(num));
          target = found ? found.id : num + "@s.whatsapp.net";
        } else target = num + "@s.whatsapp.net";
      } catch { target = num + "@s.whatsapp.net"; }
    }

    const REACTIONS = {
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
      bonk: ["🔨", "playfully bonks", "bonk"]
    };
    const list = `😀 *REACTIONS GIF - 30*\n\n` +
      Object.keys(REACTIONS).map((k, i) => `${i + 1}. .reaction ${k} @user`).join("\n") +
      `\n\nUsage:\n.reaction hug @user\n.reaction dance @user\nReply to user + .reaction hug`;
    if (sub === "list" || sub === "help") return reply(list);
    if (!REACTIONS[sub]) return reply(`❌ Unknown reaction.\n${list}`);
    if (!target) return reply(`❌ Tag someone!\nUsage: .reaction ${sub} @user`);
    // FIX: No self-reaction - no go hug yourself
    if (targetDigits === digits(sender)) return reply(`❌ You no fit ${sub} yourself. Tag someone else 😅`);

    const [emoji, verb, gifAction] = REACTIONS[sub];
    const senderJid = sender || m.key.participant || m.key.participantAlt || m.key.remoteJid;
    const senderNum = digits(senderJid);
    const caption = `${emoji} @${senderNum} ${verb} @${targetDigits} ${emoji}`;
    let gifBuf = null;
    try {
      const r = await axios.get(`https://api.waifu.pics/sfw/${gifAction}`, { timeout: 8000 });
      if (r.data?.url) gifBuf = await fetchBuffer(r.data.url);
    } catch {}
    // FIX: Send Buffer, not URL - Baileys go send real GIF, no be link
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
