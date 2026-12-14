const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function sendGoodbye(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const user = digits(jid);
    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 👋 *GOODBYE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ @${user} left the group 👋
┃ ├╼⟡ Members: ${metadata.participants.length}
┃ ├╼⟡ We will miss you!
┗━━━━━━━━━━━━━━━━━❍`;
    await sock.sendMessage(chat, { text: msg, mentions: [jid] });
  } catch {}
}

module.exports = {
  name: "goodbye",
  aliases: ["bye", "left"],
  desc: "Goodbye members who leave - all groups",
  category: "Group",
  ownerOnly: false,

  // AUTO - called by your main file on group-participants.update
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "remove") return;
    const chat = update.id;
    if (!chat.endsWith("@g.us")) return;
    for (const jid of update.participants) {
      await sendGoodbye(sock, chat, jid);
      await new Promise(r => setTimeout(r, 500));
    }
  },

  // MANUAL TEST - .goodbye @user
  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    let target = null;
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length) target = mentioned[0];
    const quoted = m?.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target && quoted) target = quoted;
    if (!target && args[0]) target = digits(args[0]) + "@s.whatsapp.net";
    if (!target) return reply("❌ Usage: `.goodbye @user` to test goodbye.");
    await sendGoodbye(sock, chat, target);
  }
};
