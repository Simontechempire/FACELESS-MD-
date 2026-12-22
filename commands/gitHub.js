"use strict";
// Commands/download/github.js - .github <link / user / user/repo> - REAL DOWNLOAD
// Link or username REQUIRED. No fake.
// Order: GitHub API -> codeload direct zip

const axios = require("axios");

const HEADERS = { "User-Agent": "FACELESS-X-MD", "Accept": "application/vnd.github+json" };

function parseInput(input) {
  // Returns { user, repo } or { user } or null
  let s = input.trim().replace(/\/$/, "");
  // https://github.com/user/repo
  let m = s.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/);
  if (m) return { user: m[1], repo: m[2] };
  // user/repo
  m = s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (m) return { user: m[1], repo: m[2] };
  // just user
  m = s.match(/^([A-Za-z0-9_.-]+)$/);
  if (m) return { user: m[1], repo: null };
  return null;
}

module.exports = {
  name: "github",
  aliases: ["gh", "githubdl", "git", "repo"],
  desc: "Download GitHub repo as ZIP / view GitHub user",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const input = args.join(" ").trim();
    if (!input) {
      return reply(
        `💻 *GITHUB DOWNLOAD - LINK / USER REQUIRED*\n\n` +
        `Usage:\n` +
        `.github https://github.com/whiskeysockets/Baileys\n` +
        `.github whiskeysockets/Baileys\n` +
        `.github whiskeysockets\n\n` +
        `• Repo = download as ZIP\n` +
        `• User alone = profile info`
      );
    }

    const parsed = parseInput(input);
    if (!parsed) {
      return reply(
        `❌ Invalid format.\n\n` +
        `Use:\n` +
        `.github https://github.com/user/repo\n` +
        `.github user/repo\n` +
        `.github username`
      );
    }

    try {
      // ===== USER ONLY =====
      if (!parsed.repo) {
        await reply(`⏳ Fetching GitHub user @${parsed.user}...`);
        const r = await axios.get(`https://api.github.com/users/${parsed.user}`, { timeout: 20000, headers: HEADERS });
        const u = r.data;
        if (!u?.login) throw new Error("User not found");
        // Get top repos
        let topRepos = "";
        try {
          const rr = await axios.get(`https://api.github.com/users/${parsed.user}/repos?sort=stars&per_page=5`, { timeout: 20000, headers: HEADERS });
          if (Array.isArray(rr.data) && rr.data.length) {
            topRepos = `\n\n⭐ *Top Repos:*\n` + rr.data.map(x => `• ${x.name} - ⭐ ${x.stargazers_count} - ${x.html_url}`).join("\n");
          }
        } catch {}

        return reply(
          `💻 *GITHUB USER - @${u.login}*\n\n` +
          `👤 Name: ${u.name || "N/A"}\n` +
          `📝 Bio: ${u.bio || "N/A"}\n` +
          `📍 Location: ${u.location || "N/A"}\n` +
          `🏢 Company: ${u.company || "N/A"}\n` +
          `🔗 Blog: ${u.blog || "N/A"}\n` +
          `📦 Public Repos: ${u.public_repos}\n` +
          `👥 Followers: ${u.followers} | Following: ${u.following}\n` +
          `📅 Joined: ${new Date(u.created_at).toDateString()}\n` +
          `🔗 Profile: ${u.html_url}` +
          `${topRepos}\n\n` +
          `To download a repo:\n.github ${u.login}/<repo-name>\n\n` +
          `🏢 FACELESS TECH`
        );
      }

      // ===== REPO =====
      await reply(`⏳ Fetching repo ${parsed.user}/${parsed.repo}...`);

      const r = await axios.get(`https://api.github.com/repos/${parsed.user}/${parsed.repo}`, { timeout: 20000, headers: HEADERS });
      const repo = r.data;
      if (!repo?.full_name) throw new Error("Repo not found");

      const info =
        `💻 *GITHUB REPO - REAL*\n\n` +
        `📦 Name: ${repo.full_name}\n` +
        `📝 Desc: ${repo.description || "No description"}\n` +
        `👤 Owner: ${repo.owner?.login}\n` +
        `⭐ Stars: ${repo.stargazers_count} | 🍴 Forks: ${repo.forks_count} | 👀 Watchers: ${repo.watchers_count}\n` +
        `💻 Language: ${repo.language || "N/A"}\n` +
        `📦 Size: ${(repo.size / 1024).toFixed(2)} MB\n` +
        `🌿 Default Branch: ${repo.default_branch}\n` +
        `📅 Updated: ${new Date(repo.updated_at).toDateString()}\n` +
        `📄 License: ${repo.license?.name || "None"}\n` +
        `🔗 Link: ${repo.html_url}\n\n` +
        `⏳ Downloading ZIP now...`;

      await reply(info);

      // Download ZIP via codeload - REAL file, not fake link
      const zipUrl = `https://codeload.github.com/${parsed.user}/${parsed.repo}/zip/refs/heads/${repo.default_branch}`;
      const dl = await axios.get(zipUrl, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64*1024*1024, headers: { "User-Agent": "FACELESS-X-MD" } });
      const buf = Buffer.from(dl.data);
      if (buf.length < 1000) throw new Error("ZIP too small - repo fit be empty / private");
      // ZIP magic: PK
      if (buf[0] !== 0x50 || buf[1] !== 0x4B) throw new Error("Downloaded file no be ZIP - repo fit be private");
      if (buf.length > 64*1024*1024) {
        return reply(
          `❌ Repo too big for WhatsApp (>64MB).\n\n` +
          `Download directly:\n${repo.html_url}/archive/refs/heads/${repo.default_branch}.zip\n\n` +
          `Size: ${(buf.length/1024/1024).toFixed(2)} MB`
        );
      }

      await sock.sendMessage(from, {
        document: buf,
        mimetype: "application/zip",
        fileName: `${parsed.repo}-${repo.default_branch}.zip`,
        caption:
          `✅ *GITHUB REPO DOWNLOADED - REAL*\n\n` +
          `📦 ${repo.full_name}\n` +
          `📦 ZIP Size: ${(buf.length/1024).toFixed(0)} KB\n` +
          `⭐ Stars: ${repo.stargazers_count}\n` +
          `💻 Language: ${repo.language || "N/A"}\n\n` +
          `Unzip am for your phone / PC.\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[GITHUB ERROR]", e?.response?.status, e.message);
      const status = e?.response?.status;
      if (status === 404) {
        return reply(
          `❌ Not found: ${input}\n\n` +
          `Check:\n` +
          `• Spelling correct?\n` +
          `• Repo na private? Private repo no go download\n` +
          `• Repo exist? Open for browser: https://github.com/${input}`
        );
      }
      if (status === 403) {
        return reply(`❌ GitHub API rate limit reached. Try again in 1 hour.\n\nTip: No spam .github too much.`);
      }
      return reply(`❌ GitHub failed.\n\n${String(e.message||"").slice(0,250)}\n\nTry:\n.github whiskeysockets/Baileys`);
    }
  }
};
