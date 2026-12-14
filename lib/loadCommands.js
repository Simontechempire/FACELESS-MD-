const fs = require("fs-extra");
const path = require("path");

let commands = new Map();

function loadCommands() {
  commands.clear();
  const dir = path.join(__dirname, "..", "commands");
  fs.ensureDirSync(dir);
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".js"));

  for (const file of files) {
    try {
      const filePath = path.join(dir, file);
      delete require.cache[require.resolve(filePath)];
      const cmd = require(filePath);
      if (!cmd.name || typeof cmd.execute !== "function") {
        console.log(`[CMD] Skip ${file} - no name/execute`);
        continue;
      }
      commands.set(cmd.name.toLowerCase(), cmd);
      // aliases
      if (cmd.aliases) {
        for (const a of cmd.aliases) commands.set(a.toLowerCase(), cmd);
      }
      console.log(`[CMD] Loaded .${cmd.name} from ${file}`);
    } catch (e) {
      console.log(`[CMD] Failed ${file}: ${e.message}`);
    }
  }
  return commands;
}

function getCommand(name) {
  return commands.get(name.toLowerCase());
}

function getAllCommands() {
  // unique only
  return [...new Set(commands.values())];
}

module.exports = { loadCommands, getCommand, getAllCommands };
