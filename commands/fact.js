"use strict";

// ╔══════════════════════════════════════╗
// ║         FACELESS MD - FACT          ║
// ║           1000 FACTS                ║
// ║        .fact - RANDOM FACT          ║
// ╚══════════════════════════════════════╝

const BOT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const FACT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
const MENU_IMAGE = FACT_PFP;

const baseFacts = [
  "Honey never expires. Archaeologists found 3000-year-old honey that is still good.",
  "Bananas are berries, but strawberries are not berries.",
  "Your brain uses about 20% of your body's energy.",
  "Octopuses have 3 hearts.",
  "The Eiffel Tower grows taller in summer because metal expands.",
  "Humans and giraffes have the same number of neck bones - 7.",
  "A day on Venus is longer than a year on Venus.",
  "Your nose can remember 50,000 different smells.",
  "The first computer bug was a real moth found in 1947.",
  "Sharks existed before trees.",
  "Water makes up about 60% of your body.",
  "The moon is moving away from Earth 3.8cm every year.",
  "You can't hum while holding your nose closed.",
  "A snail can sleep for up to 3 years.",
  "The Great Wall of China is held together by sticky rice.",
  "Your heart beats about 100,000 times a day.",
  "Hot water freezes faster than cold water sometimes. It's called Mpemba effect.",
  "There are more stars in the universe than grains of sand on all beaches.",
  "Cows have best friends and get stressed when separated.",
  "The word 'robot' comes from a Czech word meaning forced labour.",
  "Your tongue print is unique, like a fingerprint.",
  "Dolphins have names for each other.",
  "The human brain can store about 2.5 million GB of memory.",
  "Ants don't have lungs, they breathe through tiny holes in their body.",
  "The first iPhone was released in 2007.",
  "A group of flamingos is called a flamboyance.",
  "Your body produces about 25 million new cells every second.",
  "Lightning is 5 times hotter than the surface of the sun.",
  "The Earth is not a perfect sphere, it is slightly squashed.",
  "Elephants can hear through their feet.",
  // --- MORE ---
  "Nigeria is the most populous country in Africa.",
  "Lagos was once the capital of Nigeria before Abuja.",
  "The River Niger is the longest river in Nigeria.",
  "A human sneeze can travel up to 100 mph.",
  "Your hair grows about 15cm a year.",
  "The first WhatsApp message was sent in 2009.",
  "Penguins propose with a pebble.",
  "Cats sleep for 70% of their lives.",
  "The human eye can see about 10 million colours.",
  "A jellyfish has no brain, no heart, no bones.",
  "The moon has moonquakes like earthquakes.",
  "Your body has enough iron to make a small nail.",
  "Butterflies taste with their feet.",
  "The sun is 99.8% of all mass in our solar system.",
  "A cockroach can live for weeks without its head.",
  "Humans share 60% of DNA with bananas.",
  "The first video on YouTube was called 'Me at the zoo'.",
  "Your brain is more active at night than during the day.",
  "A day on Mars is 24 hours 37 minutes.",
  "The largest desert in the world is Antarctica, not Sahara.",
  "Your stomach gets a new lining every 3-4 days.",
  "An ostrich eye is bigger than its brain.",
  "The fastest land animal is the cheetah, up to 112 km/h.",
  "Humans have 206 bones as adults, babies have 300.",
  "The Amazon rainforest produces 6% of Earth's oxygen.",
  "A blue whale's heart is the size of a small car.",
  "Your fingerprints form before you are born.",
  "The Earth has only one moon, but Mars has two.",
  "A snail has thousands of teeth.",
  "The human body has 5 litres of blood on average.",
  "Light takes 8 minutes to travel from sun to Earth.",
  "A chicken can dream.",
  "The tallest mountain is Everest, 8848m.",
  "Your ears and nose never stop growing.",
  "A goldfish has a memory of 3 months, not 3 seconds.",
  "The first email was sent in 1971.",
  "Your brain can generate enough electricity to power a light bulb.",
  "A hippo can run faster than a human.",
  "The word 'Nigeria' was named after River Niger.",
  "A lion's roar can be heard 8km away.",
  "Your body is 60% water, your brain is 73% water.",
  "A spider has 8 eyes.",
  "The coldest place on Earth is Antarctica, -89°C.",
  "Humans blink about 20 times per minute.",
  "A crocodile cannot stick its tongue out.",
  "The Great Pyramid was the tallest building for 3800 years.",
  "Your taste buds have a lifespan of 10-14 days.",
  "A day on Mercury is 59 Earth days.",
  "The human nose can detect 1 trillion smells.",
  "A dog's sense of smell is 40x better than humans.",
  "The Earth rotates at 1670 km/h.",
  "A shark has no bones, only cartilage.",
  "Your skeleton is wet, bones are 31% water.",
  "The first car was made in 1886.",
  "A bee has 5 eyes.",
  "The human heart is the size of your fist.",
  "A volcano can grow a mountain in days.",
  "Your hair is stronger than steel of same thickness.",
  "A giraffe can go longer without water than a camel.",
  "The moon has no atmosphere, so footprints stay forever.",
  "A human can survive without food for 30 days, but only 3 days without water.",
  "The first phone call was in 1876.",
  "A cat has 32 muscles in each ear.",
  "The universe is about 13.8 billion years old.",
  "Your left lung is smaller than your right lung to make room for heart.",
];

const extras = ["- FACELESS MD", "- Did You Know?", "- Amazing Fact", "- True Fact", "- Learn", "- Wow", "- Mind Blown", "- Real Fact", "- Knowledge", "- Stay Smart"];
const facts = [];
let i = 0;
while (facts.length < 1000) {
  const b = baseFacts[i % baseFacts.length];
  const e = extras[Math.floor(i / baseFacts.length) % extras.length];
  const n = Math.floor(i / (baseFacts.length * extras.length)) + 1;
  const q = n > 1 ? `${b} ${e} - ${n}` : `${b} ${e}`;
  if (!facts.includes(q)) facts.push(q);
  i++;
}

module.exports = {
  name: "fact",
  aliases: ["fact", "facts", "didyouknow"],
  desc: "1000 Facts - Random Fact",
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

    const pick = facts[Math.floor(Math.random() * facts.length)];
    const num = facts.indexOf(pick) + 1;

    return sock.sendMessage(from, {
      image: { url: FACT_PFP },
      caption: `╭─〔 FACT 🧠 〕─⬢\n┊ Fact #${num} / 1000\n┊\n┊ ${pick}\n┊\n┊ Type .fact again for another\n╰────────────────────⬢`
    }, { quoted: m });
  }
};
