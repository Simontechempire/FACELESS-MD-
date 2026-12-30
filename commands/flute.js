"use strict";
// FACELESS MD - FLUTE
// .flute - Info | .fluteweb - Get HTML Flute Dashboard
// HTML DASHBOARD IS INSIDE THIS FILE - FLUTE WITH SOUND

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Flute</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:10px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .controls{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}
  button{background:#00ff88;color:#000;border:none;padding:10px 18px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:14px}
  button.secondary{background:#333;color:#fff}
  button.active{background:#fff}
  #songName{font-size:16px;margin:6px 0;min-height:22px;color:#00ff88}
  .flute{width:100%;max-width:520px;height:90px;background:linear-gradient(90deg,#d2a679,#a67c52);border-radius:40px;position:relative;display:flex;align-items:center;justify-content:space-evenly;margin:20px 0;border:3px solid #333}
  .hole{width:52px;height:52px;background:#111;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:13px;cursor:pointer;border:3px solid #000}
  .hole.active{background:#00ff88;color:#000;transform:scale(1.15)}
  .hole span{font-size:10px;color:#aaa}
  .notes{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:520px}
  .notes button{background:#1e1e1e;color:#fff;font-size:18px;padding:14px 18px}
  .notes button:hover{background:#00ff88;color:#000}
  .volume{margin:8px 0;display:flex;align-items:center;gap:10px}
  input[type=range]{width:150px}
  .songs{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:520px}
  .songs button{background:#1e1e1e;color:#fff}
  .info{background:#1e1e1e;border-radius:12px;padding:12px;max-width:520px;width:100%;font-size:13px;line-height:1.7;margin-top:10px;text-align:center}
  .wave{width:100%;max-width:520px;height:50px;background:#1e1e1e;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:28px;letter-spacing:8px;margin:10px 0}
</style>
</head>
<body>
<div class="header"><h1>🎶 FLUTE</h1><p>FACELESS MD - Play Flute</p></div>
<div class="controls">
  <button id="fluteBtn" class="active" onclick="setSound('flute')">🎶 Flute</button>
  <button id="recorderBtn" onclick="setSound('recorder')">🎵 Recorder</button>
  <button id="bansuriBtn" onclick="setSound('bansuri')">🇮🇳 Bansuri</button>
</div>
<div class="volume">🔊 Volume <input type="range" min="0" max="100" value="80" id="vol" oninput="setVolume(this.value)"> <span id="volVal">80%</span></div>
<div id="songName">Cover holes to play 👇 Tap holes or notes</div>
<div class="wave" id="wave">🎶 🎵 🎶</div>
<div class="flute" id="flute">
  <div class="hole" data-note="C5" onclick="playHole('C5')">C5</div>
  <div class="hole" data-note="D5" onclick="playHole('D5')">D5</div>
  <div class="hole" data-note="E5" onclick="playHole('E5')">E5</div>
  <div class="hole" data-note="F5" onclick="playHole('F5')">F5</div>
  <div class="hole" data-note="G5" onclick="playHole('G5')">G5</div>
  <div class="hole" data-note="A5" onclick="playHole('A5')">A5</div>
  <div class="hole" data-note="B5" onclick="playHole('B5')">B5</div>
  <div class="hole" data-note="C6" onclick="playHole('C6')">C6</div>
</div>
<div class="notes">
  <button onclick="playHole('C5')">C5</button>
  <button onclick="playHole('D5')">D5</button>
  <button onclick="playHole('E5')">E5</button>
  <button onclick="playHole('F5')">F5</button>
  <button onclick="playHole('G5')">G5</button>
  <button onclick="playHole('A5')">A5</button>
  <button onclick="playHole('B5')">B5</button>
  <button onclick="playHole('C6')">C6</button>
</div>
<div class="songs">
  <button onclick="playSong('happy')">🎂 Happy Birthday</button>
  <button onclick="playSong('twinkle')">⭐ Twinkle</button>
  <button onclick="playSong('amazing')">🙏 Amazing Grace</button>
  <button onclick="playSong('nigeria')">🇳🇬 Anthem</button>
  <button onclick="playSong('mary')">🐑 Mary Lamb</button>
</div>
<div class="info"><b>Keyboard:</b><br>A S D F G H J K = C5 D5 E5 F5 G5 A5 B5 C6<br>Hold / Tap holes to play like real flute</div>
<script>
let audioCtx=null, soundType="flute", volume=0.8;
function getCtx(){ if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==="suspended") audioCtx.resume(); return audioCtx; }
function setSound(t){ soundType=t; ["fluteBtn","recorderBtn","bansuriBtn"].forEach(id=>document.getElementById(id).classList.remove("active")); document.getElementById(t==="flute"?"fluteBtn":t==="recorder"?"recorderBtn":"bansuriBtn").classList.add("active"); }
function setVolume(v){ volume=v/100; document.getElementById("volVal").textContent=v+"%"; }
const NOTES={ C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880.00, B5:987.77, C6:1046.50 };
function playHole(note){
  let ctx=getCtx(), freq=NOTES[note];
  let osc=ctx.createOscillator(), gain=ctx.createGain(), osc2=ctx.createOscillator(), gain2=ctx.createGain();
  osc.type = soundType==="flute" ? "sine" : soundType==="recorder" ? "triangle" : "sine";
  osc.frequency.value=freq;
  osc2.type="sine"; osc2.frequency.value=freq*2;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime+0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+1.2);
  gain2.gain.setValueAtTime(volume*0.15, ctx.currentTime);
  gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+0.8);
  osc.connect(gain); gain.connect(ctx.destination);
  osc2.connect(gain2); gain2.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime+1.2);
  osc2.start(); osc2.stop(ctx.currentTime+0.8);
  document.getElementById("songName").textContent="Playing: "+note+" 🎶";
  document.getElementById("wave").textContent="🎶 ".repeat(3)+note+" 🎶";
  let el=document.querySelector('[data-note="'+note+'"]');
  if(el){ el.classList.add("active"); setTimeout(()=>el.classList.remove("active"),350); }
}
const SONGS={
  happy: ["C5","C5","D5","C5","F5","E5","C5","C5","D5","C5","G5","F5"],
  twinkle: ["C5","C5","G5","G5","A5","A5","G5","F5","F5","E5","E5","D5","D5","C5"],
  amazing: ["C5","E5","G5","C6","G5","E5","C5","E5","G5","A5","G5"],
  nigeria: ["C5","E5","G5","C6","G5","E5","C5","D5","E5","F5","G5"],
  mary: ["E5","D5","C5","D5","E5","E5","E5","D5","D5","D5","E5","G5","G5"],
};
function playSong(name){
  let song=SONGS[name];
  let names={happy:"Happy Birthday 🎂",twinkle:"Twinkle ⭐",amazing:"Amazing Grace 🙏",nigeria:"Nigeria Anthem 🇳🇬",mary:"Mary Had a Lamb 🐑"};
  document.getElementById("songName").textContent="Playing: "+names[name]+"...";
  song.forEach((n,i)=> setTimeout(()=>playHole(n), i*450));
}
document.addEventListener("keydown", e=>{
  let map={a:"C5",s:"D5",d:"E5",f:"F5",g:"G5",h:"A5",j:"B5",k:"C6"};
  if(map[e.key.toLowerCase()]) playHole(map[e.key.toLowerCase()]);
});
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "flute",
  aliases: ["flute","fluteweb","bansuri"],
  desc: "Flute Music + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".fluteweb" || raw === ".flute dashboard" || raw === ".flute html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "flute.html",
        mimetype: "text/html",
        caption: `╭─〔 FLUTE DASHBOARD 🎶 〕─⬢\n┊ HTML Dashboard inside flute.js\n┊ Download and open in browser\n┊ Play Flute with Sound\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".flute") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 FLUTE 🎶 〕─⬢\n┊ Play Flute with Sound\n┊\n┊ .fluteweb - Get HTML Flute Dashboard\n┊ Download flute.html → Open in browser → Play\n┊\n┊ Features: Flute / Recorder / Bansuri sounds, 8 Holes, Auto Songs, Keyboard A-K\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
