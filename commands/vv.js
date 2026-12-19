
// Commands/vv.js
// FACELESS - VIEW ONCE OPENER
// Compatible with Baileys 6.x and 7.x using dynamic import.
// Supports quoted view-once and normal image/video/audio messages.

let baileysModulePromise;

function getBaileys() {
  if (!baileysModulePromise) {
    baileysModulePromise = import("@whiskeysockets/baileys");
  }
  return baileysModulePromise;
}

function toSC(value) {
  const mp = {
    a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ғ",g:"ɢ",h:"ʜ",
    i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",
    q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",
    y:"ʏ",z:"ᴢ"
  };

  return String(value)
    .toLowerCase()
    .split("")
    .map(char => mp[char] || char)
    .join("");
}

function digits(value) {
  return String(value || "").split(":")[0].replace(/\D/g, "");
}

function normalizeOwners(value) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value])
    .map(digits)
    .filter(Boolean);
}

function isOwnerCheck(sock, m, sender, isOwner, config = {}) {
  if (isOwner === true || m?.isOwner === true) return true;
  if (m?.key?.fromMe || m?.fromMe) return true;

  const senderIds = [
    digits(sender),
    digits(m?.sender),
    digits(m?.key?.participant),
    digits(m?.key?.remoteJid)
  ].filter(Boolean);

  const botIds = [
    digits(sock?.user?.id),
    digits(sock?.user?.lid),
    digits(sock?.user?.jid)
  ].filter(Boolean);

  if (senderIds.some(id => botIds.includes(id))) return true;

  const configuredOwners = [
    ...normalizeOwners(config?.mainOwner),
    ...normalizeOwners(config?.ownerNumber),
    ...normalizeOwners(config?.ownerNumbers),
    ...normalizeOwners(config?.owners),
    ...normalizeOwners(process.env.MAIN_OWNER),
    ...normalizeOwners(process.env.OWNER_NUMBER)
  ];

  return senderIds.some(id => configuredOwners.includes(id));
}

// Unwrap WhatsApp message containers without modifying the original object.
function unwrapMessage(message) {
  let current = message;

  for (let i = 0; i < 12; i++) {
    if (!current || typeof current !== "object") break;

    const wrapper =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.documentWithCaptionMessage?.message ||
      current.editedMessage?.message;

    if (!wrapper) break;
    current = wrapper;
  }

  return current;
}

function getMedia(message) {
  const content = unwrapMessage(message);
  if (!content) return null;

  for (const type of ["image", "video", "audio"]) {
    const key = `${type}Message`;

    if (content[key]) {
      return {
        type,
        message: content[key],
        content
      };
    }
  }

  return null;
}

function getContextInfo(message) {
  const content = unwrapMessage(message);
  if (!content) return null;

  const possible = [
    content.extendedTextMessage?.contextInfo,
    content.imageMessage?.contextInfo,
    content.videoMessage?.contextInfo,
    content.audioMessage?.contextInfo,
    content.documentMessage?.contextInfo,
    content.stickerMessage?.contextInfo,
    content.buttonsResponseMessage?.contextInfo,
    content.listResponseMessage?.contextInfo,
    content.templateButtonReplyMessage?.contextInfo
  ];

  return possible.find(Boolean) || null;
}

function streamToBuffer(stream) {
  return new Promise(async (resolve, reject) => {
    try {
      const chunks = [];

      for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
      }

      resolve(Buffer.concat(chunks));
    } catch (error) {
      reject(error);
    }
  });
}

function makeQuotedMessage(m, ctxInfo) {
  const chat = m?.key?.remoteJid || m?.chat || m?.from;

  // Best source: original quoted protobuf message.
  if (ctxInfo?.quotedMessage) {
    return {
      message: ctxInfo.quotedMessage,
      key: {
        remoteJid: chat,
        id: ctxInfo.stanzaId,
        participant: ctxInfo.participant,
        fromMe: false
      }
    };
  }

  // Handler may attach a full quoted WAMessage.
  const quoted = m?.quoted;

  if (quoted?.message && quoted?.key) {
    return {
      message: quoted.message,
      key: quoted.key
    };
  }

  if (quoted?.message) {
    return {
      message: quoted.message,
      key: quoted.key || {
        remoteJid: chat,
        id: quoted.id || quoted.key?.id,
        participant: quoted.participant,
        fromMe: false
      }
    };
  }

  // Some handlers expose the quoted message body directly.
  if (quoted?.msg) {
    const msg = quoted.msg;

    if (
      msg.imageMessage ||
      msg.videoMessage ||
      msg.audioMessage ||
      msg.viewOnceMessage ||
      msg.viewOnceMessageV2
    ) {
      return {
        message: msg,
        key: quoted.key || {
          remoteJid: chat,
          id: quoted.id,
          participant: quoted.participant,
          fromMe: false
        }
      };
    }

    // Baileys handlers sometimes expose imageMessage/videoMessage directly.
    if (msg.mimetype || msg.mediaKey) {
      const type = String(msg.mimetype || "").startsWith("video/")
        ? "video"
        : String(msg.mimetype || "").startsWith("audio/")
          ? "audio"
          : "image";

      return {
        message: { [`${type}Message`]: msg },
        key: quoted.key || {
          remoteJid: chat,
          id: quoted.id,
          participant: quoted.participant,
          fromMe: false
        }
      };
    }
  }

  // Direct raw message content.
  if (
    quoted?.imageMessage ||
    quoted?.videoMessage ||
    quoted?.audioMessage ||
    quoted?.viewOnceMessage ||
    quoted?.viewOnceMessageV2
  ) {
    return {
      message: quoted,
      key: quoted.key || {
        remoteJid: chat,
        id: quoted.id,
        participant: quoted.participant,
        fromMe: false
      }
    };
  }

  return null;
}

