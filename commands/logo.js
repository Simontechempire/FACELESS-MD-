"use strict";
// Commands/logo.js - FACELESS X MD - LOGO MAKER - FIXED FOR YOUR BOT
// .logo fire SIMON MD
// .logo1 SIMON MD - .logo10 SIMON MD also work (aliases)
// .logo neon SIMON MD

const axios = require("axios");

function getCmdName(m, args) {
  // Your handler does not pass command name, so read it from the raw message text
  const raw = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
  const first = raw.trim().split(/\s+/)[0] || "";
  return first.replace(/^[.!\/]/, "").toLowerCase();
}

module.exports = {
  name: "logo",
  aliases: [
    "logo1", "logo2", "logo3", "logo4", "logo5", "logo6", "logo7", "logo8", "logo9", "logo10",
    "logofire", "logogold", "logosilver", "logoneon", "logoblood", "logolava",
    "logoice", "logogalaxy", "logothunder", "logopubg", "logoff", "logoanime", "logomarvel",
    "logodc", "logogaming", "logo3d", "logoname", "logotext",
    "textpro1", "textpro2", "textpro3", "textpro4", "textpro5",
    "textpro6", "textpro7", "textpro8", "textpro9", "textpro10",
    "ephoto1", "ephoto2", "ephoto3", "ephoto4", "ephoto5",
    "banner", "thumbnail", "ytthumb", "cover", "gaminglogo"
  ],
  desc: "Make logo with text",
  category: "Maker",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const cmd = getCmdName(m, args);
    const STYLES = {
      logo1: "blackpink", logo2: "neon", logo3: "glitch", logo4: "bear", logo5: "futuristic",
      logo6: "3d", logo7: "fire", logo8: "matrix", logo9: "metallic", logo10: "horror",
      logofire: "fire", logogold: "golden", logosilver: "silver", logoneon: "neon",
      logoblood: "blood", logolava: "lava", logoice: "ice", logogalaxy: "galaxy",
      logothunder: "thunder", logopubg: "pubg", logoff: "ff", logoanime: "anime",
      logomarvel: "marvel", logodc: "dc", logogaming: "gaming", logo3d: "3d",
      logoname: "3d", logotext: "3d",
      textpro1: "blackpink", textpro2: "neon", textpro3: "glitch", textpro4: "bear", textpro5: "futuristic",
      textpro6: "3d", textpro7: "fire", textpro8: "matrix", textpro9: "metallic", textpro10: "horror",
      ephoto1: "3d", ephoto2: "neon", ephoto3: "fire", ephoto4: "golden", ephoto5: "galaxy",
      banner: "3d", thumbnail: "3d", ytthumb: "3d", cover: "3d", gaminglogo: "gaming"
    };

    // .logo fire TEXT -> style = fire, text = TEXT
    // .logo1 TEXT -> style from alias, text = TEXT
    let styleName = STYLES[cmd];
    let clean = "";

    if (cmd === "logo") {
      const maybeStyle = (args[0] || "").toLowerCase();
      const allStyles = ["blackpink", "neon", "glitch", "bear", "futuristic", "3d", "fire", "matrix", "metallic", "horror", "golden", "silver", "blood", "lava", "ice", "galaxy", "thunder", "pubg", "ff", "anime", "marvel", "dc", "gaming"];
      if (allStyles.includes(maybeStyle)) {
        styleName = maybeStyle;
        clean = args.slice(1).join(" ").trim();
      } else {
        styleName = "3d";
        clean = args.join(" ").trim();
      }
    } else {
      clean = args.join(" ").trim();
    }

    if (!clean) {
      return reply(
        `🎨 *LOGO MAKER*\n\n` +
        `Usage: .logo fire ${"YOUR NAME"}\n` +
        `Usage: .logo1 ${"YOUR NAME"}\n` +
        `Usage: .logo neon ${"YOUR NAME"}\n\n` +
        `Styles: fire, neon, gold, galaxy, ice, blood, lava, thunder, gaming, 3d, marvel, anime, pubg\n` +
        `Text max 20 chars`
      );
    }
    if (clean.length > 20) return reply("❌ Text too long, max 20 chars.");

    const BASE = "https://api.siputzx.my.id/api/textpro";
    const apiUrl = `${BASE}/${styleName}?text=${encodeURIComponent(clean)}`;

    try {
      const res = await axios.get(apiUrl, { responseType: "arraybuffer", timeout: 25000, validateStatus: () => true });
      const ctype = String(res.headers?.["content-type"] || "");
      if (res.status === 200 && ctype.includes("image") && res.data?.length > 1000) {
        return sock.sendMessage(from, {
          image: Buffer.from(res.data),
          caption: `🎨 *${cmd.toUpperCase()}*\n✍️ Text: ${clean}\nStyle: ${styleName}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      }
      console.log("[LOGO] Siputzx failed", cmd, res.status, ctype);
    } catch (e) { console.log("[LOGO] Siputzx error", e.message); }

    // Fallback - Pollinations
    try {
      const fallback = `https://image.pollinations.ai/prompt/${encodeURIComponent(styleName + " logo with text " + clean + ", high quality, centered")}?width=800&height=400&nologo=true`;
      const fres = await axios.get(fallback, { responseType: "arraybuffer", timeout: 25000, validateStatus: () => true });
      const ftype = String(fres.headers?.["content-type"] || "");
      if (fres.status === 200 && ftype.includes("image") && fres.data?.length > 1000) {
        return sock.sendMessage(from, {
          image: Buffer.from(fres.data),
          caption: `🎨 *${cmd.toUpperCase()}*\n✍️ Text: ${clean}\nStyle: ${styleName}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      }
    } catch {}

    return reply(`❌ Logo API down, try again later.\nCommand: ${cmd}\nText: ${clean}`);
  }
};
