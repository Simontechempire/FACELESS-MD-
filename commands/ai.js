// ▭▭▰▰▭▭▰▰▭▭▰▰▭▭
// FACELESS - AI - GROQ API
// 👤 Real - Groq openai/gpt-oss-20b
// Just drop in commands/ folder, no Index.js edit
// ▭▭▰▰▭▭▰▰▭▭▰▰▭▭
// SETUP:
// 1. Get free key: https://console.groq.com/keys
// 2. Put in .env: GROQ_API_KEY=gsk_xxxx
// 3. Or put directly below in GROQ_API_KEY
// 4. npm i axios

const axios = require('axios');

const GROQ_API_KEY = process.env.GROQ_API_KEY || 'PASTE_YOUR_GROQ_KEY_HERE';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Model - openai/gpt-oss-20b
const MODEL = 'openai/gpt-oss-20b';

if (!global.__facelessAIChat) global.__facelessAIChat = new Map();
const chats = global.__facelessAIChat;

async function askGroq(messages) {
  const { data } = await axios.post(GROQ_URL, {
    model: MODEL,
    messages,
    temperature: 0.7,
    max_tokens: 1000,
    top_p: 0.9
  }, {
    headers: {
      'Authorization': `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    timeout: 30000
  });
  return data.choices[0].message.content;
}

module.exports = {
  name: "ai",
  aliases: ["ask", "gpt", "chat", "faceless", "meta"],
  desc: "AI chat via Groq - FACELESS",
  category: "AI",
  groupOnly: false,
  askGroq,

  execute: async ({ from, reply, sock, args, sender }) => {
    const text = args.join(" ");
    const sub = (args[0] || "").toLowerCase();

    if (!text) {
      return reply(`╭━─━─━─━─━─━─━─━─━─━─╮\n┃ 👤 *FACELESS* 👤\n┃ 🤖 *AI - GROQ*\n╰━─━─━─━─━─━─━─━─━─━─╯\n\n🤖 \`.ai <question>\` - Ask AI\n🤖 \`.ai code <task>\` - Write code\n🤖 \`.ai image <prompt>\` - Image prompt\n🤖 \`.ai story <topic>\` - Write story\n🤖 \`.ai roast @user\` - Roast someone\n🤖 \`.ai translate <text>\` - Translate\n🤖 \`.ai summarize <text>\` - Summarize\n🤖 \`.ai clear\` - Clear memory\n\n> *Powered by Groq openai/gpt-oss-20b* ⚡`);
    }

    if (sub === "clear") {
      chats.delete(sender);
      return reply(`🧹 *AI Memory Cleared!* 👤\n\n> *Fresh chat*`);
    }

    if (GROQ_API_KEY === 'PASTE_YOUR_GROQ_KEY_HERE' || !GROQ_API_KEY.startsWith('gsk_')) {
      return reply(`❌ *Groq Key Missing!* 👤\n\n1. Go to https://console.groq.com/keys\n2. Create free key\n3. Put in .env: GROQ_API_KEY=gsk_xxxx\n4. Or paste in ai.js line 12\n\n> *FACELESS AI* 👤`);
    }

    try {
      await sock.sendPresenceUpdate('composing', from).catch(() => {});

      if (!chats.has(sender)) chats.set(sender, []);
      let history = chats.get(sender);

      let systemPrompt = `You are FACELESS, a smart, funny, helpful WhatsApp AI bot. You are friendly, short, and use Nigerian slang sometimes. You answer clearly. You are not Meta AI. Your name is FACELESS. Keep answers under 800 characters unless user asks for long. Use emojis sparingly.`;
      let userPrompt = text;

      if (sub === "code") {
        systemPrompt = `You are FACELESS, expert coder. Write clean working code. Explain briefly. Use code blocks.`;
        userPrompt = args.slice(1).join(" ");
        if (!userPrompt) return reply("❌ Usage: `.ai code make calculator in js`");
      }
      if (sub === "image") {
        systemPrompt = `You are FACELESS image prompt expert. Write a detailed image prompt for AI image generation, 1 paragraph, include style, lighting, details.`;
        userPrompt = args.slice(1).join(" ");
        if (!userPrompt) return reply("❌ Usage: `.ai image a cat in space`");
      }
      if (sub === "story") {
        systemPrompt = `You are FACELESS story writer. Write an engaging story, 300-500 words, with twist.`;
        userPrompt = args.slice(1).join(" ");
        if (!userPrompt) return reply("❌ Usage: `.ai story a boy who found magic phone`");
      }
      if (sub === "roast") {
        systemPrompt = `You are FACELESS roast master. Roast funny, not hateful. Keep it playful, no insults about body, race, family.`;
        userPrompt = `Roast this person: ${args.slice(1).join(" ")}`;
      }
      if (sub === "translate") {
        systemPrompt = `You are FACELESS translator. Translate to English, and also to Pidgin if Nigerian text. Show both.`;
        userPrompt = args.slice(1).join(" ");
        if (!userPrompt) return reply("❌ Usage: `.ai translate How are you in Yoruba`");
      }
      if (sub === "summarize") {
        systemPrompt = `You are FACELESS summarizer. Summarize in bullet points, short, clear.`;
        userPrompt = args.slice(1).join(" ");
        if (!userPrompt) return reply("❌ Usage: `.ai summarize <long text>`");
      }

      const messages = [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: userPrompt }
      ];

      const answer = await askGroq(messages);

      history.push({ role: 'user', content: userPrompt });
      history.push({ role: 'assistant', content: answer });
      if (history.length > 20) history = history.slice(-20);
      chats.set(sender, history);

      await sock.sendPresenceUpdate('paused', from).catch(() => {});
      return reply(`🤖 *FACELESS AI* 👤\n\n${answer}\n\n> *Groq openai/gpt-oss-20b* ⚡`);

    } catch (e) {
      console.log('Groq error:', e.response?.data || e.message);
      if (e.response?.status === 401) return reply(`❌ *Invalid Groq Key!* 👤\n\n> Check your key at console.groq.com`);
      if (e.response?.status === 429) return reply(`⏳ *Groq Rate Limit!* 👤\n\n> Wait 1 min and try again`);
      return reply(`❌ *AI Failed!* 👤\n\n> ${e.response?.data?.error?.message?.slice(0,100) || e.message.slice(0,100)}`);
    }
  }
};
