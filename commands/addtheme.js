"use strict";

// Commands/addtheme.js
// FACELESS X MD
// REAL WHATSAPP SHARED GROUP CHAT THEME
// Changes wallpaper + bubble colours.
// Does NOT change group icon or profile picture.
// Group admin + bot admin required.

const THEMES = {
    default: {
        colorScheme: "Default",
        light: "#E8F0FF",
        dark: "#18243B"
    },
    blue: {
        colorScheme: "Default-Blue@Minimal",
        light: "#DCEBFF",
        dark: "#142C50"
    },
    emerald: {
        colorScheme: "Emerald@Minimal",
        light: "#D9F5E3",
        dark: "#123D25"
    },
    green: {
        colorScheme: "WhatsApp-Green",
        light: "#D9F5DF",
        dark: "#123D20"
    },
    pink: {
        colorScheme: "Pink@Minimal",
        light: "#FFE0EC",
        dark: "#491B32"
    },
    red: {
        colorScheme: "Red@Minimal",
        light: "#FFE0E0",
        dark: "#481717"
    },
    "royal-blue": {
        colorScheme: "Royal-Blue",
        light: "#DCE7FF",
        dark: "#17264B"
    },
    royalblue: {
        colorScheme: "Royal-Blue",
        light: "#DCE7FF",
        dark: "#17264B"
    },
    purple: {
        colorScheme: "Tyrian-Purple",
        light: "#F0DFFF",
        dark: "#351641"
    },
    tyrian: {
        colorScheme: "Tyrian-Purple",
        light: "#F0DFFF",
        dark: "#351641"
    },
    "tonal-blue": {
        colorScheme: "Default-Blue@Tonal",
        light: "#DCEBFF",
        dark: "#142C50"
    },
    "tonal-emerald": {
        colorScheme: "Emerald@Tonal",
        light: "#D9F5E3",
        dark: "#123D25"
    },
    "tonal-pink": {
        colorScheme: "Pink@Tonal",
        light: "#FFE0EC",
        dark: "#491B32"
    },
    "tonal-red": {
        colorScheme: "Red@Tonal",
        light: "#FFE0E0",
        dark: "#481717"
    },
    "tonal-purple": {
        colorScheme: "Tyrian-Purple@Tonal",
        light: "#F0DFFF",
        dark: "#351641"
    },
    "tonal-green": {
        colorScheme: "WhatsApp-Green@Tonal",
        light: "#D9F5DF",
        dark: "#123D20"
    },
    sunset: {
        colorScheme: "Sunset-Orange",
        light: "#FFE5D1",
        dark: "#482313"
    },
    orange: {
        colorScheme: "Sunset-Orange",
        light: "#FFE5D1",
        dark: "#482313"
    },
    cream: {
        colorScheme: "Cream",
        light: "#F5EBD6",
        dark: "#352B1E"
    },
    lemon: {
        colorScheme: "Lemon",
        light: "#F7F4C5",
        dark: "#383512"
    },
    lime: {
        colorScheme: "Lime",
        light: "#E8F5C9",
        dark: "#273A12"
    },
    teal: {
        colorScheme: "Merino-Teal",
        light: "#D5F0ED",
        dark: "#123B3A"
    },
    brown: {
        colorScheme: "Brown",
        light: "#F0DFCD",
        dark: "#382419"
    },
    charcoal: {
        colorScheme: "Charcoal-Green",
        light: "#DCE8DD",
        dark: "#17251C"
    },
    indigo: {
        colorScheme: "Pearl-Indigo",
        light: "#E0E2FF",
        dark: "#20234C"
    },
    yellow: {
        colorScheme: "Warm-Yellow",
        light: "#FFF0BD",
        dark: "#423313"
    }
};

function normalizeJid(jid = "") {
    return jid.split(":")[0];
}

function isAdmin(participant) {
    return (
        participant?.admin === "admin" ||
        participant?.admin === "superadmin"
    );
}

// ===== YOUR METHOD - sendMessage with chatTheme =====
async function setGroupTheme(sock, jid, theme) {
    if (typeof sock.sendMessage !== "function") {
        throw new Error("Baileys sendMessage is unavailable.");
    }

    return await sock.sendMessage(jid, {
        chatTheme: {
            colorScheme: theme.colorScheme,
            wallpaper: {
                type: "solid",
                color: {
                    light: theme.light,
                    dark: theme.dark
                },
                doodle: true
            }
        }
    });
}

async function resetGroupTheme(sock, jid) {
    return await sock.sendMessage(jid, {
        chatTheme: false
    });
}

