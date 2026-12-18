// Commands/repo.js - Repo / Repository - FACELESS-MD
const axios = require("axios");

const REPO_URL = "https://github.com/Simontechempire/FACELESS-MD-.git";
const REPO_API = "https://api.github.com/repos/Simontechempire/FACELESS-MD-";
const OWNER_URL = "https://github.com/Simontechempire";
const OWNER_AVATAR = "https://avatars.githubusercontent.com/u/Simontechempire?v=4";

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}

module.exports = {
  name: "repo",
  aliases: ["repository", "repos", "sc", "script"],
  desc: "Get bot repo / source code",
  category: "General",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    try {
      // ✅ Real repo info from GitHub API - no fake numbers
      let info = null;
      try {
        const r = await axios.get(REPO_API, { timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
        info = r.data;
      } catch {}

      const stars = info?.stargazers_count ?? "—";
      const forks = info?.forks_count ?? "—";
      const watchers = info?.watchers_count ?? "—";
      const lang = info?.language || "JavaScript";
      const desc = info?.description || "FACELESS X MD - WhatsApp Bot";
      const updated = info?.updated_at ? new Date(info.updated_at).toDateString() : "—";
      const owner = info?.owner?.login || "Simontechempire";

      const caption =
`╭───〔 🚀 *FACELESS X MD* 〕───╮\n` +
`│\n` +
`│  📦 *REPOSITORY*\n` +
`│  ${desc}\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  👤 *Owner:* ${owner}\n` +
`│  💻 *Language:* ${lang}\n` +
`│  ⭐ *Stars:* ${stars}\n` +
`│  🍴 *Forks:* ${forks}\n` +
`│  👀 *Watchers:* ${watchers}\n` +
`│  📅 *Updated:* ${updated}\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  🔗 *Repo Link:*\n` +
`│  ${REPO_URL}\n` +
`│\n` +
`│  👤 *Owner Profile:*\n` +
`│  ${OWNER_URL}\n` +
`│\n` +
`│  📥 *Clone:*\n` +
`│  git clone ${REPO_URL}\n` +
`│\n` +
`╰───〔 ⭐ *STAR & FORK AM* 〕───╯\n\n` +
`> ⭐ Star am for GitHub to support!`;

      // Try send with owner avatar
      try {
        const pic = await fetchBuffer(`https://avatars.githubusercontent.com/u/${owner}?v=4`);
        // If avatar fail, fallback to text
        if (pic.length > 1000) {
          return await sock.sendMessage(from, { image: pic, caption }, { quoted: m });
        }
      } catch {}
      return await reply(caption);
    } catch (e) {
      console.log("[REPO ERROR]", e.message);
      return await reply(`🚀 *FACELESS X MD - REPO*\n\n🔗 ${REPO_URL}\n\n⭐ Star & Fork am!`);
    }
  }
};
