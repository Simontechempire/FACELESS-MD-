"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS X MD - DIAMOND MENU   ║
// ║              𖥂  V2  𖥂               ║
// ╚══════════════════════════════════════╝

// 𖥂 BOT PFP - TOP 𖥂
const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

module.exports = {
  name: "menu",
  aliases: ["help", "list", "cmd", "commands", "m"],
  desc: "Show FACELESS X MD command menu",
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

    const header =
`◈━━━◈━━━◈━━━◈━━━◈

      𖥂 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𖥂

╭═══〔 ◈ 〕═══╮
┃  𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐗 𝐌𝐃
┃  𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐓𝐄𝐂𝐇
┃  𝐖𝐇𝐀𝐓𝐒𝐀𝐏𝐏 𝐁𝐎𝐓
╰═════════════╯

✧━━━━━━━━━━━━━━━━✧`;

    const footer =
`
✧━━━━━━━━━━━━━━━━✧

◈ 𖥂 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐓𝐄𝐂𝐇 𖥂 ◈
◈━━━◈━━━◈━━━◈━━━◈`;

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
        `\n\n┏━━〔 𖥂 ${title} 𖥂 〕━━┓\n` +
        commands.map(cmd => `┃ ◈ ${cmd}`).join("\n") +
        `\n┗━━━━━━━━━━━━━━━━━━┛`
      );
    }

    // GROUP MENU
    if (sub === "group") {
      return sendMenu(
        block("GROUP MANAGEMENT", [
          ".add 234xxxxxxxxxx",
          ".delete - reply to msg / status",
          ".d status - delete last status",
          ".kick @user",
          ".promote @user",
          ".demote @user",
          ".promoteall yes",
          ".demoteall yes",
          ".admins",
          ".tagall [text]",
          ".hidetag [text]",
          ".ghosttag",
          ".activetag",
          ".inactivetag",
          ".inactivekick",
          ".mute @user",
          ".unmute @user",
          ".warn @user",
          ".unwarn @user",
          ".ban @user",
          ".unban @user",
          ".banlist",
          ".mutelist",
          ".antilink on/off",
          ".antigcbug on/off",
          ".antiforward on/off",
          ".antichannelforward on/off",
          ".antigroupstatus on/off",
          ".ags2 on / warn / kick / warnkick / deletewarn",
          ".ags2 allow @user - exempt from AGS2",
          ".gstatus <text> - post to this group status",
          ".gstatus all <text> - post to all groups status",
          ".globalstatus <text> - post to all groups status",
          ".acceptrequest",
          ".approve",
          ".welcome on/off/test",
          ".goodbye on/off/test",
          ".groupinfo",
          ".invite",
          ".close",
          ".open",
          ".lock",
          ".unlock",
          ".leave [confirm]",
          ".revoke [confirm]",
          ".setname <name>",
          ".setdesc <text>",
          ".setgcpfp",
          ".getgcdp",
          ".addtheme emerald",
          ".removetheme",
          ".pin",
          ".unpin"
        ])
      );
    }

    // DOWNLOAD MENU
    if (["download", "media", "dl"].includes(sub)) {
      return sendMenu(
        block("DOWNLOADS", [
          ".play <song>",
          ".shazam",
          ".download song <name>",
          ".download ytaudio <link>",
          ".movie <name>",
          ".animevideo <name>",
          ".download youtube <link>",
          ".download tiktok <link>",
          ".download instagram <link>",
          ".download facebook <link>",
          ".download twitter <link>",
          ".pinterest <search>",
          ".pinterest <pin link>",
          ".download image <name>",
          ".download wallpaper <name>",
          ".download meme <name>",
          ".download gif <name>",
          ".download sticker <image url>",
          ".download thumbnail <youtube link>",
          ".download qr <text>",
          ".download file <url>",
          ".tourl"
        ])
      );
    }

    // AI MENU
    if (sub === "ai") {
      return sendMenu(
        block("ARTIFICIAL INTELLIGENCE", [
          ".ai <question>",
          ".ai code <task>",
          ".ai story <topic>",
          ".ai translate <text>",
          ".ai summarize <text>",
          ".ai roast @user",
          ".ai clear",
          ".image <prompt>",
          ".imagecreation <prompt>",
          ".videocreation <prompt>",
          ".video <prompt>",
          ".imageediting <prompt>",
          ".photoediting <prompt>",
          ".videoediting <prompt>"
        ])
      );
    }

    // MUTE MENU
    if (sub === "mute") {
      return sendMenu(
        block("MUTE MANAGEMENT", [
          ".mute @user [10m]",
          ".unmute @user",
          ".mutelist",
          ".warn @user",
          ".unwarn @user",
          ".mute warn @user",
          ".mute unwarn @user",
          ".mute warnlist",
          ".mute kick on/off",
          ".mute delete on/off",
          ".automute 10m",
          ".autounmute 10m",
          ".statusmode warn/kick/delete/off"
        ])
      );
    }

    // TOOLS MENU
    if (sub === "tools") {
      return sendMenu(
        block("TOOLS", [
          ".tools qr <text>",
          ".tools shorten <link>",
          ".tools translate <text>",
          ".tools calc 2+2",
          ".tools weather Lagos",
          ".tools screenshot <link>",
          ".tools whois <domain>",
          ".tools ip <ip>",
          ".tools password",
          ".tools uuid",
          ".tools base64",
          ".tools unbase64",
          ".tools binary",
          ".tools reverse",
          ".tools upper",
          ".tools lower",
          ".tools count",
          ".tools time",
          ".tools date",
          ".tools currency 100 USD to NGN",
          ".tools dictionary <word>",
          ".tools bible John 3:16",
          ".tools joke",
          ".tools quote",
          ".tools meme",
          ".tools news",
          ".tourl",
          ".toimg",
          ".toimage",
          ".sticker",
          ".fancy",
          ".font",
          ".anime",
          ".kaomoji",
          ".search <query>",
          ".getjid",
          ".getlid",
          ".github <username>",
          ".ss <link>",
          ".vv",
          ".ringtone <name>",
          ".reaction"
        ])
      );
    }

    // OWNER MENU
    if (sub === "owner") {
      return sendMenu(
        block("OWNER CONTROL", [
          ".owner help",
          ".private",
          ".public",
          ".modest",
          ".mode",
          ".setpp",
          ".addsudo",
          ".desudo",
          ".listsudo",
          ".sudo",
          ".ownerprivacy show",
          ".ownerprivacy setup private",
          ".broadcast <text>",
          ".globalstatus <text>",
          ".gstatus all <text>",
          ".restart",
          ".shutdown",
          ".antibug on/off",
          ".nameedit",
          ".global",
          ".gcanticall"
        ])
      );
    }

    // PROTECTION MENU
    if (sub === "protect") {
      return sendMenu(
        block("PROTECTION SYSTEM", [
          ".antilink on/off",
          ".antibug on/off",
          ".antigcbug on/off",
          ".antiforward on/off",
          ".antichannelforward on/off",
          ".antigroupstatus on/off",
          ".ags2 on / warn / kick / warnkick / deletewarn",
          ".ags2 allow @user",
          ".ags2 warns",
          ".statusmode warn/kick/delete/off",
          ".mute warn @user",
          ".mute unwarn @user",
          ".mute kick on/off",
          ".mute delete on/off",
          ".automute 10m",
          ".autounmute 10m"
        ])
      );
    }

    // STATUS MENU - NEW
    if (["status", "gcstatus", "gstatus"].includes(sub)) {
      return sendMenu(
        block("GROUP STATUS 𖥂", [
          ".gstatus <text> - this group status",
          ".gstatus all <text> - all groups status",
          ".gstatus (reply to image/video)",
          ".globalstatus <text> - all groups status",
          ".globalstatus --test <text> - test 1 group",
          ".d status - delete my last status",
          ".d - delete last status / replied msg",
          ".antigroupstatus on/off - block others status",
          ".ags2 deletewarn - delete + warn others",
          ".ags2 warnkick - warn 3x then kick",
          ".ags2 allow @user - exempt user"
        ])
      );
    }

    // FUN MENU
    if (sub === "fun") {
      return sendMenu(
        block("FUN AND ENTERTAINMENT", [
          ".fakechat Name | message",
          ".meme top | bottom",
          ".gif funny cat",
          ".logo fire FACELESS",
          ".logo1 FACELESS",
          ".anime",
          ".kaomoji",
          ".fancy <text>",
          ".font <text>",
          ".tools joke",
          ".tools quote"
        ])
      );
    }

    // MAIN MENU
    const main = [
      𖥂 BOT INFORMATION 
      "╭────〔 𖥂 〕────╮",
      "┃◈ Name: *FACELESS X MD*",
      "┃◈ Developer: *Faceless*",
      "┃◈ Platform: *WhatsApp*",
      `┃◈ Prefix: ${p}`,
      "╰━━━━━━━━━━━━━━━━━━╯",
      "",
      𖥂 MENU CATEGORIES 𖥂
      "╭──〔   💝  💝 〕───╮",
      "┃ ◈ .menu group",
      "┃ ◈ .menu download",
      "┃ ◈ .menu ai",
      "┃ ◈ .menu mute",
      "┃ ◈ .menu tools",
      "┃ ◈ .menu owner",
      "┃ ◈ .menu protect",
      "┃ ◈ .menu status - NEW 𖥂",
      "┃ ◈ .menu fun",
      "╰━━━━━━━━━━━━━━━━━━━╯"
    ];

    const sections = [
      block("GENERAL", [".menu", ".ping", ".uptime", ".info", ".creator", ".repo"]),

      block("GROUP MANAGEMENT", [
        ".add", ".delete", ".d status", ".mute", ".unmute", ".warn", ".unwarn",
        ".kick", ".ban", ".unban", ".promote", ".demote", ".promoteall yes",
        ".demoteall yes", ".admins", ".tagall", ".hidetag", ".ghosttag",
        ".activetag", ".inactivetag", ".inactivekick", ".welcome on/off",
        ".goodbye on/off", ".antilink on/off", ".antigroupstatus on/off",
        ".ags2 on / warn / kick", ".acceptrequest", ".approve", ".banlist",
        ".mutelist", ".groupinfo", ".invite", ".close", ".open", ".lock",
        ".unlock", ".leave", ".revoke", ".setname", ".setdesc", ".setgcpfp",
        ".getgcdp", ".pin", ".unpin", ".addtheme", ".removetheme"
      ]),

      block("GROUP STATUS 𖥂", [
        ".gstatus <text>", ".gstatus all <text>",
        ".globalstatus <text>", ".d status", ".ags2 deletewarn"
      ]),

      block("AUTOMATION", [
        ".autoreact", ".autopresence", ".autoread", ".autorecord",
        ".autostatusview", ".autostatuslike", ".autotyping",
        ".automute", ".autounmute", ".statusmode"
      ]),

      block("DOWNLOADS", [
        ".play", ".shazam", ".movie", ".animevideo", ".download",
        ".tiktok", ".instagram", ".facebook", ".pinterest", ".youtube", ".media", ".tourl"
      ]),

      block("AI AND MEDIA", [
        ".ai", ".image", ".imagecreation", ".videocreation",
        ".videoediting", ".imageediting", ".photoediting",
        ".sticker", ".toimage", ".toimg", ".tourl", ".fancy", ".font", ".anime", ".kaomoji"
      ]),

      block("TOOLS", [".tools", ".search", ".getjid", ".getlid", ".github", ".ss", ".vv", ".ringtone", ".reaction"]),

      block("FUN AND ENTERTAINMENT", [".fakechat Name | message", ".meme top | bottom", ".gif funny cat", ".logo fire FACELESS", ".logo1 FACELESS"]),

      block("PROTECTION", [".antibug on/off", ".antigcbug on/off", ".antiforward on/off", ".antichannelforward on/off", ".ags2 on/off"]),

      block("BOT SETTINGS", [".setpp", ".setdesc", ".setname", ".botname", ".botbio", ".botinfo", ".prefix", ".mode", ".private", ".public", ".ownerprivacy", ".chatbot", ".restart", ".shutdown"]),

      block("OWNER AND ADVANCED", [".broadcast", ".boomspam", ".gcanticall", ".global", ".hijacked", ".nameedit", ".kickinactive", ".addsudo", ".desudo", ".listsudo", ".sudo"])
    ];

    return sendMenu(main.join("\n") + sections.join("") + "\n\n◈ 𖥂 𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐓𝐄𝐂𝐇 𖥂");
  }
};
