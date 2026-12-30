"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - NEW MENU        ║
// ║              𖥂  V2  𖥂               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

module.exports = {
  name: "menn2",
  aliases: ["help2", "list2", "cmd2", "commands2", "m2"],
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
    
function menuBox({ botName='FACELESS MD', owner='𓊈₊ ⃝𝐅ᴀᴄᴇʟᴇss 𓊉', prefix='.', version='1.0.0' } = {}) {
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
    '┃ ' + prefix + 'ping2',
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
    '┃ ' + prefix + 'menu mute',
    '┃ ' + prefix + 'menu tools',
    '┃ ' + prefix + 'menu owner',
    '┃ ' + prefix + 'menu protect',
    '┃ ' + prefix + 'menu status',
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
    '╭━━━〔 📢 GROUP STATUS 〕━━━╮',
    '┃ ' + prefix + 'gcstatus <text>',
    '┃ ' + prefix + 'gcstatus all <text>',
    '┃ ' + prefix + 'globalstatus <text>',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 ⚙️ Automation 〕━━━╮',
    '┃ ' + prefix + 'autoreact on/off',
    '┃ ' + prefix + 'autopresence on/off',
    '┃ ' + prefix + 'autoread on/off',
    '┃ ' + prefix + 'autorecord on/off',
    '┃ ' + prefix + 'autostatusview on/off',
    '┃ ' + prefix + 'autostatuslike on/off',
    '┃ ' + prefix + 'autotyping on/off',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🤖 AI MENU 〕━━━╮',
    '┃ ' + prefix + 'ai <question>',
    '┃ ' + prefix + 'image <prompt>',
    '┃ ' + prefix + 'imagecreation <prompt>',
    '┃ ' + prefix + 'videocreation <prompt>',
    '┃ ' + prefix + 'sticker',
    '┃ ' + prefix + 'toimage',
    '┃ ' + prefix + 'fancy',
    '┃ ' + prefix + 'font',
    '┃ ' + prefix + 'anime',
    '┃ ' + prefix + 'kaomoji',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 ⬇️ DOWNLOAD 〕━━━╮',
    '┃ ' + prefix + 'play <song>',
    '┃ ' + prefix + 'shazam',
    '┃ ' + prefix + 'movie <name>',
    '┃ ' + prefix + 'animevideo <name>',
    '┃ ' + prefix + 'download <link>',
    '┃ ' + prefix + 'tiktok <link>',
    '┃ ' + prefix + 'instagram <link>',
    '┃ ' + prefix + 'facebook <link>',
    '┃ ' + prefix + 'youtube <link>',
    '┃ ' + prefix + 'tourl',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🛠️ TOOLS 〕━━━╮',
    '┃ ' + prefix + 'tools',
    '┃ ' + prefix + 'search <query>',
    '┃ ' + prefix + 'getjid',
    '┃ ' + prefix + 'getlid',
    '┃ ' + prefix + 'github <user>',
    '┃ ' + prefix + 'ss <link>',
    '┃ ' + prefix + 'vv',
    '┃ ' + prefix + 'ringtone <name>',
    '┃ ' + prefix + 'reaction',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🎉 FUN 〕━━━╮',
    '┃ ' + prefix + 'fakechat Name |message',
    '┃ ' + prefix + 'meme top | bottom',
    '┃ ' + prefix + 'gif funny cat',
    '┃ ' + prefix + 'logo fire bot faceless',
    '┃ ' + prefix + 'logo1 bot faceless',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🛡️ PROTECTION 〕━━━╮',
    '┃ ' + prefix + 'antibug on/off',
    '┃ ' + prefix + 'antigc on/off',
    '┃ ' + prefix + 'antiforward on/off',
    '┃ ' + prefix + 'antichannel on/off',
    '┃ ' + prefix + 'ags on/off',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 ⚙️ BOT SETTINGS 〕━━━╮',
    '┃ ' + prefix + 'setpp',
    '┃ ' + prefix + 'botbio',
    '┃ ' + prefix + 'botinfo',
    '┃ ' + prefix + 'prefix',
    '┃ ' + prefix + 'mode',
    '┃ ' + prefix + 'private',
    '┃ ' + prefix + 'public',
    '┃ ' + prefix + 'chatbot',
    '┃ ' + prefix + 'shutdown',
    '┃ ' + prefix + 'restart',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 👑 OWNER 〕━━━╮',
    '┃ ' + prefix + 'broadcast',
    '┃ ' + prefix + 'addsudo',
    '┃ ' + prefix + 'desudo',
    '┃ ' + prefix + 'listsudo',
    '┃ ' + prefix + 'restart',
    '┃ ' + prefix + 'shutdown',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🎮 GAME 〕━━━╮',
    '┃ ' + prefix + 'dare',
    '┃ ' + prefix + 'truth',
    '┃ ' + prefix + 'joke',
    '┃ ' + prefix + 'trivia',
    '┃ ' + prefix + 'quiz',
    '┃ ' + prefix + 'dice',
    '┃ ' + prefix + 'coinflip',
    '┃ ' + prefix + 'slots',
    '┃ ' + prefix + 'hangman',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '> Tap a button below 👇',
    '> Powered by Faceless with love ♡'
  ].join('\n');
}

async function sendMenu(sock, m, prefix='.') {
  const jid = m.key.remoteJid;
  const text = menuBox({ prefix });

  // REAL BUTTONS - like in picture
  const buttons = [
    { buttonId: prefix + 'menu', buttonText: { displayText: '📂 MAIN MENU' }, type: 1 },
    { buttonId: prefix + 'menu ai', buttonText: { displayText: '🤖 AI MENU' }, type: 1 },
    { buttonId: prefix + 'menu download', buttonText: { displayText: '⬇️ DOWNLOAD' }, type: 1 },
    { buttonId: prefix + 'menu group', buttonText: { displayText: '👥 GROUP' }, type: 1 },
    { buttonId: prefix + 'menu game', buttonText: { displayText: '🎮 GAME' }, type: 1 },
    { buttonId: prefix + 'menu tools', buttonText: { displayText: '🛠️ TOOLS' }, type: 1 },
  ];

  try {
    return await sock.sendMessage(jid, {
      text: text,
      footer: '✦ FACELESS MD ✦',
      buttons: buttons,
      headerType: 1,
      viewOnce: true
    }, { quoted: m });
  } catch (e) {
    // If buttons fail on your Baileys version, fallback to text only
    console.log('[MENU BUTTON FALLBACK]', e.message);
    return sock.sendMessage(jid, { text }, { quoted: m });
  }
}

// Example switch case:
// case 'menu': case 'help': await sendMenu(sock, m, prefix); break;

module.exports = { menuBox, sendMenu };
