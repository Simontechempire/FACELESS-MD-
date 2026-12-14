const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join("./database", `sudo_${botId}.json`);
}

function load(botId) {
  try {
    if (!fs.existsSync(getFile(botId))) return { sudo: [] };
    return JSON.parse(fs.readFileSync(getFile(botId), "utf8"));
  } catch { return { sudo: [] }; }
}

function save(botId, data) {
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

module.exports = {
  // Main name = addsudo, aliases = other 2 - loader registers all 3 to this same file
  name: "addsudo",
  aliases: ["desudo", "listsudo", "sudo"],
  desc: "Add / Remove / List sudo users",
  category: "Owner",
  ownerOnly: true,

  execute: async ({ from, sender, args, m, number, isOwner, config, reply, sock, cmdName }) => {
    if (!isOwner) {
      return reply("🔐 Owner only.");
    }

    const botId = digits(number);
    const db = load(botId);
    if (!Array.isArray(db.sudo)) db.sudo = [];

    // Which command was used? .addsudo / .desudo / .listsudo / .sudo
    // Loader now passes cmdName - see hook below
    const used = (cmdName || "addsudo").toLowerCase();

    // ===== LISTSUDO =====
    if (used === "listsudo") {
      if (!db.sudo.length) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *SUDO LIST*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ No sudo users yet.
┃ ├╼⟡ Use: .addsudo @user
┗━━━━━━━━━━━━━━━━━❍`);
      }
      const list = db.sudo.map((n, i) => `┃ ├╼⟡ ${i + 1}. @${n}`).join("\n");
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *SUDO LIST*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Total Sudo: ${db.sudo.length}
┗━━━━━━━━━━━━━━━━━❍
${list}
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Get target for addsudo / desudo
    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    if (ctx?.participant) target = digits(ctx.participant);
    if (!target && ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
    if (!target && args[0]) target = digits(args[0]);

    // .sudo add / .sudo del / .sudo list - also support old style
    if (used === "sudo") {
      const sub = (args[0] || "list").toLowerCase();
      if (sub === "list") {
        if (!db.sudo.length) return reply("👑 No sudo users yet.");
        return reply(`👑 SUDO LIST (${db.sudo.length})\n\n${db.sudo.map((n, i) => `${i + 1}. @${n}`).join("\n")}`);
      }
      if (sub === "add" || sub === "del" || sub === "remove") {
        // shift: .sudo add @user -> target is args[1]
        target = null;
        if (ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
        if (!target && args[1]) target = digits(args[1]);
        if (!target) return reply("❌ Usage: .sudo add @user / .sudo del @user");
        if (sub === "add") {
          if (db.sudo.includes(target)) return reply("⚠️ User is already sudo.");
          db.sudo.push(target); save(botId, db);
          return reply(`✅ Added sudo: @${target}`);
        } else {
          db.sudo = db.sudo.filter(x => x !== target); save(botId, db);
          return reply(`❌ Removed sudo: @${target}`);
        }
      }
      return reply("❌ Use: .sudo add @user, .sudo del @user, .sudo list");
    }

    if (!target || target.length < 10) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *SUDO*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ .addsudo @user
┃ ├╼⟡ .addsudo 2348012345678
┃ ├╼⟡ Reply + .addsudo
┃ ├╼⟡ .desudo @user
┃ ├╼⟡ .listsudo
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // ===== ADDSUDO =====
    if (used === "addsudo") {
      if (config.mainOwner.includes(target)) {
        return reply("❌ That user is already Main Owner.");
      }
      if (db.sudo.includes(target)) {
        return reply(`⚠️ @${target} is already sudo.`);
      }
      db.sudo.push(target);
      save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *SUDO ADDED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 New sudo added
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Added by: @${sender.replace(/[^0-9]/g, "")}
┃ ├╼⟡ Total Sudo: ${db.sudo.length}
┃ ├╼⟡ Power: Can use owner commands
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // ===== DESUDO =====
    if (used === "desudo") {
      if (!db.sudo.includes(target)) {
        return reply(`⚠️ @${target} is not sudo.`);
      }
      db.sudo = db.sudo.filter(x => x !== target);
      save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *SUDO REMOVED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Sudo removed
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Removed by: @${sender.replace(/[^0-9]/g, "")}
┃ ├╼⟡ Total Sudo: ${db.sudo.length}
┗━━━━━━━━━━━━━━━━━❍`);
    }
  }
};
