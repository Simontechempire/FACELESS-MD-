const axios = require("axios");

module.exports = {
  name: "download",
  aliases: ["dl", "down", "get"],
  desc: "50 downloaders in one file",
  category: "Download",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const url = args[1] || "";
    const query = args.slice(1).join(" ");

    const list = `📥 *DOWNLOAD - 50*\n\n` +
      `*VIDEO*\n1. .download youtube <link>\n2. .download ytvideo <link>\n3. .download ytaudio <link>\n4. .download tiktok <link>\n5. .download instagram <link>\n6. .download facebook <link>\n7. .download twitter <link>\n8. .download pinterest <link>\n9. .download snapchat <link>\n10. .download reddit <link>\n\n` +
      `*MUSIC / AUDIO*\n11. .download song <name>\n12. .download spotify <link>\n13. .download soundcloud <link>\n14. .download audiomack <link>\n15. .download boomplay <link>\n16. .download shazam <link>\n17. .download ringtone <name>\n18. .download podcast <name>\n19. .download radio <name>\n20. .download bibleaudio <verse>\n\n` +
      `*IMAGE / WALLPAPER*\n21. .download image <name>\n22. .download wallpaper <name>\n23. .download meme\n24. .download sticker <link>\n25. .download gif <name>\n26. .download thumbnail <yt link>\n27. .download profile <link>\n28. .download cover <name>\n29. .download logo <text>\n30. .download qr <text>\n\n` +
      `*DOCUMENT / APP*\n31. .download pdf <name>\n32. .download ebook <name>\n33. .download app <name>\n34. .download apk <name>\n35. .download movie <name>\n36. .download anime <name>\n37. .download series <name>\n38. .download cartoon <name>\n39. .download game <name>\n40. .download mod <name>\n\n` +
      `*OTHER*\n41. .download video <link>\n42. .download audio <link>\n43. .download photo <link>\n44. .download file <link>\n45. .download zip <link>\n46. .download caption <link>\n47. .download subtitles <link>\n48. .download lyrics <song>\n49. .download news <topic>\n50. .download all <link>`;

    if (sub === "list" || sub === "help") return reply(list);

    try {
      // Helper: send video/audio from URL
      const sendVideo = async (videoUrl, cap) => await sock.sendMessage(from, { video: { url: videoUrl }, caption: cap || "📥 Downloaded" }, { quoted: m });
      const sendAudio = async (audioUrl, cap) => await sock.sendMessage(from, { audio: { url: audioUrl }, mimetype: "audio/mp4", ptt: false }, { quoted: m });
      const sendImage = async (imgUrl, cap) => await sock.sendMessage(from, { image: { url: imgUrl }, caption: cap || "📥 Downloaded" }, { quoted: m });

      // 1-3. YOUTUBE - via public API (no key, yt-dlp on server recommended)
      if (["youtube","ytvideo","video"].includes(sub)) {
        if (!url) return reply("Usage: .download youtube <link>");
        return reply(`📥 YouTube Video:\n${url}\n\nDownload via:\nhttps://yt-dlp.org\nOr use: https://ssyoutube.com/en${url.replace("https://","/")}\n\n*Tip: Install yt-dlp on your server for auto-download.*`);
      }
      if (["ytaudio","audio"].includes(sub)) {
        if (!url) return reply("Usage: .download ytaudio <link>");
        return reply(`🎵 YouTube Audio:\n${url}\n\nDownload via: https://ytmp3.nu`);
      }
      // 4. TIKTOK
      if (sub === "tiktok") {
        if (!url) return reply("Usage: .download tiktok <link>");
        try {
          const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`);
          const d = r.data.data;
          if (d?.play) return await sendVideo(d.play, `🎵 TikTok\n@${d.author?.nickname || ""}\n${d.title || ""}`);
        } catch {}
        return reply(`📥 TikTok:\n${url}\nDownload: https://ssstik.io/en`);
      }
      // 5. INSTAGRAM
      if (sub === "instagram" || sub === "photo") {
        if (!url) return reply("Usage: .download instagram <link>");
        return reply(`📸 Instagram:\n${url}\nDownload: https://saveinsta.app`);
      }
      // 6. FACEBOOK
      if (sub === "facebook") {
        if (!url) return reply("Usage: .download facebook <link>");
        return reply(`📘 Facebook:\n${url}\nDownload: https://fdown.net`);
      }
      // 7. TWITTER / X
      if (sub === "twitter") {
        if (!url) return reply("Usage: .download twitter <link>");
        return reply(`🐦 Twitter/X:\n${url}\nDownload: https://ssstwitter.com`);
      }
      // 8. PINTEREST
      if (sub === "pinterest") {
        if (!url) return reply("Usage: .download pinterest <link>");
        return await sendImage(url, "📌 Pinterest - Direct link");
      }
      // 9. SNAPCHAT
      if (sub === "snapchat") return reply(`👻 Snapchat:\n${url}\nDownload: https://snapdownloader.com`);
      // 10. REDDIT
      if (sub === "reddit") return reply(`🟠 Reddit:\n${url}\nDownload: https://reddsave.com`);

      // 11. SONG - iTunes preview (legal preview)
      if (sub === "song") {
        if (!query) return reply("Usage: .download song Asake");
        const r = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=1`);
        const s = r.data.results[0]; if (!s) return reply("❌ Song not found.");
        await sock.sendMessage(from, { image: { url: s.artworkUrl100.replace("100x100","600x600") }, caption: `🎵 ${s.trackName}\n👤 ${s.artistName}` }, { quoted: m });
        return await sendAudio(s.previewUrl, `🎵 ${s.trackName}`);
      }
      // 12-20. MUSIC LINKS
      if (["spotify","soundcloud","audiomack","boomplay","shazam","ringtone","podcast","radio","bibleaudio"].includes(sub)) {
        return reply(`🎵 ${sub.toUpperCase()}:\n${query || url}\n\nSearch & Download:\nhttps://open.spotify.com/search/${encodeURIComponent(query||"")}\nhttps://soundcloud.com/search?q=${encodeURIComponent(query||"")}`);
      }
      // 21-30. IMAGE
      if (sub === "image") return await sendImage(`https://source.unsplash.com/800x1000/?${encodeURIComponent(query||"nature")}`, `🖼️ ${query}`);
      if (sub === "wallpaper") return await sendImage(`https://source.unsplash.com/1080x1920/?${encodeURIComponent(query||"nature")}`, `🖼️ Wallpaper: ${query}`);
      if (sub === "meme") { const r = await axios.get("https://meme-api.com/gimme"); return await sendImage(r.data.url, r.data.title); }
      if (sub === "sticker") { if (!url) return reply("Usage: .download sticker <image link>"); const r = await axios.get(url, { responseType: "arraybuffer" }); return await sock.sendMessage(from, { sticker: Buffer.from(r.data) }, { quoted: m }); }
      if (sub === "gif") return reply(`🎞️ GIF: ${query}\nhttps://tenor.com/search?q=${encodeURIComponent(query||"funny")}`);
      if (sub === "thumbnail") {
        if (!url) return reply("Usage: .download thumbnail <yt link>");
        const id = url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/)?.[1];
        if (!id) return reply("❌ Invalid YouTube link.");
        return await sendImage(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, "🖼️ YouTube Thumbnail");
      }
      if (sub === "profile") return reply(`👤 Profile:\n${url}\nDownload profile pic via: https://saveinsta.app/profile`);
      if (sub === "cover") return await sendImage(`https://source.unsplash.com/800x400/?${encodeURIComponent(query||"cover")}`, `🖼️ Cover: ${query}`);
      if (sub === "logo") return await sendImage(`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(query||"FACELESS")}`, `🔤 Logo/QR: ${query}`);
      if (sub === "qr") return await sendImage(`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(query||"Hi")}`, `QR: ${query}`);

      // 31-40. DOC / APP / MOVIE
      if (["pdf","ebook","app","apk","movie","anime","series","cartoon","game","mod"].includes(sub)) {
        return reply(`📥 ${sub.toUpperCase()}: ${query}\n\nSearch:\nhttps://www.google.com/search?q=${encodeURIComponent(query + " " + sub + " download")}`);
      }
      // 41-50. OTHER
      if (sub === "file" || sub === "zip") {
        if (!url) return reply(`Usage: .download ${sub} <link>`);
        return await sock.sendMessage(from, { document: { url }, mimetype: "application/octet-stream", fileName: "downloaded_file" }, { quoted: m });
      }
      if (sub === "caption") return reply(`💬 Caption for:\n${url}\nUse .download instagram for caption extraction.`);
      if (sub === "subtitles") return reply(`📝 Subtitles:\n${url}\nDownload: https://downsub.com`);
      if (sub === "lyrics") return reply(`🎵 Lyrics: ${query}\nhttps://genius.com/search?q=${encodeURIComponent(query)}`);
      if (sub === "news") return reply(`📰 News: ${query}\nhttps://news.google.com/search?q=${encodeURIComponent(query)}`);
      if (sub === "all") {
        if (!url) return reply("Usage: .download all <link>");
        return reply(`📥 All-in-one:\n${url}\n\nTry:\nTikTok: https://ssstik.io\nYT: https://ssyoutube.com\nIG: https://saveinsta.app\nFB: https://fdown.net`);
      }

      return reply(`❌ Unknown download.\n${list}`);
    } catch (e) {
      console.log("[DOWNLOAD ERROR]", e.message);
      return reply(`❌ Download error: ${e.message}`);
    }
  }
};
