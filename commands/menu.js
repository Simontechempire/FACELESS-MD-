"use strict";
// Commands/menn2.js - FACELESS MD - NEW MENU V2 - FIXED
// .menn2 / .help2 / .m2 - Responds now
// FIX: Single module.exports, execute actually calls sendMenu

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

function menuBox({ botName = 'FACELESS MD', owner = '𓊈₊ ⃝𝐅ᴀᴄᴇʟᴇss 𓊉', prefix = '.', version = '1.0.0' } = {}) {
  const line = '╭━━━〔 ✦ ' + botName + ' ✦ 〕━━━╮';
  return [
    line,
    '┃ 👑 Owner : ' + owner,
    '┃ 🧑‍💻 Number : +2349101318408',
    '┃ ⚡ Prefix: ' + prefix,
    '┃ 🔖 Version: ' + version,
    '┃ 🟢 Status : Online',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 📂 MAIN MENU 〕━━━╮',
    '┃ ' + prefix + 'menu',
    '┃ ' + prefix + 'ping',
    '┃ ' + prefix + 'uptime',
    '┃ ' + prefix + 'alive',
    '┃ ' + prefix + 'creator',
    '┃ ' + prefix + 'speed',
    '┃ ' + prefix + 'repo',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 📂 CATEGORIES 〕━━━╮',
    '┃ ' + prefix + 'menu group',
    '┃ ' + prefix + 'menu download',
    '┃ ' + prefix + 'menu ai',
    '┃ ' + prefix + 'menu tools',
    '┃ ' + prefix + 'menu owner',
    '┃ ' + prefix + 'menu protect',
    '┃ ' + prefix + 'menu fun',
    '┃ ' + prefix + 'menu game',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 👥 GROUP MANAGEMENT 〕━━━╮',
    '┃ ' + prefix + 'add',
    '┃ ' + prefix + 'kick',
    '┃ ' + prefix + 'promote',
    '┃ ' + prefix + 'demote',
    '┃ ' + prefix + 'tagall',
    '┃ ' + prefix + 'hidetag',
    '┃ ' + prefix + 'antilink on/off',
    '┃ ' + prefix + 'welcome on/off',
    '┃ ' + prefix + 'groupinfo',
    '┃ ' + prefix + 'invite',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🤖 AI MENU 〕━━━╮',
    '┃ ' + prefix + 'ai <question>',
    '┃ ' + prefix + 'image <prompt>',
    '┃ ' + prefix + 'sticker',
    '┃ ' + prefix + 'toimage',
    '┃ ' + prefix + 'fancy',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 ⬇️ DOWNLOAD 〕━━━╮',
    '┃ ' + prefix + 'play <song>',
    '┃ ' + prefix + 'tiktok <link>',
    '┃ ' + prefix + 'instagram <link>',
    '┃ ' + prefix + 'facebook <link>',
    '┃ ' + prefix + 'youtube <link>',
    '┃ ' + prefix + 'tourl',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🛠️ TOOLS 〕━━━╮',
    '┃ ' + prefix + 'search <query>',
    '┃ ' + prefix + 'getjid',
    '┃ ' + prefix + 'vv',
    '┃ ' + prefix + 'ss <link>',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━〔 🛡️ PROTECTION 〕━━╮',
    '┃ ' + prefix + 'antibug on/off',
    '┃ ' + prefix + 'antigc on/off',
    '┃ ' + prefix + 'antiforward on/off',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 👑 OWNER 〕━━━╮',
    '┃ ' + prefix + 'broadcast',
    '┃ ' + prefix + 'addsudo',
    '┃ ' + prefix + 'restart',
    '┃ ' + prefix + 'shutdown',
    '╰━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔🎮 GAME 〕━━━╮',
    '┃ ' + prefix + 'dare',
    '┃ ' + prefix + 'truth',
    '┃ ' + prefix + 'joke',
    '┃ ' + prefix + 'trivia',
    '┃ ' + prefix + 'dice',
    '┃ ' + prefix + 'coinflip',
    '╰━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '> Powered by Faceless with love ♡'
  ].join('\n');
}

async function sendMenu(sock, m, prefix = '.') {
  const jid = m.key.remoteJid;
  const text = menuBox({ prefix });
  // Buttons are removed in new WhatsApp / Baileys - send image + text, always works
  try {
    return await sock.sendMessage(jid, { image: { url: BOT_PFP }, caption: text }, { quoted: m });
  } catch (e) {
    console.log('[MENU IMAGE FAIL]', e.message);
    return sock.sendMessage(jid, { text }, { quoted: m });
  }
}

// ===== ONLY ONE module.exports - DO NOT ADD SECOND ONE =====
module.exports = {
  name: "menn2",
  aliases: ["help2", "list2", "cmd2", "commands2", "m2"],
  desc: "Show FACELESS command menu",
  category: "Main",
  ownerOnly: false,
  menuBox,
  sendMenu,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // FIX: Actually call sendMenu - before it never ran
    try {
      await sendMenu(sock, m, ".");
    } catch (e) {
      console.log("[MENN2 ERROR]", e.message);
      await reply(menuBox({ prefix: "." }));
    }
  },
};
