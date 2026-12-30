"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - MEMBERTAG       ║
// ║     CUSTOM MEMBER TAG - NOT ADMIN   ║
// ║          NOT OWNER                  ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = BOT_PFP;

// Mega style helpers - Member only

const card = (t, lines) => [`╭─〔 ${t} 〕─⬢`, ...lines.map(l => `┊ ${l}`), '╰────────────────────⬢'].join('\n');

async function botGroupRole(sock, chatId) {
  try {
    const meta = await sock.groupMetadata(chatId);
    const digits = (v) => String(v || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
    const me = [sock.user?.id, sock.user?.lid].map(digits).filter(Boolean);
    const part = (meta.participants || []).find(p =>
      [p.id, p.lid, p.phoneNumber].some(v => me.includes(digits(v))));
    return { found: !!part, isAdmin: !!part?.admin, role: part?.admin || null, subject: meta.subject || '' };
  } catch (e) {
    return { found: false, isAdmin: false, role: null };
  }
}

module.exports = {
  name: "membertag",
  aliases: ["membertag"],
  desc: "Set custom Member tag",
  category: "Group",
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

    const chatId = from;
    const arg = args.join(" ").trim();

    if (!chatId.endsWith("@g.us")) {
      return reply(card('MEMBER TAG', ['Group command only.', 'Run it INSIDE the group.', '.membertag Boss']));
    }

    const state = store.load(sock, 'membertags', {});
    const cur = state[chatId] || { label: '' };
    const role = await botGroupRole(sock, chatId);

    if (!arg) {
      return reply(card('MEMBER TAG', [
        `Current: ${cur.label || '(none)'}`,
        '.membertag <text> - set your tag',
        'Example: .membertag Boss',
        '.membertag off - remove tag',
      ]));
    }

    let label = cur.label || '';
    if (/^off$/i.test(arg)) { label = ''; }
    else label = arg.slice(0, 30);

    state[chatId] = { label, at: Date.now(), appliedAt: Date.now() };
    store.saveNow(sock, 'membertags');

    const lines = [
      label ? `Tag: ${label}` : 'Tag cleared',
      `Type: Member Tag`,
      `Bot in group: ${role.found ? (role.isAdmin ? 'ADMIN' : 'member') : 'not found'}`,
      'Real Tag is WhatsApp feature.',
      'Group > Your Name > Member Tag',
      'Saved for this group.',
      '.membertag <text> | .membertag off'
    ];
    return reply(card('TAG SET', lines));
  }
};
