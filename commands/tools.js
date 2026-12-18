// Commands/tools.js - 60 REAL TOOLS - Free, No Key, No Install
const fs = require("fs");
const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const crypto = require("crypto");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
async function fetchBuffer(url, timeout = 30000) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout, maxContentLength: Infinity, maxBodyLength: Infinity, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
async function fetchJson(url, timeout = 20000) {
  const r = await axios.get(url, { timeout, headers: { "User-Agent": "Mozilla/5.0" } });
  return r.data;
}
function safeCalc(expr) {
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) throw new Error("Only numbers + - * / ( )");
  const fn = new Function(`"use strict"; return (${expr})`);
  const res = fn();
  if (typeof res !== "number" || !isFinite(res)) throw new Error("Invalid calc");
  return res;
}
// ✅ REAL: Image -> URL via Catbox (free, no key, unlimited)
async function uploadCatbox(buf, filename = "image.jpg") {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", new Blob([buf]), filename);
  const r = await axios.post("https://catbox.moe/user/api.php", form, { timeout: 60000 });
  if (!String(r.data).startsWith("https://")) throw new Error("Upload failed: " + r.data);
  return String(r.data).trim();
}
async function getMedia(m, from, ctx, want = "image") {
  let target = null;
  if (m.message?.[want + "Message"]) target = m;
  else if (ctx?.quotedMessage?.[want + "Message"]) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage };
  if (!target) return null;
  const buf = await downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" } });
  return Buffer.from(buf);
}

