function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

module.exports = {
  name: "mutelist",
  aliases: ["listmute", "muted"],
  desc: "List muted members",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, sender, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    let admins = new Set();
    try {
      const metadata = await sock.groupMetadata(chat);
      for (const p of metadata.participants) if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
    } catch {}
    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) return reply("⛔ Admins only.");
    const fs = require("fs"); const path = require("path");
    const file = path.join("./database", `mute_${digits(config ? "" : "")}.json`);
    // Use session number from sock
    const botId = digits(sock.user?.id);
    const f2 = path.join("./database", `mute_${botId}.json`);
    let db = {};
    try { if (fs.existsSync(f2)) db = JSON.parse(fs.readFileSync(f2, "utf8")); } catch {}
    const muted = db[chat] || {};
    const keys = Object.keys(muted);
    if (!keys.length) return reply("🔊 No muted members in this group.");
    const list = keys.map((k, i) => `┃ ├╼⟡ ${i+1}. @${k} - ${muted[k].duration || "permanent"} - ${muted[k].reason || ""}`).join("\n");
    await sock.sendMessage(chat, { text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTED LIST (${keys.length})*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n${list}\n┗━━━━━━━━━━━━━━━━━❍`, mentions: keys.map(k => k + "@s.whatsapp.net") });
  }
};
