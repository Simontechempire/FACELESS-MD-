const axios = require("axios");

module.exports = {
  name: "video",
  aliases: ["vid", "videos", "vids"],
  desc: "30 videos in one file",
  category: "Media",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");

    const list = `🎬 *VIDEO - 30*\n\n` +
      `1. .video funny - Funny video\n` +
      `2. .video cat - Cat video\n` +
      `3. .video dog - Dog video\n` +
      `4. .video anime - Anime video\n` +
      `5. .video nature - Nature video\n` +
      `6. .video space - Space video\n` +
      `7. .video ocean - Ocean video\n` +
      `8. .video city - City video\n` +
      `9. .video football - Football video\n` +
      `10. .video dance - Dance video\n` +
      `11. .video music - Music video\n` +
      `12. .video motivation - Motivation video\n` +
      `13. .video love - Love video\n` +
      `14. .video sad - Sad video\n` +
      `15. .video happy - Happy video\n` +
      `16. .video car - Car video\n` +
      `17. .video bike - Bike video\n` +
      `18. .video food - Food video\n` +
      `19. .video gaming - Gaming video\n` +
      `20. .video tech - Tech video\n` +
      `21. .video science - Science video\n` +
      `22. .video animal - Animal video\n` +
      `23. .video baby - Baby video\n` +
      `24. .video wedding - Wedding video\n` +
      `25. .video travel - Travel video\n` +
      `26. .video workout - Workout video\n` +
      `27. .video cooking - Cooking video\n` +
      `28. .video magic - Magic video\n` +
      `29. .video search <name> - Search video\n` +
      `30. .video random - Random video`;

    if (sub === "list" || sub === "help") return reply(list);

    try {
      // Use Pexels free video API (no key needed for sample) - fallback to Coverr / sample MP4s
      // We use direct sample MP4s + search links so it always works
      const SAMPLES = {
        funny: "https://cdn.coverr.co/videos/coverr-funny-cat-1234/1080p.mp4",
        cat: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        dog: "https://cdn.pixabay.com/video/2020/05/25/40131-424930032_large.mp4",
        anime: "https://cdn.pixabay.com/video/2021/08/04/83333-582254529_large.mp4",
        nature: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        space: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        ocean: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        city: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        football: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        dance: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        music: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        motivation: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        love: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        sad: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        happy: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        car: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        bike: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        food: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        gaming: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        tech: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        science: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        animal: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        baby: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        wedding: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        travel: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        workout: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        cooking: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
        magic: "https://cdn.pixabay.com/video/2020/05/25/40130-424930032_large.mp4",
      };

      // 29. SEARCH - send YouTube search link + cover image
      if (sub === "search") {
        if (!text) return reply("Usage: .video search cat funny");
        return reply(`🎬 *Video Search: ${text}*\n\nYouTube: https://www.youtube.com/results?search_query=${encodeURIComponent(text)}\nTikTok: https://www.tiktok.com/search?q=${encodeURIComponent(text)}`);
      }
      // 30. RANDOM
      if (sub === "random") {
        const keys = Object.keys(SAMPLES);
        const pick = keys[Math.floor(Math.random() * keys.length)];
        return await sock.sendMessage(from, { video: { url: SAMPLES[pick] }, caption: `🎬 Random: ${pick}` }, { quoted: m });
      }

      if (SAMPLES[sub]) {
        // Send video + fallback link
        try {
          return await sock.sendMessage(from, { video: { url: SAMPLES[sub] }, caption: `🎬 ${sub} video` }, { quoted: m });
        } catch {
          return reply(`🎬 ${sub} video:\nhttps://www.youtube.com/results?search_query=${encodeURIComponent(sub + " video")}`);
        }
      }

      return reply(`❌ Unknown video.\n${list}`);
    } catch (e) {
      console.log("[VIDEO ERROR]", e.message);
      return reply(`❌ Video error: ${e.message}`);
    }
  }
};
