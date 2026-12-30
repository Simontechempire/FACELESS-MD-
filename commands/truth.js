"use strict";

// ╔══════════════════════════════════════╗
// ║        FACELESS MD - TRUTH          ║
// ║           1000 TRUTHS               ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const TRUTH_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = TRUTH_PFP;

const baseTruths = [
  "Who is your crush in this group?",
  "What is your biggest secret?",
  "Have you ever liked someone in this group?",
  "What is the most embarrassing thing you have done?",
  "Have you ever lied to your best friend?",
  "Who do you stalk on WhatsApp?",
  "What is your biggest fear?",
  "Have you ever cheated in an exam?",
  "Who is the most handsome/beautiful in this group?",
  "What is your secret talent?",
  "Have you ever cried over someone?",
  "What is the worst lie you ever told?",
  "Who was your first crush?",
  "Have you ever broken someone's heart?",
  "What do you think about the person above you?",
  "Have you ever had a crush on your teacher?",
  "What is your most embarrassing nickname?",
  "Have you ever stolen something?",
  "Who do you miss the most right now?",
  "What is one thing you wish people knew about you?",
  "Have you ever pretended to be sick to avoid school/work?",
  "What is your biggest regret?",
  "Who is your favourite person in this group?",
  "Have you ever been in love?",
  "What is the last lie you told?",
  "Who do you chat with the most?",
  "Have you ever been rejected?",
  "What is your dream job?",
  "What is something you have never told anyone?",
  "Who do you think is the funniest in this group?",
  "Have you ever ghosted someone?",
  "What is your biggest insecurity?",
  "Who is your celebrity crush?",
  "Have you ever fallen asleep in class?",
  "What is your most used app?",
  "Who would you date in this group if you had to?",
  "Have you ever copied someone's homework?",
  "What is your worst habit?",
  "Who is the person you trust the most?",
  "Have you ever liked two people at once?",
  "What is your hidden talent?",
  "What is the most childish thing you still do?",
  "Have you ever been caught lying?",
  "Who is your best friend and why?",
  "What is your biggest dream?",
  "Have you ever sent a message to the wrong person?",
  "What is your favourite memory?",
  "Who do you want to be in 5 years?",
  "Have you ever been jealous of someone in this group?",
  "What is your guilty pleasure?",
  "Who is the most annoying in this group?",
  // --- MORE ---
  "What is your phone wallpaper and why?",
  "Have you ever dreamt about someone in this group?",
  "What is the most expensive thing you have bought?",
  "Who is your first love?",
  "Have you ever blocked someone and regretted it?",
  "What is your favourite food?",
  "Have you ever been caught cheating?",
  "What is your biggest lie to your parents?",
  "Who would you marry in this group?",
  "Have you ever cried in public?",
  "What is your secret crush's name?",
  "Have you ever had a crush on a friend's partner?",
  "What is the most embarrassing text you sent?",
  "Who do you think is the smartest in this group?",
  "Have you ever faked being happy?",
  "What is your worst fear about the future?",
  "Have you ever liked someone older than you?",
  "What is your favourite song right now?",
  "Who is your role model?",
  "Have you ever been in a fight?",
  "What is your most embarrassing photo?",
  "Who do you secretly admire?",
  "Have you ever been caught sleeping in class?",
  "What is your biggest achievement?",
  "Have you ever been heartbroken?",
  "Who is the kindest person you know?",
  "What is your biggest turn-off?",
  "Have you ever lied about your age?",
  "What is your favourite thing about yourself?",
  "Who do you want to talk to right now?",
  "Have you ever had a crush on a celebrity?",
  "What is the last thing you searched on Google?",
  "Who is your childhood best friend?",
  "Have you ever been embarrassed in front of your crush?",
  "What is your dream house?",
  "Who do you think will get married first in this group?",
  "Have you ever kept a secret for someone?",
  "What is your favourite childhood memory?",
  "Who is your favourite family member?",
  "Have you ever been scared of the dark?",
  "What is your biggest pet peeve?",
  "Have you ever had a dream that felt real?",
  "Who do you think is the most loyal in this group?",
  "What is your favourite movie?",
  "Have you ever been in trouble with police?",
  "What is your most prized possession?",
  "Who would you take to an island with you?",
  "Have you ever broken a promise?",
  "What is your biggest wish?",
];

const extras = ["Answer honestly", "No lying", "Say the full truth", "Don't skip", "Tell the group", "Be real", "No hiding", "Say it now", "Full details", "No laughing"];
const truths = [];
let i = 0;
while (truths.length < 1000) {
  const b = baseTruths[i % baseTruths.length];
  const e = extras[Math.floor(i / baseTruths.length) % extras.length];
  const n = Math.floor(i / (baseTruths.length * extras.length)) + 1;
  const truth = n > 1 ? `${b} - ${e} - Round ${n}` : `${b} - ${e}`;
  if (!truths.includes(truth)) truths.push(truth);
  i++;
}

module.exports = {
  name: "truth",
  aliases: ["truth", "truths"],
  desc: "1000 Truths - Random Truth",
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

    const pick = truths[Math.floor(Math.random() * truths.length)];
    const num = truths.indexOf(pick) + 1;

    return sock.sendMessage(from, {
      image: { url: TRUTH_PFP },
      caption: `╭─〔 TRUTH 〕─⬢\n┊ Truth #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .truth again for another\n╰────────────────────⬢`
    }, { quoted: m });
  }
};
