
"use strict";

// FACELESS MD - MENU V2 FIXED

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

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

    if (!sock || !from) {
      console.error("[MENU] Missing socket or chat ID");
      return;
    }

    if (!reply) {
      reply = async (t) =>
        sock.sendMessage(from, { text: t }, { quoted: m });
    }

    const sub = String(args[0] || "").toLowerCase();
    const p = ".";

    const uptimeSec = process.uptime();
    const h = Math.floor(uptimeSec / 3600);
    const min = Math.floor((uptimeSec % 3600) / 60);
    const sec = Math.floor(uptimeSec % 60);
    const runtime = `${h}h ${min}m ${sec}s`;

    const header = `
━━━━━『 ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝♡ FACELESS TECH ♡ ━━━━━
𖥂🎭 *FACELESS MD*
𖥂🧑‍💻 *OWNER NUMBER:* +2349101318408
𖥂🤴 *OWNER:* 𓊈₊ ⃝𝐅fᴀᴄᴇʟᴇss 𓊉 ࣪ ִֶָ ˖[†]
𖥂⚖️ *COMMANDS:* 200+
𖥂⏳ *RUNTIME:* ${runtime}
𖥂📄 *PREFIX:* ${p}
𖥂🥏 *MODE:* PRIVATE/PUBLIC
𖥂🪀 *VERSION:* 1.0.0
𖥂🧃 *PLATFORM:* WhatsApp
𖥂🫧 *HOSTED:* Render`;

    const footer = `
━━━━━『 ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━
ཐི༑ཋྀ. POWERED BY FACELESS WITH LOVE ♡
━━━━━『 ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━
© POWERED BY FACELESS HIMSELF
━━━━━『 ̶ͨ ̶ͧ ̶ͭ ̶ͤ➸⃝ ━━━━━`;

    async function sendMenu(content) {
      const text = `${header}\n\n${content}\n${footer}`;

      try {
        await sock.sendMessage(
          from,
          {
            image: { url: BOT_PFP },
            caption: text
          },
          m ? { quoted: m } : {}
        );
      } catch (err) {
        console.error("[FACELESS MENU IMAGE]", err);

        try {
          await reply(text);
        } catch (error) {
          console.error("[FACELESS MENU TEXT]", error);
        }
      }
    }

    function block(title, commands) {
      return `\n\n━━━━━『 𖥂 ${title} 』━━━━━\n${commands.join("\n")}`;
    }

    const menus = {
      group: [
        "■ .add", "■ .d", "■ .d status", "■ .mute", "■ .unmute",
        "■ .warn", "■ .unwarn", "■ .kick", "■ .ban", "■ .unban",
        "■ .promote", "■ .demote", "■ .promoteall yes",
        "■ .demoteall yes", "■ .admins", "■ .tagall", "■ .hidetag",
        "■ .ghosttag", "■ .activetag", "■ .inactivetag",
        "■ .inactivekick", "■ .welcome on/off", "■ .goodbye on/off",
        "■ .antilink on/off", "■ .antigroupstatus on/off",
        "■ .ags2 on/warn/kick", "■ .acceptrequest", "■ .approve",
        "■ .banlist", "■ .mutelist", "■ .groupinfo", "■ .invite",
        "■ .close", "■ .open", "■ .lock", "■ .unlock", "■ .leave",
        "■ .revoke", "■ .setname", "■ .setdesc", "■ .setgcpfp",
        "■ .getgcdp", "■ .pin", "■ .unpin", "■ .addtheme",
        "■ .removetheme"
      ],

      download: [
        "༈ .play", "༈ .shazam", "༈ .movie", "༈ .animevideo",
        "༈ .download", "༈ .tiktok", "༈ .instagram",
        "༈ .facebook", "༈ .pinterest", "༈ .youtube",
        "༈ .media", "༈ .tourl"
      ],

      ai: [
        "† .ai", "† .image", "† .imagecreation",
        "† .videocreation", "† .image editing",
        "† .photoediting", "† .sticker", "† .toimage",
        "† .tourl", "† .fancy", "† .font", "† .anime",
        "† .kaomoji"
      ],

      mute: [
        "■ .mute @user", "■ .unmute @user", "■ .mutelist",
        "■ .warn @user", "■ .unwarn @user",
        "■ .automute 10m", "■ .autounmute 10m",
        "■ .statusmode warn/kick/delete/off"
      ],

      tools: [
        "ᥫ᭡ .tools", "ᥫ᭡ .search", "ᥫ᭡ .getjid",
        "ᥫ᭡ .getlid", "ᥫ᭡ .github", "ᥫ᭡ .ss",
        "ᥫ᭡ .vv", "ᥫ᭡ .ringtone", "ᥫ᭡ .reaction"
      ],

      owner: [
        "—͟͟͞͞𖣘 .broadcast", "—͟͟͞͞𖣘 .addsudo",
        "—͟͟͞͞𖣘 .desudo", "—͟͟͞͞𖣘 .listsudo",
        "—͟͟͞͞𖣘 .sudo", "—͟͟͞͞𖣘 .gcanticall",
        "—͟͟͞͞𖣘 .global", "—͟͟͞͞𖣘 .nameedit",
        "—͟͟͞͞𖣘 .restart", "—͟͟͞͞𖣘 .shutdown"
      ],

      protect: [
        "⨳ .antibug on/off", "⨳ .antigc on/off",
        "⨳ .antiforward on/off", "⨳ .antichannel on/off",
        "⨳ .ags on/off"
      ],

      status: [
        "☆ .gcstatus <text>", "☆ .gcstatus all <text>",
        "☆ .globalstatus <text>", "☆ .ags2 delete/warn/kick",
        "☆ .statusmode kick/warn/delete"
      ],

      fun: [
        "𓊈𓊉 .fakechat Name | message",
        "𓊈𓊉 .meme top | bottom",
        "𓊈𓊉 .gif funny cat",
        "𓊈𓊉 .logo fire bot faceless",
        "𓊈𓊉 .logo1 bot faceless"
      ],

      game: [
        "𑣲𝄞 .dare", "𑣲𝄞 .truth", "𑣲𝄞 .joke",
        "𑣲𝄞 .insult", "𑣲𝄞 .trivia", "𑣲𝄞 .quiz",
        "𑣲𝄞 .dice", "𑣲𝄞 .coinflip", "𑣲𝄞 .rps",
        "𑣲𝄞 .guess", "𑣲𝄞 .slots", "𑣲𝄞 .hangman",
        "𑣲𝄞 .tic-tac-toe", "𑣲𝄞 .leaderboard",
        "𑣲𝄞 .fact", "𑣲𝄞 .roast", "𑣲𝄞 .compliment",
        "𑣲𝄞 .hug", "𑣲𝄞 .slap", "𑣲𝄞 .kiss",
        "𑣲𝄞 .marry", "𑣲𝄞 .toast", "𑣲𝄞 .date"
      ]
    };

    if (menus[sub]) {
      return sendMenu(block(sub.toUpperCase(), menus[sub]));
    }

    const bug = `
━━━━━『 𖥂 🐛 BUG 』━━━━━
COMING SOON

ཐི༑ཋྀ. ANDRO-BUG
ཐི༑ཋྀ. ANDRO-DELAY
ཐི༑ཋྀ. VISIBLE-BUG
ཐི༑ཋྀ. ANDRO-CRASH
ཐི༑ཋྀ. CRASH-MSG
ཐི༑ཋྀ. DELAY-HARD
ཐི༑ཋྀ. DELAY-DX
ཐི༑ཋྀ. CRASH-WA
ཐི༑ཋྀ. CRASH-BTN
ཐི༑ཋྀ. DELAY-PURE
ཐི༑ཋྀ. FORCE QUIT
ཐི༑ཋྀ. BLACK SCREEN
ཐི༑ཋྀ. DELAY-ANDRO
ཐི༑ཋྀ. CRASH-VIS
ཐི༑ཋྀ. CRASH-INT
ཐི༑ཋྀ. CRASH-CALL
ཐི༑ཋྀ. CRASH-HOME
ཐི༑ཋྀ. IOS-BUG
ཐི༑ཋྀ. IOS-DELAY
ཐི༑ཋྀ. IOS-CRASH
ཐི༑ཋྀ. GROUP-BUG
ཐི༑ཋྀ. BUG-GC
ཐི༑ཋྀ. GC-FREEZE
ཐི༑ཋྀ. BAN-GC
ཐི༑ཋྀ. GC-BLACK SCREEN

━━━━━『 𖥂 END OF BUG LIST 』━━━━━`;

    const main = `
━━━━━『 𖥂 CATEGORIES 』━━━━━
♡ .menu group
♡ .menu download
♡ .menu ai
♡ .menu mute
♡ .menu tools
♡ .menu owner
♡ .menu protect
♡ .menu status
♡ .menu fun
♡ .menu game

${block("GENERAL", [
      "✿ .menu", "✿ .ping", "✿ .uptime",
      "✿ .ping2", "✿ .creator", "✿ .alive",
      "✿ .speed", "✿ .repo"
    ])}

${block("GROUP MANAGEMENT", menus.group)}

${block("GROUP STATUS", menus.status)}

${block("AUTOMATION", [
      "✧ .autoreact on/off", "✧ .autopresence on/off",
      "✧ .autoread on/off", "✧ .autorecord on/off",
      "✧ .autostatusview on/off", "✧ .autostatuslike on/off",
      "✧ .autotyping on/off", "✧ .automute", "✧ .autounmute"
    ])}

${block("DOWNLOADS", menus.download)}
${block("AI AND MEDIA", menus.ai)}
${block("TOOLS", menus.tools)}
${block("FUN AND ENTERTAINMENT", menus.fun)}
${block("PROTECTION", menus.protect)}

${block("BOT SETTINGS", [
      "ঔৣ .setpp", "ঔৣ .botbio", "ঔৣ .botinfo",
      "ঔৣ .prefix", "ঔৣ .mode", "ঔৣ .private",
      "ঔৣ .public", "ঔৣ .owner privacy", "ঔৣ .chatbot",
      "ঔৣ .shutdown", "ঔৣ .restart", "ঔৣ .setmode private",
      "ঔৣ .setmode public", "ঔৣ .self"
    ])}

${block("OWNER AND ADVANCE", menus.owner)}
${block("GAME", menus.game)}
${bug}

━━━━━『 𖥂 END OF MENU 』━━━━━

ཐི༑ཋྀ. NOTE
DO NOT MISUSE`;

    return sendMenu(main);
  }
};
