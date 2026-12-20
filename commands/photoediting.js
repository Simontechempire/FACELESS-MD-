"use strict";
// Commands/photoediting.js - FACELESS X MD - FIXED
// Real image processing via Catbox + wsrv.nl - Real wsrv params

async function fetchBuffer(url, timeout=60000){
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout), headers:{"User-Agent":"Mozilla/5.0"} });
  if(!res.ok) throw new Error(`Image server returned HTTP ${res.status}`);
  const ct = res.headers.get("content-type")||"";
  if(!ct.startsWith("image/")) throw new Error("Image server did not return an image.");
  const buf = Buffer.from(await res.arrayBuffer());
  if(!buf.length || buf.length > 15*1024*1024) throw new Error("Invalid or oversized edited image.");
  return buf;
}
async function uploadCatbox(buffer){
  const form = new FormData();
  form.append("reqtype","fileupload");
  form.append("fileToUpload", new Blob([buffer],{type:"image/jpeg"}), "photo.jpg");
  const res = await fetch("https://catbox.moe/user/api.php", { method:"POST", body:form, signal:AbortSignal.timeout(60000) });
  if(!res.ok) throw new Error(`Catbox upload failed: HTTP ${res.status}`);
  const result=(await res.text()).trim();
  if(!/^https:\/\/files\.catbox\.moe\//i.test(result)) throw new Error("Catbox returned invalid URL.");
  return result;
}
function unwrapMessage(message){
  if(!message) return null;
  const wrappers=["ephemeralMessage","viewOnceMessage","viewOnceMessageV2","viewOnceMessageV2Extension","documentWithCaptionMessage"];
  let cur=message;
  for(let i=0;i<8;i++){
    let changed=false;
    for(const w of wrappers){ if(cur?.[w]?.message){ cur=cur[w].message; changed=true; break; } }
    if(!changed) break;
  }
  return cur;
}
// FIXED: use sock.downloadMediaMessage, not Baileys helper
async function getImage(sock,m){
  const direct=unwrapMessage(m?.message);
  let target=null;
  if(direct?.imageMessage || direct?.stickerMessage){
    target={ key:m.key, message:direct };
  } else {
    const ctx = direct?.extendedTextMessage?.contextInfo || direct?.imageMessage?.contextInfo || direct?.videoMessage?.contextInfo;
    if(!ctx?.quotedMessage) return null;
    const quoted=unwrapMessage(ctx.quotedMessage);
    if(!quoted?.imageMessage && !quoted?.stickerMessage) return null;
    target={ key:{ remoteJid:m.key.remoteJid, id:ctx.stanzaId, participant:ctx.participant, fromMe:false }, message:quoted };
  }
  const buf = await sock.downloadMediaMessage(target, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
  const result=Buffer.from(buf);
  if(!result.length) throw new Error("Downloaded image is empty.");
  if(result.length > 15*1024*1024) throw new Error("Image too large. Max 15 MB.");
  return result;
}
function wsrv(url, params){
  const q=new URLSearchParams({ url, ...Object.fromEntries(Object.entries(params).map(([k,v])=>[k,String(v)])) });
  return `https://wsrv.nl/?${q.toString()}`;
}

// FIXED: Real wsrv.nl params - https://wsrv.nl/docs
// w,h,fit,output,q,blur,sharpen,contrast,brightness,saturation,filter,tint,flip,flop,rotation
const EDITS = {
  enhance: { w:1024, sharpen:2, contrast:10, brightness:5, saturation:20, output:"jpg", q:95 },
  hd: { w:2048, sharpen:3, contrast:10, output:"jpg", q:95 },
  sharpen: { sharpen:3, output:"jpg", q:95 },
  bright: { brightness:30, output:"jpg", q:90 },
  dark: { brightness:-30, output:"jpg", q:90 },
  contrast: { contrast:40, output:"jpg", q:90 },
  grayscale: { filter:"greyscale", output:"jpg", q:90 },
  blackwhite: { filter:"greyscale", contrast:60, output:"jpg", q:90 },
  sepia: { filter:"sepia", output:"jpg", q:90 },
  invert: { filter:"negate", output:"jpg", q:90 },
  negative: { filter:"negate", output:"jpg", q:90 },
  saturate: { saturation:100, output:"jpg", q:90 },
  warm: { tint:"ff8800", output:"jpg", q:90 },
  cool: { tint:"0088ff", output:"jpg", q:90 },
  vintage: { filter:"sepia", contrast:10, brightness:-5, output:"jpg", q:90 },
  neon: { saturation:100, contrast:40, output:"jpg", q:90 },
  blur: { blur:15, output:"jpg", q:90 },
  glow: { blur:2, brightness:20, saturation:50, output:"jpg", q:90 },
  sketch: { filter:"greyscale", contrast:65, sharpen:3, output:"jpg", q:90 },
  cartoon: { saturation:80, contrast:40, sharpen:2, output:"jpg", q:90 },
  oilpaint: { blur:3, saturation:60, contrast:20, output:"jpg", q:90 },
  emboss: { filter:"greyscale", contrast:70, sharpen:3, output:"jpg", q:90 },
  circle: { w:512, h:512, fit:"cover", mask:"circle", output:"png" },
  square: { w:512, h:512, fit:"cover", output:"jpg", q:90 },
  mirror: { flop:1, output:"jpg", q:90 },
  flip: { flip:1, output:"jpg", q:90 },
  rotate: { rotation:90, output:"jpg", q:90 },
  resize: { w:512, output:"jpg", q:85 },
  small: { w:512, output:"jpg", q:80 },
  compress: { q:30, output:"jpg" },
};
const UNSUPPORTED = ["pixelate","pixel","vignette","border"];

module.exports = {
  name: "photoediting",
  aliases: ["edit","photoedit","filter","photolab","enhance"],
  desc: "Photo editing using real image processing - FIXED",
  category: "Media",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a?.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const o=c||{}; args=o.args||[]; from=o.from||m?.key?.remoteJid; reply=o.reply; }
    if(!sock||!m||!from) throw new Error("Invalid command context.");
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});

    const sub=String(args[0]||"list").toLowerCase();
    const list = `🎨 *FACELESS PHOTO EDITING*\n\nReply to an image or send an image with the command.\n\n*ENHANCEMENT*\n1. enhance 2. hd 3. sharpen 4. bright 5. dark 6. contrast\n\n*COLOR*\n7. grayscale 8. blackwhite 9. sepia 10. invert 11. negative 12. saturate 13. warm 14. cool 15. vintage 16. neon\n\n*EFFECTS*\n17. blur 18. glow 19. sketch 20. cartoon 21. oilpaint 22. emboss\n\n*STYLE*\n23. circle 24. square 25. mirror 26. flip 27. rotate 28. resize 29. small 30. compress\n\n*NOT AVAILABLE*\npixelate, vignette, border\n\n*USAGE*\n.photoediting sepia\n.photoediting enhance\n.photoediting circle\n\nReply to an image with any command.\n\n© 2026 FACELESS TECH`;
    if(sub==="list"||sub==="help") return reply(list);
    if(UNSUPPORTED.includes(sub)) return reply(`❌ "${sub}" is not supported by the current image processor.\n\nI won't return an unedited image and pretend the effect worked.`);
    const preset=EDITS[sub];
    if(!preset) return reply(`❌ Unknown edit: ${sub}\n\n${list}`);
    try{
      const image=await getImage(sock,m);
      if(!image) return reply("❌ Send an image or reply directly to an image.\n\nExample: .photoediting sepia");
      await reply(`⏳ Processing image: ${sub}...`);
      const uploadedUrl=await uploadCatbox(image);
      const editedUrl=wsrv(uploadedUrl, preset);
      const output=await fetchBuffer(editedUrl);
      await sock.sendMessage(from, { image:output, mimetype: preset.output==="png"?"image/png":"image/jpeg", caption:`🎨 *PHOTO EDITED SUCCESSFULLY*\n\nEffect: ${sub}\nPowered by FACELESS TECH` }, {quoted:m});
    }catch(e){
      console.error("[PHOTOEDIT ERROR]", e.stack||e.message);
      return reply(`❌ *PHOTO EDITING FAILED*\n\n${String(e.message||"Unknown").slice(0,300)}\n\nPlease try again with a smaller image.`);
    }
  }
};
