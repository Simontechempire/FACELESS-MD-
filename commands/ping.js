module.exports = {
  name: "ping",
  aliases: ["p", "speed"],
  desc: "Check bot speed",
  category: "General",
  ownerOnly: false,

  execute: async ({ m, from, sender, number, isOwner, config, reply }) => {
    const start = Date.now();
    const sent = await reply("🏓 Pinging...");
    const speed = Date.now() - start;
    const msgSpeed = Date.now() - (m.messageTimestamp * 1000);

    const txt = `┏━━━━━━━━━━━━━━━━━❍
┃ 🏓 *PONG!*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Speed: ${speed}ms
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Message Speed: ${msgSpeed}ms
┃ ├╼⟡ Session Owner: ${number}
┃ ├╼⟡ You: @${sender.replace(/[^0-9]/g, "")}
┃ ├╼⟡ Owner: ${isOwner ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ Mode: ${config.mode.toUpperCase()}
┃ ├╼⟡ Prefix: ${config.prefix}
┃ ├╼⟡ Status: ONLINE ✅
┗━━━━━━━━━━━━━━━━━❍`;

    // Edit not supported in Baileys easily, send new message with mentions
    // Delete the pinging message and send real one
    try {
      const { sock } = arguments[0] || {};
      if (sock && sent?.key) {
        await sock.sendMessage(from, { delete: sent.key });
      }
    } catch {}
    return reply(txt);
  }
};
