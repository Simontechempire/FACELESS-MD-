const axios = require("axios");
const ytdlp = require("yt-dlp-exec");
const fs = require("fs");
const path = require("path");
const os = require("os");
function tmpFile() { return path.join(os.tmpdir(), `video_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`); }
async function searchAndDownload(query) {
  const out = tmpFile();
  const tmpl = out.replace(/\.mp4$/, "") + ".%(ext)s";
  // ytsearch1: = first YouTube result for query
  await ytdlp(`ytsearch1:${query}`, { format: "mp4[height<=720]/best[height<=720]", remuxVideo: "mp4", output: tmpl, noPlaylist: true, maxFilesize: "50M" });
  let file = out;
  if (!fs.existsSync(file)) {
    const prefix = path.basename(out).split(".")[0];
    const found = fs.readdirSync(os.tmpdir()).find(f => f.startsWith(prefix));
    if (found) file = path.join(os.tmpdir(), found);
  }
  const buf = fs.readFileSync(file);
  try { fs.unlinkSync(file); } catch {}
  return buf;
}
module.exports = {
  name: "video",
  aliases: ["vid", "videos", "vids"],
  desc: "Videos - real file via YouTube search",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const list = `🎬 *VIDEO - 30*\n\n1. .video funny\n2. .video cat\n3. .video dog\n4. .video anime\n5. .video nature\n6. .video space\n7. .video ocean\n8. .video city\n9. .video football\n10. .video dance\n11. .video music\n12. .video motivation\n13. .video love\n14. .video sad\n15. .video happy\n16. .video car\n17. .video bike\n18. .video food\n19. .video gaming\n20. .video tech\n21. .video science\n22. .video animal\n23. .video baby\n24. .video wedding\n25. .video travel\n26. .video workout\n27. .video cooking\n28. .video magic\n29. .video search <name>\n30. .video random`;
    if (sub === "list" || sub === "help") return reply(list);
    try {
      const CATS = ["funny", "cat", "dog", "anime", "nature", "space", "ocean", "city", "football", "dance", "music", "motivation", "love", "sad", "happy", "car", "bike", "food", "gaming", "tech", "science", "animal", "baby", "wedding", "travel", "workout", "cooking", "magic"];
      if (sub === "search") {
        if (!text) return reply("Usage: .video search cat funny");
        await reply(`⏳ Searching video for "${text}"...`);
        const buf = await searchAndDownload(`${text} video`);
        return await sock.sendMessage(from, { video: buf, caption: `🎬 Video: ${text}`, mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "random") {
        const pick = CATS[Math.floor(Math.random() * CATS.length)];
        await reply(`⏳ Getting random video: ${pick}...`);
        const buf = await searchAndDownload(`${pick} video`);
        return await sock.sendMessage(from, { video: buf, caption: `🎬 Random: ${pick}`, mimetype: "video/mp4" }, { quoted: m });
      }
      if (CATS.includes(sub)) {
        await reply(`⏳ Downloading ${sub} video...`);
        const buf = await searchAndDownload(`${sub} video`);
        return await sock.sendMessage(from, { video: buf, caption: `🎬 ${sub} video`, mimetype: "video/mp4" }, { quoted: m });
      }
      return reply(`❌ Unknown video.\n${list}`);
    } catch (e) {
      console.log("[VIDEO ERROR]", e.message);
      return reply(`❌ Video error: ${e.message}\nTry again or use .download youtube <link>`);
    }
  }
};
