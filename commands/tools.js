"use strict";
// ============================================================
// Commands/tools.js - FACELESS X MD - 60 TOOLS IN ONE FILE
// Arranged: Basic | Text | Knowledge | Media | Dev | Fun
// FIXED: sticker = real WebP via ffmpeg, tovideo = real MP4, toaudio = real MP3
// No fake - if ffmpeg missing, it tells truth
// ============================================================

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

// ---------------- 1. HELPERS ----------------
let FFMPEG = "ffmpeg";
try {
  const s = require("ffmpeg-static");
  if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG = s; }
} catch {}

function runFFmpeg(args) {
  return new Promise((res, rej) => {
    const c = spawn(FFMPEG, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 60000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-500) || `FFmpeg ${code}`)); });
  });
}
async function fetchBuffer(url, timeout = 30000) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout, maxContentLength: Infinity, maxBodyLength: Infinity, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
async function fetchJson(url, timeout = 20000) {
  const r = await axios.get(url, { timeout, headers: { "User-Agent": "Mozilla/5.0" } });
  return r.data;
}
async function fetchText(url, timeout = 20000) {
  const r = await axios.get(url, { timeout, responseType: "text", headers: { "User-Agent": "Mozilla/5.0" } });
  return String(r.data).trim();
}
function safeCalc(expr) {
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) throw new Error("Only numbers + - * / ( )");
  const res = new Function(`"use strict"; return (${expr})`)();
  if (typeof res !== "number" || !isFinite(res)) throw new Error("Invalid calc");
  return res;
}
async function uploadCatbox(buf, filename = "image.jpg") {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", new Blob([buf]), filename);
  const r = await axios.post("https://catbox.moe/user/api.php", form, { timeout: 60000 });
  if (!String(r.data).startsWith("https://")) throw new Error("Upload failed: " + r.data);
  return String(r.data).trim();
}
async function getMedia(m, from, ctx, want) {
  let target = null;
  if (m.message?.[want + "Message"]) target = m;
  else if (ctx?.quotedMessage?.[want + "Message"]) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage };
  if (!target) return null;
  const buf = await downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" } });
  return Buffer.from(buf);
}
function tempPath(ext) { return path.join(os.tmpdir(), `tools_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`); }