module.exports = {
    name: "addtheme",

    aliases: [
        "settheme",
        "grouptheme",
        "theme",
        "sharedtheme",
        "resettheme"
    ],

    desc: "Change shared WhatsApp group wallpaper and bubble colours.",
    category: "Group",

    ownerOnly: false,
    adminOnly: true,

    execute: async (a, b, c) => {
        let sock, m, args, from, reply;

        if (a?.sock) {
            ({ sock, m, args = [], from, reply } = a);
        } else {
            sock = a;
            m = b;

            const ctx = c || {};

            args = ctx.args || [];
            from = ctx.from || m?.key?.remoteJid;
            reply = ctx.reply;
        }

        if (!sock || !m || !from) {
            throw new Error("Missing command context.");
        }

        if (!reply) {
            reply = async (text) => {
                return sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
            };
        }

        if (!from.endsWith("@g.us")) {
            return reply(
                "❌ *GROUP ONLY*\n\n" +
                "Use this command inside a WhatsApp group.\n\n" +
                "Example: .addtheme emerald"
            );
        }

        // VERIFY GROUP ADMINS

        let metadata;

        try {
            metadata = await sock.groupMetadata(from);
        } catch (error) {
            console.error("[ADDTHEME METADATA]", error);

            return reply(
                "❌ Unable to retrieve group information."
            );
        }

        const senderJid = normalizeJid(
            m.key.participant || m.key.remoteJid
        );

        const botJid = normalizeJid(
            sock.user?.id || ""
        );

        const sender = metadata.participants.find(
            p => normalizeJid(p.id) === senderJid
        );

        const bot = metadata.participants.find(
            p => normalizeJid(p.id) === botJid
        );

        if (!m.key.fromMe && !isAdmin(sender)) {
            return reply(
                "❌ *ADMIN ONLY*\n\n" +
                "Only group admins can change the group theme."
            );
        }

        if (!isAdmin(bot)) {
            return reply(
                "❌ *BOT IS NOT ADMIN*\n\n" +
                "Promote FACELESS X MD to group admin first."
            );
        }

        const input = args
            .join(" ")
            .trim()
            .toLowerCase()
            .split(/\s+/)[0] || "";

        const groupName = metadata.subject || "This Group";

        // SHOW AVAILABLE THEMES

        if (!input) {
            return reply(
                "🎨 *FACELESS X MD - GROUP THEMES*\n\n" +
                "*AVAILABLE THEMES*\n\n" +
                "🟦 blue\n" +
                "💚 emerald\n" +
                "🟢 green\n" +
                "🌸 pink\n" +
                "❤️ red\n" +
                "💜 purple\n" +
                "👑 royal-blue\n" +
                "🌅 sunset\n" +
                "🟡 orange\n" +
                "🤍 cream\n" +
                "🍋 lemon\n" +
                "💚 lime\n" +
                "🩵 teal\n" +
                "🤎 brown\n" +
                "⚫ charcoal\n" +
                "🔵 indigo\n" +
                "💛 yellow\n\n" +
                "*TONAL THEMES*\n" +
                "tonal-blue\n" +
                "tonal-emerald\n" +
                "tonal-pink\n" +
                "tonal-red\n" +
                "tonal-purple\n" +
                "tonal-green\n\n" +
                "*EXAMPLE*\n" +
                ".addtheme emerald\n\n" +
                "*RESET*\n" +
                ".resettheme\n\n" +
                "🏢 FACELESS TECH"
            );
        }

        try {
            // RESET THEME

            if (input === "reset" || input === "resettheme") {
                await reply(
                    "⏳ *RESETTING GROUP THEME...*"
                );

                await resetGroupTheme(sock, from);

                return reply(
                    "✅ *GROUP THEME RESET REQUEST SENT*\n\n" +
                    `Group: ${groupName}\n\n` +
                    "The shared theme has been reset to WhatsApp default.\n" +
                    "Group icon remains unchanged.\n\n" +
                    "🏢 FACELESS TECH"
                );
            }

            // CHECK SELECTED THEME

            const theme = THEMES[input];

            if (!theme) {
                return reply(
                    `❌ Unknown theme: ${input}\n\n` +
                    "Type .addtheme to see available themes."
                );
            }

            await reply(
                "⏳ *CHANGING GROUP THEME...*\n\n" +
                `Group: ${groupName}\n` +
                `Theme: ${input}\n\n` +
                "Updating shared wallpaper and bubble colours..."
            );

            // SEND REAL WHATSAPP CHAT THEME REQUEST - YOUR METHOD

            const result = await setGroupTheme(
                sock,
                from,
                theme
            );

            console.log(
                "[FACELESS ADDTHEME]",
                {
                    group: from,
                    theme: input,
                    messageId: result?.key?.id
                }
            );

            return reply(
                "✅ *GROUP THEME REQUEST SENT*\n\n" +
                `Group: ${groupName}\n` +
                `Theme: ${input}\n\n` +
                "✔ Shared wallpaper request sent\n" +
                "✔ Bubble colour request sent\n" +
                "✔ Group icon unchanged\n\n" +
                "WhatsApp must apply the theme on supported member devices. " +
                "Successful sending does not confirm application on every device.\n\n" +
                "🏢 FACELESS TECH"
            );

        } catch (error) {
            console.error("[ADDTHEME ERROR]", error);

            return reply(
                "❌ *FAILED TO CHANGE GROUP THEME*\n\n" +
                `${String(error.message || error).slice(0, 350)}\n\n` +
                "Check your Baileys version and WhatsApp support."
            );
        }
    }
};
