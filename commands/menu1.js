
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
  name: "menu1",
  aliases: ["white", "minimal"],
  desc: "Minimal White Menu",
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
    const text = `┌────────────────────┐
       FACELESS X MD
          MINIMAL
└────────────────────┘

Hello, @${name}

BOT DETAILS
Name     FACELESS X MD
Creator  FACELESS TECH
Status   ONLINE

COMMAND DIRECTORY
────────────────────
01  MAIN
    .menu

02  GROUP
    .lock  .unlock  .open
    .close  .promote  .tagall
    .revoke  .welcome  .goodbye

03  MODERATION
    .mute  .unmute  .mutelist
    .mute warn  .mute kick

04  MEDIA
    .media yt / ytmp3 / tiktok
    .media ig / fb / twitter
    .media song / image / wallpaper
    .sticker / .video / .reaction

05  TOOLS
    .tools qr / calc / weather
    .tools translate / shorten
    .tools whois / ip / password
    .tools dictionary / news / joke

06  OWNER
    .owner help / restart / shutdown
    .private / .public / .modest
    .addsudo / .desudo / .listsudo

────────────────────
Type .menu group
Type .menu mute
Type .menu media
Type .menu tools
Type .menu owner

FACELESS TECH
Clean. Simple. Powerful.
GET YOUR BOT HERE 
👇👇👇👇👇👇👇
faceless-multiple-md.onrender.com`;

    return sendMenu(sock, from, m, reply, text);
  }
};
