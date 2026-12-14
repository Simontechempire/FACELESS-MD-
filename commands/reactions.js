const axios = require("axios");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }

module.exports = {
  name: "reaction",
  aliases: ["react", "rxn"],
  desc: "30 reactions with GIF",
  category: "Fun",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, sender, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};

    // FIX: Use real participant id, not digits + @s.whatsapp.net (LID bug)
    let target = null;
    if (ctx.mentionedJid?.length) target = ctx.mentionedJid[0];
    else if (ctx.participant) target = ctx.participant;
    else if (args[1]) {
      // Number -> try to find real id in group, else fallback
      const num = digits(args[1]);
      try {
        const md = await sock.groupMetadata(from);
        const found = md.participants.find(p => digits(p.id) === num);
        target = found ? found.id : num + "@s.whatsapp.net";
      } catch { target = num + "@s.whatsapp.net"; }
    }

    // [emoji, verb, waifu.pics GIF action]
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
      boo: ["👻", "scares", "smug"],
      tickle: ["😆", "tickles", "happy"],
      slap: ["👋", "playfully slaps", "slap"],
      bonk: ["🔨", "bonks", "bonk"]
    };

    const list = `😀 *REACTIONS GIF - 30*\n\n` +
      Object.keys(REACTIONS).map((k, i) => `${i + 1}. .reaction ${k} @user`).join("\n") +
      `\n\nUsage:\n.reaction hug @user\n.reaction dance @user\nReply to user + .reaction hug`;

    if (sub === "list" || sub === "help") return reply(list);
    if (!REACTIONS[sub]) return reply(`❌ Unknown reaction.\n${list}`);
    if (!target) return reply(`❌ Tag someone!\nUsage: .reaction ${sub} @user`);

    const [emoji, verb, gifAction] = REACTIONS[sub];
    const senderJid = sender || m.key.participant || m.key.remoteJid;
    const senderNum = digits(senderJid);
    const targetNum = digits(target);

    // GET GIF
    let gifUrl = "";
    try {
      const r = await axios.get(`https://api.waifu.pics/sfw/${gifAction}`, { timeout: 8000 });
      gifUrl = r.data.url;
    } catch {}

    const caption = `${emoji} @${senderNum} ${verb} @${targetNum} ${emoji}`;

    // Send GIF if we got one, else fallback to text
    if (gifUrl) {
      return await sock.sendMessage(from, {
        video: { url: gifUrl },
        gifPlayback: true,
        caption,
        mentions: [senderJid, target]
      }, { quoted: m });
    }

    return await sock.sendMessage(from, {
      text: caption,
      mentions: [senderJid, target]
    }, { quoted: m });
  }
};
