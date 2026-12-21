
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
  name: "menu",
  aliases: ["help", "commands", "all", "list"],
  desc: "Luxury Gold Menu",
  category: "Main",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, reply } = a);
    } else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async t =>
      sock.sendMessage(from, { text: t }, { quoted: m });

    const name = (sender || "").split("@")[0].split(":")[0] || "User";

    const submenus = {
      group: `👥 GROUP
◇ .leave [confirm] • .lock • .unlock
◇ .open • .close • .promote @user
◇ .tagall • .revoke • .setname
◇ .setdesc • .setgcpfp • .statusmode
◇ .welcome • .goodbye`,

      mute: `🔇 MUTE
◇ .mute @user [10m] • .unmute
◇ .mutelist • .mute warn @user
◇ .mute unwarn • .mute warnlist
◇ .mute kick on/off • .mute delete on/off`,

      media: `🎬 MEDIA
◇ .media yt / ytmp3 / tiktok / ig
◇ .media fb / twitter / song / image
◇ .media wallpaper / sticker / toimg
◇ .media tovideo / toaudio / tovoice
◇ .media meme / gif / mp3 / mp4 / qr
◇ .media screenshot
◇ .sticker cat / dog / anime / waifu
◇ .video funny / anime / nature / random
◇ .reaction hug / pat / poke / dance`,

      tools: `🛠️ TOOLS
◇ .tools qr / shorten / translate
◇ .tools calc / weather / screenshot
◇ .tools whois / ip / password / uuid
◇ .tools base64 / unbase64 / binary
◇ .tools reverse / upper / lower / count
◇ .tools time / date / currency
◇ .tools dictionary / bible / news
◇ .tools joke / quote / meme / poll`,

      owner: `👑 OWNER
◇ .owner restart / shutdown / ping / uptime
◇ .owner mode / broadcast / bgroup / bstatus
◇ .owner setpp / setbio / setname / setprefix
◇ .owner block / unblock / ban / unban
◇ .owner join / leave / allgroups / invite
◇ .owner del / eval / exec / backup
◇ .private / .public / .modest / .mode
◇ .addsudo / .desudo / .listsudo
◇ .ownerprivacy show / setup / allow`
    };

    const sub = (args[0] || "").toLowerCase();

    let text;

    if (submenus[sub]) {
      text = `╭━━〔 👑 LUXURY GOLD 〕
┃ ✦ FACELESS X MD
╰━━━━━━━━━━━━━━

${submenus[sub]}

━━━━━━━━━━━━━━━━
    ✦ FACELESS TECH ✦`;
    } else {
      text = `╭━━━━━━━━━━━━━━━━━━╮
┃       👑 FACELESS X MD
┃       LUXURY GOLD EDITION
╰━━━━━━━━━━━━━━━━━━╯

   ✨ Welcome, @${name}

┌─〔 BOT INFORMATION 〕
│ ◇ Name: FACELESS X MD
│ ◇ Owner: FACELESS TECH
│ ◇ Status: ONLINE
└────────────────

┌─〔 MAIN MENU 〕
│ ◇ .menu
│ ◇ .menu group
│ ◇ .menu mute
│ ◇ .menu media
│ ◇ .menu tools
│ ◇ .menu owner
└────────────────

┌─〔 👥 GROUP 〕
│ ◇ .leave • .lock • .unlock
│ ◇ .open • .close • .promote
│ ◇ .tagall • .revoke • .setname
│ ◇ .setdesc • .setgcpfp
│ ◇ .statusmode • .welcome • .goodbye
└────────────────

┌─〔 🔇 MUTE 〕
│ ◇ .mute • .unmute • .mutelist
│ ◇ .mute warn • .mute unwarn
│ ◇ .mute warnlist • .mute kick
│ ◇ .mute delete
└────────────────

┌─〔 🎬 MEDIA 〕
│ ◇ .media yt / ytmp3 / tiktok
│ ◇ .media ig / fb / twitter
│ ◇ .media song / image / wallpaper
│ ◇ .media sticker / toimg / tovideo
│ ◇ .media toaudio / tovoice / meme
│ ◇ .media gif / mp3 / mp4 / qr
│ ◇ .video search / random
│ ◇ .sticker cat / dog / anime / waifu
│ ◇ .reaction hug / pat / dance
└────────────────

┌─〔 🛠️ TOOLS 〕
│ ◇ .tools qr / shorten / translate
│ ◇ .tools calc / weather / screenshot
│ ◇ .tools whois / ip / password
│ ◇ .tools base64 / binary / reverse
│ ◇ .tools time / date / currency
│ ◇ .tools dictionary / bible / news
│ ◇ .tools joke / quote / meme / poll
└────────────────

┌─〔 👑 OWNER 〕
│ ◇ .owner help / restart / shutdown
│ ◇ .private / .public / .modest
│ ◇ .broadcast / .setpp / .addsudo
│ ◇ .desudo / .listsudo / .ownerprivacy
└────────────────

       ✦ POWERED BY FACELESS TECH ✦
       GET YOUR BOT HERE
               👇
  faceless-multiple-md.onrender.com`;
    }

    return sendMenu(sock, from, m, reply, text);
  }
};
