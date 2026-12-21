
const axios = require("axios");

const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

// VIDEO MENU DELIVERY
async function sendMenu(sock, from, m, reply, text) {
  try {
    const r = await axios.get(MENU_VIDEO, {
      responseType: "arraybuffer",
      timeout: 20000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });

    await sock.sendMessage(from, {
      video: Buffer.from(r.data),
      caption: text,
      gifPlayback: true,
      mimetype: "video/mp4"
    }, { quoted: m });

  } catch (e) {
    console.log("[MENU VIDEO FAIL]", e.message);
    await reply(text);
  }
}

module.exports = {
  name: "menu",
  aliases: ["help", "commands", "all", "list"],
  desc: "Show all commands",
  category: "Main",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, config;

    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, reply, config } = a);
    } else {
      sock = a;
      m = b;
      const ctx = c || {};

      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply || m?.reply;
      config = ctx.config;
    }

    if (!reply) {
      reply = async (txt) =>
        await sock.sendMessage(from, { text: txt }, { quoted: m });
    }

    const sub = (args[0] || "").toLowerCase();
    const name = (sender || "").split("@")[0].split(":")[0] || "User";

    // =====================================
    // GROUP SUBMENU
    // =====================================

    if (sub === "group") {
      return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 👥 *GROUP MENU*
┃ ✧ *FACELESS X MD*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ ├╼⟡ .leave [confirm] - Bot leaves
┃ ├╼⟡ .lock - Lock group
┃ ├╼⟡ .unlock - Unlock group
┃ ├╼⟡ .open - Open group
┃ ├╼⟡ .close - Close group
┃ ├╼⟡ .promote @user - Make admin
┃ ├╼⟡ .tagall [text] - Tag all
┃ ├╼⟡ .revoke [confirm] - New link
┃ ├╼⟡ .setname <name> - Group name
┃ ├╼⟡ .setdesc <text> - Group desc
┃ ├╼⟡ .setgcpfp - Group pic (reply image)
┃ ├╼⟡ .statusmode warn/kick/delete/off
┃ ├╼⟡ .welcome - Auto welcome info
┃ └╼⟡ .goodbye - Auto goodbye info
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // =====================================
    // MUTE SUBMENU
    // =====================================

    if (sub === "mute") {
      return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 🔇 *MUTE MENU - 8*
┃ ✧ *FACELESS X MD*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ ├╼⟡ .mute @user [10m] - Mute
┃ ├╼⟡ .unmute @user - Unmute
┃ ├╼⟡ .mutelist - See muted
┃ ├╼⟡ .mute warn @user - Warn (3 = auto mute 1h)
┃ ├╼⟡ .mute unwarn @user - Clear warns
┃ ├╼⟡ .mute warnlist - See warns
┃ ├╼⟡ .mute kick on/off - Muted talk 3x = kick
┃ └╼⟡ .mute delete on/off - Delete muted msgs
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // =====================================
    // MEDIA SUBMENU
    // =====================================

    if (sub === "media") {
      return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 🎬 *MEDIA MENU*
┃ ✧ *FACELESS X MD*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *MEDIA - 20*
┃ ├╼⟡ .media yt <link> - YouTube video
┃ ├╼⟡ .media ytmp3 <link> - YouTube audio
┃ ├╼⟡ .media tiktok <link> - TikTok
┃ ├╼⟡ .media ig <link> - Instagram
┃ ├╼⟡ .media fb <link> - Facebook
┃ ├╼⟡ .media twitter <link> - Twitter
┃ ├╼⟡ .media song <name> - Song
┃ ├╼⟡ .media image <name> - Image
┃ ├╼⟡ .media wallpaper <name> - Wallpaper
┃ ├╼⟡ .media sticker - Image to sticker
┃ ├╼⟡ .media toimg - Sticker to image
┃ ├╼⟡ .media tovideo - Sticker to video
┃ ├╼⟡ .media toaudio - Video to audio
┃ ├╼⟡ .media tovoice - Audio to voice note
┃ ├╼⟡ .media meme <text> - Meme
┃ ├╼⟡ .media gif <name> - GIF
┃ ├╼⟡ .media mp3 <link> - MP3
┃ ├╼⟡ .media mp4 <link> - MP4
┃ ├╼⟡ .media qr <text> - QR
┃ └╼⟡ .media screenshot <link> - Screenshot
┃
┃ *STICKER - 30*
┃ ├╼⟡ .sticker - Reply image = sticker
┃ ├╼⟡ .sticker cat / dog / anime / waifu
┃ ├╼⟡ .sticker happy / sad / love / angry
┃ ├╼⟡ .sticker hug / pat / dance / hello / bye
┃ └╼⟡ .sticker meme / funny / cool / fire / random
┃
┃ *VIDEO - 30*
┃ ├╼⟡ .video funny / cat / dog / anime
┃ ├╼⟡ .video nature / space / ocean / city
┃ ├╼⟡ .video football / dance / music / love
┃ ├╼⟡ .video search <name> - Search video
┃ └╼⟡ .video random - Random video
┃
┃ *REACTION - 30*
┃ ├╼⟡ .reaction hug @user
┃ ├╼⟡ .reaction pat / poke / dance @user
┃ └╼⟡ .reaction laugh / cry / love @user
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // =====================================
    // TOOLS SUBMENU
    // =====================================

    if (sub === "tools") {
      return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 🛠️ *TOOLS MENU - 30*
┃ ✧ *FACELESS X MD*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ ├╼⟡ .tools qr <text> - Make QR
┃ ├╼⟡ .tools shorten <link> - Short link
┃ ├╼⟡ .tools translate <text> - Translate
┃ ├╼⟡ .tools calc 2+2 - Calculator
┃ ├╼⟡ .tools weather Lagos - Weather
┃ ├╼⟡ .tools screenshot <link> - Screenshot
┃ ├╼⟡ .tools whois <domain> - Domain info
┃ ├╼⟡ .tools ip <ip> - IP info
┃ ├╼⟡ .tools password - Random password
┃ ├╼⟡ .tools uuid - Random UUID
┃ ├╼⟡ .tools base64 <text> - Encode
┃ ├╼⟡ .tools unbase64 <code> - Decode
┃ ├╼⟡ .tools binary <text> - To binary
┃ ├╼⟡ .tools reverse <text> - Reverse
┃ ├╼⟡ .tools upper <text> - UPPERCASE
┃ ├╼⟡ .tools lower <text> - lowercase
┃ ├╼⟡ .tools count <text> - Count chars
┃ ├╼⟡ .tools time - Current time
┃ ├╼⟡ .tools date - Current date
┃ ├╼⟡ .tools currency 100 USD to NGN
┃ ├╼⟡ .tools dictionary <word> - Meaning
┃ ├╼⟡ .tools bible John 3:16 - Bible verse
┃ ├╼⟡ .tools news - Latest news
┃ ├╼⟡ .tools joke - Joke
┃ ├╼⟡ .tools quote - Quote
┃ ├╼⟡ .tools meme - Meme
┃ ├╼⟡ .tools sticker - Image to sticker
┃ ├╼⟡ .tools toimg - Sticker to image
┃ ├╼⟡ .tools download <link> - Download image
┃ └╼⟡ .tools poll <q> | Opt1 | Opt2 - Poll
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // =====================================
    // OWNER SUBMENU
    // =====================================

    if (sub === "owner") {
      return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *OWNER MENU - 40*
┃ ✧ *FACELESS X MD*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ ├╼⟡ .owner restart / shutdown / ping / uptime
┃ ├╼⟡ .owner mode public/private
┃ ├╼⟡ .owner broadcast / bgroup / bstatus
┃ ├╼⟡ .owner setpp / setbio / setname / setprefix
┃ ├╼⟡ .owner block / unblock / ban / unban / banlist
┃ ├╼⟡ .owner join <link> / leave / allgroups / invite
┃ ├╼⟡ .owner del / eval / exec / getsession / pair
┃ ├╼⟡ .owner autoread / autostatus on/off
┃ ├╼⟡ .owner stats / sendto / getpp / check / backup
┃ ├╼⟡ .owner setowner / listowner / clearcache / status
┃ ├╼⟡ .private - Only owner fit use bot
┃ ├╼⟡ .public - Everybody fit use bot
┃ ├╼⟡ .modest - Groups only, no DM, no fun
┃ ├╼⟡ .mode public/private/modest - Set mode
┃ ├╼⟡ .setpp - Set bot pic (reply image)
┃ ├╼⟡ .addsudo @user - Add sudo
┃ ├╼⟡ .desudo @user - Remove sudo
┃ ├╼⟡ .listsudo - List sudo
┃ ├╼⟡ .ownerprivacy show - Privacy settings
┃ ├╼⟡ .ownerprivacy setup private/public/max
┃ └╼⟡ .ownerprivacy allow 234... - Allow DM
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // =====================================
    // MAIN MENU - NEW COMMAND CENTER DESIGN
    // =====================================

    return sendMenu(sock, from, m, reply, `✦ *FACELESS X MD* ✦

*WELCOME TO THE COMMAND CENTER*

Hello, @${name} 👋

━━━━━━━━━━━━━━━━━━━━━
        *BOT INFORMATION*
━━━━━━━━━━━━━━━━━━━━━

◈ Name      : FACELESS X MD
◈ Creator   : FACELESS TECH
◈ Platform  : WHATSAPP
◈ Status    : ONLINE
◈ Prefix    : .
◈ Version   : 1.0.0

━━━━━━━━━━━━━━━━━━━━━
           *COMMANDS*
━━━━━━━━━━━━━━━━━━━━━

*1. GENERAL*
   .menu
   .ping
   .alive
   .owner
   .runtime

*2. GROUP MANAGEMENT*
   .lock
   .unlock
   .promote
   .demote
   .tagall
   .welcome
   .goodbye

*3. MODERATION*
   .mute
   .unmute
   .warn
   .kick
   .ban
   .unban

*4. DOWNLOAD CENTER*
   .yt
   .ytmp3
   .tiktok
   .instagram
   .facebook
   .song
   .video

*5. MEDIA STUDIO*
   .sticker
   .toimg
   .tovideo
   .toaudio
   .meme
   .gif

*6. TOOLS*
   .qr
   .translate
   .weather
   .calculator
   .shorten
   .whois
   .dictionary

*7. OWNER CONTROL*
   .private
   .public
   .restart
   .broadcast
   .addsudo
   .listsudo

━━━━━━━━━━━━━━━━━━━━━

      *SELECT YOUR CATEGORY*

.menu group
.menu mute
.menu media
.menu tools
.menu owner

━━━━━━━━━━━━━━━━━━━━━

   *POWERED BY FACELESS TECH*
         *FACELESS IS TECH*
         GET YOUR BOT HERE 
         👇👇👇👇👇👇👇👇
faceless-multiple-md.onrender.com`);
  }
};
