const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function sendWelcome(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const user = digits(jid);
    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 👋 *WELCOME*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Welcome @${user} 🎉
┃ ├╼⟡ Members: ${metadata.participants.length}
┃ ├╼⟡ Read group rules, no spam, no link
┃ ├╼⟡ Enjoy your stay!
┗━━━━━━━━━━━━━━━━━❍`;
    await sock.sendMessage(chat, { text: msg, mentions: [jid] });
  } catch {}
}

module.exports = {
  name: "wlc",
  aliases: ["welcome", "wel"],
  desc: "Welcome new members - all groups",
  category: "Group",
  ownerOnly: false,

  // AUTO - called by your main file on group-participants.update
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "add") return;
    const chat = update.id;
    if (!chat.endsWith("@g.us")) return;
    for (const jid of update.participants) {
      await sendWelcome(sock, chat, jid);
      await new Promise(r => setTimeout(r, 500));
    }
  },

  // MANUAL TEST - .wlc @user
  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    let target = null;
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (mentioned.length) target = mentioned[0];
    const quoted = m?.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target && quoted) target = quoted;
    if (!target && args[0]) target = digits(args[0]) + "@s.whatsapp.net";
    if (!target) return reply("❌ Usage: `.wlc @user` to test welcome.");
    await sendWelcome(sock, chat, target);
  }
};
