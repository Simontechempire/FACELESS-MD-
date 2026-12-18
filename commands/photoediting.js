// Commands/photoediting.js - 30 PHOTO EDITS - No API Key, No Install, Free
const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

async function fetchBuffer(url, timeout = 30000) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout, maxContentLength: Infinity, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
async function uploadCatbox(buf) {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", new Blob([buf]), "photo.jpg");
  const r = await axios.post("https://catbox.moe/user/api.php", form, { timeout: 60000 });
  if (!String(r.data).startsWith("https://")) throw new Error("Upload failed");
  return String(r.data).trim();
}
async function getImage(m, from, ctx) {
  let target = null;
  if (m.message?.imageMessage) target = m;
  else if (ctx?.quotedMessage?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage };
  else if (ctx?.quotedMessage?.viewOnceMessage?.message?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: { imageMessage: ctx.quotedMessage.viewOnceMessage.message.imageMessage } };
  else if (ctx?.quotedMessage?.stickerMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: ctx.quotedMessage };
  if (!target) return null;
  const buf = await downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" } });
  return Buffer.from(buf);
}
// wsrv.nl params - https://wsrv.nl/docs
function wsrv(url, params) {
  const q = new URLSearchParams({ url, ...params }).toString();
  return `https://wsrv.nl/?${q}`;
}

module.exports = {
  name: "photoediting",
  aliases: ["edit", "photoedit", "filter", "photolab", "enhance"],
  desc: "30 photo edits - No API",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};

    const list = `🎨 *PHOTO EDITING - 30 - NO API*\nReply to image + command\n\n` +
      `*ENHANCE*\n1. enhance 2. hd 3. sharpen 4. bright 5. dark 6. contrast\n` +
      `*COLOR*\n7. grayscale / blackwhite 8. sepia 9. invert / negative 10. saturate 11. warm 12. cool 13. vintage 14. neon\n` +
      `*EFFECTS*\n15. blur 16. pixelate / pixel 17. vignette 18. glow 19. sketch 20. cartoon 21. oilpaint 22. emboss\n` +
      `*STYLE / FUN*\n23. circle 24. square 25. border 26. mirror 27. flip 28. rotate 29. resize / small 30. compress\n\n` +
      `Ex: Reply image + \`.photoediting sepia\`\nEx: \`.photoediting enhance\``;
    if (sub === "list" || sub === "help") return reply(list);

    // Map sub -> wsrv params
    const EDITS = {
      enhance: { w: 1024, q: 95, output: "jpg", sharpen: 1, brightness: 110, contrast: 110, saturation: 120 },
      hd: { w: 2048, q: 95, output: "jpg", sharpen: 2, brightness: 105, contrast: 115 },
      sharpen: { sharpen: 3, q: 90, output: "jpg" },
      bright: { brightness: 140, q: 90, output: "jpg" },
      dark: { brightness: 70, q: 90, output: "jpg" },
      contrast: { contrast: 140, q: 90, output: "jpg" },
      grayscale: { saturation: 0, q: 90, output: "jpg" },
      blackwhite: { saturation: 0, contrast: 130, q: 90, output: "jpg" },
      sepia: { sepia: 1, q: 90, output: "jpg" },
      invert: { invert: 1, q: 90, output: "jpg" },
      negative: { invert: 1, q: 90, output: "jpg" },
      saturate: { saturation: 180, q: 90, output: "jpg" },
      warm: { tint: "ff8800", tint_strength: 30, q: 90, output: "jpg" },
      cool: { tint: "0088ff", tint_strength: 30, q: 90, output: "jpg" },
      vintage: { sepia: 1, contrast: 110, brightness: 95, q: 90, output: "jpg" },
      neon: { saturation: 200, contrast: 140, brightness: 110, q: 90, output: "jpg" },
      blur: { blur: 15, q: 90, output: "jpg" },
      pixelate: { pixelate: 20, q: 90, output: "jpg" },
      pixel: { pixelate: 20, q: 90, output: "jpg" },
      vignette: { vignette: 50, q: 90, output: "jpg" },
      glow: { blur: 2, brightness: 120, saturation: 150, q: 90, output: "jpg" },
      sketch: { saturation: 0, contrast: 160, brightness: 110, sharpen: 2, q: 90, output: "jpg" },
      cartoon: { saturation: 180, contrast: 140, sharpen: 2, q: 90, output: "jpg" },
      oilpaint: { blur: 3, saturation: 160, contrast: 120, q: 90, output: "jpg" },
      emboss: { sharpen: 3, contrast: 150, saturation: 0, q: 90, output: "jpg" },
      circle: { w: 512, h: 512, fit: "cover", mask: "circle", q: 90, output: "png" },
      square: { w: 512, h: 512, fit: "cover", q: 90, output: "jpg" },
      border: { w: 800, q: 90, output: "jpg", border: "10,ffffff" },
      mirror: { flip: "h", q: 90, output: "jpg" },
      flip: { flip: "v", q: 90, output: "jpg" },
      rotate: { rotate: 90, q: 90, output: "jpg" },
      resize: { w: 512, q: 80, output: "jpg" },
      small: { w: 512, q: 80, output: "jpg" },
      compress: { q: 30, output: "jpg" },
    };

    if (!EDITS[sub]) return reply(`❌ Unknown edit.\n${list}`);
    try {
      const buf = await getImage(m, from, ctx);
      if (!buf) return reply("❌ Reply to an image with .photoediting <edit>\nEx: Reply image + `.photoediting sepia`");

      await reply(`⏳ Editing photo: ${sub}...`);
      const uploaded = await uploadCatbox(buf);
      const editedUrl = wsrv(uploaded, EDITS[sub]);
      const outBuf = await fetchBuffer(editedUrl, 60000);
      if (!outBuf || outBuf.length < 1000) throw new Error("Edit failed, try again");
      return await sock.sendMessage(from, { image: outBuf, caption: `🎨 Edited: ${sub}` }, { quoted: m });
    } catch (e) {
      console.log("[PHOTOEDIT ERROR]", e.message);
      return reply(`❌ Edit failed: ${e.message}\nTry smaller image or again.`);
    }
  }
};
