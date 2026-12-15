const mode = require("./mode");
module.exports = {
  name: "modest",
  aliases: ["modestmode", "cleanmode"],
  desc: "Set bot to MODEST mode - groups only, no DM, no fun/NSFW",
  category: "Owner",
  ownerOnly: true,
  execute: async (a, b, c) => {
    // Re-use mode.js logic: call with args = ["modest"]
    if (a && a.sock) { a.args = ["modest"]; return mode.execute(a); }
    return mode.execute(a, b, { ...c, args: ["modest"] });
  }
};
