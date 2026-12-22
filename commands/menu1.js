"use strict";
// Commands/menu.js - FACELESS X MD - MAIN MENU - FIXED v2
// ADDED missing cmds: play, shazam, movie, animevideo, download, pinterest, ai, image, videocreation, tourl, addtheme, removetheme, automute, autounmute

module.exports = {
  name: "menu",
  aliases: ["help", "list", "cmd", "commands"],
  desc: "Show main menu",
  category: "Main",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sub = String(args[0] || "").toLowerCase();

    if (sub === "group") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 👥 *GROUP MENU*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃\n` +
        `┃ ├╼⟡ .leave [confirm] - Bot leaves\n` +
        `┃ ├╼⟡ .lock / .unlock / .open / .close\n` +
        `┃ ├╼⟡ .promote @user - Make admin\n` +
        `┃ ├╼⟡ .demote @user - Remove admin\n` +
        `┃ ├╼⟡ .kick @user - Kick user\n` +
        `┃ ├╼⟡ .add 234... - Add user\n` +
        `┃ ├╼⟡ .tagall [text] - Tag all\n` +
        `┃ ├╼⟡ .revoke [confirm] - New link\n` +
        `┃ ├╼⟡ .setname <name> - Group name\n` +
        `┃ ├╼⟡ .setdesc <text> - Group desc\n` +
        `┃ ├╼⟡ .setgcpfp - Group pic\n` +
        `┃ ├╼⟡ .addtheme - Reply image = Theme\n` +
        `┃ ├╼⟡ .removetheme - Remove theme\n` +
        `┃ ├╼⟡ .automute 10m - Auto mute\n` +
        `┃ ├╼⟡ .autounmute 10m - Auto unmute\n` +
        `┃ ├╼⟡ .mute @user / .unmute @user\n` +
        `┃ ├╼⟡ .statusmode warn/kick/delete/off\n` +
        `┃ ├╼⟡ .welcome on/off/test\n` +
        `┃ └╼⟡ .goodbye on/off/test\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (sub === "download" || sub === "media" || sub === "dl") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 📥 *DOWNLOAD MENU*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃\n` +
        `┃ *🎵 MUSIC*\n` +
        `┃ ├╼⟡ .play <song> - Full song\n` +
        `┃ ├╼⟡ .shazam - Reply audio = Identify song\n` +
        `┃ ├╼⟡ .download song <name>\n` +
        `┃ └╼⟡ .download ytaudio <link>\n` +
        `┃\n` +
        `┃ *🎬 VIDEO*\n` +
        `┃ ├╼⟡ .movie <name> - Movie trailer\n` +
        `┃ ├╼⟡ .animevideo <name> - Anime video\n` +
        `┃ ├╼⟡ .download youtube <link>\n` +
        `┃ ├╼⟡ .download tiktok <link>\n` +
        `┃ ├╼⟡ .download instagram <link>\n` +
        `┃ ├╼⟡ .download facebook <link>\n` +
        `┃ ├╼⟡ .download twitter <link>\n` +
        `┃ └╼⟡ .media yt / ytmp3 / tiktok / ig / fb\n` +
        `┃\n` +
        `┃ *📌 PINTEREST*\n` +
        `┃ ├╼⟡ .pinterest girl baddies - Search\n` +
        `┃ └╼⟡ .pinterest <pin link> - From link\n` +
        `┃\n` +
        `┃ *🖼️ IMAGE / FILES*\n` +
        `┃ ├╼⟡ .download image <name>\n` +
        `┃ ├╼⟡ .download wallpaper <name>\n` +
        `┃ ├╼⟡ .download meme / gif <name>\n` +
        `┃ ├╼⟡ .download sticker <img url>\n` +
        `┃ ├╼⟡ .download thumbnail <yt link>\n` +
        `┃ ├╼⟡ .download qr <text> / file <url>\n` +
        `┃ └╼⟡ .tourl - Reply media = Link\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (sub === "ai") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 🤖 *AI MENU*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃\n` +
        `┃ ├╼⟡ .ai <question> - Ask AI (Groq)\n` +
        `┃ ├╼⟡ .ai code <task> - Write code\n` +
        `┃ ├╼⟡ .ai story <topic> - Story\n` +
        `┃ ├╼⟡ .ai translate <text>\n` +
        `┃ ├╼⟡ .ai summarize <text>\n` +
        `┃ ├╼⟡ .ai roast @user\n` +
        `┃ ├╼⟡ .ai clear - Clear memory\n` +
        `┃ ├╼⟡ .imagecreation <prompt> - AI Image HD\n` +
        `┃ ├╼⟡ .image <prompt> - Same as above\n` +
        `┃ ├╼⟡ .videocreation <prompt> - AI Video FREE\n` +
        `┃ └╼⟡ .video <prompt> - Same as above\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (sub === "mute") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 🔇 *MUTE MENU - 8*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ ├╼⟡ .mute @user [10m] - Mute\n` +
        `┃ ├╼⟡ .unmute @user - Unmute\n` +
        `┃ ├╼⟡ .mutelist - See muted\n` +
        `┃ ├╼⟡ .mute warn @user - Warn\n` +
        `┃ ├╼⟡ .mute unwarn @user\n` +
        `┃ ├╼⟡ .mute warnlist\n` +
        `┃ ├╼⟡ .mute kick on/off\n` +
        `┃ ├╼⟡ .automute 10m - Auto mute group\n` +
        `┃ └╼⟡ .autounmute 10m - Auto unmute group\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (sub === "tools") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 🛠️ *TOOLS MENU - 30*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ ├╼⟡ .tools qr <text> - Make QR\n` +
        `┃ ├╼⟡ .tools shorten <link>\n` +
        `┃ ├╼⟡ .tools translate <text>\n` +
        `┃ ├╼⟡ .tools calc 2+2\n` +
        `┃ ├╼⟡ .tools weather Lagos\n` +
        `┃ ├╼⟡ .tools screenshot <link>\n` +
        `┃ ├╼⟡ .tools whois <domain>\n` +
        `┃ ├╼⟡ .tools ip <ip>\n` +
        `┃ ├╼⟡ .tools password / uuid\n` +
        `┃ ├╼⟡ .tools base64 / unbase64 / binary / reverse\n` +
        `┃ ├╼⟡ .tools upper / lower / count / time / date\n` +
        `┃ ├╼⟡ .tools currency 100 USD to NGN\n` +
        `┃ ├╼⟡ .tools dictionary <word> / bible John 3:16\n` +
        `┃ ├╼⟡ .tools joke / quote / meme / news\n` +
        `┃ ├╼⟡ .tourl - Media to link\n` +
        `┃ ├╼⟡ .toimg - Sticker to image\n` +
        `┃ ├╼⟡ .sticker - Image to sticker\n` +
        `┃ └╼⟡ .tools list - Full list\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (sub === "owner") {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 👑 *OWNER MENU - 40 + PRIVACY*\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ ├╼⟡ .owner help - All 40 owner cmds\n` +
        `┃ ├╼⟡ .private / .public / .modest / .mode\n` +
        `┃ ├╼⟡ .setpp - Set bot pic\n` +
        `┃ ├╼⟡ .addsudo / .desudo / .listsudo / .sudo\n` +
        `┃ ├╼⟡ .ownerprivacy show\n` +
        `┃ └╼⟡ .ownerprivacy setup private\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃ 🤖 *MAIN MENU*\n` +
      `┃ ✧ *FACELESS X MD*\n` +
      `┃ 👋 Hi \n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃\n` +
      `┃ *📋 MAIN*\n` +
      `┃ ├╼⟡ .menu - This menu\n` +
      `┃ ├╼⟡ .menu group - Group menu\n` +
      `┃ ├╼⟡ .menu download - Download menu\n` +
      `┃ ├╼⟡ .menu ai - AI menu\n` +
      `┃ ├╼⟡ .menu mute - Mute menu\n` +
      `┃ ├╼⟡ .menu tools - Tools menu\n` +
      `┃ └╼⟡ .menu owner - Owner menu\n` +
      `┃\n` +
      `┃ *🎵 MUSIC / DOWNLOAD - NEW*\n` +
      `┃ ├╼⟡ .play <song> - Full song (no preview)\n` +
      `┃ ├╼⟡ .shazam - Reply audio = Identify song\n` +
      `┃ ├╼⟡ .movie <name> - Movie trailer\n` +
      `┃ ├╼⟡ .animevideo <name> - Anime video\n` +
      `┃ ├╼⟡ .download youtube <link>\n` +
      `┃ ├╼⟡ .download song <name>\n` +
      `┃ ├╼⟡ .pinterest girl baddies - Pinterest\n` +
      `┃ └╼⟡ .pinterest <pin link>\n` +
      `┃\n` +
      `┃ *🤖 AI - NEW*\n` +
      `┃ ├╼⟡ .ai <question> - Ask AI\n` +
      `┃ ├╼⟡ .ai code / story / translate / roast\n` +
      `┃ ├╼⟡ .imagecreation <prompt> - AI Image HD\n` +
      `┃ └╼⟡ .videocreation <prompt> - AI Video FREE\n` +
      `┃\n` +
      `┃ *👥 GROUP - 14*\n` +
      `┃ ├╼⟡ .leave [confirm] - Bot leaves\n` +
      `┃ ├╼⟡ .lock / .unlock / .open / .close\n` +
      `┃ ├╼⟡ .promote @user - Make admin\n` +
      `┃ ├╼⟡ .tagall [text] - Tag all\n` +
      `┃ ├╼⟡ .revoke [confirm] - New link\n` +
      `┃ ├╼⟡ .setname <name> - Group name\n` +
      `┃ ├╼⟡ .setdesc <text> - Group desc\n` +
      `┃ ├╼⟡ .setgcpfp - Group pic\n` +
      `┃ ├╼⟡ .addtheme - Reply image = Theme\n` +
      `┃ ├╼⟡ .removetheme - Remove theme\n` +
      `┃ ├╼⟡ .automute 10m - Auto mute\n` +
      `┃ ├╼⟡ .autounmute 10m - Auto unmute\n` +
      `┃ ├╼⟡ .statusmode warn/kick/delete/off\n` +
      `┃ ├╼⟡ .welcome - Auto welcome info\n` +
      `┃ └╼⟡ .goodbye - Auto goodbye info\n` +
      `┃\n` +
      `┃ *🔇 MUTE - 8*\n` +
      `┃ ├╼⟡ .mute @user [10m] - Mute\n` +
      `┃ ├╼⟡ .unmute @user - Unmute\n` +
      `┃ ├╼⟡ .mutelist - See muted\n` +
      `┃ ├╼⟡ .mute warn @user - Warn (3 = auto mute)\n` +
      `┃ ├╼⟡ .mute unwarn @user - Clear warns\n` +
      `┃ ├╼⟡ .mute warnlist - See warns\n` +
      `┃ ├╼⟡ .mute kick on/off - Muted talk 3x = kick\n` +
      `┃ └╼⟡ .mute delete on/off - Delete muted msgs\n` +
      `┃\n` +
      `┃ *🎬 MEDIA - 20*\n` +
      `┃ ├╼⟡ .media yt <link> - YouTube video\n` +
      `┃ ├╼⟡ .media ytmp3 <link> - YouTube audio\n` +
      `┃ ├╼⟡ .media tiktok <link> - TikTok\n` +
      `┃ ├╼⟡ .media ig <link> - Instagram\n` +
      `┃ ├╼⟡ .media fb <link> - Facebook\n` +
      `┃ ├╼⟡ .media twitter <link> - Twitter\n` +
      `┃ ├╼⟡ .media song <name> - Song\n` +
      `┃ ├╼⟡ .media image <name> - Image\n` +
      `┃ ├╼⟡ .media wallpaper <name> - Wallpaper\n` +
      `┃ ├╼⟡ .media sticker - Image to sticker\n` +
      `┃ ├╼⟡ .media toimg - Sticker to image\n` +
      `┃ ├╼⟡ .media tovideo - Sticker to video\n` +
      `┃ ├╼⟡ .media toaudio - Video to audio\n` +
      `┃ ├╼⟡ .media tovoice - Audio to voice note\n` +
      `┃ ├╼⟡ .media meme <text> - Meme\n` +
      `┃ ├╼⟡ .media gif <name> - GIF\n` +
      `┃ ├╼⟡ .media mp3 <link> - MP3\n` +
      `┃ ├╼⟡ .media mp4 <link> - MP4\n` +
      `┃ ├╼⟡ .media qr <text> - QR\n` +
      `┃ └╼⟡ .media screenshot <link> - Screenshot\n` +
      `┃\n` +
      `┃ *😎 STICKER - 30*\n` +
      `┃ ├╼⟡ .sticker - Reply image = sticker\n` +
      `┃ ├╼⟡ .sticker meme / cat / dog / anime / waifu\n` +
      `┃ ├╼⟡ .sticker happy / sad / love / angry / laugh / cry\n` +
      `┃ ├╼⟡ .sticker hug / pat / dance / hello / bye\n` +
      `┃ ├╼⟡ .sticker goodmorning / goodnight / birthday\n` +
      `┃ └╼⟡ .sticker funny / cool / fire / crown / food / random\n` +
      `┃\n` +
      `┃ *🎬 VIDEO - 30*\n` +
      `┃ ├╼⟡ .video funny / cat / dog / anime / nature\n` +
      `┃ ├╼⟡ .video space / ocean / city / football / dance\n` +
      `┃ ├╼⟡ .video music / motivation / love / sad / happy\n` +
      `┃ ├╼⟡ .video car / bike / food / gaming / tech\n` +
      `┃ ├╼⟡ .video science / animal / baby / wedding\n` +
      `┃ ├╼⟡ .video travel / workout / cooking / magic\n` +
      `┃ ├╼⟡ .video search <name> - Search video\n` +
      `┃ └╼⟡ .video random - Random video\n` +
      `┃\n` +
      `┃ *😀 REACTION - 30*\n` +
      `┃ ├╼⟡ .reaction hug @user / pat / poke / highfive\n` +
      `┃ ├╼⟡ .reaction wave / dance / laugh / cry / angry\n` +
      `┃ ├╼⟡ .reaction smile / wink / clap / cheer / love\n` +
      `┃ ├╼⟡ .reaction hello / bye / goodmorning / goodnight\n` +
      `┃ └╼⟡ .reaction birthday / sorry / thankyou / slap / bonk\n` +
      `┃\n` +
      `┃ *🛠️ TOOLS - 30*\n` +
      `┃ ├╼⟡ .tools qr <text> - Make QR\n` +
      `┃ ├╼⟡ .tools shorten <link> - Short link\n` +
      `┃ ├╼⟡ .tools translate <text> - Translate\n` +
      `┃ ├╼⟡ .tools calc 2+2 - Calculator\n` +
      `┃ ├╼⟡ .tools weather Lagos - Weather\n` +
      `┃ ├╼⟡ .tools screenshot <link> - Screenshot\n` +
      `┃ ├╼⟡ .tools whois <domain> - Domain info\n` +
      `┃ ├╼⟡ .tools ip <ip> - IP info\n` +
      `┃ ├╼⟡ .tools password - Random password\n` +
      `┃ ├╼⟡ .tools uuid - Random UUID\n` +
      `┃ ├╼⟡ .tools base64 / unbase64 / binary / reverse\n` +
      `┃ ├╼⟡ .tools upper / lower / count / time / date\n` +
      `┃ ├╼⟡ .tools currency 100 USD to NGN\n` +
      `┃ ├╼⟡ .tools dictionary <word> / bible John 3:16\n` +
      `┃ ├╼⟡ .tools joke / quote / meme / news\n` +
      `┃ ├╼⟡ .tourl - Reply media = Link\n` +
      `┃ ├╼⟡ .toimg - Sticker to image\n` +
      `┃ ├╼⟡ .tools list - Full list\n` +
      `┃ └╼⟡ .download - Download menu\n` +
      `┃\n` +
      `┃ *👑 OWNER - 40 + PRIVACY*\n` +
      `┃ ├╼⟡ .owner help - All 40 owner cmds\n` +
      `┃ ├╼⟡ .private / .public / .modest / .mode\n` +
      `┃ ├╼⟡ .setpp - Set bot pic\n` +
      `┃ ├╼⟡ .addsudo / .desudo / .listsudo / .sudo\n` +
      `┃ ├╼⟡ .ownerprivacy show - Privacy\n` +
      `┃ └╼⟡ .ownerprivacy setup private - Go private\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃ ⚠️ Type .menu <category> for full list\n` +
      `┃ ✅ TOTAL = 200+ CMDS\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃ *FACELESS IS TECH*\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `POWER BY FACELESS TECH`
    );
  }
};
