const fs = require('fs');
const path = require('path');

const DIR = './database';

function digits(value) {
  return String(value || '').split(':')[0].replace(/\D/g, '');
}

function getFile(botId) {
  return path.join(DIR, `antigroupstatus_${botId}.json`);
}

function load(botId) {
  try {
    const file = getFile(botId);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function save(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

// ✅ ADDED - sender / admin helpers, same pattern as antilink
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
function isPairedOwner(sock, senderIds) {
  if (!sock?.user) return false;
  return senderIds.has(digits(sock.user.id)) || (digits(sock.user.lid) && senderIds.has(digits(sock.user.lid)));
}
function isMainOwner(senderIds, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of senderIds) if (list.includes(id)) return true;
  return false;
}
async function getGroupInfo(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set(); let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        for (const pid of pIds) if (botIds.has(pid)) botAdmin = true;
      }
    }
    return { metadata, admins, botAdmin };
  } catch { return { metadata: null, admins: new Set(), botAdmin: false }; }
}
// ✅ ADDED - SAME botId rule as antilink: sessionBotId / config.botId first
function getBotId(sock, fallback) {
  return digits(fallback || sock?.sessionBotId || sock?.__antigroupstatusBotId || sock?.user?.id || sock?.user?.lid);
}
// ✅ ADDED - REAL Group Status detection from search
function isGroupStatus(m) {
  const msg = m.message || {};
  if (!msg) return false;
  if (msg.groupStatusMessageV2) return true;
  if (msg.groupStatusMessage) return true;
  if (msg.groupStatusMentionMessage) return true;
  if (msg.statusMentionMessage) return true;
  const ctx = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || {};
  if (ctx.quotedMessage?.groupStatusMessageV2) return true;
  if (ctx.quotedMessage?.groupStatusMentionMessage) return true;
  if (ctx.quotedMessage?.statusMentionMessage) return true;
  if (msg.viewOnceMessage?.message?.groupStatusMessageV2) return true;
  if (msg.viewOnceMessageV2?.message?.groupStatusMessageV2) return true;
  return false;
}

// ✅ ADDED - ENGINE: this is what actually deletes. Toggle alone does nothing.
function attachEngine(sock, config) {
  if (config) {
    sock.__antigroupstatusConfig = config;
    const b = digits(config.botId || config.sessionNumber);
    if (b) sock.__antigroupstatusBotId = b;
  }
  if (!sock || sock.__antigroupstatusAttached) return;
  sock.__antigroupstatusAttached = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          if (!isGroupStatus(m)) continue;
          const sender = m.key.participant || m.key.remoteJid;
          const senderIds = getSenderIds(m, sender);
          const me = digits(sender);
          const botId = getBotId(sock);
          if (!botId) continue;
          const db = load(botId);
          const setting = db[from];
          if (!setting || !setting.enabled) continue;
          if (setting.mode && setting.mode !== 'delete') continue;

          const cfg = sock.__antigroupstatusConfig || config || { mainOwner: [] };
          const { metadata, admins, botAdmin } = await getGroupInfo(sock, from);
          let isAdmin = false;
          for (const id of senderIds) if (admins.has(id)) isAdmin = true;
          if (isAdmin) continue;
          if (isPairedOwner(sock, senderIds) || isMainOwner(senderIds, cfg)) continue;
          if (!botAdmin) continue;

          const offenderP = metadata?.participants?.find(p => { const pIds = getAllParticipantIds(p); for (const id of senderIds) if (pIds.has(id)) return true; return false; });
          const offenderJid = offenderP?.id || m.key.participant || (me + "@s.whatsapp.net");
          try { await sock.sendMessage(from, { delete: m.key }); } catch (e) { console.log("[ANTIGROUPSTATUS] Delete failed:", e.message); continue; }
          await sock.sendMessage(from, { text: `🚫 @${me} Group status is not allowed for non-admins. Status deleted.`, mentions: [offenderJid] }).catch(()=>{});
        } catch (e) { console.log("[ANTIGROUPSTATUS ERROR]", e.message); }
      }
    } catch {}
  });
  console.log(`✅ ANTIGROUPSTATUS ENGINE ATTACHED for ${getBotId(sock)}`);
}

