"use strict";
// FACELESS MD - HIDETAG - SINGLE TAG - ONLY ONE TAG DISPLAYING
// .hidetag <message> - Everybody gets ping, but only ONE tag shows
// In YOUR account you see @Your Name, in HIS account he sees @His Name
// NOT tagall - tagall shows 200 tags, this shows ONLY 1 tag

module.exports = {
  name: "invisible tag",
  command: "hidetag",
  aliases: ["🧑‍💻","🥹","invtag"],
  desc: "Hidetag - Only One Tag - Personal",
  category: "Group",
  execute: async (sock, m, args, extra) => {
    try{
      const from = m?.key?.remoteJid || extra?.from;
      const isGroup = from?.endsWith("@g.us");
      if(!isGroup) return sock.sendMessage(from, { text: "❌ Hidetag only works in groups." }, { quoted: m });

      // Get message text
      let text = "";
      if(typeof args === "string") text = args;
      else if(Array.isArray(args)) text = args.join(" ");
      else text = m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || "";
      text = text.trim();
      let msg = text.replace(/^[.!\/]hidetag/i, "").trim();
      if(!msg) msg = "Group members are good";

      // Get all members
      let metadata;
      try{ metadata = await sock.groupMetadata(from); }
      catch{ return sock.sendMessage(from, { text: "❌ Can't get group members. Make bot admin." }, { quoted: m }); }

      const participants = metadata.participants || [];
      const allJids = participants.map(p => p.id);

      // ===== SINGLE TAG - ONLY ONE TAG IN TEXT =====
      // Text has ONLY ONE @ tag at the end.
      // Mentions has ALL members hidden.
      // WhatsApp: Each phone sees that ONE tag as HIS OWN name.
      // You see @Your Name, he sees @His Name.
      // NOT tagall - tagall puts 200 @ in text, this puts ONLY 1 @.
      const singleTagText = `${msg}\n\n@\u200e`; // ONE tag only, invisible placeholder

      return await sock.sendMessage(from, {
        text: singleTagText,
        mentions: allJids // ALL hidden, but text shows ONLY 1 tag
      }, { quoted: m });

    }catch(e){
      console.log("[HIDETAG ERROR]", e);
      try{ await sock.sendMessage(m.key.remoteJid, { text: "Hidetag Error: " + e.message }, { quoted: m }); }catch{}
    }
  },
  run: async function(sock,m,args,extra){ return this.execute(sock,m,args,extra); },
  handler: async function(sock,m,args,extra){ return this.execute(sock,m,args,extra); }
};
