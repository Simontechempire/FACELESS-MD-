"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - NEW MENU        ║
// ║              𖥂  V2  𖥂               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

module.exports = {
  name: "menu2",
  aliases: ["help3", "list3", "cmd3", "commands3", "m3"],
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
    '> Tap a button below 👇',
    '> Powered by Faceless with love ♡'
  ].join('\n');
}

// ONLY ONE CATEGORY BOX - this is what button shows
function menuCategoryBox(category, prefix='.') {
  const cat = String(category || '').toLowerCase();
  const top = '╭━━━〔 ✦ FACELESS MD ✦ 〕━━━╮\n┃ 🟢 Status : Online\n╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n';

  const boxes = {
    main: [
      '╭━━━〔 📂 MAIN MENU 〕━━━╮',
      '┃ ' + prefix + 'menu',
      '┃ ' + prefix + 'ping',
      '┃ ' + prefix + 'uptime',
      '┃ ' + prefix + 'ping2',
      '┃ ' + prefix + 'alive',
      '┃ ' + prefix + 'creator',
      '┃ ' + prefix + 'speed',
      '┃ ' + prefix + 'repo',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    ai: [
      '╭━━━〔 🤖 AI MENU 〕━━━╮',
      '┃ ' + prefix + 'ai <question>',
      '┃ ' + prefix + 'image <prompt>',
      '┃ ' + prefix + 'imagecreation <prompt>',
      '┃ ' + prefix + 'videocreation <prompt>',
      '┃ ' + prefix + 'image editing',
      '┃ ' + prefix + 'photoediting',
      '┃ ' + prefix + 'sticker',
      '┃ ' + prefix + 'toimage',
      '┃ ' + prefix + 'tourl',
      '┃ ' + prefix + 'fancy',
      '┃ ' + prefix + 'font',
      '┃ ' + prefix + 'anime',
      '┃ ' + prefix + 'kaomoji',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    download: [
      '╭━━━〔 ⬇️ DOWNLOAD 〕━━━╮',
      '┃ ' + prefix + 'play <song>',
      '┃ ' + prefix + 'shazam',
      '┃ ' + prefix + 'movie <name>',
      '┃ ' + prefix + 'animevideo <name>',
      '┃ ' + prefix + 'download <link>',
      '┃ ' + prefix + 'tiktok <link>',
      '┃ ' + prefix + 'instagram <link>',
      '┃ ' + prefix + 'facebook <link>',
      '┃ ' + prefix + 'pinterest <search>',
      '┃ ' + prefix + 'youtube <link>',
      '┃ ' + prefix + 'media',
      '┃ ' + prefix + 'tourl',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    group: [
      '╭━━━〔 👥 GROUP MANAGEMENT 〕━━━╮',
      '┃ ' + prefix + 'add',
      '┃ ' + prefix + 'd',
      '┃ ' + prefix + 'd status',
      '┃ ' + prefix + 'mute',
      '┃ ' + prefix + 'unmute',
      '┃ ' + prefix + 'warn',
      '┃ ' + prefix + 'unwarn',
      '┃ ' + prefix + 'kick',
      '┃ ' + prefix + 'ban',
      '┃ ' + prefix + 'unban',
      '┃ ' + prefix + 'promote',
      '┃ ' + prefix + 'demote',
      '┃ ' + prefix + 'promoteall yes',
      '┃ ' + prefix + 'demoteall yes',
      '┃ ' + prefix + 'admins',
      '┃ ' + prefix + 'tagall',
      '┃ ' + prefix + 'hidetag',
      '┃ ' + prefix + 'ghosttag',
      '┃ ' + prefix + 'activetag',
      '┃ ' + prefix + 'inactivetag',
      '┃ ' + prefix + 'inactivekick',
      '┃ ' + prefix + 'welcome on/off',
      '┃ ' + prefix + 'goodbye on/off',
      '┃ ' + prefix + 'antilink on/off',
      '┃ ' + prefix + 'antigroupstatus on/off',
      '┃ ' + prefix + 'ags2 on/warn/kick',
      '┃ ' + prefix + 'acceptrequest',
      '┃ ' + prefix + 'approve',
      '┃ ' + prefix + 'banlist',
      '┃ ' + prefix + 'mutelist',
      '┃ ' + prefix + 'groupinfo',
      '┃ ' + prefix + 'invite',
      '┃ ' + prefix + 'close',
      '┃ ' + prefix + 'open',
      '┃ ' + prefix + 'lock',
      '┃ ' + prefix + 'unlock',
      '┃ ' + prefix + 'leave',
      '┃ ' + prefix + 'revoke',
      '┃ ' + prefix + 'setname',
      '┃ ' + prefix + 'setdesc',
      '┃ ' + prefix + 'setgcpfp',
      '┃ ' + prefix + 'getgcdp',
      '┃ ' + prefix + 'pin',
      '┃ ' + prefix + 'unpin',
      '┃ ' + prefix + 'addtheme',
      '┃ ' + prefix + 'removetheme',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    tools: [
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
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    owner: [
      '╭━━━〔 👑 OWNER 〕━━━╮',
      '┃ ' + prefix + 'broadcast',
      '┃ ' + prefix + 'spam',
      '┃ ' + prefix + 'gcanticall',
      '┃ ' + prefix + 'global',
      '┃ ' + prefix + 'addsudo',
      '┃ ' + prefix + 'desudo',
      '┃ ' + prefix + 'kickinactive',
      '┃ ' + prefix + 'listsudo',
      '┃ ' + prefix + 'sudo',
      '┃ ' + prefix + 'nameedit',
      '┃ ' + prefix + 'restart',
      '┃ ' + prefix + 'shutdown',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    protect: [
      '╭━━━〔 🛡️ PROTECTION 〕━━━╮',
      '┃ ' + prefix + 'antibug on/off',
      '┃ ' + prefix + 'antigc on/off',
      '┃ ' + prefix + 'antiforward on/off',
      '┃ ' + prefix + 'antichannel on/off',
      '┃ ' + prefix + 'ags on/off',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    status: [
      '╭━━━〔 📢 GROUP STATUS 〕━━━╮',
      '┃ ' + prefix + 'gcstatus <text>',
      '┃ ' + prefix + 'gcstatus all <text>',
      '┃ ' + prefix + 'globalstatus <text>',
      '┃ ' + prefix + 'ags2 delete/warn/kick',
      '┃ ' + prefix + 'statusmode kick/warn/delete',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    fun: [
      '╭━━━〔 🎉 FUN 〕━━━╮',
      '┃ ' + prefix + 'fakechat Name |message',
      '┃ ' + prefix + 'meme top | bottom',
      '┃ ' + prefix + 'gif funny cat',
      '┃ ' + prefix + 'logo fire bot faceless',
      '┃ ' + prefix + 'logo1 bot faceless',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    game: [
      '╭━━━〔 🎮 GAME 〕━━━╮',
      '┃ ' + prefix + 'dare',
      '┃ ' + prefix + 'truth',
      '┃ ' + prefix + 'joke',
      '┃ ' + prefix + 'insult',
      '┃ ' + prefix + 'trivia',
      '┃ ' + prefix + 'quiz',
      '┃ ' + prefix + 'dice',
      '┃ ' + prefix + 'coinflip',
      '┃ ' + prefix + 'rps',
      '┃ ' + prefix + 'guess',
      '┃ ' + prefix + 'slots',
      '┃ ' + prefix + 'hangman',
      '┃ ' + prefix + 'tic-tac-toe',
      '┃ ' + prefix + 'chess',
      '┃ ' + prefix + 'leaderboard',
      '┃ ' + prefix + 'fact',
      '┃ ' + prefix + 'roast',
      '┃ ' + prefix + 'compliment',
      '┃ ' + prefix + 'hug',
      '┃ ' + prefix + 'slap',
      '┃ ' + prefix + 'kiss',
      '┃ ' + prefix + 'marry',
      '┃ ' + prefix + 'toast',
      '┃ ' + prefix + 'date',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ],
    mute: [
      '╭━━━〔 🔇 MUTE 〕━━━╮',
      '┃ ' + prefix + 'mute @user',
      '┃ ' + prefix + 'unmute @user',
      '┃ ' + prefix + 'mutelist',
      '┃ ' + prefix + 'warn @user',
      '┃ ' + prefix + 'unwarn @user',
      '┃ ' + prefix + 'automute',
      '┃ ' + prefix + 'autounmute',
      '╰━━━━━━━━━━━━━━━━━━━━━━╯'
    ]
  };

  if (!boxes[cat]) return null;
  return top + boxes[cat].join('\n') + '\n\n> Tap BACK to go to main menu 👇\n> Powered by Faceless ♡';
}

// Full menu - with buttons
function fullMenuText(prefix='.') {
  return menuBox({ prefix }) + '\n\n' + [
    '╭━━━〔 📂 MAIN MENU 〕━━━╮',
    '┃ ' + prefix + 'menu',
    '┃ ' + prefix + 'ping',
    '┃ ' + prefix + 'alive',
    '┃ ' + prefix + 'owner',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 🤖 AI MENU 〕━━━╮',
    '┃ ' + prefix + 'ai <question>',
    '┃ ' + prefix + 'image <prompt>',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 ⬇️ DOWNLOAD 〕━━━╮',
    '┃ ' + prefix + 'play <song>',
    '┃ ' + prefix + 'video <name/link>',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯',
    '',
    '╭━━━〔 👥 GROUP 〕━━━╮',
    '┃ ' + prefix + 'tagall',
    '┃ ' + prefix + 'antilink on/off',
    '┃ ' + prefix + 'welcome on/off',
    '╰━━━━━━━━━━━━━━━━━━━━━━╯'
  ].join('\n');
}

async function sendMenu(sock, m, prefix='.', category='') {
  const jid = m.key.remoteJid;

  // If category is given -> show ONLY that category
  if (category) {
    const only = menuCategoryBox(category, prefix);
    if (only) {
      const backButtons = [
        { buttonId: prefix + 'menu', buttonText: { displayText: '🔙 BACK TO MENU' }, type: 1 },
        { buttonId: prefix + 'menu ' + category, buttonText: { displayText: '🔄 REFRESH' }, type: 1 },
      ];
      try {
        return await sock.sendMessage(jid, {
          text: only,
          footer: '✦ FACELESS MD ✦',
          buttons: backButtons,
          headerType: 1,
          viewOnce: true
        }, { quoted: m });
      } catch {
        return sock.sendMessage(jid, { text: only }, { quoted: m });
      }
    }
  }

  // No category -> full menu with buttons
  const text = fullMenuText(prefix);
  const buttons = [
    { buttonId: prefix + 'menu main', buttonText: { displayText: '📂 MAIN MENU' }, type: 1 },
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
    return sock.sendMessage(jid, { text }, { quoted: m });
  }
}

// Example switch case - IMPORTANT, use this:
// case 'menu': case 'help': await sendMenu(sock, m, prefix, args[0]); break;

module.exports = { menuBox, menuCategoryBox, sendMenu };
