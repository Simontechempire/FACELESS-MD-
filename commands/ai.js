const axios = require("axios");

// PUT YOUR GROQ KEY IN .env or config.js
// GROQ_API_KEY=gsk_xxxx
const GROQ_KEY = process.env.GROQ_API_KEY || "PASTE_YOUR_GROQ_KEY_HERE";
const MODEL = "llama-3.3-70b-versatile"; // free + fast, also try llama-3.1-8b-instant

async function groq(prompt, system = "You are FACELESS X MD, a helpful WhatsApp bot. Reply short, clear, in simple English. Use emojis.") {
  const r = await axios.post("https://api.groq.com/openai/v1/chat/completions", {
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt }
    ],
    temperature: 0.7,
    max_tokens: 800
  }, {
    headers: { Authorization: `Bearer ${GROQ_KEY}`, "Content-Type": "application/json" },
    timeout: 30000
  });
  return r.data.choices[0].message.content.trim();
}

module.exports = {
  name: "ai",
  aliases: ["gpt", "chat", "ask", "groq"],
  desc: "30 AI cmds with Groq",
  category: "AI",
  ownerOnly: false,

  execute: async ({ reply, args }) => {
    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");

    const list = `┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *AI MENU - 30 CMDS*
┃ ✧ *FACELESS X MD - GROQ*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *💬 CHAT*
┃ ├╼⟡ .ai ai <q>
┃ ├╼⟡ .ai gpt <q>
┃ ├╼⟡ .ai chat <q>
┃ ├╼⟡ .ai ask <q>
┃ ├╼⟡ .ai explain <topic>
┃
┃ *✍️ WRITE*
┃ ├╼⟡ .ai story <topic>
┃ ├╼⟡ .ai poem <topic>
┃ ├╼⟡ .ai essay <topic>
┃ ├╼⟡ .ai caption <topic>
┃ ├╼⟡ .ai letter <topic>
┃ ├╼⟡ .ai email <topic>
┃ ├╼⟡ .ai cv <name>
┃ ├╼⟡ .ai business <idea>
┃
┃ *💻 CODE*
┃ ├╼⟡ .ai code <task>
┃ ├╼⟡ .ai debug <code>
┃ ├╼⟡ .ai summarize <text>
┃ ├╼⟡ .ai translate2 <text>
┃
┃ *🎉 FUN AI*
┃ ├╼⟡ .ai roast2 @user
┃ ├╼⟡ .ai pickup
┃ ├╼⟡ .ai song2 <topic>
┃ ├╼⟡ .ai rap <topic>
┃ ├╼⟡ .ai joke2
┃
┃ *🧠 HELP*
┃ ├╼⟡ .ai advice <topic>
┃ ├╼⟡ .ai idea <topic>
┃ ├╼⟡ .ai name <topic>
┃ ├╼⟡ .ai quiz <topic>
┃ ├╼⟡ .ai test <topic>
┃ └╼⟡ .ai tutor <topic>
┗━━━━━━━━━━━━━━━━━❍`;

    if (sub === "list" || sub === "help") return reply(list);
    if (!text && !["pickup","joke2"].includes(sub)) return reply(`Usage: .ai ${sub} <your text>\n\n${list}`);
    if (!GROQ_KEY || GROQ_KEY.includes("PASTE")) return reply("❌ No GROQ key.\n1. Go to console.groq.com\n2. Create API key\n3. Put in .env: GROQ_API_KEY=gsk_...\n4. Restart bot");

    try {
      await reply("⏳ Thinking...");
      let prompt = "", system = undefined;

      // 1-4. CHAT
      if (["ai","gpt","chat","ask"].includes(sub)) prompt = text;
      // 5. EXPLAIN
      else if (sub === "explain") prompt = `Explain this in simple way, step by step: ${text}`;
      // 6. STORY
      else if (sub === "story") prompt = `Write a short interesting story about: ${text}. Max 300 words.`;
      // 7. POEM
      else if (sub === "poem") prompt = `Write a beautiful short poem about: ${text}`;
      // 8. ESSAY
      else if (sub === "essay") prompt = `Write a short school essay about: ${text}. Simple English, 250 words.`;
      // 9. CAPTION
      else if (sub === "caption") prompt = `Give 5 cool WhatsApp / Instagram captions for: ${text}. With emojis and hashtags.`;
      // 10. LETTER
      else if (sub === "letter") prompt = `Write a formal / friendly letter about: ${text}`;
      // 11. EMAIL
      else if (sub === "email") prompt = `Write a professional email about: ${text}`;
      // 12. CV
      else if (sub === "cv") prompt = `Write a short CV / bio for a person named: ${text}. For WhatsApp bot user.`;
      // 13. BUSINESS
      else if (sub === "business") prompt = `Give a business plan idea for: ${text}. In Nigeria, low budget, step by step.`;
      // 14. CODE
      else if (sub === "code") { prompt = `Write code for: ${text}. Give only code + short explanation.`; system = "You are a coding expert. Reply with clean code."; }
      // 15. DEBUG
      else if (sub === "debug") { prompt = `Find bug and fix this code:\n${text}`; system = "You are a coding expert."; }
      // 16. SUMMARIZE
      else if (sub === "summarize") prompt = `Summarize this in short bullet points:\n${text}`;
      // 17. TRANSLATE2
      else if (sub === "translate2") prompt = `Translate this to English, Pidgin, and Yoruba if possible:\n${text}`;
      // 18. ROAST2
      else if (sub === "roast2") prompt = `Roast this person playfully, funny, NO slur, NO hate, NO insult about body/race/family: ${text}. Keep it funny and light.`;
      // 19. PICKUP
      else if (sub === "pickup") prompt = `Give 5 funny sweet pickup lines. Clean, no dirty.`;
      // 20. SONG2
      else if (sub === "song2") prompt = `Write short song lyrics about: ${text}. Catchy chorus.`;
      // 21. RAP
      else if (sub === "rap") prompt = `Write a short funny rap about: ${text}. 8 bars.`;
      // 22. JOKE2
      else if (sub === "joke2") prompt = `Tell one funny clean joke.`;
      // 23. ADVICE
      else if (sub === "advice") prompt = `Give good practical advice about: ${text}. Short, real, helpful.`;
      // 24. IDEA
      else if (sub === "idea") prompt = `Give 10 creative ideas for: ${text}`;
      // 25. NAME
      else if (sub === "name") prompt = `Give 10 cool names for: ${text}`;
      // 26. QUIZ
      else if (sub === "quiz") prompt = `Make a 5 question quiz about: ${text}. With answers at end.`;
      // 27. TEST
      else if (sub === "test") prompt = `Make a 5 question test about: ${text}. With answers.`;
      // 28. TUTOR - placeholder, handled below
      else if (sub === "tutor") prompt = `Teach me like a teacher, step by step, simple: ${text}`;
      // 29. IMAGINE - Groq is text only, so make prompt
      else if (sub === "imagine") prompt = `Describe an image in detail for AI image generator: ${text}`;
      // 30. IMAGE - same
      else if (sub === "image") prompt = `Describe an image in detail for AI image generator: ${text}`;
      else return reply(`❌ Unknown AI.\n${list}`);

      const out = await groq(prompt, system);
      return reply(`🤖 *FACELESS X AI*\n\n${out}`);
    } catch (e) {
      console.log("[GROQ ERROR]", e.response?.data || e.message);
      return reply(`❌ Groq error: ${e.response?.data?.error?.message || e.message}\nCheck your GROQ_API_KEY`);
    }
  }
};
