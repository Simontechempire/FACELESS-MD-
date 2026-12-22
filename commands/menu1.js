"use strict";

// Commands/menu.js - FACELESS X MD - VIDEO MENU

const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

module.exports = {
  name: "menu",
  aliases: ["help", "list", "cmd", "commands"],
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
      reply = async (t) =>
        sock.sendMessage(from, { text: t }, { quoted: m });
    }

    const sub = String(args[0] || "").toLowerCase();
    const p = ".";

    // VIDEO MENU SENDER
    async function sendMenu(text) {
      try {
        await sock.sendMessage(
          from,
          {
            video: { url: MENU_VIDEO },
            caption: text,
            mimetype: "video/mp4",
            fileName: "faceless-menu.mp4"
          },
          { quoted: m }
        );
      } catch (err) {
        console.error("[FACELESS MENU VIDEO]", err.message);
        await reply(text);
      }
    }

    // GROUP MENU
    if (sub === "group") {
      return sendMenu(
        `FACELESS X MD\n` +
        `GROUP MANAGEMENT\n\n` +
        `.leave [confirm]\n` +
        `.lock\n` +
        `.unlock\n` +
        `.open\n` +
        `.close\n` +
        `.promote @user\n` +
        `.demote @user\n` +
        `.kick @user\n` +
        `.add 234...\n` +
        `.tagall [text]\n` +
        `.revoke [confirm]\n` +
        `.setname <name>\n` +
        `.setdesc <text>\n` +
        `.setgcpfp\n` +
        `.addtheme\n` +
        `.removetheme\n` +
        `.automute 10m\n` +
        `.autounmute 10m\n` +
        `.mute @user\n` +
        `.unmute @user\n` +
        `.statusmode warn/kick/delete/off\n` +
        `.welcome on/off/test\n` +
        `.goodbye on/off/test`
      );
    }

    // DOWNLOAD MENU
    if (["download", "media", "dl"].includes(sub)) {
      return sendMenu(
        `FACELESS X MD\n` +
        `DOWNLOAD MENU\n\n` +
        `MUSIC\n` +
        `.play <song>\n` +
        `.shazam\n` +
        `.download song <name>\n` +
        `.download ytaudio <link>\n\n` +
        `VIDEO\n` +
        `.movie <name>\n` +
        `.animevideo <name>\n` +
        `.download youtube <link>\n` +
        `.download tiktok <link>\n` +
        `.download instagram <link>\n` +
        `.download facebook <link>\n` +
        `.download twitter <link>\n\n` +
        `PINTEREST\n` +
        `.pinterest <search>\n` +
        `.pinterest <pin link>\n\n` +
        `IMAGES AND FILES\n` +
        `.download image <name>\n` +
        `.download wallpaper <name>\n` +
        `.download meme <name>\n` +
        `.download gif <name>\n` +
        `.download sticker <image url>\n` +
        `.download thumbnail <youtube link>\n` +
        `.download qr <text>\n` +
        `.download file <url>\n` +
        `.tourl`
      );
    }

    // AI MENU
    if (sub === "ai") {
      return sendMenu(
        `FACELESS X MD\n` +
        `ARTIFICIAL INTELLIGENCE\n\n` +
        `.ai <question>\n` +
        `.ai code <task>\n` +
        `.ai story <topic>\n` +
        `.ai translate <text>\n` +
        `.ai summarize <text>\n` +
        `.ai roast @user\n` +
        `.ai clear\n` +
        `.imagecreation <prompt>\n` +
        `.image <prompt>\n` +
        `.videocreation <prompt>\n` +
        `.video <prompt>`
      );
    }

    // MUTE MENU
    if (sub === "mute") {
      return sendMenu(
        `FACELESS X MD\n` +
        `MUTE MANAGEMENT\n\n` +
        `.mute @user [10m]\n` +
        `.unmute @user\n` +
        `.mutelist\n` +
        `.mute warn @user\n` +
        `.mute unwarn @user\n` +
        `.mute warnlist\n` +
        `.mute kick on/off\n` +
        `.mute delete on/off\n` +
        `.automute 10m\n` +
        `.autounmute 10m`
      );
    }

    // TOOLS MENU
    if (sub === "tools") {
      return sendMenu(
        `FACELESS X MD\n` +
        `TOOLS MENU\n\n` +
        `.tools qr <text>\n` +
        `.tools shorten <link>\n` +
        `.tools translate <text>\n` +
        `.tools calc 2+2\n` +
        `.tools weather Lagos\n` +
        `.tools screenshot <link>\n` +
        `.tools whois <domain>\n` +
        `.tools ip <ip>\n` +
        `.tools password\n` +
        `.tools uuid\n` +
        `.tools base64\n` +
        `.tools unbase64\n` +
        `.tools binary\n` +
        `.tools reverse\n` +
        `.tools upper\n` +
        `.tools lower\n` +
        `.tools count\n` +
        `.tools time\n` +
        `.tools date\n` +
        `.tools currency 100 USD to NGN\n` +
        `.tools dictionary <word>\n` +
        `.tools bible John 3:16\n` +
        `.tools joke\n` +
        `.tools quote\n` +
        `.tools meme\n` +
        `.tools news\n` +
        `.tourl\n` +
        `.toimg\n` +
        `.sticker\n` +
        `.tools list`
      );
    }

    // OWNER MENU
    if (sub === "owner") {
      return sendMenu(
        `FACELESS X MD\n` +
        `OWNER MENU\n\n` +
        `.owner help\n` +
        `.private\n` +
        `.public\n` +
        `.modest\n` +
        `.mode\n` +
        `.setpp\n` +
        `.addsudo\n` +
        `.desudo\n` +
        `.listsudo\n` +
        `.sudo\n` +
        `.ownerprivacy show\n` +
        `.ownerprivacy setup private`
      );
    }

    // MAIN MENU
    return sendMenu(
      `FACELESS X MD\n` +
      `WhatsApp Bot Command Center\n\n` +
      `BOT INFORMATION\n` +
      `Name: FACELESS X MD\n` +
      `Developer: FACELESS TECH\n` +
      `Platform: WhatsApp\n` +
      `Prefix: ${p}\n\n` +

      `MENU CATEGORIES\n` +
      `.menu group\n` +
      `.menu download\n` +
      `.menu ai\n` +
      `.menu mute\n` +
      `.menu tools\n` +
      `.menu owner\n\n` +

      `GENERAL\n` +
      `.menu\n` +
      `.ping\n` +
      `.uptime\n` +
      `.info\n` +
      `.creator\n` +
      `.repo\n\n` +

      `GROUP MANAGEMENT\n` +
      `.add\n` +
      `.delete\n` +
      `.mute\n` +
      `.unmute\n` +
      `.warn\n` +
      `.unwarn\n` +
      `.kick\n` +
      `.ban\n` +
      `.unban\n` +
      `.promote\n` +
      `.demote\n` +
      `.admins\n` +
      `.tagall\n` +
      `.hidetag\n` +
      `.ghosttag\n` +
      `.activetag\n` +
      `.inactivetag\n` +
      `.inactivekick\n` +
      `.welcome\n` +
      `.goodbye\n` +
      `.antilink\n` +
      `.antigroupstatus\n` +
      `.acceptrequest\n` +
      `.approve\n` +
      `.banlist\n` +
      `.mutelist\n` +
      `.groupinfo\n` +
      `.invite\n` +
      `.close\n` +
      `.open\n` +
      `.lock\n` +
      `.unlock\n` +
      `.leave\n` +
      `.revoke\n\n` +

      `AUTOMATION\n` +
      `.autoreact\n` +
      `.autopresence\n` +
      `.autoread\n` +
      `.autorecord\n` +
      `.autostatusview\n` +
      `.autostatuslike\n` +
      `.autotyping\n` +
      `.automute\n` +
      `.autounmute\n` +
      `.statusmode\n\n` +

      `DOWNLOADS\n` +
      `.play\n` +
      `.shazam\n` +
      `.movie\n` +
      `.animevideo\n` +
      `.download\n` +
      `.tiktok\n` +
      `.instagram\n` +
      `.facebook\n` +
      `.pinterest\n` +
      `.youtube\n` +
      `.media\n\n` +

      `AI AND MEDIA\n` +
      `.ai\n` +
      `.image\n` +
      `.imagecreation\n` +
      `.videocreation\n` +
      `.videoediting\n` +
      `.imageediting\n` +
      `.photoediting\n` +
      `.sticker\n` +
      `.toimage\n` +
      `.tourl\n` +
      `.fancy\n` +
      `.font\n` +
      `.anime\n` +
      `.kaomoji\n\n` +

      `TOOLS\n` +
      `.tools\n` +
      `.search\n` +
      `.getjid\n` +
      `.getlid\n` +
      `.github\n` +
      `.ss\n` +
      `.vv\n` +
      `.ringtone\n` +
      `.reaction\n\n` +

      `BOT SETTINGS\n` +
      `.setpp\n` +
      `.setdesc\n` +
      `.setname\n` +
      `.botname\n` +
      `.botbio\n` +
      `.botinfo\n` +
      `.prefix\n` +
      `.mode\n` +
      `.private\n` +
      `.public\n` +
      `.ownerprivacy\n` +
      `.chatbot\n` +
      `.restart\n` +
      `.shutdown\n\n` +

      `OWNER AND ADVANCED\n` +
      `.broadcast\n` +
      `.boomspam\n` +
      `.gcanticall\n` +
      `.global\n` +
      `.hijacked\n` +
      `.addtheme\n` +
      `.removetheme\n` +
      `.nameedit\n` +
      `.kickinactive\n\n` +

      `FACELESS X MD\n` +
      `Powered by FACELESS TECH`
    );
  }
};
