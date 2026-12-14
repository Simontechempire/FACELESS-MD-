// setname.js
module.exports = {
  name: "setname",
  aliases: ["setsubject", "rename"],
  desc: "Change group name",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, args, reply, sock }) => {
    if (!from.endsWith("@g.us")) return reply("❌ Groups only.");
    if (!args.length) return reply("❌ Usage: `.setname New Name`");
    await sock.groupUpdateSubject(from, args.join(" "));
    return reply(`✅ Group name changed to: ${args.join(" ")}`);
  }
};

// setdesc.js
module.exports = {
  name: "setdesc",
  aliases: ["setdescription"],
  desc: "Change group description",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, args, reply, sock }) => {
    if (!from.endsWith("@g.us")) return reply("❌ Groups only.");
    if (!args.length) return reply("❌ Usage: `.setdesc New Description`");
    await sock.groupUpdateDescription(from, args.join(" "));
    return reply("✅ Group description updated.");
  }
};
