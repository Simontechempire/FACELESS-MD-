// Commands/createchannel.js - .createchannel <name> | <description> - Create WhatsApp Channel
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
  name: "createchannel",
  aliases: ["createch", "newchannel", "makechannel", "channelcreate"],
  desc: "Create a new WhatsApp Channel",
  category: "Channel",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    if (!isAnyOwner(sock, m, sender, config)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only bot owner can create channels.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Usage: .createchannel My Channel Name | This is the description
    const fullText = args.join(" ").trim();
    const [namePart, ...descParts] = fullText.split("|");
    const channelName = (namePart || "").trim();
    const description = descParts.join("|").trim() || "Welcome to my channel";

    if (!channelName) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *CREATE CHANNEL FAILED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Usage*\n` +
        `┃ ╼⟡ .createchannel My Channel Name\n` +
        `┃ ╼⟡ .createchannel My Channel | My description here\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (typeof sock.newsletterCreate !== "function") {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *NOT SUPPORTED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Your Baileys version does not support channel creation.\n┃ ╼⟡ Update Baileys: npm install @whiskeysockets/baileys@latest\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    await reply(`⏳ Creating channel *${channelName}*...`);

    try {
      const result = await sock.newsletterCreate(channelName, description);
      const channelId = result?.id || result?.jid || "";
      const invite = result?.invite || "";

      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *CHANNEL CREATED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Name:* ${channelName}\n` +
        `┃ ╼⟡ *Description:* ${description}\n` +
        `┃ ╼⟡ *Channel ID:* ${channelId}\n` +
        (invite ? `┃ ╼⟡ *Link:* ${invite}\n` : ``) +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    } catch (e) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *CREATE CHANNEL FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ ${e.message}\n┃ ╼⟡ WhatsApp may block channel creation for new / linked accounts.\n┃ ╼⟡ Try again from your main phone if it keeps failing.\n┗━━━━━━━━━━━━━━━━━❍`);
    }
  }
};
