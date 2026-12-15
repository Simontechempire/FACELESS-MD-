const { downloadMediaMessage } = require("@whiskeysockets/baileys");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(list) { if (!Array.isArray(list)) return []; return list.map(x => digits(x)); }
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}
async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        for (const b of botIds) if (b && pIds.has(b)) botAdmin = true;
      }
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

// ✅ FIX: Get contextInfo from ANY message type, not just extendedText
function getCtx(m) {
  const msg = m?.message || {};
  return msg.extendedTextMessage?.contextInfo
    || msg.imageMessage?.contextInfo
    || msg.videoMessage?.contextInfo
    || msg.documentMessage?.contextInfo
    || msg.stickerMessage?.contextInfo
    || msg.viewOnceMessage?.message?.imageMessage?.contextInfo
    || msg.viewOnceMessageV2?.message?.imageMessage?.contextInfo
    || {};
}
// ✅ FIX: Unwrap quoted image from viewOnce / normal
function getQuotedImage(quotedMsg) {
  if (!quotedMsg) return null;
  if (quotedMsg.imageMessage) return quotedMsg.imageMessage;
  if (quotedMsg.viewOnceMessage?.message?.imageMessage) return quotedMsg.viewOnceMessage.message.imageMessage;
  if (quotedMsg.viewOnceMessageV2?.message?.imageMessage) return quotedMsg.viewOnceMessageV2.message.imageMessage;
  return null;
}
function getOwnImage(m) {
  const msg = m?.message || {};
  if (msg.imageMessage) return msg.imageMessage;
  if (msg.viewOnceMessage?.message?.imageMessage) return msg.viewOnceMessage.message.imageMessage;
  if (msg.viewOnceMessageV2?.message?.imageMessage) return msg.viewOnceMessageV2.message.imageMessage;
  return null;
}

module.exports = {
  name: "setgcpfp",
  aliases: ["setgcpp", "setgrouppp", "grouppp"],
  desc: "Change group profile picture",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const senderIds = getAllSenderIds(m, sender);
    let isSenderAdmin = false;
    if (m?.isAdmin === true) isSenderAdmin = true;
    else { for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true; }
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }
    if (!metadata) return reply("❌ Could not load group info. Try again.");
    if (!botAdmin) return reply("❌ Bot must be admin to change group picture.");

    const ctx = getCtx(m);
    const quotedMsg = ctx?.quotedMessage;
    const quotedImage = getQuotedImage(quotedMsg);
    const ownImage = getOwnImage(m);
    let isQuoted = !!quotedImage;
    let isOwn = !!ownImage;
    if (!isQuoted && !isOwn) {
      return reply("❌ Usage: Send / reply to an image with `.setgcpfp`\nExample: Reply to image + type `.setgcpfp`");
    }
    try {
      let buffer = null;
      if (isQuoted) {
        // ✅ FIX: fromMe must match who sent the quoted message, not always false
        // If quoted is from bot, fromMe = true, else false. Baileys needs this to decrypt.
        const qParticipant = ctx.participant || ctx.participantAlt || sender;
        const qIsFromMe = qParticipant === sock.user?.id || digits(qParticipant) === digits(sock.user?.id) || digits(qParticipant) === digits(sock.user?.lid);
        // ✅ FIX: Pass full quoted message object, not just imageMessage, so Baileys can decrypt
        const fullQuoted = { ...quotedMsg };
        if (!fullQuoted.imageMessage && quotedImage) fullQuoted.imageMessage = quotedImage;
        buffer = await downloadMediaMessage(
          {
            key: {
              remoteJid: chat,
              id: ctx.stanzaId,
              participant: qParticipant,
              participantAlt: ctx.participantAlt,
              fromMe: qIsFromMe
            },
            message: fullQuoted
          },
          "buffer", {},
          { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage }
        );
      } else {
        buffer = await downloadMediaMessage(m, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
      }
      if (!buffer || !Buffer.from(buffer).length) return reply("❌ Failed to download image. Try again.");
      await sock.updateProfilePicture(chat, Buffer.from(buffer));
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ ✅ *GROUP PICTURE UPDATED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ Group picture changed successfully!\n┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[SETGCPPF ERROR]", e?.message || e);
      return reply("❌ Failed to change group picture. Make sure bot is admin and image is valid.");
    }
  }
};
