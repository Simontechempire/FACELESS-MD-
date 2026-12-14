function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "ghosttag",
  aliases: ["ghost", "gtag", "invisibletag"],
  desc: "Ghost tag - tag all with invisible message",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(sender)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    const metadata = await sock.groupMetadata(chat);
    const members = metadata.participants.map(p => p.id);
    const custom = args.join(" ");

    // Ghost = message looks empty, but everyone gets notification
    // Uses zero-width + mentions, so WhatsApp still pings all
    const ghostText = custom
      ? `┏━━━━━━━━━━━━━━━━━❍\n┃ 👻 *GHOST TAG*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ ${custom}\n┗━━━━━━━━━━━━━━━━━❍`
      : "⁠";

    await sock.sendMessage(chat, { text: ghostText, mentions: members });
  }
};
