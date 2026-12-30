"use strict";
// FACELESS MD - PIANO KEYBOARD MUSIC
// .piano - Info | .pianoweb - Get HTML Piano Dashboard
// HTML DASHBOARD IS INSIDE THIS FILE - PIANO KEYBOARD WITH SOUND

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Piano Keyboard</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:12px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .controls{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0}
  button{background:#00ff88;color:#000;border:none;padding:10px 18px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:14px}
  button.secondary{background:#333;color:#fff}
  button.active{background:#fff}
  #songName{font-size:16px;margin:6px 0;min-height:22px;color:#00ff88}
  .piano{position:relative;display:flex;margin:15px 0;user-select:none}
  .white{width:52px;height:220px;background:#fff;border:1px solid #ccc;border-radius:0 0 8px 8px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;color:#000;font-weight:bold;font-size:13px;cursor:pointer;z-index:1}
  .white.active{background:#00ff88}
  .black{position:absolute;width:32px;height:130px;background:#111;border-radius:0 0 6px 6px;z-index:2;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;color:#fff;font-size:11px;cursor:pointer;border:1px solid #000}
  .black.active{background:#00ff88;color:#000}
  .songs{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:10px 0;max-width:500px}
  .songs button{background:#1e1e1e;color:#fff}
  .songs button:hover{background:#00ff88;color:#000}
  .keys-info{background:#1e1e1e;border-radius:12px;padding:12px;max-width:500px;width:100%;font-size:13px;line-height:1.7;margin-top:10px;text-align:center}
  .volume{margin:8px 0;display:flex;align-items:center;gap:10px}
  input[type=range]{width:150px}
</style>
</head>
<body>
<div class="header"><h1>🎹 PIANO KEYBOARD</h1><p>FACELESS MD - Play Music</p></div>
<div class="controls">
  <button id="pianoBtn" class="active" onclick="setSound('piano')">🎹 Piano</button>
  <button id="organBtn" onclick="setSound('organ')">🎼 Organ</button>
  <button id="guitarBtn" onclick="setSound('guitar')">🎸 Guitar</button>
  <button class="secondary" onclick="toggleShowNotes()">Show Notes: <span id="showState">ON</span></button>
</div>
<div class="volume">🔊 Volume <input type="range" min="0" max="100" value="80" id="vol" oninput="setVolume(this.value)"> <span id="volVal">80%</span></div>
<div id="songName">Tap keys or play a song below 👇</div>
<div class="piano" id="piano"></div>
<div class="songs">
  <button onclick="playSong('happy')">🎂 Happy Birthday</button>
  <button onclick="playSong('twinkle')">⭐ Twinkle Twinkle</button>
  <button onclick="playSong('jingle')">🔔 Jingle Bells</button>
  <button onclick="playSong('mary')">🐑 Mary Had a Lamb</button>
  <button onclick="playSong('nigeria')">🇳🇬 Nigeria Anthem</button>
  <button onclick="playSong('amazing')">🙏 Amazing Grace</button>
</div>
<div class="keys-info">
  <b>Keyboard Keys:</b><br>
  White: A S D F G H J K L ;<br>
  Black: W E T Y U O P<br>
  Tap keys with mouse / touch or use keyboard
</div>
<script>
let audioCtx=null, soundType="piano", volume=0.8, showNotes=true;
function getCtx(){ if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==="suspended") audioCtx.resume(); return audioCtx; }
function setSound(t){ soundType=t; ["pianoBtn","organBtn","guitarBtn"].forEach(id=>document.getElementById(id).classList.remove("active")); document.getElementById(t==="piano"?"pianoBtn":t==="organ"?"organBtn":"guitarBtn").classList.add("active"); }
function setVolume(v){ volume=v/100; document.getElementById("volVal").textContent=v+"%"; }
function toggleShowNotes(){ showNotes=!showNotes; document.getElementById("showState").textContent=showNotes?"ON":"OFF"; buildPiano(); }
const NOTES=[
  {note:"C4",freq:261.63,key:"A",type:"white"},
  {note:"C#4",freq:277.18,key:"W",type:"black"},
  {note:"D4",freq:293.66,key:"S",type:"white"},
  {note:"D#4",freq:311.13,key:"E",type:"black"},
  {note:"E4",freq:329.63,key:"D",type:"white"},
  {note:"F4",freq:349.23,key:"F",type:"white"},
  {note:"F#4",freq:369.99,key:"T",type:"black"},
  {note:"G4",freq:392.00,key:"G",type:"white"},
  {note:"G#4",freq:415.30,key:"Y",type:"black"},
  {note:"A4",freq:440.00,key:"H",type:"white"},
  {note:"A#4",freq:466.16,key:"U",type:"black"},
  {note:"B4",freq:493.88,key:"J",type:"white"},
  {note:"C5",freq:523.25,key:"K",type:"white"},
  {note:"C#5",freq:554.37,key:"O",type:"black"},
  {note:"D5",freq:587.33,key:"L",type:"white"},
  {note:"D#5",freq:622.25,key:"P",type:"black"},
  {note:"E5",freq:659.25,key:";",type:"white"},
];
function playNote(freq, note){
  let ctx=getCtx();
  let osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.type = soundType==="piano" ? "sine" : soundType==="organ" ? "sawtooth" : "triangle";
  osc.frequency.value=freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (soundType==="piano"?1.2:0.8));
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime+1.2);
  // Visual
  let el=document.querySelector('[data-note="'+note+'"]');
  if(el){ el.classList.add("active"); setTimeout(()=>el.classList.remove("active"), 300); }
  document.getElementById("songName").textContent="Playing: "+note+" 🎵";
}
function buildPiano(){
  let piano=document.getElementById("piano"); piano.innerHTML="";
  let whiteIndex=0;
  NOTES.forEach(n=>{
    let el=document.createElement("div");
    if(n.type==="white"){
      el.className="white"; el.style.marginLeft = whiteIndex===0 ? "0" : "0";
      el.textContent = showNotes ? n.note+"\\n"+n.key : n.key;
      el.style.whiteSpace="pre-line";
      whiteIndex++;
    } else {
      el.className="black";
      el.style.left = (whiteIndex*52 - 16) + "px";
      el.textContent = showNotes ? n.note : "";
    }
    el.dataset.note=n.note;
    el.onclick=()=>playNote(n.freq, n.note);
    piano.appendChild(el);
  });
}
document.addEventListener("keydown", e=>{
  let k=e.key.toUpperCase();
  if(k===";") k=";";
  let n=NOTES.find(x=>x.key===k || (k===";" && x.key===";"));
  if(n) playNote(n.freq, n.note);
});
const SONGS={
  happy: [["C4",0],["C4",1],["D4",2],["C4",3],["F4",4],["E4",5],["C4",6],["C4",7],["D4",8],["C4",9],["G4",10],["F4",11]],
  twinkle: [["C4",0],["C4",1],["G4",2],["G4",3],["A4",4],["A4",5],["G4",6],["F4",7],["F4",8],["E4",9],["E4",10],["D4",11],["D4",12],["C4",13]],
  jingle: [["E4",0],["E4",1],["E4",2],["E4",3],["E4",4],["E4",5],["E4",6],["G4",7],["C4",8],["D4",9],["E4",10]],
  mary: [["E4",0],["D4",1],["C4",2],["D4",3],["E4",4],["E4",5],["E4",6],["D4",7],["D4",8],["D4",9],["E4",10],["G4",11],["G4",12]],
  nigeria: [["C4",0],["E4",1],["G4",2],["C5",3],["G4",4],["E4",5],["C4",6],["D4",7],["E4",8],["F4",9],["G4",10]],
  amazing: [["C4",0],["E4",1],["G4",2],["C5",3],["G4",4],["E4",5],["C4",6],["E4",7],["G4",8],["A4",9],["G4",10]],
};
function playSong(name){
  let song=SONGS[name];
  let names={happy:"Happy Birthday 🎂",twinkle:"Twinkle Twinkle ⭐",jingle:"Jingle Bells 🔔",mary:"Mary Had a Lamb 🐑",nigeria:"Nigeria Anthem 🇳🇬",amazing:"Amazing Grace 🙏"};
  document.getElementById("songName").textContent="Playing: "+names[name]+"...";
  song.forEach(([note, idx])=>{
    let n=NOTES.find(x=>x.note===note);
    setTimeout(()=>{ if(n) playNote(n.freq, n.note); }, idx*400);
  });
}
buildPiano();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "piano",
  aliases: ["piano","pianokeyboard","pianoweb","keyboard"],
  desc: "Piano Keyboard Music + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".pianoweb" || raw === ".piano dashboard" || raw === ".piano html" || raw === ".keyboard") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "piano.html",
        mimetype: "text/html",
        caption: `╭─〔 PIANO DASHBOARD 🎹 〕─⬢\n┊ HTML Dashboard inside piano.js\n┊ Download and open in browser\n┊ Play Piano Keyboard with Sound\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".piano" || raw === ".pianokeyboard") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 PIANO 🎹 〕─⬢\n┊ Play Piano Keyboard with Sound\n┊\n┊ .pianoweb - Get HTML Piano Dashboard\n┊ Download piano.html → Open in browser → Play\n┊\n┊ Features: Piano / Organ / Guitar sounds, Auto Songs, Keyboard Keys, Volume\n┊ Songs: Happy Birthday, Twinkle Twinkle, Jingle Bells, Mary Had a Lamb, Nigeria Anthem, Amazing Grace\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
