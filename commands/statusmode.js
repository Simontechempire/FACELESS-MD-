const fs = require("fs");
const path = require("path");

function toSC(s) {
  const mp = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}
function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

// FIX 1: Save to file, survives restart
const DIR = "./database";
const FILE = path.join(DIR, "statusmode.json");
function loadModes() {
  try {
    if (!fs.existsSync(FILE)) return {};
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch { return {}; }
}
function saveModes(data) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
  } catch {}
}
if (!globalThis._statusMode) globalThis._statusMode = loadModes();

function ensureListener(sock) {
  if (sock._statusModeListener) return;
  sock._statusModeListener = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages || []) {
      try {
        const content = msg.message?.groupStatusMentionMessage || msg.message?.statusMentionMessage;
        if (!content) continue;

        const groupJid = content.groupJid || msg.key.remoteJid;
        if (!groupJid?.endsWith('@g.us')) continue;

        const mode = globalThis._statusMode[groupJid];
        if (!mode || mode === 'off') continue;

        const offender = msg.key.participant || msg.key.remoteJid;
        if (!offender) continue;

        // FIX 2: Bot check with digits - LID safe
        const botDigits = digits(sock.user?.id);
        if (digits(offender) === botDigits) continue;

        // FIX 3: Exempt admins + owners
        let isAdmin = false;
        let isBotAdmin = false;
        try {
          const metadata = await sock.groupMetadata(groupJid);
          const offenderP = metadata.participants.find(p => digits(p.id) === digits(offender));
          if (offenderP && (offenderP.admin === "admin" || offenderP.admin === "superadmin")) isAdmin = true;

          const botP = metadata.participants.find(p => digits(p.id) === botDigits);
          if (botP && (botP.admin === "admin" || botP.admin === "superadmin")) isBotAdmin = true;
        } catch {}
        if (isAdmin) continue;
        if (!isBotAdmin) continue; // FIX 4: Don't try if bot not admin

        // DELETE - all modes delete
        try {
          await sock.sendMessage(groupJid, {
            delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: offender }
          });
        } catch {}

        if (mode === 'warn') {
          await sock.sendMessage(groupJid, {
            text: `⚠️ @${digits(offender)} ${toSC('do not mention this group in your status')}`,
            mentions: [offender]
          });
        }

        if (mode === 'kick') {
          try {
            await sock.groupParticipantsUpdate(groupJid, [offender], 'remove');
          } catch {}
        }
      } catch {}
    }
  });
}

module.exports = {
  name: 'statusmode',
  aliases: ['mentionmode', 'setstatusmode'],
  desc: 'Set group mention in status mode',
  category: 'Group',
  ownerOnly: false,

  execute: async ({ sock, m, args, from, sender, isOwner, config, reply }) => {
    if (!from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

    // FIX: Allow group admins too, not just bot owner
    let isAdmin = false;
    try {
      const metadata = await sock.groupMetadata(from);
      const senderP = metadata.participants.find(p => digits(p.id) === digits(sender));
      if (senderP && (senderP.admin === "admin" || senderP.admin === "superadmin")) isAdmin = true;
    } catch {}
    const isMainOwner = (config?.mainOwner || []).map(digits).includes(digits(sender));
    if (!isAdmin && !isOwner && !isMainOwner) {
      return await reply(`⛔ ${toSC('only admins can use this')}`);
    }

    ensureListener(sock);

    const mode = (args[0] || '').toLowerCase();
    const current = globalThis._statusMode[from] || 'off';

    if (!mode) {
      return await reply(
        `⚙️ ${toSC('status mention mode')}: ${current}\n\n` +
        `.statusmode warn - ${toSC('warn + delete')}\n` +
        `.statusmode kick - ${toSC('kick + delete')}\n` +
        `.statusmode delete - ${toSC('delete only')}\n` +
        `.statusmode off`
      );
    }

    if (!['warn', 'kick', 'delete', 'off'].includes(mode)) {
      return await reply(`❌ ${toSC('invalid mode')}: warn / kick / delete / off`);
    }

    if (mode === 'off') {
      delete globalThis._statusMode[from];
      saveModes(globalThis._statusMode);
      return await reply(`✅ ${toSC('status mode off')}`);
    }

    globalThis._statusMode[from] = mode;
    saveModes(globalThis._statusMode);
    return await reply(`✅ ${toSC('status mode set to')}: ${mode}`);
  }
};
