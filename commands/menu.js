const axios = require("axios");

const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

// ✅ Video on top + menu text as caption
async function sendMenu(sock, from, m, reply, text) {
  try {
    const r = await axios.get(MENU_VIDEO, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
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
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply, config } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; config = ctx.config; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const sub = (args[0] || "").toLowerCase();
    const name = (sender || "").split("@")[0].split(":")[0] || "User";

    // Sub-menus - .menu group / mute / media / tools / owner
    if (sub === "group") return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍\n┃ 👥 *GROUP MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .leave [confirm] - Bot leaves\n┃ ├╼⟡ .lock - Lock group\n┃ ├╼⟡ .unlock - Unlock group\n┃ ├╼⟡ .open - Open group\n┃ ├╼⟡ .close - Close group\n┃ ├╼⟡ .promote @user - Make admin\n┃ ├╼⟡ .tagall [text] - Tag all\n┃ ├╼⟡ .revoke [confirm] - New link\n┃ ├╼⟡ .setname <name> - Group name\n┃ ├╼⟡ .setdesc <text> - Group desc\n┃ ├╼⟡ .setgcpfp - Group pic (reply image)\n┃ ├╼⟡ .statusmode warn/kick/delete/off\n┃ ├╼⟡ .welcome - Auto welcome info\n┃ └╼⟡ .goodbye - Auto goodbye info\n┗━━━━━━━━━━━━━━━━━❍`);
    if (sub === "mute") return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTE MENU - 8*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .mute @user [10m] - Mute\n┃ ├╼⟡ .unmute @user - Unmute\n┃ ├╼⟡ .mutelist - See muted\n┃ ├╼⟡ .mute warn @user - Warn (3 = auto mute 1h)\n┃ ├╼⟡ .mute unwarn @user - Clear warns\n┃ ├╼⟡ .mute warnlist - See warns\n┃ ├╼⟡ .mute kick on/off - Muted talk 3x = kick\n┃ └╼⟡ .mute delete on/off - Delete muted msgs\n┗━━━━━━━━━━━━━━━━━❍`);
    if (sub === "media") return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍\n┃ 🎬 *MEDIA MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ *MEDIA - 20*\n┃ ├╼⟡ .media yt <link> - YouTube video\n┃ ├╼⟡ .media ytmp3 <link> - YouTube audio\n┃ ├╼⟡ .media tiktok <link> - TikTok\n┃ ├╼⟡ .media ig <link> - Instagram\n┃ ├╼⟡ .media fb <link> - Facebook\n┃ ├╼⟡ .media twitter <link> - Twitter\n┃ ├╼⟡ .media song <name> - Song\n┃ ├╼⟡ .media image <name> - Image\n┃ ├╼⟡ .media wallpaper <name> - Wallpaper\n┃ ├╼⟡ .media sticker - Image to sticker\n┃ ├╼⟡ .media toimg - Sticker to image\n┃ ├╼⟡ .media tovideo - Sticker to video\n┃ ├╼⟡ .media toaudio - Video to audio\n┃ ├╼⟡ .media tovoice - Audio to voice note\n┃ ├╼⟡ .media meme <text> - Meme\n┃ ├╼⟡ .media gif <name> - GIF\n┃ ├╼⟡ .media mp3 <link> - MP3\n┃ ├╼⟡ .media mp4 <link> - MP4\n┃ ├╼⟡ .media qr <text> - QR\n┃ └╼⟡ .media screenshot <link> - Screenshot\n┃\n┃ *STICKER - 30*\n┃ ├╼⟡ .sticker - Reply image = sticker\n┃ ├╼⟡ .sticker cat / dog / anime / waifu\n┃ ├╼⟡ .sticker happy / sad / love / angry\n┃ ├╼⟡ .sticker hug / pat / dance / hello / bye\n┃ └╼⟡ .sticker meme / funny / cool / fire / random\n┃\n┃ *VIDEO - 30*\n┃ ├╼⟡ .video funny / cat / dog / anime\n┃ ├╼⟡ .video nature / space / ocean / city\n┃ ├╼⟡ .video football / dance / music / love\n┃ ├╼⟡ .video search <name> - Search video\n┃ └╼⟡ .video random - Random video\n┃\n┃ *REACTION - 30*\n┃ ├╼⟡ .reaction hug @user\n┃ ├╼⟡ .reaction pat / poke / dance @user\n┃ └╼⟡ .reaction laugh / cry / love @user\n┗━━━━━━━━━━━━━━━━━❍`);
    if (sub === "tools") return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍\n┃ 🛠️ *TOOLS MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .tools qr <text> - Make QR\n┃ ├╼⟡ .tools shorten <link> - Short link\n┃ ├╼⟡ .tools translate <text> - Translate\n┃ ├╼⟡ .tools calc 2+2 - Calculator\n┃ ├╼⟡ .tools weather Lagos - Weather\n┃ ├╼⟡ .tools screenshot <link> - Screenshot\n┃ ├╼⟡ .tools whois <domain> - Domain info\n┃ ├╼⟡ .tools ip <ip> - IP info\n┃ ├╼⟡ .tools password - Random password\n┃ ├╼⟡ .tools uuid - Random UUID\n┃ ├╼⟡ .tools base64 <text> - Encode\n┃ ├╼⟡ .tools unbase64 <code> - Decode\n┃ ├╼⟡ .tools binary <text> - To binary\n┃ ├╼⟡ .tools reverse <text> - Reverse\n┃ ├╼⟡ .tools upper <text> - UPPERCASE\n┃ ├╼⟡ .tools lower <text> - lowercase\n┃ ├╼⟡ .tools count <text> - Count chars\n┃ ├╼⟡ .tools time - Current time\n┃ ├╼⟡ .tools date - Current date\n┃ ├╼⟡ .tools currency 100 USD to NGN\n┃ ├╼⟡ .tools dictionary <word> - Meaning\n┃ ├╼⟡ .tools bible John 3:16 - Bible verse\n┃ ├╼⟡ .tools news - Latest news\n┃ ├╼⟡ .tools joke - Joke\n┃ ├╼⟡ .tools quote - Quote\n┃ ├╼⟡ .tools meme - Meme\n┃ ├╼⟡ .tools sticker - Image to sticker\n┃ ├╼⟡ .tools toimg - Sticker to image\n┃ ├╼⟡ .tools download <link> - Download image\n┃ └╼⟡ .tools poll <q> | Opt1 | Opt2 - Poll\n┗━━━━━━━━━━━━━━━━━❍`);
    if (sub === "owner") return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍\n┃ 👑 *OWNER MENU - 40*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .owner restart / shutdown / ping / uptime\n┃ ├╼⟡ .owner mode public/private\n┃ ├╼⟡ .owner broadcast / bgroup / bstatus\n┃ ├╼⟡ .owner setpp / setbio / setname / setprefix\n┃ ├╼⟡ .owner block / unblock / ban / unban / banlist\n┃ ├╼⟡ .owner join <link> / leave / allgroups / invite\n┃ ├╼⟡ .owner del / eval / exec / getsession / pair\n┃ ├╼⟡ .owner autoread / autostatus on/off\n┃ ├╼⟡ .owner stats / sendto / getpp / check / backup\n┃ ├╼⟡ .owner setowner / listowner / clearcache / status\n┃ ├╼⟡ .private - Only owner fit use bot\n┃ ├╼⟡ .public - Everybody fit use bot\n┃ ├╼⟡ .modest - Groups only, no DM, no fun\n┃ ├╼⟡ .mode public/private/modest - Set mode\n┃ ├╼⟡ .setpp - Set bot pic (reply image)\n┃ ├╼⟡ .addsudo @user - Add sudo\n┃ ├╼⟡ .desudo @user - Remove sudo\n┃ ├╼⟡ .listsudo - List sudo\n┃ ├╼⟡ .ownerprivacy show - Privacy settings\n┃ ├╼⟡ .ownerprivacy setup private/public/max\n┃ └╼⟡ .ownerprivacy allow 234... - Allow DM\n┗━━━━━━━━━━━━━━━━━❍`);

    // ===== MAIN MENU =====
    return sendMenu(sock, from, m, reply, `┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *MAIN MENU*
