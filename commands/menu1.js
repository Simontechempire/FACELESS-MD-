"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - NEW MENU        ║
// ║              𖥂  V2  𖥂               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

module.exports = {
  name: "menu",
  aliases: ["help", "list", "cmd", "commands", "m"],
  desc: "Show FACELESS command menu",
  category: "Main",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a;
      m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) {
      reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    }

    const sub = String(args[0] || "").toLowerCase();
    const p = ".";

    // Runtime
    const uptimeSec = process.uptime();
    const h = Math.floor(uptimeSec / 3600);
    const min = Math.floor((uptimeSec % 3600) / 60);
    const sec = Math.floor(uptimeSec % 60);
    const runtime = `${h}h ${min}m ${sec}s`;

    const header =
`━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝♡  FACELESS TECH ♡ ━━━━━
𖥂🎭 *FACELESS* *MD* 
𖥂🧑‍💻 *owner number* :+2349101318408
𖥂🤴 ᴏᴡɴᴇʀ: 𓊈₊ ⃝𝐅fᴀᴄᴇʟᴇss 𓊉 ࣪ ִֶָ ˖[†]
𖥂⚖️ ᴄᴏᴍᴍᴀɴᴅs: 200+
𖥂⏳ ʀᴜɴᴛɪᴍᴇ: ${runtime}
𖥂📄 ᴘʀᴇғɪx: ${p}
𖥂 🥏 ᴍᴏᴅᴇ: private/public 
𖥂🪀 ᴠᴇʀsɪᴏɴ:1:0.0
𖥂🧃 platform: Whatsapp 
𖥂🫧hosted:Render`;

    const footer =
