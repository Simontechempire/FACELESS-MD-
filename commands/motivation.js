"use strict";

// ╔══════════════════════════════════════╗
// ║      FACELESS MD - MOTIVATION       ║
// ║         1000 MOTIVATIONS            ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MOTIVATION_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = MOTIVATION_PFP;

const baseMotivations = [
  "Wake up. Your dreams are waiting for you.",
  "You didn't come this far to quit now.",
  "One day, all your hard work will pay off.",
  "Your future self is begging you not to give up.",
  "No one will work for your dreams except you.",
  "You are one step away from a breakthrough.",
  "Get up, dress up, show up, never give up.",
  "The pain you feel today is building your tomorrow.",
  "You are stronger than your excuses.",
  "Don't let a bad day make you give up on your life.",
  "Your hustle today is your freedom tomorrow.",
  "If it was easy, everyone would do it.",
  "Keep working, your time is coming.",
  "You were born to do great things.",
  "Stop doubting yourself, start believing.",
  "Small progress is still progress.",
  "Your discipline will take you where motivation can't.",
  "Don't wait for perfect, start now.",
  "You have survived 100% of your worst days.",
  "The best version of you is still coming.",
  "Work hard in silence, shine in public.",
  "Your dream life is on the other side of fear.",
  "You are capable of more than you know.",
  "Every morning is a new chance to win.",
  "Don't compare your chapter 1 to someone's chapter 20.",
  "Your story will inspire someone one day.",
  "Keep going, even when no one is clapping.",
  "Success loves speed, start today.",
  "You are the only person who can stop you.",
  "Make your parents proud, make yourself proud.",
  // --- MORE ---
  "God did not bring you this far to leave you.",
  "Your breakthrough is closer than you think.",
  "Turn your pain into power.",
  "You are not late, you are on your own timeline.",
  "Focus on your goal, ignore the noise.",
  "The grind will make sense one day.",
  "Be consistent, not perfect.",
  "Your hard work is not wasted, it is stored.",
  "Don't sleep on your dreams.",
  "You are built for this.",
  "Every rejection is redirection.",
  "Keep your eyes on the prize.",
  "Your effort will speak for you.",
  "Rise up, you are not done yet.",
  "The world needs your talent.",
  "You are one decision away from changing your life.",
  "Push through, your blessing is near.",
  "Don't let fear win.",
  "You are worth the fight.",
  "Your comeback will be stronger than your setback.",
  "Work like someone is trying to take your place.",
  "You have everything you need inside you.",
  "Stay hungry, stay humble.",
  "Your destiny is bigger than your doubt.",
  "Keep praying, keep working.",
  "You are not a failure, you are learning.",
  "The best revenge is massive success.",
  "Don't quit, your miracle is loading.",
  "You are doing better than you think.",
  "Let your work speak louder than your words.",
  "Wake up with purpose, sleep with pride.",
  "Your dreams are valid, chase them.",
  "Be patient, your season is coming.",
  "You are unstoppable when you believe.",
  "No excuse, just results.",
  "Your life can change in one year if you start now.",
  "Keep building, keep believing.",
  "You are a fighter, not a quitter.",
  "Your success story starts today.",
  "Don't let yesterday steal today.",
  "You are made for more.",
  "Hustle until your haters ask for a job.",
  "Your future is worth the fight.",
  "Keep moving, even if it's slow.",
  "You are closer than you were yesterday.",
  "Believe in your grind.",
  "Your time to shine is coming.",
  "Don't stop, you are almost there.",
  "You are the hero of your own story.",
];

const extras = ["- Keep Going", "- Never Give Up", "- FACELESS MD", "- Stay Focused", "- Hustle Hard", "- Believe", "- Rise Up", "- Pray + Work", "- Be Strong", "- Your Time Is Coming"];
const motivations = [];
let i = 0;
while (motivations.length < 1000) {
  const b = baseMotivations[i % baseMotivations.length];
  const e = extras[Math.floor(i / baseMotivations.length) % extras.length];
  const n = Math.floor(i / (baseMotivations.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!motivations.includes(q)) motivations.push(q);
  i++;
}

module.exports = {
  name: "motivation",
  aliases: ["motivation", "motivate", "inspire"],
  desc: "1000 Motivations - Random Motivation",
  category: "Fun",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const pick = motivations[Math.floor(Math.random() * motivations.length)];
    const num = motivations.indexOf(pick) + 1;

    return sock.sendMessage(from, {
      image: { url: MOTIVATION_PFP },
      caption: `╭─〔 MOTIVATION 〕─⬢\n┊ Motivation #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .motivation again for another\n╰────────────────────⬢`
    }, { quoted: m });
  }
};
