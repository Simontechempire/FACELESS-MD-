const fs = require("fs");
const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const crypto = require("crypto");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
function safeCalc(expr) {
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) throw new Error("Only numbers + - * / ( )");
  // No eval - use Function with strict + no access to globals
  const fn = new Function(`"use strict"; return (${expr})`);
  const res = fn();
  if (typeof res !== "number" || !isFinite(res)) throw new Error("Invalid calc");
  return res;
}
module.exports = {
  name: "tools",
  aliases: ["tool", "utils"],
  desc: "30 tools - real file, not link",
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
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};
    const list = `🛠️ *TOOLS - 30*\n\n1. .tools qr <text>\n2. .tools shorten <link>\n3. .tools translate <text>\n4. .tools calc 2+2\n5. .tools weather Lagos\n6. .tools screenshot <link>\n7. .tools whois <domain>\n8. .tools ip <ip>\n9. .tools password\n10. .tools uuid\n11. .tools base64 <text>\n12. .tools unbase64 <code>\n13. .tools binary <text>\n14. .tools reverse <text>\n15. .tools upper <text>\n16. .tools lower <text>\n17. .tools count <text>\n18. .tools time\n19. .tools date\n20. .tools currency 100 USD to NGN\n21. .tools dictionary <word>\n22. .tools bible John 3:16\n23. .tools news\n24. .tools joke\n25. .tools quote\n26. .tools meme\n27. .tools sticker\n28. .tools toimg\n29. .tools download <link>\n30. .tools poll <q> | opt1 | opt2`;
    if (sub === "list" || sub === "help") return reply(list);
    try {
      if (sub === "qr") {
        if (!text) return reply("Usage: .tools qr Hello");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `QR for: ${text}` }, { quoted: m });
      }
      if (sub === "shorten") {
        if (!text) return reply("Usage: .tools shorten https://...");
        const r = await axios.get(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(text)}`, { timeout: 15000 });
        return reply(`🔗 Short: ${r.data}`);
      }
      if (sub === "translate") {
        if (!text) return reply("Usage: .tools translate Hello\nDefault: English -> French. Use .tools translate en|yo Hello for Yoruba");
        // Support lang: .tools translate en|yo Hello
        let fromLang = "en", toLang = "fr", q = text;
        const langMatch = text.match(/^([a-z]{2})\|([a-z]{2})\s+(.+)$/);
        if (langMatch) { fromLang = langMatch[1]; toLang = langMatch[2]; q = langMatch[3]; }
        const r = await axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${fromLang}|${toLang}`, { timeout: 15000 });
        return reply(`🌍 ${fromLang} -> ${toLang}:\n${r.data.responseData.translatedText}`);
      }
      if (sub === "calc") {
        if (!text) return reply("Usage: .tools calc 2+2*3");
        try { const res = safeCalc(text); return reply(`🧮 ${text} = ${res}`); } catch { return reply("❌ Only numbers + - * / ( )"); }
      }
      if (sub === "weather") {
        const city = text || "Lagos";
        const r = await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=%C+%t+%h+%w`, { timeout: 15000 });
        return reply(`🌤️ Weather in ${city}:\n${r.data}`);
      }
      if (sub === "screenshot") {
        if (!text) return reply("Usage: .tools screenshot https://google.com");
        const buf = await fetchBuffer(`https://image.thum.io/get/width/800/${text}`);
        return await sock.sendMessage(from, { image: buf, caption: `Screenshot: ${text}` }, { quoted: m });
      }
      if (sub === "whois") {
        if (!text) return reply("Usage: .tools whois google.com");
        // FIX: who-dat dead -> use whoisjson free (no key for basic) + fallback
        try {
          const r = await axios.get(`https://www.whoisxmlapi.com/whoisserver/WhoisService?apiKey=at_demo&domainName=${encodeURIComponent(text)}&outputFormat=JSON`, { timeout: 15000 });
          const w = r.data?.WhoisRecord;
          if (w) return reply(`🌐 Domain: ${w.domainName}\nRegistrar: ${w.registrarName || "?"}\nCreated: ${w.createdDate || "?"}\nExpires: ${w.expiresDate || "?"}`);
          throw new Error("No data");
        } catch { return reply(`🌐 Whois for ${text}:\nCheck https://who.is/whois/${text}`); }
      }
      if (sub === "ip") {
        if (!text) return reply("Usage: .tools ip 8.8.8.8");
        const r = await axios.get(`http://ip-api.com/json/${text}`, { timeout: 15000 });
        return reply(`🌍 IP: ${r.data.query}\nCountry: ${r.data.country}\nCity: ${r.data.city}\nISP: ${r.data.isp}`);
      }
      if (sub === "password") {
        const buf = crypto.randomBytes(12);
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
        let p = "";
        for (const byte of buf) p += chars[byte % chars.length];
        return reply(`🔑 Password: ${p}\n⚠️ Don't share am. Change am after use.`);
      }
      if (sub === "uuid") { return reply(`🆔 UUID: ${crypto.randomUUID()}`); }
      if (sub === "base64") { if (!text) return reply("Usage: .tools base64 Hello"); return reply(`🔐 Base64:\n${Buffer.from(text).toString("base64")}`); }
      if (sub === "unbase64") {
        if (!text) return reply("Usage: .tools unbase64 aGVsbG8=");
        try { return reply(`🔓 Decoded:\n${Buffer.from(text, "base64").toString("utf8")}`); } catch { return reply("❌ Invalid base64"); }
      }
      if (sub === "binary") { if (!text) return reply("Usage: .tools binary Hello"); return reply(text.split("").map(ch => ch.charCodeAt(0).toString(2).padStart(8, "0")).join(" ")); }
      if (sub === "reverse") { if (!text) return reply("Usage: .tools reverse Hello"); return reply(text.split("").reverse().join("")); }
      if (sub === "upper") { if (!text) return reply("Usage: .tools upper Hello"); return reply(text.toUpperCase()); }
      if (sub === "lower") { if (!text) return reply("Usage: .tools lower Hello"); return reply(text.toLowerCase()); }
      if (sub === "count") { if (!text) return reply("Usage: .tools count Hello"); return reply(`🔢 Chars: ${text.length}\nWords: ${text.split(/\s+/).filter(Boolean).length}\nLines: ${text.split("\n").length}`); }
      if (sub === "time") { return reply(`⏰ Time: ${new Date().toLocaleTimeString("en-NG", { timeZone: "Africa/Lagos" })}\nDate: ${new Date().toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" })}`); }
      if (sub === "date") { return reply(`📅 ${new Date().toDateString()}`); }
      if (sub === "currency") {
        const parts = text.split(" ");
        const amt = parseFloat(parts[0]), fromC = (parts[1] || "").toUpperCase(), toC = (parts[3] || "").toUpperCase();
        if (!amt || !fromC || !toC) return reply("Usage: .tools currency 100 USD to NGN");
        // FIX: exchangerate-api v4 dead -> use open.er-api.com (free, no key)
        const r = await axios.get(`https://open.er-api.com/v6/latest/${fromC}`, { timeout: 15000 });
        const rate = r.data?.rates?.[toC];
        if (!rate) return reply("❌ Currency not found. Use USD, EUR, NGN, GBP...");
        return reply(`💱 ${amt} ${fromC} = ${(amt * rate).toFixed(2)} ${toC}\nRate: 1 ${fromC} = ${rate} ${toC}`);
      }
      if (sub === "dictionary") {
        if (!text) return reply("Usage: .tools dictionary hello");
        const r = await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text.split(" ")[0])}`, { timeout: 15000 });
        const d = r.data[0];
        return reply(`📖 ${d.word}\n${d.meanings[0].definitions[0].definition}`);
      }
      if (sub === "bible") {
        if (!text) return reply("Usage: .tools bible John 3:16");
        const r = await axios.get(`https://bible-api.com/${encodeURIComponent(text)}`, { timeout: 15000 });
        return reply(`📖 ${r.data.reference}\n\n${r.data.text}`);
      }
      if (sub === "news") { return reply(`📰 Latest News:\nCheck https://news.google.com for latest news.`); }
      if (sub === "joke") {
        const r = await axios.get("https://official-joke-api.appspot.com/random_joke", { timeout: 15000 });
        return reply(`😂 ${r.data.setup}\n\n${r.data.punchline}`);
      }
      if (sub === "quote") {
        // FIX: quotable dead -> dummyjson quotes (free)
        const r = await axios.get("https://dummyjson.com/quotes/random", { timeout: 15000 });
        return reply(`💬 "${r.data.quote}"\n- ${r.data.author}`);
      }
      if (sub === "meme") {
        const r = await axios.get("https://meme-api.com/gimme", { timeout: 15000 });
        const buf = await fetchBuffer(r.data.url);
        return await sock.sendMessage(from, { image: buf, caption: r.data.title }, { quoted: m });
      }
      if (sub === "sticker") {
        const q = ctx.quotedMessage; let target = null;
        if (m.message?.imageMessage) target = m;
        else if (q?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q };
        if (!target) return reply("Reply to an image with .tools sticker");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { sticker: Buffer.from(buf) }, { quoted: m });
      }
      if (sub === "toimg") {
        const q = ctx.quotedMessage; let target = null;
        if (m.message?.stickerMessage) target = m;
        else if (q?.stickerMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q };
        if (!target) return reply("Reply to a sticker with .tools toimg");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { image: Buffer.from(buf) }, { quoted: m });
      }
      if (sub === "download") {
        if (!text) return reply("Usage: .tools download <image link>");
        const buf = await fetchBuffer(text);
        return await sock.sendMessage(from, { image: buf, caption: "Downloaded" }, { quoted: m });
      }
      if (sub === "poll") {
        const parts = text.split("|").map(s => s.trim());
        if (parts.length < 3) return reply("Usage: .tools poll Question | Opt1 | Opt2");
        return await sock.sendMessage(from, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } });
      }
      return reply(`❌ Unknown tool.\n${list}`);
    } catch (e) { console.log("[TOOLS ERROR]", e.message); return reply(`❌ Tool error: ${e.message}`); }
  }
};