async function downloadQuotedMedia(baileys, quotedMessage, media) {
  const { downloadContentFromMessage, downloadMediaMessage } = baileys;

  let lastError;

  // Method 1: download the actual media object from the unwrapped message.
  if (typeof downloadContentFromMessage === "function") {
    try {
      const stream = await downloadContentFromMessage(
        media.message,
        media.type
      );

      const buffer = await streamToBuffer(stream);

      if (buffer.length > 0) return buffer;
    } catch (error) {
      lastError = error;
      console.log("[VV] Stream download failed:", error.message);
    }
  }

  // Method 2: Baileys full-message downloader.
  if (
    typeof downloadMediaMessage === "function" &&
    quotedMessage?.key?.id &&
    quotedMessage?.key?.remoteJid
  ) {
    try {
      const buffer = await downloadMediaMessage(
        {
          key: quotedMessage.key,
          message: quotedMessage.message
        },
        "buffer",
        {},
        {
          logger: console,
          reuploadRequest: async message => {
            if (typeof sockUpdateMediaMessage === "function") {
              return sockUpdateMediaMessage(message);
            }
            throw new Error("Media reupload is unavailable.");
          }
        }
      );

      if (Buffer.isBuffer(buffer) && buffer.length > 0) return buffer;
    } catch (error) {
      lastError = error;
      console.log("[VV] Full-message download failed:", error.message);
    }
  }

  throw lastError || new Error("Baileys could not download this media.");
}

// Set by execute before the fallback downloader runs.
let sockUpdateMediaMessage = null;

module.exports = {
  name: "vv",
  aliases: ["viewonce", "vo"],
  desc: "Open quoted view-once or normal media - Owner Only",
  category: "Download",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner, config;

    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, reply, isOwner, config } = a);
    } else {
      sock = a;
      m = b;

      const ctx = c || {};

      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid || m?.chat || m?.from;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply || m?.reply;
      isOwner = ctx.isOwner;
      config = ctx.config;
    }

    if (!sock || !m || !from) {
      return;
    }

    if (!reply) {
      reply = text =>
        sock.sendMessage(from, { text: String(text) }, { quoted: m });
    }

    if (!isOwnerCheck(sock, m, sender, isOwner, config || {})) {
      return reply(`> ${toSC("Owner only")}`);
    }

    try {
      // Get context information from the command message.
      const ctxInfo = getContextInfo(m.message);

      // Resolve the original quoted message and its key.
      const quotedMessage = makeQuotedMessage(m, ctxInfo);

      if (!quotedMessage?.message) {
        return reply(`> ${toSC("Reply directly to an image, video or audio message")}`);
      }

      // Unwrap view-once and other WhatsApp message containers.
      const media = getMedia(quotedMessage.message);

      if (!media) {
        return reply(`> ${toSC("The quoted message has no supported image, video or audio media")}`);
      }

      const baileys = await getBaileys();

      // Keep the socket reupload method available for Baileys retry handling.
      sockUpdateMediaMessage =
        typeof sock.updateMediaMessage === "function"
          ? sock.updateMediaMessage.bind(sock)
          : null;

      await reply(`⏳ ${toSC("Downloading media...")}`);

      const buffer = await downloadQuotedMedia(
        baileys,
        quotedMessage,
        media
      );

      if (!Buffer.isBuffer(buffer) || buffer.length < 100) {
        throw new Error("Downloaded media is empty or incomplete.");
      }

      const mediaObject = media.message;
      const caption = `> ${toSC("View once opened")}`;

      if (media.type === "image") {
        await sock.sendMessage(
          from,
          {
            image: buffer,
            mimetype: mediaObject.mimetype || "image/jpeg",
            caption
          },
          { quoted: m }
        );
      } else if (media.type === "video") {
        await sock.sendMessage(
          from,
          {
            video: buffer,
            mimetype: mediaObject.mimetype || "video/mp4",
            caption
          },
          { quoted: m }
        );
      } else {
        const mime = mediaObject.mimetype || "audio/ogg; codecs=opus";

        await sock.sendMessage(
          from,
          {
            audio: buffer,
            mimetype: mime,
            ptt: Boolean(mediaObject.ptt)
          },
          { quoted: m }
        );
      }

      try {
        if (m.key) {
          await sock.sendMessage(from, {
            react: {
              text: "👀",
              key: m.key
            }
          });
        }
      } catch {}

    } catch (error) {
      console.error("[VV ERROR]", error?.stack || error);

      const message = String(error?.message || "Unknown error").slice(0, 180);

      return reply(
        `❌ ${toSC("Could not download this media")}\n${message}\n\n` +
        `> ${toSC("Make sure the original message is still available.")}`
      );
    }
  }
};
