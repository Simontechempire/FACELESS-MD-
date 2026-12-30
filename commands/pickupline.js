"use strict";

// ╔══════════════════════════════════════╗
// ║       FACELESS MD - PICKUPLINE      ║
// ║      1000 HARD PICKUP LINES         ║
// ║   .pickupline @user - TAG STYLE     ║
// ║      NEW RIZZ - NOT OLD ONES        ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const PICKUP_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = PICKUP_PFP;

const basePickups = [
  "I don't chase, but for you I will run full marathon.",
  "Your DP is nice, but your face in real life must be illegal.",
  "I came to this group for vibes, I stayed because of you.",
  "You are the only notification I don't want to mute.",
  "If I had to delete everyone in this group, you would be the last one left.",
  "Your presence alone is making this group look expensive.",
  "I don't do love at first sight, but you are making me reconsider.",
  "You are not my type, you are my standard.",
  "Forget crush, I think I am already in love with your vibe.",
  "You are the reason I open WhatsApp smiling like a fool.",
  "I would fight the whole group just to get your attention.",
  "Your name alone sounds like a love song.",
  "You are too fine to be single, let me fix that problem.",
  "I am not a photographer, but I can picture us together.",
  "You are the plot twist I didn't know I needed.",
  "If fine was a crime, you would be serving life sentence.",
  "I don't believe in perfect, but you are close to breaking my belief.",
  "You are the only person I would share my last data with.",
  "Your smile is doing things to my heart I can't explain.",
  "I would choose you over sleep, and I love sleep.",
  "You are the main character, the rest of us are extras.",
  "I don't need a sign, your face is already a sign.",
  "You are the type I would risk my last card for.",
  "If I was to write a book, you would be every chapter.",
  "You are the only reason this group chat is interesting.",
  "I am not shy, you just make me forget my lines.",
  "Your vibe is different, and I want to know you deeper.",
  "You are too fine to be just a group member, you should be my person.",
  "I would delete all my other chats just to keep yours.",
  "You are the upgrade I have been praying for.",
  // --- HARD NAIJA RIZZ ---
  "Abeg, who gave you permission to be this fine for this group?",
  "Na you be the reason I dey check group chat every 5 minutes.",
  "Your beauty no get NEPA, e never go off.",
  "If na competition for fine, you don win already, no need to contest.",
  "I no be stalker, but your DP don make me screenshot 10 times.",
  "You fine reach to make my network strong.",
  "Abeg borrow me your smile, I wan use am brighten my day.",
  "You are the jollof in this group, everybody wants you.",
  "Na your face be the reason I no fit sleep for night.",
  "You fine pass Lagos traffic, everybody must stop to look.",
  "If I get 1 naira for every time I think of you, I go be Dangote.",
  "You are the only person wey make me forget my ex completely.",
  "Abeg, make I be your personal bodyguard, your fine need protection.",
  "Your beauty dey cause traffic for my heart.",
  "I no dey shoot shot anyhow, but for you I go shoot 100 times.",
  "You be like light, anywhere you enter, everywhere bright.",
  "Na you be the pepper wey dey sweet my soup.",
  "If fine was money, you for be Central Bank.",
  "You dey make my heart beat like generator wey no get fuel.",
  "Abeg, allow me to be your biggest fan.",
  // --- HARD SAVAGE RIZZ ---
  "I don't fall in love, but you are making me fall hard.",
  "You are the only distraction I actually want.",
  "I would break my own rules for you.",
  "You are not just fine, you are dangerous.",
  "Your eyes are a trap, and I want to fall inside.",
  "I don't do soft, but your smile makes me soft.",
  "You are the only person I would double-text.",
  "If I was your phone, I would never leave your hand.",
  "You are the reason my heart is misbehaving.",
  "I want to be the reason you smile at your phone.",
  "You are too fine to be stressing, let me handle you.",
  "I am not romantic, but you bring it out of me.",
  "Your vibe is addictive, I need more of it.",
  "You are the only one I would fight my best friend for.",
  "If I could keep one thing forever, it would be you.",
  "You are the fire, I am ready to burn.",
  "I don't need a valentine, I need you every day.",
  "You are the only person I would share my food with.",
  "Your face is my favourite temptation.",
  "I would risk my reputation just to talk to you.",
  "You are the storm I want to get lost in.",
  "I am not a lover boy, but you are turning me to one.",
  "You are the only one who makes my heart skip a beat.",
  "If I had to choose between money and you, I would think twice.",
  "You are the kind of fine that makes people forget their name.",
  "I don't want to be your friend, I want to be your person.",
  "Your smile is my weakness, don't use it on me.",
  "You are the only one I would wait 10 hours for.",
  "If you were a crime, I would happily be your prisoner.",
  "You are the reason I believe in love again.",
  // --- HARD DEEP RIZZ ---
  "I don't want to just chat with you, I want to know your soul.",
  "You are not just beautiful, you have a beautiful energy.",
  "I see past your face, and your mind is even finer.",
  "You are the peace I have been searching for.",
  "I want to be the person you think of before you sleep.",
  "You are the only one who makes ordinary chat feel special.",
  "I don't want a perfect person, I want you with all your flaws.",
  "You are the home my heart has been looking for.",
  "I want to make you laugh every single day.",
  "You are the best part of my worst days.",
  "I don't just like you, I admire you.",
  "You are the reason I believe good people still exist.",
  "I want to be your safe place.",
  "You are the calm my life needed.",
  "I don't want to impress you, I want to understand you.",
  "You are the only one I want to grow with.",
  "I want to be the reason your heart feels safe.",
  "You are not a crush, you are a feeling I can't shake.",
  "I want to know your dreams, your fears, your everything.",
  "You are the most interesting person in this group, no debate.",
];

const extras = ["- HARD RIZZ", "- FACELESS MD", "- Savage Rizz", "- No Lie", "- Real Talk", "- Shoot Your Shot", "- Be Mine", "- Too Fine", "- No Cap", "- Level Up"];
const pickups = [];
let i = 0;
while (pickups.length < 1000) {
  const b = basePickups[i % basePickups.length];
  const e = extras[Math.floor(i / basePickups.length) % extras.length];
  const n = Math.floor(i / (basePickups.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!pickups.includes(q)) pickups.push(q);
  i++;
}

module.exports = {
  name: "pickupline",
  aliases: ["pickupline", "pickup", "rizz", "flirt", "hardrizz
