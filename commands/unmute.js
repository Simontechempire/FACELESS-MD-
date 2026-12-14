function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "unmute",
  aliases: ["unmutemember", "unsilence"],
  desc: "Unmute a member",
  category: "Group",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let admins = new Set();
    try {
      const metadata = await sock.groupMetadata(chat);
      for (const p of metadata.participants) {
        if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
      }
    } catch {}
    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can unmute members.");
    }

    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    if (ctx?.participant) target = digits(ctx.participant);
    if (!target && ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
    if (!target && args[0]) target = digits(args[0]);
    if (!target || target.length < 10) return reply("❌ Usage: .unmute @user / Reply + .unmute");

    const fs = require("fs");
    const path = require("path");
    const botId = digits(number);
    const file = path.join("./database", `mute_${botId}.json`);
    let db = {};
    try { if (fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
    if (!db[chat]?.[target]) return reply(`⚠️ @${target} is not muted.`);

    delete db[chat][target];
    fs.writeFileSync(file, JSON.stringify(db, null, 2));

    await sock.sendMessage(chat, {
      text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔊 *UNMUTED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Unmuted by: @${me}\n┃ ├╼⟡ They can send messages again\n┗━━━━━━━━━━━━━━━━━❍`,
      mentions: [target + "@s.whatsapp.net", me + "@s.whatsapp.net"]
    }, { quoted: m });
  }
};
