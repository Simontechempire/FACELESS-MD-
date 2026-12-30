"use strict";
// FACELESS MD - GUITAR
// .guitar - Info | .guitarweb - Get HTML Guitar Dashboard
// HTML DASHBOARD IS INSIDE THIS FILE - GUITAR WITH SOUND

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Guitar</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:10px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .controls{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}
  button{background:#00ff88;color:#000;border:none;padding:10px 18px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:14px}
  button.secondary{background:#333;color:#fff}
  button.active{background:#fff}
  #songName{font-size:16px;margin:6px 0;min-height:22px;color:#00ff88}
  .guitar{width:100%;max-width:500px;background:#8b5a2b;border-radius:16px;padding:18px;margin:12px 0;position:relative}
  .neck{width:100%;background:#d2a679;border-radius:10px;padding:10px}
  .string-row{display:flex;align-items:center;gap:6px;margin:6px 0}
  .string-label{width:30px;font-weight:bold;font-size:14px;color:#000}
  .fret{flex:1;height:38px;background:#fff;border:1px solid #ccc;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:13px;color:#333;cursor:pointer}
  .fret:hover{background:#00ff88}
  .fret.active{background:#00ff88;color:#000;font-weight:bold}
  .chords{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:500px}
  .chords button{background:#1e1e1e;color:#fff;font-size:16px;padding:14px 20px}
  .chords button:hover{background:#00ff88;color:#000}
  .strum{width:100%;max-width:500px;height:90px;background:#1e1e1e;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;margin:10px 0;border:2px dashed #555}
  .strum:active{background:#00ff88;color:#000}
  .songs{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:500px}
  .songs button{background:#1e1e1e;color:#fff}
  .volume{margin:8px 0;display:flex;align-items:center;gap:10px}
  input[type=range]{width:150px}
  .info{background:#1e1e1e;border-radius:12px;padding:12px;max-width:500px;width:100%;font-size:13px;line-height:1.7;margin-top:10px;text-align:center}
</style>
</head>
<body>
<div class="header"><h1>🎸 GUITAR</h1><p>FACELESS MD - Play Guitar</p></div>
<div class="controls">
  <button id="acousticBtn" class="active" onclick="setSound('acoustic')">🎸 Acoustic</button>
  <button id="electricBtn" onclick="setSound('electric')">⚡ Electric</button>
  <button id="bassBtn" onclick="setSound('bass')">🎵 Bass</button>
</div>
<div class="volume">🔊 Volume <input type="range" min="0" max="100" value="80" id="vol" oninput="setVolume(this.value)"> <span id="volVal">80%</span></div>
<div id="songName">Tap a chord or strum 👇</div>
<div class="chords">
  <button onclick="playChord('C')">C</button>
  <button onclick="playChord('D')">D</button>
  <button onclick="playChord('E')">E</button>
  <button onclick="playChord('F')">F</button>
  <button onclick="playChord('G')">G</button>
  <button onclick="playChord('A')">A</button>
  <button onclick="playChord('Am')">Am</button>
  <button onclick="playChord('Em')">Em</button>
</div>
<div class="guitar">
  <div class="neck" id="neck"></div>
</div>
<div class="strum" onclick="strumAll()">👆 STRUM ALL 🎶</div>
<div class="songs">
  <button onclick="playSong('happy')">🎂 Happy Birthday</button>
  <button onclick="playSong('twinkle')">⭐ Twinkle</button>
  <button onclick="playSong('amazing')">🙏 Amazing Grace</button>
  <button onclick="playSong('nigeria')">🇳🇬 Anthem</button>
</div>
<div class="info"><b>How to play:</b><br>Tap Chord buttons • Tap frets • Tap STRUM • Use keyboard 1-8 for chords</div>
<script>
let audioCtx=null, soundType="acoustic", volume=0.8, currentChord="C";
function getCtx(){ if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==="suspended") audioCtx.resume(); return audioCtx; }
function setSound(t){ soundType=t; ["acousticBtn","electricBtn","bassBtn"].forEach(id=>document.getElementById(id).classList.remove("active")); document.getElementById(t==="acoustic"?"acousticBtn":t==="electric"?"electricBtn":"bassBtn").classList.add("active"); }
function setVolume(v){ volume=v/100; document.getElementById("volVal").textContent=v+"%"; }
const CHORDS={
  C:[261.63,329.63,392.00,523.25],
  D:[293.66,369.99,440.00,587.33],
  E:[329.63,415.30,493.88,659.25],
  F:[349.23,440.00,523.25,698.46],
  G:[392.00,493.88,587.33,783.99],
  A:[440.00,554.37,659.25,880.00],
  Am:[440.00,523.25,659.25,880.00],
  Em:[329.63,392.00,493.88,659.25],
};
const STRINGS=["E","A","D","G","B","e"];
const FRETS=["Open","1","2","3","4","5"];
function playFreq(freq, delay=0){
  let ctx=getCtx();
  let osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.type = soundType==="acoustic" ? "triangle" : soundType==="electric" ? "sawtooth" : "sine";
  osc.frequency.value=freq;
  let t=ctx.currentTime+delay;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t+1.0);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t); osc.stop(t+1.0);
}
function playChord(name){
  currentChord=name;
  document.getElementById("songName").textContent="Playing Chord: "+name+" 🎸";
  CHORDS[name].forEach((f,i)=> playFreq(f, i*0.08));
}
function strumAll(){ playChord(currentChord); document.getElementById("songName").textContent="Strumming: "+currentChord+" 🎶"; }
function buildNeck(){
  let neck=document.getElementById("neck"); neck.innerHTML="";
  STRINGS.forEach((s,si)=>{
    let row=document.createElement("div"); row.className="string-row";
    let label=document.createElement("div"); label.className="string-label"; label.textContent=s; row.appendChild(label);
    FRETS.forEach((f,fi)=>{
      let fret=document.createElement("div"); fret.className="fret"; fret.textContent=f;
      fret.onclick=()=>{
        let base=[82.41,110.00,146.83,196.00,246.94,329.63][si];
        let freq=base * Math.pow(2, fi/12);
        playFreq(freq);
        document.getElementById("songName").textContent="Playing: String "+s+" Fret "+f+" 🎵";
        fret.classList.add("active"); setTimeout(()=>fret.classList.remove("active"),300);
      };
      row.appendChild(fret);
    });
    neck.appendChild(row);
  });
}
const SONGS={
  happy: ["C","C","G","G","A","A","G"],
  twinkle: ["C","C","G","G","A","A","G","F","F","E","E","D","D","C"],
  amazing: ["C","G","C","G","A","G","E","C"],
  nigeria: ["C","E","G","C","G","E","C","D","E"],
};
function playSong(name){
  let song=SONGS[name];
  let names={happy:"Happy Birthday 🎂",twinkle:"Twinkle ⭐",amazing:"Amazing Grace 🙏",nigeria:"Nigeria Anthem 🇳🇬"};
  document.getElementById("songName").textContent="Playing: "+names[name]+"...";
  song.forEach((ch,i)=> setTimeout(()=>playChord(ch), i*500));
}
document.addEventListener("keydown", e=>{
  let map={"1":"C","2":"D","3":"E","4":"F","5":"G","6":"A","7":"Am","8":"Em"};
  if(map[e.key]) playChord(map[e.key]);
});
buildNeck();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "guitar",
  aliases: ["guitar","guitarweb","guitarist"],
  desc: "Guitar Music + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".guitarweb" || raw === ".guitar dashboard" || raw === ".guitar html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "guitar.html",
        mimetype: "text/html",
        caption: `╭─〔 GUITAR DASHBOARD 🎸 〕─⬢\n┊ HTML Dashboard inside guitar.js\n┊ Download and open in browser\n┊ Play Guitar with Sound\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".guitar") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 GUITAR 🎸 〕─⬢\n┊ Play Guitar with Sound\n┊\n┊ .guitarweb - Get HTML Guitar Dashboard\n┊ Download guitar.html → Open in browser → Play\n┊\n┊ Features: Acoustic / Electric / Bass, Chords C D E F G A Am Em, Fret Board, Strum, Auto Songs\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
