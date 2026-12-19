
// Commands/photoediting.js
// FACELESS PHOTO EDITING
// Real image processing through Catbox + wsrv.nl
// Node.js 20+ | No API key | No additional packages

const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const pino = require("pino");

const logger = pino({ level: "silent" });

const MAX_IMAGE_SIZE = 15 * 1024 * 1024;

// ===============================
// DOWNLOAD IMAGE
// ===============================

async function fetchBuffer(url, timeout = 60000) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: {
      "User-Agent": "Mozilla/5.0"
    }
  });

  if (!response.ok) {
    throw new Error(`Image server returned HTTP ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.startsWith("image/")) {
    throw new Error("Image server did not return an image.");
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!buffer.length || buffer.length > MAX_IMAGE_SIZE) {
    throw new Error("Invalid or oversized edited image.");
  }

  return buffer;
}

// ===============================
// UPLOAD TO CATBOX
// ===============================

async function uploadCatbox(buffer) {
  if (!globalThis.FormData || !globalThis.Blob) {
    throw new Error("Node.js 20 or newer is required.");
  }

  const form = new FormData();

  form.append("reqtype", "fileupload");
  form.append(
    "fileToUpload",
    new Blob([buffer], { type: "image/jpeg" }),
    "photo.jpg"
  );

  const response = await fetch("https://catbox.moe/user/api.php", {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60000)
  });

  if (!response.ok) {
    throw new Error(`Catbox upload failed: HTTP ${response.status}`);
  }

  const result = (await response.text()).trim();

  if (!/^https:\/\/files\.catbox\.moe\/[a-zA-Z0-9]+\.[a-zA-Z0-9]+$/.test(result)) {
    throw new Error("Catbox returned an invalid upload URL.");
  }

  return result;
}

// ===============================
// UNWRAP WHATSAPP MESSAGES
// ===============================

function unwrapMessage(message) {
  if (!message) return null;

  const wrappers = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "viewOnceMessageV2Extension",
    "documentWithCaptionMessage"
  ];

  let current = message;

  for (let i = 0; i < 8; i++) {
    let changed = false;

    for (const wrapper of wrappers) {
      if (current?.[wrapper]?.message) {
        current = current[wrapper].message;
        changed = true;
        break;
      }
    }

    if (!changed) break;
  }

  return current;
}

// ===============================
// GET IMAGE FROM MESSAGE
// ===============================

async function getImage(sock, m) {
  const direct = unwrapMessage(m?.message);

  let target = null;

  if (
    direct?.imageMessage ||
    direct?.stickerMessage
  ) {
    target = {
      key: m.key,
      message: direct
    };
  } else {
    const context =
      direct?.extendedTextMessage?.contextInfo ||
      direct?.imageMessage?.contextInfo ||
      direct?.videoMessage?.contextInfo;

    if (!context?.quotedMessage) {
      return null;
    }

    const quoted = unwrapMessage(context.quotedMessage);

    if (
      !quoted?.imageMessage &&
      !quoted?.stickerMessage
    ) {
      return null;
    }

    target = {
      key: {
        remoteJid: m.key.remoteJid,
        id: context.stanzaId,
        participant: context.participant,
        fromMe: false
      },
      message: quoted
    };
  }

  const buffer = await downloadMediaMessage(
    target,
    "buffer",
    {},
    {
      logger,
      reuploadRequest: sock.updateMediaMessage
        ? sock.updateMediaMessage.bind(sock)
        : undefined
    }
  );

  const result = Buffer.from(buffer);

  if (!result.length) {
    throw new Error("Downloaded image is empty.");
  }

  if (result.length > MAX_IMAGE_SIZE) {
    throw new Error("Image is too large. Maximum size is 15 MB.");
  }

  return result;
}

// ===============================
// WSRV IMAGE URL
// ===============================

function wsrv(url, params) {
  const query = new URLSearchParams({
    url,
    ...Object.fromEntries(
      Object.entries(params).map(([key, value]) => [
        key,
        String(value)
      ])
    )
  });

  return `https://wsrv.nl/?${query.toString()}`;
}

// ===============================
// EDIT PRESETS
// Uses documented wsrv parameters.
// ===============================

const EDITS = {

  // ENHANCEMENT
  enhance: {
    w: 1024, sharp: 2, mod: 1.1,
    con: 10, sat: 1.2, output: "jpg", q: 95
  },

  hd: {
    w: 2048, sharp: 3,
    con: 10, output: "jpg", q: 95
  },

  sharpen: {
    sharp: 3, output: "jpg", q: 95
  },

  bright: {
    mod: 1.4, output: "jpg", q: 90
  },

  dark: {
    mod: 0.7, output: "jpg", q: 90
  },

  contrast: {
    con: 40, output: "jpg", q: 90
  },

  // COLOR
  grayscale: {
    filt: "greyscale", output: "jpg", q: 90
  },

  blackwhite: {
    filt: "greyscale", con: 60,
    output: "jpg", q: 90
  },

  sepia: {
    filt: "sepia", output: "jpg", q: 90
  },

  invert: {
    filt: "negate", output: "jpg", q: 90
  },

  negative: {
    filt: "negate", output: "jpg", q: 90
  },

  saturate: {
    sat: 2, output: "jpg", q: 90
  },

  warm: {
    tint: "ff8800", output: "jpg", q: 90
  },

  cool: {
    tint: "0088ff", output: "jpg", q: 90
  },

  vintage: {
    filt: "sepia", con: 10, mod: 0.95,
    output: "jpg", q: 90
  },

  neon: {
    sat: 2, con: 40, hue: 35,
    output: "jpg", q: 90
  },

  // EFFECTS
  blur: {
    blur: 15, output: "jpg", q: 90
  },

  glow: {
    blur: 2, mod: 1.2, sat: 1.5,
    output: "jpg", q: 90
  },

  sketch: {
    filt: "greyscale", con: 65, sharp: 3,
    output: "jpg", q: 90
  },

  cartoon: {
    sat: 1.8, con: 40, sharp: 2,
    output: "jpg", q: 90
  },

  oilpaint: {
    blur: 3, sat: 1.6, con: 20,
    output: "jpg", q: 90
  },

  emboss: {
    filt: "greyscale", con: 70, sharp: 3,
    output: "jpg", q: 90
  },

  // SHAPE / STYLE
  circle: {
    w: 512, h: 512, fit: "cover",
    mask: "circle", output: "png"
  },

  square: {
    w: 512, h: 512, fit: "cover",
    output: "jpg", q: 90
  },

  mirror: {
    flop: 1, output: "jpg", q: 90
  },

  flip: {
    flip: 1, output: "jpg", q: 90
  },

  rotate: {
    ro: 90, output: "jpg", q: 90
  },

  resize: {
    w: 512, we: 1, output: "jpg", q: 85
  },

  small: {
    w: 512, we: 1, output: "jpg", q: 80
  },

  compress: {
    q: 30, output: "jpg"
  }
};

// These require processing operations not provided by
// the selected free image service.
const UNSUPPORTED = [
  "pixelate",
  "pixel",
  "vignette",
  "border"
];

// ===============================
// COMMAND
// ===============================

module.exports = {
  name: "photoediting",

  aliases: [
    "edit",
    "photoedit",
    "filter",
    "photolab",
    "enhance"
  ],

  desc: "Photo editing using real image processing.",
  category: "Media",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;

    // Support both command handler formats.
    if (a?.sock) {
      ({
        sock,
        m,
        args = [],
        from,
        reply
      } = a);
    } else {
      sock = a;
      m = b;

      const options = c || {};

      args = options.args || [];
      from = options.from || m?.key?.remoteJid;
      reply = options.reply;
    }

    if (!sock || !m || !from) {
      throw new Error("Invalid command context.");
    }

    if (!reply) {
      reply = async (text) =>
        sock.sendMessage(
          from,
          { text },
          { quoted: m }
        );
    }

    const sub = String(args[0] || "list").toLowerCase();

    // HELP
    const list = `
🎨 *FACELESS PHOTO EDITING*

Reply to an image or send an image with the command.

*ENHANCEMENT*
1. enhance
2. hd
3. sharpen
4. bright
5. dark
6. contrast

*COLOR*
7. grayscale
8. blackwhite
9. sepia
10. invert
11. negative
12. saturate
13. warm
14. cool
15. vintage
16. neon

*EFFECTS*
17. blur
18. glow
19. sketch
20. cartoon
21. oilpaint
22. emboss

*STYLE*
23. circle
24. square
25. mirror
26. flip
27. rotate
28. resize
29. small
30. compress

*NOT AVAILABLE*
pixelate, vignette, border

*USAGE*
.photoediting sepia
.photoediting enhance
.photoediting circle

Reply to an image with any command.

© 2026 FACELESS TECH
`;

    if (sub === "list" || sub === "help") {
      return reply(list);
    }

    if (UNSUPPORTED.includes(sub)) {
      return reply(
        `❌ "${sub}" is not supported by the current image processor.\n\n` +
        "I won't return an unedited image and pretend the effect worked."
      );
    }

    const preset = EDITS[sub];

    if (!preset) {
      return reply(
        `❌ Unknown edit: ${sub}\n\n${list}`
      );
    }

    try {
      const image = await getImage(sock, m);

      if (!image) {
        return reply(
          "❌ Send an image or reply directly to an image.\n\n" +
          "Example: .photoediting sepia"
        );
      }

      await reply(`⏳ Processing image: ${sub}...`);

      // Upload original image.
      const uploadedUrl = await uploadCatbox(image);

      // Process using actual image-processing service.
      const editedUrl = wsrv(uploadedUrl, preset);

      const output = await fetchBuffer(editedUrl);

      // Send actual processed image.
      await sock.sendMessage(
        from,
        {
          image: output,
          mimetype: preset.output === "png"
            ? "image/png"
            : "image/jpeg",
          caption:
            `🎨 *PHOTO EDITED SUCCESSFULLY*\n\n` +
            `Effect: ${sub}\n` +
            `Powered by FACELESS TECH`
        },
        { quoted: m }
      );

    } catch (error) {
      console.error(
        "[PHOTOEDIT ERROR]",
        error.stack || error.message
      );

      return reply(
        `❌ *PHOTO EDITING FAILED*\n\n` +
        `${error.message || "Unknown error"}\n\n` +
        `Please try again with a smaller image.`
      );
    }
  }
};