`
━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━ 
 ཐི༑ཋྀ.power by faceless with love ♡ 
━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━
© power by Faceless himself
━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━`;

    async function sendMenu(content) {
      const text = `${header}\n\n${content}\n${footer}`;
      let pfp = BOT_PFP;
      try {
        const live = await sock.profilePictureUrl(sock.user?.id, "image").catch(() => null);
        if (live) pfp = live;
      } catch {}
      try {
        await sock.sendMessage(from, { image: { url: pfp }, caption: text }, { quoted: m });
      } catch (err) {
        console.error("[FACELESS MENU IMAGE]", err.message);
        try { await sock.sendMessage(from, { image: { url: BOT_PFP }, caption: text }, { quoted: m }); }
        catch { await reply(text); }
      }
    }

    function block(title, commands) {
      return (
        `\n\n━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ${title} 』━━━━━\n` +
        commands.map(cmd => `${cmd}`).join("\n")
      );
    }

    // Sub menus - same style
    if (sub === "group") {
      return sendMenu(block("GROUP MANAGEMENT", [
        "■. .add", "■. .d", "■. .d status", "■. .mute", "■. .unmute", "■. .warn", "■. .unwarn",
        "■. .kick", "■. .ban", "■. .unban", "■. .promote", "■. .demote", "■. .promoteall yes", "■. .demoteall yes",
        "■. .admins", "■. .tagall", "■. .hidetag", "■. .ghosttag", "■. .activetag", "■. .inactivetag", "■. .inactivekick",
        "■. .welcome on/off", "■. .goodbye on/off", "■. .antilink on/off", "■. .antigroupstatus on/off", "■. .ags2 on/warn/kick",
        "■. .acceptrequest", "■. .approve", "■. .banlist", "■. .mutelist", "■. .groupinfo", "■. .invite",
        "■. .close", "■. .open", "■. .lock", "■. .unlock", "■. .leave", "■. .revoke", "■. .setname", "■. .setdesc",
        "■. .setgcpfp", "■. .getgcdp", "■. .pin", "■. .unpin", "■. .addtheme", "■. .removetheme"
      ]));
    }

    if (["download", "media", "dl"].includes(sub)) {
      return sendMenu(block("DOWNLOADS", [
        "༈. .play", "༈. .shazam", "༈. .movie", "༈. .animevideo", "༈. .download", "༈. .tiktok",
        "༈. .instagram", "༈. .facebook", "༈. .pinterest", "༈. .youtube", "༈. .media", "༈. .tourl"
      ]));
    }

    if (sub === "ai") {
      return sendMenu(block("AI AND MEDIA", [
        "†. .ai", "†. .image", "†. .imagecreation", "†. .videocreation", "†. .image editing",
        "†. .photoediting", "†. .sticker", "†. .toimage", "†. .tourl", "†. .fancy", "†. .font", "†. .anime", "†. .kaomoji"
      ]));
    }

    if (sub === "mute") {
      return sendMenu(block("MUTE MANAGEMENT", [
        "■. .mute @user", "■. .unmute @user", "■. .mutelist", "■. .warn @user", "■. .unwarn @user",
        "■. .automute 10m", "■. .autounmute 10m", "■. .statusmode warn/kick/delete/off"
      ]));
    }

    if (sub === "tools") {
      return sendMenu(block("TOOLS", [
        "ᥫ᭡. .tools", "ᥫ᭡. .search", "ᥫ᭡. .getjid", "ᥫ᭡. .getlid", "ᥫ᭡. .github", "ᥫ᭡. .ss",
        "ᥫ᭡. .vv", "ᥫ᭡. .ringtone", "ᥫ᭡. .reaction"
      ]));
    }

    if (sub === "owner") {
      return sendMenu(block("OWNER AND ADVANCE", [
        "—͟͟͞͞𖣘. .broadcast", "—͟͟͞͞𖣘. .addsudo", "—͟͟͞͞𖣘. .desudo", "—͟͟͞͞𖣘. .listsudo", "—͟͟͞͞𖣘. .sudo",
        "—͟͟͞͞𖣘. .gcanticall", "—͟͟͞͞𖣘. .global", "—͟͟͞͞𖣘. .nameedit", "—͟͟͞͞𖣘. .restart", "—͟͟͞͞𖣘. .shutdown"
      ]));
    }

    if (sub === "protect") {
      return sendMenu(block("PROTECTION", [
        "⨳. .antibug on/off", "⨳. .antigc on/off", "⨳. .antiforward on/off", "⨳. .antichannel on/off", "⨳. .ags on/off"
      ]));
    }

    if (["status", "gcstatus", "gstatus"].includes(sub)) {
      return sendMenu(block("GROUP STATUS", [
        "☆. .gcstatus <text>", "☆. .gcstatus all <text>", "☆. .globalstatus <text>",
        "☆. .ags2 delete/warn/kick", "☆. .statusmode kick/warn/delete"
      ]));
    }

    if (sub === "fun") {
      return sendMenu(block("FUN AND ENTERTAINMENT", [
        "𓊈𓊉. .fakechat Name |message", "𓊈𓊉. .meme top | bottom", "𓊈𓊉. .gif funny cat",
        "𓊈𓊉. .logo fire bot faceless", "𓊈𓊉. .logo1 bot faceless"
      ]));
    }

    if (sub === "game") {
      return sendMenu(block("GAME", [
        "𑣲𝄞 . .dare", "𑣲𝄞 . .truth", "𑣲𝄞 . .joke", "𑣲𝄞 . .trivia", "𑣲𝄞 . .quiz", "𑣲𝄞 . .dice",
        "𑣲𝄞 . .coinflip", "𑣲𝄞 . .guess", "𑣲𝄞 . .slots", "𑣲𝄞 . .hangman", "𑣲𝄞 . .leaderboard", "𑣲𝄞 . .roast"
      ]));
    }

    // MAIN MENU - Your new design
    const main = `
━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ CATEGORIES 』━━━━━
♡. .menu group 
♡. .menu download 
♡. .menu ai 
♡. .menu mute 
♡. .menu tools 
♡. .menu owner 
♡. .menu protect 
♡. .menu status
♡. .menu fun
♡. .menu game
`;

    const sections = [
      block("GENERAL", [
        "✿. .menu", "✿. .ping", "✿. .uptime", "✿. .ping2", "✿. .creator", "✿. .alive", "✿. .speed", "✿. .repo"
      ]),
      block("GROUP MANAGEMENT", [
        "■. .add", "■. .d", "■. .d status", "■. .mute", "■. .unmute", "■. .warn", "■. .unwarn",
        "■. .kick", "■. .ban", "■. .unban", "■. .promote", "■. .demote", "■. .promoteall yes", "■. .demoteall yes",
        "■. .admins", "■. .tagall", "■. .hidetag", "■. .ghosttag", "■. .activetag", "■. .inactivetag", "■. .inactivekick",
        "■. .welcome on/off", "■. .goodbye on/off", "■. .antilink on/off", "■. .antigroupstatus on/off", "■. .ags2 on/warn/kick",
        "■. .acceptrequest", "■. .approve", "■. .banlist", "■. .mutelist", "■. .groupinfo", "■. .invite",
        "■. .close", "■. .open", "■. .lock", "■. .unlock", "■. .leave", "■. .revoke", "■. .setname", "■. .setdesc",
        "■. .setgcpfp", "■. .getgcdp", "■. .pin", "■. .unpin", "■. .addtheme", "■. .removetheme"
      ]),
      block("GROUP STATUS", [
        "☆. .gcstatus <text>", "☆. .gcstatus all <text>", "☆. .globalstatus <text>",
        "☆. .ags2 delete/warn/kick", "☆. .statusmode kick/warn/delete"
      ]),
      block("Automation", [
        "✧. .autoreact on/off", "✧. .autopresence on/off", "✧. .autoread on/off", "✧. .autorecord on/off",
        "✧. .autostatusview on/off", "✧. .autostatuslike on/off", "✧. .autotyping on/off",
        "✧. .automute", "✧. .autounmute"
      ]),
      block("DOWNLOADS", [
        "༈. .play", "༈. .shazam", "༈. .movie", "༈. .animevideo", "༈. .download", "༈. .tiktok",
        "༈. .instagram", "༈. .facebook", "༈. .pinterest", "༈. .youtube", "༈. .media", "༈. .tourl"
      ]),
      block("AI AND MEDIA", [
        "†. .ai", "†. .image", "†. .imagecreation", "†. .videocreation", "†. .image editing",
        "†. .photoediting", "†. .sticker", "†. .toimage", "†. .tourl", "†. .fancy", "†. .font", "†. .anime", "†. .kaomoji"
      ]),
      block("TOOLS", [
        "ᥫ᭡. .tools", "ᥫ᭡. .search", "ᥫ᭡. .getjid", "ᥫ᭡. .getlid", "ᥫ᭡. .github", "ᥫ᭡. .ss", "ᥫ᭡. .vv", "ᥫ᭡. .ringtone", "ᥫ᭡. .reaction"
      ]),
      block("FUN AND ENTERTAINMENT", [
        "𓊈𓊉. .fakechat Name |message", "𓊈𓊉. .meme top | bottom", "𓊈𓊉. .gif funny cat",
        "𓊈𓊉. .logo fire bot faceless", "𓊈𓊉. .logo1 bot faceless"
      ]),
      block("PROTECTION", [
        "⨳. .antibug on/off", "⨳. .antigc on/off", "⨳. .antiforward on/off", "⨳. .antichannel on/off", "⨳. .ags on/off"
      ]),
      block("BOT SETTINGS", [
        "ঔৣ. .setpp", "ঔৣ. .botbio", "ঔৣ. .botinfo", "ঔৣ. .prefix", "ঔৣ. .mode", "ঔৣ. .private", "ঔৣ. .public",
        "ঔৣ. .owner privacy", "ঔৣ. .chatbot", "ঔৣ. .shutdown", "ঔৣ. .restart", "ঔৣ. .setmode private", "ঔৣ. .setmode public", "ঔৣ. .self"
      ]),
      block("OWNER AND ADVANCE", [
        "—͟͟͞͞𖣘. .broadcast", "—͟͟͞͞𖣘. .spam", "—͟͟͞͞𖣘. .gcanticall", "—͟͟͞͞𖣘. .global", "—͟͟͞͞𖣘. .addsudo",
        "—͟͟͞͞𖣘. .desudo", "—͟͟͞͞𖣘. .kickinactive", "—͟͟͞͞𖣘. .listsudo", "—͟͟͞͞𖣘. .sudo", "—͟͟͞͞𖣘. .nameedit"
      ]),
      
      block("GAME", [
        "𑣲𝄞 . .dare", "𑣲𝄞 . .truth", "𑣲𝄞 . .joke", "𑣲𝄞 . .insult", "𑣲𝄞 . .trivia", "𑣲𝄞 . .quiz",
        "𑣲𝄞 . .dice", "𑣲𝄞 . .coinflip", "𑣲𝄞 . .rps", "𑣲𝄞 . .guess", "𑣲𝄞 . .slots", "𑣲𝄞 . .hangman",
        "𑣲𝄞 . .tic-tac-toe", "𑣲𝄞 . .leaderboard", "𑣲𝄞 . .fact", "𑣲𝄞 . .roast", "𑣲𝄞 . .compliment",
        "𑣲𝄞 . .hug", "𑣲𝄞 . .slap", "𑣲𝄞 . .kiss", "𑣲𝄞 . .marry", "𑣲𝄞 . .toast", "𑣲𝄞 . .date"
      ]),
      block("BUG", [
        ━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ 🐛 ```BUG``` 』━━━━━ 
 ```COMING SOON``` 
ཐི༑ཋྀ. ```ANDRO-BUG```
ཐི༑ཋྀ. ```ANDRO-DELAY```
ཐི༑ཋྀ. ```VISIBLE-BUG```
ཐི༑ཋྀ. ```ANDRO-CRASH``` 
ཐི༑ཋྀ. ```CRASH-MSG``` 
ཐི༑ཋྀ. ```DELAY-HARD``` 
ཐི༑ཋྀ. ```DELAY-DX``` 
ཐི༑ཋྀ. ```CRASH-WA``` 
ཐི༑ཋྀ. ```CRASH-BTN``` 
ཐི༑ཋྀ. ```DELAY-PURE``` 
ཐི༑ཋྀ. ```FORCE QUITE``` 
ཐི༑ཋྀ. ```DELAY IVIS``` 
ཐི༑ཋྀ. ```BLACK SCREEN``` 
ཐི༑ཋྀ. ```DELAY-ANDRO``` 
ཐི༑ཋྀ. ```CRASH-VIS``` 
ཐི༑ཋྀ. ```CRASH-INT``` 
ཐི༑ཋྀ. ```CRASH-CALL``` 
ཐི༑ཋྀ.CRASH-HOME
ཐི༑ཋྀ. ```IOS-BUG``` 
ཐི༑ཋྀ. ```IOS-DELAY``` 
ཐི༑ཋྀ. ```IOS-CRASH``` 
ཐི༑ཋྀ. ```GROUP-BUG``` 
ཐི༑ཋྀ. ```BUG-GC``` 

ཐི༑ཋྀ.GC-FREEZE
ཐི༑ཋྀ. ```BAN-GC``` 
ཐི༑ཋྀ. ```GC-BLACK SCREEN``` 

      `\n\n━━━━━『  ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ END OF MENU 』━━━━━\n\n ཐི༑ཋྀ.NOTEཐི༑ཋྀ.\nDO NOT MIS USE`
    ];

    return sendMenu(main + sections.join(""));
  }
};
