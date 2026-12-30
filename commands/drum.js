"use strict";
// FACELESS MD - DRUM KIT
// .drum - Info | .drumweb - Get HTML Drum Dashboard
// HTML DASHBOARD IS INSIDE THIS FILE - DRUM WITH SOUND

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Drum Kit</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:10px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .controls{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}
  button{background:#00ff88;color:#000;border:none;padding:10px 18px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:14px}
  button.secondary{background:#333;color:#fff}
  button.active{background:#fff}
  #songName{font-size:16px;margin:6px 0;min-height:22px;color:#00ff88}
  .kit{width:100%;max-width:520px;background:#1e1e1e;border-radius:16px;padding:18px;margin:12px 0}
  .row{display:flex;gap:10px;justify-content:center;margin:10px 0}
  .pad{flex:1;min-width:90px;height:90px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;font-size:28px;border:3px solid #333;transition:0.1s}
  .pad small{font-size:11px;margin-top:4px}
  .pad.kick{background:#ff4757} .pad.snare{background:#ffa502} .pad.hihat{background:#2ed573} .pad.tom1{background:#1e90ff} .pad.tom2{background:#9b59b6} .pad.crash{background:#f1c40f;color:#000} .pad.clap{background:#e84393} .pad.cowbell{background:#00cec9;color:#000}
  .pad.active{transform:scale(0.92);outline:3px solid #fff}
  .volume{margin:8px 0;display:flex;align-items:center;gap:10px}
  input[type=range]{width:150px}
  .beats{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:520px}
  .beats button{background:#1e1e1e;color:#fff}
  .beats button:hover{background:#00ff88;color:#000}
  .record{width:100%;max-width:520px;background:#1e1e1e;border-radius:12px;padding:12px;margin-top:10px;text-align:center}
  .record button{margin:4px}
  .info{background:#1e1e1e;border-radius:12px;padding:12px;max-width:520px;width:100%;font-size:13px;line-height:1.7;margin-top:10px;text-align:center}
  .visual{width:100%;max-width:520px;height:60px;background:#1e1e1e;border-radius:12px;margin:10px 0;display:flex;align-items:flex-end;gap:3px;padding:8px;overflow:hidden}
  .bar{flex:1;background:#00ff88;border-radius:4px;min-height:4px;transition:0.2s}
</style>
</head>
<body>
<div class="header"><h1>🥁 DRUM KIT</h1><p>FACELESS MD - Play Drums</p></div>
<div class="controls">
  <button id="kitBtn" class="active" onclick="setKit('kit')">🥁 Kit</button>
  <button id="afroBtn" onclick="setKit('afro')">🇳🇬 Afrobeat</button>
  <button id="trapBtn" onclick="setKit('trap')">🔥 Trap</button>
  <button class="secondary" onclick="toggleMetronome()">Metronome: <span id="metroState">OFF</span></button>
</div>
<div class="volume">🔊 Volume <input type="range" min="0" max="100" value="80" id="vol" oninput="setVolume(this.value)"> <span id="volVal">80%</span> | BPM <input type="range" min="60" max="180" value="120" id="bpm" oninput="setBpm(this.value)"> <span id="bpmVal">120</span></div>
<div id="songName">Tap pads or use keyboard 👇</div>
<div class="visual" id="visual"></div>
<div class="kit">
  <div class="row">
    <div class="pad crash" data-sound="crash" onclick="playSound('crash')">💥<small>Crash - T</small></div>
    <div class="pad hihat" data-sound="hihat" onclick="playSound('hihat')">🎩<small>Hi-Hat - H</small></div>
    <div class="pad cowbell" data-sound="cowbell" onclick="playSound('cowbell')">🔔<small>Cowbell - B</small></div>
  </div>
  <div class="row">
    <div class="pad tom1" data-sound="tom1" onclick="playSound('tom1')">🥁<small>Tom 1 - Q</small></div>
    <div class="pad snare" data-sound="snare" onclick="playSound('snare')">🥁<small>Snare - S</small></div>
    <div class="pad tom2" data-sound="tom2" onclick="playSound('tom2')">🥁<small>Tom 2 - W</small></div>
  </div>
  <div class="row">
    <div class="pad kick" data-sound="kick" onclick="playSound('kick')">🦶<small>Kick - Space / K</small></div>
    <div class="pad clap" data-sound="clap" onclick="playSound('clap')">👏<small>Clap - C</small></div>
  </div>
</div>
<div class="beats">
  <button onclick="playBeat('afro')">🇳🇬 Afrobeat Beat</button>
  <button onclick="playBeat('trap')">🔥 Trap Beat</button>
  <button onclick="playBeat('hiphop')">🎤 Hip-Hop Beat</button>
  <button onclick="playBeat('gospel')">🙏 Gospel Beat</button>
</div>
<div class="record">
  <button onclick="startRec()">🔴 Record</button>
  <button class="secondary" onclick="stopRec()">⏹️ Stop</button>
  <button onclick="playRec()">▶️ Play Recording</button>
  <span id="recState"></span>
</div>
<div class="info"><b>Keyboard:</b><br>K / Space = Kick • S = Snare • H = Hi-Hat • T = Crash • Q/W = Toms • C = Clap • B = Cowbell</div>
<script>
let audioCtx=null, volume=0.8, kit="kit", bpm=120, metroOn=false, metroInterval=null, recording=false, recStart=0, recNotes=[];
function getCtx(){ if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==="suspended") audioCtx.resume(); return audioCtx; }
function setKit(k){ kit=k; ["kitBtn","afroBtn","trapBtn"].forEach(id=>document.getElementById(id).classList.remove("active")); document.getElementById(k==="kit"?"kitBtn":k==="afro"?"afroBtn":"trapBtn").classList.add("active"); }
function setVolume(v){ volume=v/100; document.getElementById("volVal").textContent=v+"%"; }
function setBpm(v){ bpm=v; document.getElementById("bpmVal").textContent=v; if(metroOn){ clearInterval(metroInterval); startMetro(); } }
function toggleMetronome(){ metroOn=!metroOn; document.getElementById("metroState").textContent=metroOn?"ON":"OFF"; if(metroOn) startMetro(); else clearInterval(metroInterval); }
function startMetro(){ clearInterval(metroInterval); metroInterval=setInterval(()=>playSound("hihat", true), 60000/bpm); }
function visualBeat(){ let v=document.getElementById("visual"); let bar=document.createElement("div"); bar.className="bar"; bar.style.height=Math.floor(Math.random()*50+10)+"px"; v.appendChild(bar); if(v.children.length>40) v.removeChild(v.firstChild); }
function playSound(name, isMetro){
  let ctx=getCtx();
  let t=ctx.currentTime;
  let osc=ctx.createOscillator(), gain=ctx.createGain(), noise=null;
  if(name==="kick"){
    osc.type="sine"; osc.frequency.setValueAtTime(150,t); osc.frequency.exponentialRampToValueAtTime(40,t+0.15);
    gain.gain.setValueAtTime(volume,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.3);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t+0.3);
  } else if(name==="snare"||name==="clap"){
    let bufferSize=ctx.sampleRate*0.2; let buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate); let data=buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++) data[i]=Math.random()*2-1;
    let src=ctx.createBufferSource(); src.buffer=buffer;
    let filter=ctx.createBiquadFilter(); filter.type="highpass"; filter.frequency.value=1000;
    gain.gain.setValueAtTime(volume*0.7,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.2);
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start(t);
  } else if(name==="hihat"){
    let bufferSize=ctx.sampleRate*0.05; let buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate); let data=buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++) data[i]=Math.random()*2-1;
    let src=ctx.createBufferSource(); src.buffer=buffer;
    let filter=ctx.createBiquadFilter(); filter.type="highpass"; filter.frequency.value=7000;
    gain.gain.setValueAtTime(volume*0.5,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.05);
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start(t);
  } else if(name==="crash"){
    let bufferSize=ctx.sampleRate*0.5; let buffer=ctx.createBuffer(1,bufferSize,ctx.sampleRate); let data=buffer.getChannelData(0);
    for(let i=0;i<bufferSize;i++) data[i]=(Math.random()*2-1)*(1-i/bufferSize);
    let src=ctx.createBufferSource(); src.buffer=buffer;
    let filter=ctx.createBiquadFilter(); filter.type="highpass"; filter.frequency.value=5000;
    gain.gain.setValueAtTime(volume*0.6,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.5);
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start(t);
  } else if(name==="cowbell"){
    osc.type="square"; osc.frequency.value=800; gain.gain.setValueAtTime(volume*0.4,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.15); osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t+0.15);
  } else { // toms
    osc.type="sine"; osc.frequency.setValueAtTime(name==="tom1"?200:150,t); osc.frequency.exponentialRampToValueAtTime(80,t+0.2); gain.gain.setValueAtTime(volume,t); gain.gain.exponentialRampToValueAtTime(0.001,t+0.25); osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t+0.25);
  }
  if(!isMetro){
    document.getElementById("songName").textContent="Playing: "+name+" 🥁";
    visualBeat();
    let el=document.querySelector('[data-sound="'+name+'"]'); if(el){ el.classList.add("active"); setTimeout(()=>el.classList.remove("active"),150); }
    if(recording) recNotes.push({sound:name, time:Date.now()-recStart});
  }
}
const BEATS={
  afro: ["kick","hihat","snare","hihat","kick","kick","hihat","snare","cowbell","hihat"],
  trap: ["kick","hihat","hihat","snare","hihat","hihat","kick","hihat","snare","hihat"],
  hiphop: ["kick","hihat","snare","hihat","kick","hihat","snare","hihat"],
  gospel: ["kick","snare","hihat","kick","snare","crash","kick","snare","hihat"],
};
function playBeat(name){
  document.getElementById("songName").textContent="Playing Beat: "+name+"...";
  BEATS[name].forEach((s,i)=> setTimeout(()=>playSound(s), i*250));
}
function startRec(){ recording=true; recStart=Date.now(); recNotes=[]; document.getElementById("recState").textContent="🔴 Recording..."; }
function stopRec(){ recording=false; document.getElementById("recState").textContent="Saved "+recNotes.length+" notes"; }
function playRec(){ if(!recNotes.length) return; document.getElementById("songName").textContent="Playing your recording..."; recNotes.forEach(n=> setTimeout(()=>playSound(n.sound), n.time)); }
document.addEventListener("keydown", e=>{
  let map={k:"kick"," ":"kick",s:"snare",h:"hihat",t:"crash",q:"tom1",w:"tom2",c:"clap",b:"cowbell"};
  let key=e.key.toLowerCase();
  if(map[key]) playSound(map[key]);
});
// Init visual
for(let i=0;i<20;i++){ let v=document.getElementById("visual"); let bar=document.createElement("div"); bar.className="bar"; bar.style.height="6px"; v.appendChild(bar); }
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "drum",
  aliases: ["drum","drumkit","drumweb","drums"],
  desc: "Drum Kit Music + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".drumweb" || raw === ".drum dashboard" || raw === ".drum html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "drum.html",
        mimetype: "text/html",
        caption: `╭─〔 DRUM DASHBOARD 🥁 〕─⬢\n┊ HTML Dashboard inside drum.js\n┊ Download and open in browser\n┊ Play Drum Kit with Sound\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".drum" || raw === ".drumkit") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 DRUM KIT 🥁 〕─⬢\n┊ Play Drum Kit with Sound\n┊\n┊ .drumweb - Get HTML Drum Dashboard\n┊ Download drum.html → Open in browser → Play\n┊\n┊ Features: Kick, Snare, Hi-Hat, Crash, Toms, Clap, Cowbell, Afrobeat / Trap / Hip-Hop / Gospel Beats, Record, Metronome, BPM\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
