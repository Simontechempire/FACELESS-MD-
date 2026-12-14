function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(" ");
}

module.exports = {
  name: "alive",
  aliases: ["bot", "alivecheck", "status"],
  desc: "Check if bot is alive",
  category: "General",
  ownerOnly: false,

  execute: async ({ sender, number, isOwner, config, reply, sock, from, m }) => {
    const up = formatUptime(process.uptime());

    const txt = `┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *I AM ALIVE!*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Yes, I am online
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Bot: ${config.botName}
┃ ├╼⟡ Owner: Faceless
┃ ├╼⟡ Session Owner: ${number}
┃ ├╼⟡ Prefix: ${config.prefix}
┃ ├╼⟡ Mode: ${config.mode.toUpperCase()}
┃ ├╼⟡ Uptime: ${up}
┃ ├╼⟡ Status: ✅ ONLINE
┃ ├╼⟡ Version: 1.0.0
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Type ${config.prefix}menu to see all commands
┗━━━━━━━━━━━━━━━━━❍`;

    // Send with profile pic if available, else text only
    try {
      if (config.profilePic) {
        await sock.sendMessage(from, {
          image: { url: config.profilePic },
          caption: txt,
          mentions: [sender + "@s.whatsapp.net"]
        }, { quoted: m });
        return;
      }
    } catch {}

    await sock.sendMessage(from, { text: txt, mentions: [sender + "@s.whatsapp.net"] }, { quoted: m });
  }
};