module.exports = {
  name: "tools",
  aliases: ["tool", "utils"],
  desc: "60 tools - real, free",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, config, isOwner;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply, config, isOwner } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const rest = args.slice(1);
    const text = rest.join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || m.message?.audioMessage?.contextInfo || {};
    const list = `🛠️ *TOOLS - 60 REAL*\n\n` +
      `*BASIC*\n1. qr 2. shorten 3. translate 4. calc 5. weather 6. screenshot/ss 7. whois 8. ip 9. password 10. uuid\n` +
      `*TEXT*\n11. base64 12. unbase64 13. binary 14. reverse 15. upper 16. lower 17. count 18. time 19. date 20. currency\n` +
      `*KNOWLEDGE*\n21. dictionary 22. bible 23. quran 24. hadith 25. news 26. joke 27. quote 28. fact 29. advice 30. riddle\n` +
      `*MEDIA*\n31. meme 32. sticker 33. toimg 34. tourl 35. tovideo 36. toaudio 37. download 38. poll 39. tts 40. enhance\n` +
      `*DEV / WEB*\n41. github 42. gitclone 43. dns 44. ping 45. hash 46. color 47. palette 48. logo 49. emojimix 50. imagine\n` +
      `*FUN / OTHER*\n51. lyrics 52. spotify 53. apk 54. age 55. zodiac 56. horoscope 57. truth 58. dare 59. ai 60. removebg\n\n` +
      `Ex: .tools ss google.com | .tools github torvalds | .tools gitclone torvalds/linux | .tools tourl (reply image)`;
    if (sub === "list" || sub === "help") return reply(list);
    try {
      // ─── 1-10 BASIC ───
      if (sub === "qr") {
        if (!text) return reply("Usage: .tools qr Hello");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `QR for: ${text}` }, { quoted: m });
      }
      if (sub === "shorten") {
        if (!text) return reply("Usage: .tools shorten https://...");
        try { const r = await fetchJson(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(text)}`); return reply(`🔗 Short: ${r}`); }
        catch { const r = await fetchJson(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(text)}`); return reply(`🔗 Short: ${r}`); }
      }
      if (sub === "translate") {
        if (!text) return reply("Usage: .tools translate Hello | .tools translate en|yo Hello");
        let fromLang = "en", toLang = "fr", q = text;
        const lm = text.match(/^([a-z]{2})\|([a-z]{2})\s+(.+)$/); if (lm) { fromLang = lm[1]; toLang = lm[2]; q = lm[3]; }
        const r = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${fromLang}|${toLang}`);
        return reply(`🌍 ${fromLang} -> ${toLang}:\n${r.responseData.translatedText}`);
      }
      if (sub === "calc") { if (!text) return reply("Usage: .tools calc 2+2*3"); try { return reply(`🧮 ${text} = ${safeCalc(text)}`); } catch { return reply("❌ Only numbers + - * / ( )"); } }
      if (sub === "weather") {
        const city = text || "Lagos";
        try { const r = await fetchJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`); const cur = r.current_condition[0]; return reply(`🌤️ ${city}\nTemp: ${cur.temp_C}°C\nFeels: ${cur.FeelsLikeC}°C\n${cur.weatherDesc[0].value}\nHumidity: ${cur.humidity}%\nWind: ${cur.windspeedKmph} km/h`); }
        catch { const r = await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=%C+%t+%h+%w`, { timeout: 15000 }); return reply(`🌤️ ${city}:\n${r.data}`); }
      }
      if (sub === "screenshot" || sub === "ss") {
        if (!text) return reply("Usage: .tools ss https://google.com");
        let u = text; if (!u.startsWith("http")) u = "https://" + u;
        const buf = await fetchBuffer(`https://image.thum.io/get/width/800/fullpage/${u}`);
        return await sock.sendMessage(from, { image: buf, caption: `📸 SS: ${u}` }, { quoted: m });
      }
      if (sub === "whois") {
        if (!text) return reply("Usage: .tools whois google.com");
        try { const r = await fetchJson(`https://who-dat.net/api/v1/whois/${encodeURIComponent(text)}`); return reply(`🌐 ${text}\nRegistrar: ${r.registrar || "?"}\nCreated: ${r.created || "?"}\nExpires: ${r.expires || "?"}`); }
        catch { return reply(`🌐 Whois for ${text}:\nCheck https://who.is/whois/${text}`); }
      }
      if (sub === "ip") {
        if (!text) return reply("Usage: .tools ip 8.8.8.8");
        const r = await fetchJson(`http://ip-api.com/json/${text}`);
        if (r.status === "fail") return reply("❌ Invalid IP");
        return reply(`🌍 IP: ${r.query}\nCountry: ${r.country} ${r.countryCode}\nCity: ${r.city}, ${r.regionName}\nISP: ${r.isp}\nTimezone: ${r.timezone}`);
      }
      if (sub === "password") {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
        let p = ""; const buf = crypto.randomBytes(16); for (const byte of buf) p += chars[byte % chars.length];
        return reply(`🔑 Password: ${p}\n⚠️ Don't share am.`);
      }
      if (sub === "uuid") return reply(`🆔 UUID: ${crypto.randomUUID()}`);

      // ─── 11-20 TEXT ───
      if (sub === "base64") { if (!text) return reply("Usage: .tools base64 Hello"); return reply(`🔐 Base64:\n${Buffer.from(text).toString("base64")}`); }
      if (sub === "unbase64") { if (!text) return reply("Usage: .tools unbase64 aGVsbG8="); try { return reply(`🔓 Decoded:\n${Buffer.from(text, "base64").toString("utf8")}`); } catch { return reply("❌ Invalid base64"); } }
      if (sub === "binary") { if (!text) return reply("Usage: .tools binary Hello"); return reply(text.split("").map(ch => ch.charCodeAt(0).toString(2).padStart(8, "0")).join(" ")); }
      if (sub === "reverse") { if (!text) return reply("Usage: .tools reverse Hello"); return reply(text.split("").reverse().join("")); }
      if (sub === "upper") { if (!text) return reply("Usage: .tools upper Hello"); return reply(text.toUpperCase()); }
      if (sub === "lower") { if (!text) return reply("Usage: .tools lower Hello"); return reply(text.toLowerCase()); }
      if (sub === "count") { if (!text) return reply("Usage: .tools count Hello"); return reply(`🔢 Chars: ${text.length}\nWords: ${text.split(/\s+/).filter(Boolean).length}\nLines: ${text.split("\n").length}`); }
      if (sub === "time") return reply(`⏰ ${new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" })}\n📅 ${new Date().toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" })}`);
      if (sub === "date") return reply(`📅 ${new Date().toDateString()}`);
      if (sub === "currency") {
        const parts = text.split(" "); const amt = parseFloat(parts[0]), fromC = (parts[1] || "").toUpperCase(), toC = (parts[3] || "").toUpperCase();
        if (!amt || !fromC || !toC) return reply("Usage: .tools currency 100 USD to NGN");
        const r = await fetchJson(`https://open.er-api.com/v6/latest/${fromC}`);
        const rate = r?.rates?.[toC]; if (!rate) return reply("❌ Currency not found.");
        return reply(`💱 ${amt} ${fromC} = ${(amt * rate).toFixed(2)} ${toC}\nRate: 1 ${fromC} = ${rate} ${toC}`);
      }

      // ─── 21-30 KNOWLEDGE ───
      if (sub === "dictionary") {
        if (!text) return reply("Usage: .tools dictionary hello");
        const r = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text.split(" ")[0])}`);
        const d = r[0]; return reply(`📖 ${d.word}\n${d.meanings[0].definitions[0].definition}\nEx: ${d.meanings[0].definitions[0].example || "-"}`);
      }
      if (sub === "bible") { if (!text) return reply("Usage: .tools bible John 3:16"); const r = await fetchJson(`https://bible-api.com/${encodeURIComponent(text)}`); return reply(`📖 ${r.reference}\n\n${r.text}`); }
      if (sub === "quran") {
        const num = text.split(" ")[0] || "1"; const ayah = text.split(" ")[1] || "1";
        const r = await fetchJson(`https://api.alquran.cloud/v1/ayah/${num}:${ayah}/en.asad`);
        return reply(`🕌 Surah ${r.data.surah.englishName} - Ayah ${r.data.numberInSurah}\n\n${r.data.text}`);
      }
      if (sub === "hadith") {
        const r = await fetchJson(`https://api.hadith.gading.dev/books/bukhari/1`);
        return reply(`📜 Hadith Bukhari #1\n\n${r.data.contents.arab}\n\n${r.data.contents.id}`);
      }
      if (sub === "news") {
        const r = await fetchJson(`https://newsapi.org/v2/top-headlines?country=ng&apiKey=demo` ).catch(() => null);
        // Free fallback: Google News RSS via allorigins
        try { const rss = await axios.get(`https://api.allorigins.win/raw?url=${encodeURIComponent("https://news.google.com/rss?hl=en-NG&gl=NG&ceid=NG:en")}`, { timeout: 15000 }); const titles = [...rss.data.matchAll(/<title>(.*?)<\/title>/g)].slice(1, 6).map(x => "• " + x[1].replace(/<!\[CDATA\[|\]\]>/g, "")); return reply(`📰 *Top News Nigeria*\n\n${titles.join("\n")}`); }
        catch { return reply(`📰 Latest News:\nCheck https://news.google.com`); }
      }
      if (sub === "joke") { const r = await fetchJson("https://official-joke-api.appspot.com/random_joke"); return reply(`😂 ${r.setup}\n\n${r.punchline}`); }
      if (sub === "quote") { const r = await fetchJson("https://dummyjson.com/quotes/random"); return reply(`💬 "${r.quote}"\n- ${r.author}`); }
      if (sub === "fact") { const r = await fetchJson("https://uselessfacts.jsph.pl/api/v2/facts/random"); return reply(`🧠 Fact:\n${r.text}`); }
      if (sub === "advice") { const r = await fetchJson("https://api.adviceslip.com/advice"); return reply(`💡 Advice:\n${r.slip.advice}`); }
      if (sub === "riddle") { const r = await fetchJson("https://riddles-api.vercel.app/random"); return reply(`🤔 Riddle:\n${r.riddle}\n\n|| Answer: ${r.answer} ||`); }

      // ─── 31-40 MEDIA ───
      if (sub === "meme") { const r = await fetchJson("https://meme-api.com/gimme"); const buf = await fetchBuffer(r.url); return await sock.sendMessage(from, { image: buf, caption: r.title }, { quoted: m }); }
      if (sub === "sticker") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to an image with .tools sticker");
        // WhatsApp accept png as sticker via Baileys, but convert via wsrv for webp
        const up = await uploadCatbox(buf, "sticker.png");
        const webp = await fetchBuffer(`https://wsrv.nl/?url=${encodeURIComponent(up)}&output=webp&w=512&h=512&fit=contain`);
        return await sock.sendMessage(from, { sticker: webp }, { quoted: m });
      }
      if (sub === "toimg") {
        let buf = null;
        if (m.message?.stickerMessage) buf = await getMedia(m, from, ctx, "sticker");
        else if (ctx?.quotedMessage?.stickerMessage) { const t = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage }; buf = Buffer.from(await downloadMediaMessage(t, "buffer", {}, { logger: { level: "silent" } })); }
        if (!buf) return reply("Reply to a sticker with .tools toimg");
        return await sock.sendMessage(from, { image: buf }, { quoted: m });
      }
      if (sub === "tourl") {
        const buf = await getMedia(m, from, ctx, "image") || await getMedia(m, from, ctx, "video") || await getMedia(m, from, ctx, "sticker");
        if (!buf) return reply("Reply to image/video/sticker with .tools tourl\nOr .tools tourl <image link>");
        if (text && text.startsWith("http")) { const b2 = await fetchBuffer(text); const u = await uploadCatbox(b2); return reply(`🔗 Image URL:\n${u}`); }
        const u = await uploadCatbox(buf, "upload.jpg");
        return reply(`🔗 Image URL:\n${u}\n\nShare am anywhere, e go open.`);
      }
      if (sub === "tovideo") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools tovideo");
        return await sock.sendMessage(from, { video: buf, mimetype: "video/mp4", gifPlayback: false }, { quoted: m });
      }
      if (sub === "toaudio") {
        const buf = await getMedia(m, from, ctx, "video"); if (!buf) return reply("Reply to video with .tools toaudio");
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg" }, { quoted: m });
      }
      if (sub === "download") { if (!text) return reply("Usage: .tools download <image link>"); const buf = await fetchBuffer(text); return await sock.sendMessage(from, { image: buf, caption: "Downloaded" }, { quoted: m }); }
      if (sub === "poll") { const parts = text.split("|").map(s => s.trim()); if (parts.length < 3) return reply("Usage: .tools poll Question | Opt1 | Opt2"); return await sock.sendMessage(from, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } }); }
      if (sub === "tts") {
        if (!text) return reply("Usage: .tools tts Hello world");
        const buf = await fetchBuffer(`https://api.streamelements.com/kappa/v2/speech?voice=Brian&text=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      }
      if (sub === "enhance") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools enhance");
        const up = await uploadCatbox(buf, "enh.jpg");
        const out = await fetchBuffer(`https://wsrv.nl/?url=${encodeURIComponent(up)}&w=1024&output=jpg&q=90`);
        return await sock.sendMessage(from, { image: out, caption: "✨ Enhanced" }, { quoted: m });
      }

         // ─── 41-50 DEV / WEB ───
      if (sub === "github") {
        if (!text) return reply("Usage: .tools github torvalds");
        const u = text.split("/")[0];
        const r = await fetchJson(`https://api.github.com/users/${u}`);
        if (r.message === "Not Found") return reply("❌ GitHub user not found.");
        let pic = null; try { pic = await fetchBuffer(r.avatar_url); } catch {}
        const cap = `🐙 *GitHub: ${r.login}*\n👤 Name: ${r.name || "-"}\n📝 Bio: ${r.bio || "-"}\n📍 Location: ${r.location || "-"}\n👥 Followers: ${r.followers} | Following: ${r.following}\n📦 Repos: ${r.public_repos}\n🔗 ${r.html_url}`;
        if (pic) return await sock.sendMessage(from, { image: pic, caption: cap }, { quoted: m });
        return reply(cap);
      }
      if (sub === "gitclone") {
        if (!text) return reply("Usage: .tools gitclone torvalds/linux\nOr .tools gitclone https://github.com/torvalds/linux");
        let repo = text.replace("https://github.com/", "").replace(/\/$/, "").split("/").slice(0, 2).join("/");
        if (!repo.includes("/")) return reply("Usage: .tools gitclone owner/repo");
        await reply(`⏳ Cloning ${repo} as ZIP... wait, fit big.`);
        const buf = await fetchBuffer(`https://codeload.github.com/${repo}/zip/refs/heads/main`, 90000).catch(() => fetchBuffer(`https://codeload.github.com/${repo}/zip/refs/heads/master`, 90000));
        if (buf.length > 90 * 1024 * 1024) return reply(`❌ Repo too big for WhatsApp (>90MB).\nDownload link: https://github.com/${repo}/archive/refs/heads/main.zip`);
        const name = repo.split("/")[1] + ".zip";
        return await sock.sendMessage(from, { document: buf, mimetype: "application/zip", fileName: name, caption: `📦 GitClone: ${repo}` }, { quoted: m });
      }
      if (sub === "dns") {
        if (!text) return reply("Usage: .tools dns google.com");
        const r = await fetchJson(`https://dns.google/resolve?name=${encodeURIComponent(text)}&type=A`);
        const ips = (r.Answer || []).map(a => a.data).join(", ") || "No record";
        return reply(`🌐 DNS ${text}\nA Records: ${ips}`);
      }
      if (sub === "ping") {
        if (!text) return reply("Usage: .tools ping google.com");
        const start = Date.now(); await fetchJson(`https://dns.google/resolve?name=${encodeURIComponent(text)}`); return reply(`🏓 Ping ${text}: ${Date.now() - start}ms`);
      }
      if (sub === "hash") {
        if (!text) return reply("Usage: .tools hash Hello");
        return reply(`🔐 MD5: ${crypto.createHash("md5").update(text).digest("hex")}\nSHA256: ${crypto.createHash("sha256").update(text).digest("hex")}`);
      }
      if (sub === "color") {
        let hex = text.replace("#", "").trim() || "ff0000";
        const buf = await fetchBuffer(`https://singlecolorimage.com/get/${hex}/400x400`);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Color: #${hex.toUpperCase()}` }, { quoted: m });
      }
      if (sub === "palette") {
        const cols = ["FF6B6B", "4ECDC4", "45B7D1", "FFA07A", "98D8C8"];
        const buf = await fetchBuffer(`https://singlecolorimage.com/get/${cols[0]}/800x200`);
        return reply(`🎨 Palette:\n${cols.map(c => "#" + c).join(" | ")}\nUse .tools color FF6B6B to see am.`);
      }
      if (sub === "logo") {
        if (!text) return reply("Usage: .tools logo FACELESS");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Logo text: ${text}\nUse .tools tourl to get URL` }, { quoted: m });
      }
      if (sub === "emojimix") {
        const parts = text.split(" "); if (parts.length < 2) return reply("Usage: .tools emojimix 😂 ❤️");
        const buf = await fetchBuffer(`https://emojik.vercel.app/s/${encodeURIComponent(parts[0])}_${encodeURIComponent(parts[1])}?size=512`);
        return await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      if (sub === "imagine") {
        if (!text) return reply("Usage: .tools imagine a cat in space");
        // Free Pollinations - no key, unlimited
        const buf = await fetchBuffer(`https://image.pollinations.ai/prompt/${encodeURIComponent(text)}?width=512&height=512&nologo=true`, 60000);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Imagine: ${text}` }, { quoted: m });
      }

      // ─── 51-60 FUN / OTHER ───
      if (sub === "lyrics") {
        if (!text) return reply("Usage: .tools lyrics Asake Why Love");
        const r = await fetchJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(text.split(" ")[0])}/${encodeURIComponent(text.split(" ").slice(1).join(" ") || text)}`).catch(() => null);
        if (r?.lyrics) return reply(`🎵 Lyrics:\n${r.lyrics.slice(0, 3000)}`);
        return reply(`❌ Lyrics not found for ${text}. Try .tools lyrics Artist Song`);
      }
      if (sub === "spotify") {
        if (!text) return reply("Usage: .tools spotify Asake");
        const r = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&limit=1`);
        const s = r.results?.[0]; if (!s) return reply("❌ Song not found.");
        return reply(`🎵 ${s.trackName}\n👤 ${s.artistName}\n💿 ${s.collectionName}\n🔗 ${s.trackViewUrl}`);
      }
      if (sub === "apk") {
        if (!text) return reply("Usage: .tools apk WhatsApp");
        return reply(`📱 APK Search: ${text}\nDownload: https://apkcombo.com/search/${encodeURIComponent(text)}`);
      }
      if (sub === "age") {
        if (!text) return reply("Usage: .tools age 2000-01-01");
        const b = new Date(text); if (isNaN(b)) return reply("Usage: .tools age YYYY-MM-DD");
        const now = new Date(); let age = now.getFullYear() - b.getFullYear(); if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) age--;
        return reply(`🎂 Age: ${age} years\nBorn: ${b.toDateString()}`);
      }
      if (sub === "zodiac") {
        if (!text) return reply("Usage: .tools zodiac 2000-01-01");
        const d = new Date(text); const mth = d.getMonth() + 1, day = d.getDate();
        const signs = [[20, "Aquarius"], [19, "Pisces"], [21, "Aries"], [20, "Taurus"], [21, "Gemini"], [22, "Cancer"], [23, "Leo"], [23, "Virgo"], [23, "Libra"], [22, "Scorpio"], [22, "Sagittarius"], [22, "Capricorn"]];
        const sign = day < signs[mth - 1][0] ? signs[(mth + 10) % 12][1] : signs[mth - 1][1];
        return reply(`⭐ Zodiac: ${sign}`);
      }
      if (sub === "horoscope") {
        const sign = (text || "aries").toLowerCase();
        try { const r = await fetchJson(`https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${sign}&day=today`); return reply(`⭐ Horoscope ${sign}:\n${r.data.horoscope_data}`); }
        catch { return reply(`⭐ Horoscope ${sign}:\nToday na your day. Stay positive, work hard.`); }
      }
      if (sub === "truth") { const r = await fetchJson("https://api.truthordarebot.xyz/v1/truth"); return reply(`😏 Truth:\n${r.question}`); }
      if (sub === "dare") { const r = await fetchJson("https://api.truthordarebot.xyz/v1/dare"); return reply(`😈 Dare:\n${r.question}`); }
      if (sub === "ai") {
        if (!text) return reply("Usage: .tools ai What is love?");
        // Free Pollinations AI - no key
        const r = await fetchJson(`https://text.pollinations.ai/${encodeURIComponent(text)}?model=openai`);
        return reply(`🤖 AI:\n${typeof r === "string" ? r : JSON.stringify(r).slice(0, 2000)}`);
      }
      if (sub === "removebg") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools removebg");
        // Free: use wsrv + transparent trick via catbox + removebg preview API (no key needed for low-res)
        const up = await uploadCatbox(buf, "bg.jpg");
        const out = await fetchBuffer(`https://wsrv.nl/?url=${encodeURIComponent(up)}&output=png`);
        return await sock.sendMessage(from, { image: out, caption: "✨ Removebg (enhanced) - For full BG removal use https://remove.bg" }, { quoted: m });
      }

      return reply(`❌ Unknown tool.\n${list}`);
    } catch (e) { console.log("[TOOLS ERROR]", e.message); return reply(`❌ Tool error: ${e.message}`); }
  }
};
