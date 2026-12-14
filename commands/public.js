const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join("./database", `mode_${botId}.json`);
}

function load(botId) {
  try {
    if (!fs.existsSync(getFile(botId))) return { mode: "public" };
    return JSON.parse(fs.readFileSync(getFile(botId), "utf8"));
  } catch { return { mode: "public" }; }
}

function save(botId, data) {
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

module.exports = {
  name: "private",
  aliases: ["self", "privatemode", "modeself"],
  desc: "Set bot to PRIVATE mode - only owner can use bot",
  category: "Owner",
  ownerOnly: true,

  execute: async ({ from, sender, number, isOwner, reply }) => {
    if (!isOwner) {
      return reply("🔐 Owner only.");
    }

    const botId = digits(number);
    const data = load(botId);
    data.mode = "private";
    data.changedBy = sender;
    data.changedAt = Date.now();
    save(botId, data);

    return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔒 *PRIVATE MODE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Bot is now PRIVATE
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Mode: PRIVATE 🔒
┃ ├╼⟡ Only owner can use bot commands
┃ ├╼⟡ Others will be ignored
┃ ├╼⟡ Changed by: @${sender.replace(/[^0-9]/g, "")}
┗━━━━━━━━━━━━━━━━━❍`);
  }
};
