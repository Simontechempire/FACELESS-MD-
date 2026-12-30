"use strict";

// ╔══════════════════════════════════════╗
// ║         FACELESS MD - DARE          ║
// ║            1000 DARES                ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const DARE_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = DARE_PFP;

const baseDares = [
  "Send your last photo in your gallery to the group",
  "Change your DP to what the group chooses for 1 hour",
  "Call the last person you chatted and say I miss you",
  "Send a voice note singing your favourite song",
  "Text your crush Hi",
  "Let the group choose your status for today",
  "Dance on video and send it here",
  "Eat a spoon of pepper",
  "Speak in a funny accent for next 5 messages",
  "Send I love you to the 3rd contact on your phone",
  "Do 20 pushups and send video",
  "Change your name to group choice for 1 hour",
  "Send your most embarrassing photo",
  "Call your mom and say you are getting married",
  "Let someone in group check your WhatsApp status viewers",
  "Send a voice note crying like a baby",
  "Wear your clothes backwards and send photo",
  "Text your ex I still miss you",
  "Do a funny catwalk video",
  "Let the group pick your next DP for 24hrs",
  "Send your search history screenshot",
  "Speak like a baby for next 3 messages",
  "Call a random number and sing Happy Birthday",
  "Put makeup on and send photo",
  "Send your childhood photo",
  "Dance without music for 30 seconds",
  "Let group read your last 5 chats",
  "Send I am pregnant / I am a father to your best friend",
  "Do 30 squats on video",
  "Change your bio to I am the group clown",
  "Send a voice note proposing to someone in group",
  "Eat lemon without making face",
  "Send your crush a heart emoji",
  "Let group choose your ringtone",
  "Act like a dog for 1 minute on video",
  "Send your bank balance screenshot (blur it)",
  "Text your teacher I love you",
  "Do a silly face and set as DP for 30 mins",
  "Send your most used emoji 20 times",
  "Call your dad and say I failed exam",
  "Let group pick your outfit tomorrow",
  "Send a video of you eating with no hands",
  "Speak only in English for next 10 mins",
  "Send your gallery 5th photo",
  "Do a TikTok dance",
  "Text your sibling you ate their food",
  "Send voice note saying you are in love",
  "Put ice in your shirt for 10 seconds",
  "Send your favourite meme",
  "Let group decide your next hair style",
  "Call your best friend and argue about nothing",
  // --- NEW DARES ADDED ---
  "Send a voice note in a robot voice",
  "Pretend to be a news reporter for 1 minute",
  "Send a photo of your feet",
  "Text your best friend You are my soulmate",
  "Do 10 jumping jacks on video",
  "Let group rename you in their contacts",
  "Send your most recent screenshot",
  "Sing the national anthem on voice note",
  "Wear socks on your hands and send photo",
  "Call your crush and hang up after 3 seconds",
  "Send I won lottery to your family group",
  "Act like a chicken for 30 seconds",
  "Send your face without filter right now",
  "Let group choose your next status caption",
  "Eat raw onion and send video",
  "Text your mom I want to get married tomorrow",
  "Do a slow motion walk video",
  "Send a voice note whispering I love you",
  "Put toothpaste on your nose and send photo",
  "Change your DP to a baby photo",
  "Send your first photo in gallery",
  "Call someone and say you are a robot",
  "Dance like Michael Jackson",
  "Send your handwriting photo",
  "Let group check your battery percentage",
  "Text your teacher Thank you for failing me",
  "Do 15 sit-ups on video",
  "Wear a towel like a king and send photo",
  "Send a voice note laughing for 10 seconds nonstop",
  "Post I am single on your status for 1 hour",
  "Let group pick your next emoji for 1 day",
  "Send a photo of your room right now, no cleaning",
  "Call your sibling and say sorry for everything",
  "Act like a teacher for 1 minute",
  "Send your dream job to the group",
  "Eat bread without water",
  "Text your crush You look cute today",
  "Do a funny face video with tongue out",
  "Send your last deleted photo if you have it",
  "Let group choose your next profile song",
  "Pretend to cry on voice note",
  "Send a video of you brushing teeth funny",
  "Call your friend and say I am coming to your house now",
  "Wear two different shoes and send photo",
  "Send I miss you to your 5th contact",
  "Do a catwalk in your room",
  "Text your dad I need money urgently",
  "Send your favourite song right now",
  "Let group decide what you eat next",
  "Act like a baby crying",
  "Send a selfie with eyes closed",
  "Call your best friend and say you dreamt about them",
  "Do a plank for 30 seconds on video",
  "Send your WhatsApp about section screenshot",
  "Change your name to Baby Girl / Baby Boy for 1 hour",
  "Send a voice note saying the alphabet backwards",
  "Eat a spoon of sugar",
  "Text your ex Happy Birthday even if not birthday",
  "Send a video of you spinning 10 times",
  "Let group pick your lockscreen wallpaper",
  "Pretend to be angry for 1 minute",
  "Send your shoe collection photo",
  "Call your mom and say you are hungry",
  "Do a funny walk like a penguin",
  "Send your last voice note to someone",
  "Text your crush Can we talk?",
  "Put water in your mouth and try not to laugh while group sends memes",
  "Send a photo of your fridge",
  "Let group choose your next haircut",
  "Sing a love song to someone in group",
  "Send your most liked photo",
  "Call a friend and speak only Yes for 1 minute",
  "Do 20 high knees on video",
  "Send I am the CEO of this group to your status",
  "Text your sibling I broke your phone",
  "Act like a goat for 20 seconds",
  "Send a photo of you with no smile",
  "Let group read your last status",
  "Eat a raw tomato",
  "Call your teacher and say thank you",
  "Send a voice note in your mother tongue",
  "Change your DP to group logo for 2 hours",
  "Text your best friend I am angry at you for no reason",
  "Do a handstand or try",
  "Send your favourite childhood memory",
  "Let group pick your next username",
  "Pretend to be a pastor / imam for 1 minute",
  "Send a video of you drinking water funny",
  "Call your crush and say nothing for 5 seconds",
  "Wear your shirt inside out for next photo",
  "Send your phone wallpaper screenshot",
  "Text your mom I love you so much",
  "Do a silly dance with a broom",
  "Send a voice note saying you are the best in group",
  "Let group choose your next DP caption",
  "Eat biscuit without using hands",
  "Call your dad and sing for him",
  "Send your 10th photo in gallery",
  "Act like you are on TV interview",
  "Text your friend You owe me money",
  "Do 10 frog jumps on video",
  "Send a photo of your hand",
  "Let group decide your next dare",
  "Pretend to be a singer on stage",
];

// Auto-expand base to 1000 unique dares
const extras = ["in the group", "on video", "with a funny voice", "and send proof", "for 1 minute", "twice", "in front of mirror", "while laughing", "without smiling", "with eyes closed"];
const dares = [];
let i = 0;
while (dares.length < 1000) {
  const b = baseDares[i % baseDares.length];
  const e = extras[Math.floor(i / baseDares.length) % extras.length];
  const n = Math.floor(i / (baseDares.length * extras.length)) + 1;
  const dare = n > 1 ? `${b} ${e} - Round ${n}` : `${b} ${e}`;
  if (!dares.includes(dare)) dares.push(dare);
  i++;
}

module.exports = {
  name: "dare",
  aliases: ["dare", "dares"],
  desc: "1000 Dares - Random Dare",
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

    const pick = dares[Math.floor(Math.random() * dares.length)];
    const num = dares.indexOf(pick) + 1;

    return sock.sendMessage(from, {
      image: { url: DARE_PFP },
      caption: `╭─〔 DARE 〕─⬢\n┊ Dare #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .dare again for another\n╰────────────────────⬢`
    }, { quoted: m });
  }
};
