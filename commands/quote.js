"use strict";

// ╔══════════════════════════════════════╗
// ║        FACELESS MD - QUOTE          ║
// ║           1000 QUOTES               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const QUOTE_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = QUOTE_PFP;

const baseQuotes = [
  "Believe in yourself, even when nobody else does.",
  "Your future is created by what you do today.",
  "Don't wait for opportunity, create it.",
  "Small steps every day lead to big results.",
  "Your pain today is your strength tomorrow.",
  "Never give up on your dreams.",
  "Be the reason someone smiles today.",
  "Success starts with self-belief.",
  "Hard work beats talent when talent doesn't work hard.",
  "Stay humble, work hard, be kind.",
  "Every day is a new chance to start again.",
  "You are stronger than you think.",
  "Do not fear failure, fear not trying.",
  "Great things take time, be patient.",
  "Your mind is your power, use it well.",
  "Love yourself first, the rest will follow.",
  "No one can stop a determined heart.",
  "Be brave, be bold, be you.",
  "Winners never quit, quitters never win.",
  "Your life, your rules, your story.",
  "Focus on your goal, not your fear.",
  "Time waits for no one, use it wisely.",
  "Dream big, work hard, stay focused.",
  "Happiness is a choice, choose it daily.",
  "You are one decision away from a different life.",
  "Let your success speak for you.",
  "Never let your past define your future.",
  "Keep going, your breakthrough is near.",
  "Be patient with yourself, you are growing.",
  "Do what you love, love what you do.",
  "Your attitude determines your altitude.",
  "No pressure, no diamond.",
  "Stay positive, even in hard times.",
  "You are capable of amazing things.",
  "Don't compare, just improve yourself.",
  "Every expert was once a beginner.",
  "Your dream is valid, chase it.",
  "Be kind, everyone is fighting a battle.",
  "Work in silence, let success make noise.",
  "Today is your day, own it.",
  // --- MORE ---
  "God has a plan for you, trust it.",
  "Nothing is impossible with faith and work.",
  "Your story is not over yet.",
  "Fall seven times, stand up eight.",
  "Be the change you want to see.",
  "Success is not final, failure is not fatal.",
  "Your smile is your best weapon.",
  "Keep your head high, your heart strong.",
  "Good things come to those who hustle.",
  "You were born to win.",
  "Don't stop until you are proud.",
  "Your hustle will pay off soon.",
  "Stay loyal to your dreams.",
  "Chase your goals, not people.",
  "Peace is the new luxury.",
  "Protect your energy, protect your peace.",
  "You are enough, just as you are.",
  "Let go of what hurts you.",
  "Better days are coming.",
  "Your time is coming, keep waiting with work.",
  "Be a voice, not an echo.",
  "Create the life you want.",
  "Never settle for less than you deserve.",
  "Your effort today is your reward tomorrow.",
  "Stay strong, stay focused, stay blessed.",
  "Life is tough, but so are you.",
  "One day you will thank yourself for not quitting.",
  "You are the author of your own story.",
  "Make today count.",
  "Don't let fear stop you.",
  "Your dreams are worth fighting for.",
  "Be grateful for every little thing.",
  "Kindness costs nothing, give it freely.",
  "Your voice matters, speak up.",
  "Rise above the hate.",
  "Stay true to yourself.",
  "The best is yet to come.",
  "Keep pushing, keep praying.",
  "You are not alone, keep going.",
  "Every struggle makes you stronger.",
  "Your future self is watching you.",
  "Do it scared, do it anyway.",
  "No one is you, and that is your power.",
  "Believe, work, achieve.",
  "Your success is your revenge.",
  "Stay focused, stay humble.",
  "Love more, hate less.",
  "Be the light in someone's darkness.",
  "Your journey is unique, embrace it.",
  "Never lose hope.",
  "You are a masterpiece in progress.",
];

const extras = ["- FACELESS MD", "- Stay Strong", "- Keep Going", "- Believe", "- Never Give Up", "- Focus", "- Be You", "- Hustle", "- Pray", "- Rise"];
const quotes = [];
let i = 0;
while (quotes.length < 1000) {
  const b = baseQuotes[i % baseQuotes.length];
  const e = extras[Math.floor(i / baseQuotes.length) % extras.length];
  const n = Math.floor(i / (baseQuotes.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!quotes.includes(q)) quotes.push(q);
  i++;
}

module.exports = {
  name: "quote",
  aliases: ["quote", "quotes", "motivation"],
  desc: "1000 Quotes - Random Quote",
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

    const pick = quotes[Math.floor(Math.random() * quotes.length)];
    const num = quotes.indexOf(pick) + 1;

    return sock.sendMessage(from, {
      image: { url: QUOTE_PFP },
      caption: `╭─〔 QUOTE 〕─⬢\n┊ Quote #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .quote again for another\n╰────────────────────⬢`
    }, { quoted: m });
  }
};