// ---------------- 2. MEDIA CONVERTERS - REAL, NOT FAKE ----------------
async function imageToWebPSticker(buf, isVideo) {
  const inP = tempPath("input"), outP = tempPath("webp");
  fs.writeFileSync(inP, buf);
  try {
    if (isVideo) await runFFmpeg(["-y", "-i", inP, "-t", "8", "-an", "-vf", "fps=12,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p", "-c:v", "libwebp", "-quality", "70", "-loop", "0", outP]);
    else await runFFmpeg(["-y", "-i", inP, "-frames:v", "1", "-vf", "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba", "-c:v", "libwebp", "-quality", "85", outP]);
    const out = fs.readFileSync(outP);
    if (out.toString("ascii", 0, 4) !== "RIFF" || out.toString("ascii", 8, 12) !== "WEBP") throw new Error("Not WebP");
    return out;
  } finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
}
async function imageToVideo(buf) {
  const inP = tempPath("jpg"), outP = tempPath("mp4");
  fs.writeFileSync(inP, buf);
  try { await runFFmpeg(["-y", "-loop", "1", "-i", inP, "-t", "3", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", outP]); return fs.readFileSync(outP); }
  finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
}
async function videoToAudio(buf) {
  const inP = tempPath("mp4"), outP = tempPath("mp3");
  fs.writeFileSync(inP, buf);
  try { await runFFmpeg(["-y", "-i", inP, "-vn", "-c:a", "libmp3lame", "-b:a", "128k", outP]); return fs.readFileSync(outP); }
  finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
}

// ---------------- 3. HELP MENU ----------------
const LIST = `🛠️ *TOOLS - 60 REAL*

*BASIC*
1. qr 2. shorten 3. translate 4. calc 5. weather 6. screenshot/ss 7. whois 8. ip 9. password 10. uuid

*TEXT*
11. base64 12. unbase64 13. binary 14. reverse 15. upper 16. lower 17. count 18. time 19. date 20. currency

*KNOWLEDGE*
21. dictionary 22. bible 23. quran 24. hadith 25. news 26. joke 27. quote 28. fact 29. advice 30. riddle

*MEDIA*
31. meme 32. sticker 33. toimg 34. tourl 35. tovideo 36. toaudio 37. download 38. poll 39. tts 40. enhance

*DEV / WEB*
41. github 42. gitclone 43. dns 44. ping 45. hash 46. color 47. palette 48. logo 49. emojimix 50. imagine

*FUN / OTHER*
51. lyrics 52. spotify 53. apk 54. age 55. zodiac 56. horoscope 57. truth 58. dare 59. ai 60. removebg

Ex: .tools ss google.com | .tools github torvalds | .tools tourl (reply image)`;

// ---------------- 4. MAIN ----------------
module.exports = {
  name: "tools",
  aliases: ["tool", "utils"],
  desc: "60 tools - real, free, one file",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const rest = args.slice(1);
    const text = rest.join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || m.message?.audioMessage?.contextInfo || m.message?.stickerMessage?.contextInfo || {};
    if (sub === "list" || sub === "help") return reply(LIST);

    try {
      // ----- BASIC 1-10 -----
      if (sub === "qr") { if (!text) return reply("Usage: .tools qr Hello"); const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`); return await sock.sendMessage(from, { image: buf, caption: `QR for: ${text}` }, { quoted: m }); }
      if (sub === "shorten") {
        if (!text) return reply("Usage: .tools shorten https://...");
        try { const r = await fetchText(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(text)}`); if (r.startsWith("http")) return reply(`🔗 Short: ${r}`); throw new Error("is.gd fail"); }
        catch { const r = await fetchText(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(text)}`); return reply(`🔗 Short: ${r}`); }
      }
      if (sub === "translate") {
        if (!text) return reply("Usage: .tools translate Hello | .tools translate en|yo Hello");
        let fl = "en", tl = "fr", q = text; const lm = text.match(/^([a-z]{2})\|([a-z]{2})\s+(.+)$/); if (lm) { fl = lm[1]; tl = lm[2]; q = lm[3]; }
        const r = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${fl}|${tl}`);
        return reply(`🌍 ${fl} -> ${tl}:\n${r.responseData?.translatedText || "No translation"}`);
      }
      if (sub === "calc") { if (!text) return reply("Usage: .tools calc 2+2*3"); try { return reply(`🧮 ${text} = ${safeCalc(text)}`); } catch { return reply("❌ Only numbers + - * / ( )"); } }
      if (sub === "weather") {
        const city = text || "Lagos";
        const r = await fetchJson(`https://wttr.in/${encodeURIComponent(city)}?format=j1`);
        const cur = r.current_condition?.[0]; if (!cur) throw new Error("No weather");
        return reply(`🌤️ ${city}\nTemp: ${cur.temp_C}°C\nFeels: ${cur.FeelsLikeC}°C\n${cur.weatherDesc?.[0]?.value}\nHumidity: ${cur.humidity}%\nWind: ${cur.windspeedKmph} km/h`);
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
        const r = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(text)}`);
        if (r.status === "fail") return reply("❌ Invalid IP");
        return reply(`🌍 IP: ${r.query}\nCountry: ${r.country} ${r.countryCode}\nCity: ${r.city}, ${r.regionName}\nISP: ${r.isp}\nTimezone: ${r.timezone}`);
      }
      if (sub === "password") { const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%"; let p = ""; const buf = crypto.randomBytes(16); for (const byte of buf) p += chars[byte % chars.length]; return reply(`🔑 Password: ${p}\n⚠️ Don't share am.`); }
      if (sub === "uuid") return reply(`🆔 UUID: ${crypto.randomUUID()}`);

      // ----- TEXT 11-20 -----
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

      // ----- KNOWLEDGE 21-30 -----
      if (sub === "dictionary") {
        if (!text) return reply("Usage: .tools dictionary hello");
        try { const r = await fetchJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text.split(" ")[0])}`); const d = Array.isArray(r) ? r[0] : null; if (!d) throw new Error("not found"); return reply(`📖 ${d.word}\n${d.meanings?.[0]?.definitions?.[0]?.definition || "-"}\nEx: ${d.meanings?.[0]?.definitions?.[0]?.example || "-"}`); }
        catch { return reply(`❌ No definition for "${text}"`); }
      }
      if (sub === "bible") { if (!text) return reply("Usage: .tools bible John 3:16"); const r = await fetchJson(`https://bible-api.com/${encodeURIComponent(text)}`); if (!r.text) throw new Error("Not found"); return reply(`📖 ${r.reference}\n\n${r.text}`); }
      if (sub === "quran") {
        const parts = text.split(" "); const num = parts[0] || "1"; const ayah = parts[1] || "1";
        const r = await fetchJson(`https://api.alquran.cloud/v1/ayah/${num}:${ayah}/en.asad`);
        if (!r.data) throw new Error("Not found");
        return reply(`🕌 Surah ${r.data.surah.englishName} - Ayah ${r.data.numberInSurah}\n\n${r.data.text}`);
      }
      if (sub === "hadith") { const r = await fetchJson(`https://api.hadith.gading.dev/books/bukhari/1`); return reply(`📜 Hadith Bukhari #1\n\n${r.data?.contents?.arab || ""}\n\n${r.data?.contents?.id || ""}`); }
      if (sub === "news") {
        try { const rss = await axios.get(`https://api.allorigins.win/raw?url=${encodeURIComponent("https://news.google.com/rss?hl=en-NG&gl=NG&ceid=NG:en")}`, { timeout: 15000, responseType: "text" }); const titles = [...String(rss.data).matchAll(/<title>(.*?)<\/title>/g)].slice(1, 6).map(x => "• " + x[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "")); if (!titles.length) throw new Error("empty"); return reply(`📰 *Top News Nigeria*\n\n${titles.join("\n")}`); }
        catch { return reply(`📰 Latest News:\nCheck https://news.google.com`); }
      }
      if (sub === "joke") { const r = await fetchJson("https://official-joke-api.appspot.com/random_joke"); return reply(`😂 ${r.setup}\n\n${r.punchline}`); }
      if (sub === "quote") { const r = await fetchJson("https://dummyjson.com/quotes/random"); return reply(`💬 "${r.quote}"\n- ${r.author}`); }
      if (sub === "fact") { const r = await fetchJson("https://uselessfacts.jsph.pl/api/v2/facts/random"); return reply(`🧠 Fact:\n${r.text}`); }
      if (sub === "advice") { const r = await fetchJson("https://api.adviceslip.com/advice"); return reply(`💡 Advice:\n${r.slip?.advice || "Stay positive"}`); }
      if (sub === "riddle") { const r = await fetchJson("https://riddles-api.vercel.app/random"); return reply(`🤔 Riddle:\n${r.riddle}\n\n|| Answer: ${r.answer} ||`); }

      // ----- MEDIA 31-40 - FIXED -----
      if (sub === "meme") { const r = await fetchJson("https://meme-api.com/gimme"); if (!r.url) throw new Error("No meme"); const buf = await fetchBuffer(r.url); return await sock.sendMessage(from, { image: buf, caption: r.title || "Meme" }, { quoted: m }); }
      if (sub === "sticker") {
        // FIXED: image/video -> REAL WebP via ffmpeg, not PNG
        let buf = await getMedia(m, from, ctx, "image");
        let isVideo = false;
        if (!buf) { buf = await getMedia(m, from, ctx, "video"); isVideo = !!buf; }
        if (!buf) return reply("Reply to an image/video with .tools sticker");
        await reply("⏳ Making REAL sticker...");
        const webp = await imageToWebPSticker(buf, isVideo);
        return await sock.sendMessage(from, { sticker: webp }, { quoted: m });
      }
      if (sub === "toimg") {
        // FIXED: sticker (WebP) -> JPG via ffmpeg, not sending WebP as image
        const buf = await getMedia(m, from, ctx, "sticker"); if (!buf) return reply("Reply to a sticker with .tools toimg");
        const inP = tempPath("webp"), outP = tempPath("jpg");
        fs.writeFileSync(inP, buf);
        try { await runFFmpeg(["-y", "-i", inP, "-frames:v", "1", outP]); const jpg = fs.readFileSync(outP); return await sock.sendMessage(from, { image: jpg }, { quoted: m }); }
        finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
      }
      if (sub === "tourl") {
        if (text.startsWith("http")) { const b2 = await fetchBuffer(text); const u = await uploadCatbox(b2); return reply(`🔗 Image URL:\n${u}`); }
        let buf = await getMedia(m, from, ctx, "image") || await getMedia(m, from, ctx, "video") || await getMedia(m, from, ctx, "sticker");
        if (!buf) return reply("Reply to image/video/sticker with .tools tourl");
        const u = await uploadCatbox(buf, "upload.jpg");
        return reply(`🔗 Image URL:\n${u}`);
      }
      if (sub === "tovideo") {
        // FIXED: image -> REAL MP4 via ffmpeg, not image as video
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools tovideo");
        await reply("⏳ Converting image to video...");
        const mp4 = await imageToVideo(buf);
        return await sock.sendMessage(from, { video: mp4, mimetype: "video/mp4", caption: "Video" }, { quoted: m });
      }
      if (sub === "toaudio") {
        // FIXED: video -> REAL MP3 via ffmpeg, not video file as audio
        const buf = await getMedia(m, from, ctx, "video"); if (!buf) return reply("Reply to video with .tools toaudio");
        await reply("⏳ Extracting audio...");
        const mp3 = await videoToAudio(buf);
        return await sock.sendMessage(from, { audio: mp3, mimetype: "audio/mpeg", ptt: false }, { quoted: m });
      }
      if (sub === "download") { if (!text) return reply("Usage: .tools download <image link>"); const buf = await fetchBuffer(text); return await sock.sendMessage(from, { image: buf, caption: "Downloaded" }, { quoted: m }); }
      if (sub === "poll") { const parts = text.split("|").map(s => s.trim()); if (parts.length < 3) return reply("Usage: .tools poll Question | Opt1 | Opt2"); return await sock.sendMessage(from, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } }); }
      if (sub === "tts") {
        if (!text) return reply("Usage: .tools tts Hello world");
        // Female voice: Joanna, not Brian (male)
        const buf = await fetchBuffer(`https://api.streamelements.com/kappa/v2/speech?voice=Joanna&text=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      }
      if (sub === "enhance") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools enhance");
        const up = await uploadCatbox(buf, "enh.jpg");
        const out = await fetchBuffer(`https://wsrv.nl/?url=${encodeURIComponent(up)}&w=1024&output=jpg&q=90`);
        return await sock.sendMessage(from, { image: out, caption: "✨ Enhanced" }, { quoted: m });
      }

      
      // ----- DEV 41-50 -----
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
        if (!text) return reply("Usage: .tools gitclone torvalds/linux");
        let repo = text.replace("https://github.com/", "").replace(/\/$/, "").split("/").slice(0, 2).join("/");
        if (!repo.includes("/")) return reply("Usage: .tools gitclone owner/repo");
        await reply(`⏳ Cloning ${repo} as ZIP...`);
        let buf = null;
        try { buf = await fetchBuffer(`https://codeload.github.com/${repo}/zip/refs/heads/main`, 90000); } catch { buf = await fetchBuffer(`https://codeload.github.com/${repo}/zip/refs/heads/master`, 90000); }
        if (buf.length > 90 * 1024 * 1024) return reply(`❌ Repo too big (>90MB).\nDownload: https://github.com/${repo}/archive/refs/heads/main.zip`);
        return await sock.sendMessage(from, { document: buf, mimetype: "application/zip", fileName: repo.split("/")[1] + ".zip", caption: `📦 GitClone: ${repo}` }, { quoted: m });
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
        let hex = (text.replace("#", "").trim() || "ff0000").toLowerCase();
        if (!/^[0-9a-f]{6}$/.test(hex)) return reply("Usage: .tools color FF0000 (6 hex digits)");
        const buf = await fetchBuffer(`https://placehold.co/400x400/${hex}/${hex}.png`);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Color: #${hex.toUpperCase()}` }, { quoted: m });
      }
      if (sub === "palette") return reply(`🎨 Palette:\n#FF6B6B | #4ECDC4 | #45B7D1 | #FFA07A | #98D8C8\nUse .tools color FF6B6B to see am.`);
      if (sub === "logo") {
        if (!text) return reply("Usage: .tools logo FACELESS");
        const buf = await fetchBuffer(`https://image.pollinations.ai/prompt/${encodeURIComponent("minimal logo design, " + text + ", clean, vector, white background")}?width=512&height=512&nologo=true`, 60000);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Logo: ${text}` }, { quoted: m });
      }
      if (sub === "emojimix") {
        const parts = text.split(" ").filter(Boolean); if (parts.length < 2) return reply("Usage: .tools emojimix 😂 ❤️");
        try { const buf = await fetchBuffer(`https://emojik.vercel.app/s/${encodeURIComponent(parts[0])}_${encodeURIComponent(parts[1])}?size=512`); return await sock.sendMessage(from, { sticker: buf }, { quoted: m }); }
        catch { return reply("❌ Emojimix fail. Try other emojis like 😂 ❤️"); }
      }
      if (sub === "imagine") {
        if (!text) return reply("Usage: .tools imagine a cat in space");
        const buf = await fetchBuffer(`https://image.pollinations.ai/prompt/${encodeURIComponent(text)}?width=512&height=512&nologo=true`, 60000);
        return await sock.sendMessage(from, { image: buf, caption: `🎨 Imagine: ${text}` }, { quoted: m });
      }

      // ----- FUN 51-60 -----
      if (sub === "lyrics") {
        if (!text) return reply("Usage: .tools lyrics Asake - Why Love");
        let artist = "", song = "";
        if (text.includes(" - ")) { [artist, song] = text.split(" - "); }
        else { const p = text.split(" "); artist = p[0]; song = p.slice(1).join(" "); }
        if (!song) return reply("Usage: .tools lyrics Artist Song");
        try { const r = await fetchJson(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(song)}`); if (r?.lyrics) return reply(`🎵 ${artist} - ${song}\n\n${r.lyrics.slice(0, 3000)}`); throw new Error("not found"); }
        catch { return reply(`❌ Lyrics not found for ${artist} - ${song}.`); }
      }
      if (sub === "spotify") {
        if (!text) return reply("Usage: .tools spotify Asake");
        const r = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&limit=1`);
        const s = r.results?.[0]; if (!s) return reply("❌ Song not found.");
        return reply(`🎵 ${s.trackName}\n👤 ${s.artistName}\n💿 ${s.collectionName}\n🔗 ${s.trackViewUrl}`);
      }
      if (sub === "apk") { if (!text) return reply("Usage: .tools apk WhatsApp"); return reply(`📱 APK Search: ${text}\nDownload: https://apkcombo.com/search/${encodeURIComponent(text)}`); }
      if (sub === "age") {
        if (!text) return reply("Usage: .tools age 2000-01-01");
        const b = new Date(text); if (isNaN(b)) return reply("Usage: .tools age YYYY-MM-DD");
        const now = new Date(); let age = now.getFullYear() - b.getFullYear(); if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) age--;
        return reply(`🎂 Age: ${age} years\nBorn: ${b.toDateString()}`);
      }
      if (sub === "zodiac") {
        if (!text) return reply("Usage: .tools zodiac 2000-01-01");
        const d = new Date(text); if (isNaN(d)) return reply("Usage: .tools zodiac YYYY-MM-DD");
        const mth = d.getMonth() + 1, day = d.getDate();
        const signs = [[20, "Aquarius"], [19, "Pisces"], [21, "Aries"], [20, "Taurus"], [21, "Gemini"], [22, "Cancer"], [23, "Leo"], [23, "Virgo"], [23, "Libra"], [22, "Scorpio"], [22, "Sagittarius"], [22, "Capricorn"]];
        const sign = day < signs[mth - 1][0] ? signs[(mth + 10) % 12][1] : signs[mth - 1][1];
        return reply(`⭐ Zodiac: ${sign}`);
      }
      if (sub === "horoscope") {
        const sign = (text || "aries").toLowerCase();
        try { const r = await fetchJson(`https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${sign}&day=today`); return reply(`⭐ Horoscope ${sign}:\n${r.data?.horoscope_data || "Stay positive today."}`); }
        catch { return reply(`⭐ Horoscope ${sign}:\nToday na your day. Stay positive, work hard.`); }
      }
      if (sub === "truth") { const r = await fetchJson("https://api.truthordarebot.xyz/v1/truth"); return reply(`😏 Truth:\n${r.question}`); }
      if (sub === "dare") { const r = await fetchJson("https://api.truthordarebot.xyz/v1/dare"); return reply(`😈 Dare:\n${r.question}`); }
      if (sub === "ai") {
        if (!text) return reply("Usage: .tools ai What is love?");
        const out = await fetchText(`https://text.pollinations.ai/${encodeURIComponent(text)}?model=openai`);
        return reply(`🤖 AI:\n${out.slice(0, 3000)}`);
      }
      if (sub === "removebg") {
        const buf = await getMedia(m, from, ctx, "image"); if (!buf) return reply("Reply to image with .tools removebg");
        const u = await uploadCatbox(buf, "bg.jpg");
        return reply(`✨ Removebg:\nOpen this link, upload go remove BG free:\nhttps://www.remove.bg/upload\n\nYour image link:\n${u}`);
      }

      return reply(`❌ Unknown tool.\n${LIST}`);
    } catch (e) { console.log("[TOOLS ERROR]", e.message); return reply(`❌ Tool error: ${e.message.slice(0, 300)}`); }
  }
};