┃ ✧ *FACELESS X MD*
┃ 👋 Hi @${name}
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *📋 MAIN*
┃ ├╼⟡ .menu - This menu
┃ ├╼⟡ .menu group - Group menu
┃ ├╼⟡ .menu mute - Mute menu (8)
┃ ├╼⟡ .menu media - Media menu
┃ ├╼⟡ .menu tools - Tools menu (30)
┃ └╼⟡ .menu owner - Owner menu (40)
┃
┃ *👥 GROUP - 14*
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
┃ ├╼⟡ .setgcpfp - Group pic
┃ ├╼⟡ .statusmode warn/kick/delete/off
┃ ├╼⟡ .welcome - Auto welcome info
┃ └╼⟡ .goodbye - Auto goodbye info
┃
┃ *🔇 MUTE - 8*
┃ ├╼⟡ .mute @user [10m] - Mute
┃ ├╼⟡ .unmute @user - Unmute
┃ ├╼⟡ .mutelist - See muted
┃ ├╼⟡ .mute warn @user - Warn (3 = auto mute)
┃ ├╼⟡ .mute unwarn @user - Clear warns
┃ ├╼⟡ .mute warnlist - See warns
┃ ├╼⟡ .mute kick on/off - Muted talk 3x = kick
┃ └╼⟡ .mute delete on/off - Delete muted msgs
┃
┃ *🎬 MEDIA - 20*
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
┃ *😎 STICKER - 30*
┃ ├╼⟡ .sticker - Reply image = sticker
┃ ├╼⟡ .sticker meme / cat / dog / anime / waifu
┃ ├╼⟡ .sticker happy / sad / love / angry / laugh / cry
┃ ├╼⟡ .sticker hug / pat / dance / hello / bye
┃ ├╼⟡ .sticker goodmorning / goodnight / birthday
┃ └╼⟡ .sticker funny / cool / fire / crown / food / random
┃
┃ *🎬 VIDEO - 30*
┃ ├╼⟡ .video funny / cat / dog / anime / nature
┃ ├╼⟡ .video space / ocean / city / football / dance
┃ ├╼⟡ .video music / motivation / love / sad / happy
┃ ├╼⟡ .video car / bike / food / gaming / tech
┃ ├╼⟡ .video science / animal / baby / wedding
┃ ├╼⟡ .video travel / workout / cooking / magic
┃ ├╼⟡ .video search <name> - Search video
┃ └╼⟡ .video random - Random video
┃
┃ *😀 REACTION - 30*
┃ ├╼⟡ .reaction hug @user / pat / poke / highfive
┃ ├╼⟡ .reaction wave / dance / laugh / cry / angry
┃ ├╼⟡ .reaction smile / wink / clap / cheer / love
┃ ├╼⟡ .reaction hello / bye / goodmorning / goodnight
┃ └╼⟡ .reaction birthday / sorry / thankyou / slap / bonk
┃
┃ *🛠️ TOOLS - 30*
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
┃ ├╼⟡ .tools base64 / unbase64 / binary / reverse
┃ ├╼⟡ .tools upper / lower / count / time / date
┃ ├╼⟡ .tools currency 100 USD to NGN
┃ ├╼⟡ .tools dictionary <word> / bible John 3:16
┃ ├╼⟡ .tools joke / quote / meme / news
┃ ├╼⟡ .tools sticker / toimg / download / poll
┃ └╼⟡ .tools list - Full list
┃
┃ *👑 OWNER - 40 + PRIVACY*
┃ ├╼⟡ .owner help - All 40 owner cmds
┃ ├╼⟡ .private / .public / .modest / .mode
┃ ├╼⟡ .setpp - Set bot pic
┃ ├╼⟡ .addsudo / .desudo / .listsudo / .sudo
┃ ├╼⟡ .ownerprivacy show - Privacy
┃ └╼⟡ .ownerprivacy setup private - Go private
┗━━━━━━━━━━━━━━━━━❍
┃ ⚠️ Type .menu <category> for full list
┃ ✅ TOTAL = 200+ CMDS
┗━━━━━━━━━━━━━━━━━❍
┃ *FACELESS IS TECH*
┗━━━━━━━━━━━━━━━━━❍
`POWER BY FACELESS TECH`);
  }
};
