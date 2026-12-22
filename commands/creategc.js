// Commands/creategc.js - .creategc <name> <@tag / number> - Create group
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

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

module.exports = {
  name: "creategc",
  aliases: ["creategroup", "newgc", "makegc", "creategroupchat"],
  desc: "Create a new WhatsApp group",
  category: "Group",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    if (!isAnyOwner(sock, m, sender, config)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only bot owner can create groups.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Usage: .creategc My Group Name @user 2348012345678
    // Name = all args that are NOT a number / mention
    // Participants = tagged users + numbers + quoted sender

    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const quotedSender = m?.message?.extendedTextMessage?.contextInfo?.participant || null;

    const participants = new Set();
    for (const jid of mentioned) participants.add(jid);

    const nameParts = [];
    for (const arg of args) {
      const clean = arg.replace(/^@/, "");
      const num = digits(clean);
      // If arg looks like a phone number (10+ digits), treat as participant
      if (num.length >= 10 && /^\d+$/.test(clean)) {
        participants.add(`${num}@s.whatsapp.net`);
      } else if (arg.startsWith("@") && num.length >= 10) {
        participants.add(`${num}@s.whatsapp.net`);
      } else {
        nameParts.push(arg);
      }
    }
    if (quotedSender) participants.add(quotedSender);

    const groupName = nameParts.join(" ").trim();

    if (!groupName) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *CREATEGC FAILED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Usage*\n` +
        `┃ ╼⟡ .creategc My Group Name @user\n` +
        `┃ ╼⟡ .creategc My Group 2348012345678\n` +
        `┃ ╼⟡ .creategc My Group (reply to someone)\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }
    if (participants.size === 0) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *CREATEGC FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Tag at least 1 person, or add a number, or reply to someone.\n┃ ╼⟡ Example: .creategc My Group @user\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    await reply(`⏳ Creating group *${groupName}* with ${participants.size} member(s)...`);

    try {
      const result = await sock.groupCreate(groupName, [...participants]);
      const groupId = result?.id || result?.gid || "";
      const invite = groupId ? await sock.groupInviteCode(groupId).catch(() => null) : null;

      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *GROUP CREATED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Name:* ${groupName}\n` +
        `┃ ╼⟡ *Members:* ${participants.size}\n` +
        `┃ ╼⟡ *Group ID:* ${groupId}\n` +
        (invite ? `┃ ╼⟡ *Invite:* https://chat.whatsapp.com/${invite}\n` : ``) +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    } catch (e) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *CREATEGC FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ ${e.message}\n┃ ╼⟡ Make sure numbers are real WhatsApp numbers and not blocked.\n┗━━━━━━━━━━━━━━━━━❍`);
    }
  }
};
