
const axios = require("axios");
const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

async function sendMenu(sock, from, m, reply, text) {
  try {
    const r = await axios.get(MENU_VIDEO, {
      responseType: "arraybuffer", timeout: 20000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    await sock.sendMessage(from, {
      video: Buffer.from(r.data), caption: text,
      gifPlayback: true, mimetype: "video/mp4"
    }, { quoted: m });
  } catch (e) {
    console.log("[MENU VIDEO FAIL]", e.message);
    await reply(text);
  }
}

module.exports = {
  name: "menu2",
  aliases: ["anime", "otaku"],
  desc: "Anime Menu",
  category: "Main",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async t => sock.sendMessage(from, { text: t }, { quoted: m });

    const name = (sender || "").split("@")[0].split(":")[0] || "User";
    const text = `╭━━━〔 ⛩️ いらっしゃい 〕
┃ ✧ FACELESS X MD ✧
╰━━━━━━━━━━━━

  🌸 Welcome, @${name}

  「 アニメ COMMAND SYSTEM 」

╭─〔 BOT PROFILE 〕
│ ✧ Name : FACELESS X MD
│ ✧ Creator : FACELESS TECH
│ ✧ Status : ONLINE
╰────────────

╭─〔 🌸 MENU 〕
│ ✧ .menu
│ ✧ .menu group
│ ✧ .menu mute
│ ✧ .menu media
│ ✧ .menu tools
│ ✧ .menu owner
╰────────────

╭─〔 👥 GROUP 〕
│ ✧ .lock / .unlock
│ ✧ .open / .close
│ ✧ .promote / .tagall
│ ✧ .revoke / .setname
│ ✧ .setdesc / .welcome / .goodbye
╰────────────

╭─〔 🔇 MUTE 〕
│ ✧ .mute / .unmute / .mutelist
│ ✧ .mute warn / unwarn / warnlist
│ ✧ .mute kick / delete
╰────────────

╭─〔 🎬 MEDIA 〕
│ ✧ .media yt / ytmp3 / tiktok
│ ✧ .media ig / fb / twitter
│ ✧ .media song / image / wallpaper
│ ✧ .sticker / .video / .reaction
╰────────────

╭─〔 🛠️ TOOLS 〕
│ ✧ .tools qr / calc / weather
│ ✧ .tools translate / shorten
│ ✧ .tools whois / ip / uuid
│ ✧ .tools dictionary / news / joke
╰────────────

╭─〔 👑 OWNER 〕
│ ✧ .owner help / restart / shutdown
│ ✧ .private / .public / .modest
│ ✧ .addsudo / .desudo / .listsudo
╰────────────

   🌸 またね! SEE YOU AGAIN
      ✧ FACELESS TECH ✧
      GET YOUR BOT HERE
  faceless-multiple-md.onrender.com`;

    return sendMenu(sock, from, m, reply, text);
  }
};
