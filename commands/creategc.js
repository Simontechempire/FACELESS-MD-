
// Commands/creategc.js
// .creategc <group name> @user / number

const {
    jidNormalizedUser
} = require("@whiskeysockets/baileys");

function digits(value) {
    return String(value || "")
        .split(":")[0]
        .replace(/\D/g, "");
}

function getSenderIds(m, sender) {
    const ids = new Set();

    [
        sender,
        m?.sender,
        m?.key?.participant,
        m?.key?.participantAlt,
        m?.key?.remoteJidAlt
    ].forEach(value => {
        const number = digits(value);
        if (number) ids.add(number);
    });

    return ids;
}

function isOwner(sock, m, sender, config) {
    if (m?.key?.fromMe || m?.fromMe || m?.isOwner) {
        return true;
    }

    const ids = getSenderIds(m, sender);

    const botIds = [
        sock?.user?.id,
        sock?.user?.lid
    ].map(digits).filter(Boolean);

    const owners = [
        ...(config?.mainOwner || []),
        process.env.MAIN_OWNER,
        process.env.OWNER_NUMBER
    ].map(digits).filter(Boolean);

    return botIds.some(id => ids.has(id)) ||
        owners.some(id => ids.has(id));
}

module.exports = {
    name: "creategc",
    aliases: [
        "creategroup",
        "newgc",
        "makegc",
        "creategroupchat"
    ],
    desc: "Create a WhatsApp group",
    category: "Group",
    ownerOnly: true,

    execute: async (a, b, c) => {
        let sock, m, args, from, sender, config, reply;

        if (a?.sock) {
            ({
                sock,
                m,
                args = [],
                from,
                sender,
                config,
                reply
            } = a);
        } else {
            sock = a;
            m = b;

            const ctx = c || {};

            args = ctx.args || [];
            from = ctx.from || m?.chat || m?.from;
            sender = ctx.sender || m?.sender;
            config = ctx.config;
            reply = ctx.reply || m?.reply;
        }

        if (!sock) return;

        if (!reply) {
            reply = async text =>
                sock.sendMessage(
                    from,
                    { text: String(text) },
                    { quoted: m }
                );
        }

        if (!isOwner(sock, m, sender, config)) {
            return reply("❌ Owner only command.");
        }

        // Extract mentions from Baileys message context.
        const contextInfo =
            m?.message?.extendedTextMessage?.contextInfo ||
            m?.message?.imageMessage?.contextInfo ||
            m?.message?.videoMessage?.contextInfo ||
            {};

        const mentioned = contextInfo.mentionedJid || [];
        const quotedSender = contextInfo.participant;

        const participants = new Set();

        // Add mentioned users.
        for (const jid of mentioned) {
            if (jid && typeof jid === "string") {
                participants.add(jidNormalizedUser(jid));
            }
        }

        // Extract group name and phone numbers.
        const nameParts = [];

        for (const raw of args) {
            const arg = String(raw).trim();

            if (!arg) continue;

            const number = digits(arg.replace(/^@/, ""));

            if (/^\+?\d{10,15}$/.test(arg.replace(/[\s()-]/g, ""))) {
                participants.add(`${number}@s.whatsapp.net`);
            } else if (arg.startsWith("@") && number.length >= 10) {
                participants.add(`${number}@s.whatsapp.net`);
            } else {
                nameParts.push(arg);
            }
        }

        // Add quoted participant if available.
        if (quotedSender) {
            participants.add(jidNormalizedUser(quotedSender));
        }

        // Never add the bot itself as a participant.
        const botJid = jidNormalizedUser(sock.user?.id || "");

        if (botJid) participants.delete(botJid);

        const groupName = nameParts.join(" ").trim();
        const memberList = [...participants].filter(jid =>
            jid &&
            (jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid"))
        );

        if (!groupName) {
            return reply(
                "❌ GROUP NAME REQUIRED\n\n" +
                "Usage:\n" +
                ".creategc My New Group @user\n" +
                ".creategc My New Group 2348012345678\n" +
                "Or reply to a user's message."
            );
        }

        if (!memberList.length) {
            return reply(
                "❌ NO PARTICIPANTS FOUND\n\n" +
                "Tag at least one WhatsApp user or provide a valid number."
            );
        }

        await reply(
            `⏳ Creating group...\n\n` +
            `📌 Name: ${groupName}\n` +
            `👥 Participants: ${memberList.length}`
        );

        try {
            if (typeof sock.groupCreate !== "function") {
                throw new Error("This Baileys socket does not support groupCreate.");
            }

            const result = await sock.groupCreate(
                groupName,
                memberList
            );

            const groupId = result?.id;

            if (!groupId) {
                throw new Error("WhatsApp did not return a group ID.");
            }

            let invite = null;

            try {
                invite = await sock.groupInviteCode(groupId);
            } catch (_) {}

            return reply(
                "┏━━━━━━━━━━━━━━━━━━\n" +
                "┃ ✅ GROUP CREATED\n" +
                "┣━━━━━━━━━━━━━━━━━━\n" +
                `┃ 📌 Name: ${groupName}\n` +
                `┃ 👥 Participants: ${memberList.length}\n` +
                `┃ 🆔 ID: ${groupId}\n` +
                "┣━━━━━━━━━━━━━━━━━━\n" +
                (invite
                    ? `┃ 🔗 https://chat.whatsapp.com/${invite}\n`
                    : "┃ ⚠️ Invite link unavailable\n") +
                "┗━━━━━━━━━━━━━━━━━━"
            );

        } catch (error) {
            console.error("[CREATEGC ERROR]", error);

            return reply(
                "❌ GROUP CREATION FAILED\n\n" +
                `Reason: ${error?.message || "Unknown error"}\n\n` +
                "Check that:\n" +
                "• The bot is connected to WhatsApp.\n" +
                "• The participants are valid.\n" +
                "• Your WhatsApp account can create groups."
            );
        }
    }
};