// ✅ FIXED: module.exports (CJS), not export default (ESM)
module.exports = {
  name: 'antigroupstatus',
  aliases: ['ags', 'groupstatusguard'],
  desc: 'Anti group status - delete status from non-admin',
  category: 'Group',
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; const cfg = a?.config || b?.config; if (sock) attachEngine(sock, cfg); } catch {} },

  // ✅ FIXED: accepts your sessionManager signature { sock, m, args, number, config, reply }
  // Also still accepts old (sock, m, args) if you call it directly
  execute: async (a, b, c) => {
    try {
      let sock, m, args, from, sender, config, reply, number;
      if (a && a.sock) {
        ({ sock, m, args = [], from, sender, config, reply, number } = a);
      } else {
        sock = a; m = b; args = c || [];
        from = m?.chat || m?.key?.remoteJid;
        config = {};
      }
      if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
      if (!config) config = {};
      attachEngine(sock, config);

      const chat = from || m?.chat || m?.key?.remoteJid;
      const isGroup = chat?.endsWith("@g.us") || m?.isGroup;
      if (!isGroup) {
        return reply('❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ᴡᴏʀᴋs ɪɴsɪᴅᴇ ɢʀᴏᴜᴘs ᴏɴʟʏ.');
      }

      // ✅ FIXED: use real admin check from groupMetadata, not m.isSenderAdmin (doesn't exist in your sessionManager)
      const info = await getGroupInfo(sock, chat);
      const senderIds = getSenderIds(m, sender);
      let isSenderAdmin = false;
      for (const id of senderIds) if (info.admins.has(id)) isSenderAdmin = true;
      const isOwner = m?.isOwner || senderIds.has(getBotId(sock, number || config?.botId)) || isPairedOwner(sock, senderIds) || isMainOwner(senderIds, config);
      const authorised = isSenderAdmin || isOwner || m?.isSubBotOwner || m?.isDevOwner;

      if (!authorised) {
        return reply('⛔ ᴏɴʟʏ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴs ᴀɴᴅ ʙᴏᴛ ᴏᴡɴᴇʀs ᴄᴀɴ ᴄᴏɴғɪɢᴜʀᴇ ᴛʜɪs.');
      }

      // ✅ FIXED: botId from sessionManager number / config, NOT m.botNumber (doesn't exist)
      const botId = getBotId(sock, number || config?.botId || config?.sessionNumber || m?.botNumber);

      if (!botId) {
        return reply('❌ ʙᴏᴛ ɪᴅᴇɴᴛɪᴛʏ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ.');
      }

      const db = load(botId);
      const action = (args[0] || 'status').toLowerCase();
      const mode = (args[1] || '').toLowerCase();

      if (action === 'on') {
        if (!mode) {
          return reply(
            '❌ ᴄʜᴏᴏsᴇ ᴀ ᴍᴏᴅᴇ.\n\n' +
            '.antigroupstatus on delete\n\n' +
            'ᴡᴀʀɴ ᴀɴᴅ ᴋɪᴄᴋ ᴀʀᴇ ɴᴏᴛ ʀᴇᴀᴅʏ ʏᴇᴛ.'
          );
        }

        if (mode !== 'delete') {
          return reply('❌ ᴏɴʟʏ ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ɪs ʙᴇɪɴɢ ᴛᴇsᴛᴇᴅ.');
        }

        db[chat] = {
          enabled: true,
          mode: 'delete'
        };

        save(botId, db);

        return reply('🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ᴇɴᴀʙʟᴇᴅ.');
      }

      if (action === 'off') {
        db[chat] = {
          enabled: false,
          mode: db[chat]?.mode || 'delete'
        };

        save(botId, db);

        return reply('❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅɪsᴀʙʟᴇᴅ.');
      }

      if (action === 'status') {
        const setting = db[chat] || {};
        const enabled = setting.enabled === true;

        return reply(
          '🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs\n\n' +
          `sᴛᴀᴛᴜs: ${enabled ? '✅ ᴏɴ' : '❌ ᴏғғ'}\n` +
          `ᴍᴏᴅᴇ: ${setting.mode || 'ɴᴏᴛ sᴇʟᴇᴄᴛᴇᴅ'}\n\n` +
          '.antigroupstatus on delete\n' +
          '.antigroupstatus off\n' +
          '.antigroupstatus status'
        );
      }

      return reply('❌ ᴜsᴇ: .antigroupstatus on delete, off, or status');

    } catch (error) {
      console.error('[ANTIGROUPSTATUS COMMAND]', error);
      try {
        const sock2 = a?.sock || a;
        const chat2 = a?.from || b?.chat || b?.key?.remoteJid;
        await sock2.sendMessage(chat2, { text: '❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴄᴏᴍᴍᴀɴᴅ ғᴀɪʟᴇᴅ.' }, { quoted: b });
      } catch {}
    }
  }
};
