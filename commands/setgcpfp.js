// Commands/setgcpfp.js - Change group picture - FIXED download + URL + viewOnce
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const axios = require("axios");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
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
    const admins = new Set(); let botAdmin = false;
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
function getCtx(m) {
  const msg = m?.message || {};
  return msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.documentMessage?.contextInfo || msg.stickerMessage?.contextInfo || msg.viewOnceMessage?.message?.imageMessage?.contextInfo || msg.viewOnceMessageV2?.message?.imageMessage?.contextInfo || {};
}
// ✅ FIX: Always unwrap to { imageMessage } - Baileys only understand this shape
function unwrapImage(quotedMsg) {
  if (!quotedMsg) return null;
  if (quotedMsg.imageMessage) return { imageMessage: quotedMsg.imageMessage };
  if (quotedMsg.viewOnceMessage?.message?.imageMessage) return { imageMessage: quotedMsg.viewOnceMessage.message.imageMessage };
  if (quotedMsg.viewOnceMessageV2?.message?.imageMessage) return { imageMessage: quotedMsg.viewOnceMessageV2.message.imageMessage };
  if (quotedMsg.viewOnceMessageV2Extension?.message?.imageMessage) return { imageMessage: quotedMsg.viewOnceMessageV2Extension.message.imageMessage };
  if (quotedMsg.ephemeralMessage?.message?.imageMessage) return { imageMessage: quotedMsg.ephemeralMessage.message.imageMessage };
  return null;
}
function getOwnImage(m) {
  const msg = m?.message || {};
  if (msg.imageMessage) return msg.imageMessage;
  if (msg.viewOnceMessage?.message?.imageMessage) return msg.viewOnceMessage.message.imageMessage;
  if (msg.viewOnceMessageV2?.message?.imageMessage) return msg.viewOnceMessageV2.message.imageMessage;
  if (msg.ephemeralMessage?.message?.imageMessage) return msg.ephemeralMessage.message.imageMessage;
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
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Only group admins and bot owners can use this.");
    if (!metadata) return reply("❌ Could not load group info. Try again.");
    if (!botAdmin) return reply("❌ Bot must be admin to change group picture.");

    const ctx = getCtx(m);
    const quotedMsg = ctx?.quotedMessage;
    const unwrappedQuoted = unwrapImage(quotedMsg);
    const ownImage = getOwnImage(m);
    const urlArg = args[0] || "";

    if (!unwrappedQuoted && !ownImage && !urlArg.startsWith("http")) {
      return reply("❌ Usage:\n• Send image + `.setgcpfp`\n• Reply to image + `.setgcpfp`\n• `.setgcpfp https://image-link.jpg`");
    }
    try {
      let buffer = null;
      const dlOpts = { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage };

      if (urlArg.startsWith("http")) {
        await reply("⏳ Downloading image from link...");
        const r = await axios.get(urlArg, { responseType: "arraybuffer", timeout: 30000, headers: { "User-Agent": "Mozilla/5.0" } });
        buffer = Buffer.from(r.data);
      } else if (unwrappedQuoted) {
        // ✅ FIX: Use participantAlt too, and fromMe check with digits
        const qParticipant = ctx.participant || ctx.participantAlt || sender;
        const qIsFromMe = digits(qParticipant) === digits(sock.user?.id) || digits(qParticipant) === digits(sock.user?.lid);
        buffer = await downloadMediaMessage(
          { key: { remoteJid: chat, id: ctx.stanzaId, participant: qParticipant, participantAlt: ctx.participantAlt, fromMe: qIsFromMe }, message: unwrappedQuoted },
          "buffer", dlOpts
        );
      } else {
        // Own image - pass m directly, Baileys go unwrap am itself
        buffer = await downloadMediaMessage(m, "buffer", dlOpts);
      }

      if (!buffer || !Buffer.from(buffer).length) return reply("❌ Failed to download image. Send image again, no be view-once wey don expire.");
      buffer = Buffer.from(buffer);
      // WhatsApp reject > 5MB pfp sometimes
      if (buffer.length > 5 * 1024 * 1024) return reply("❌ Image too big (>5MB). Use smaller image.");

      await sock.updateProfilePicture(chat, buffer);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ ✅ *GROUP PICTURE UPDATED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ Group picture changed successfully!\n┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[SETGCPPF ERROR]", e?.message || e);
      // ✅ Show real error, no hide am
      return reply(`❌ Failed to change group picture.\nReason: ${e?.message || e}\n\nCheck:\n• Bot na admin?\n• Image na real JPG/PNG? (no be sticker / webp)\n• Try send image again + .setgcpfp`);
    }
  }
};
