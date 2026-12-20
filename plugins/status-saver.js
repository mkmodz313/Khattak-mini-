const { cmd } = require("../arslan");
const { downloadContentFromMessage, jidNormalizedUser } = require("@whiskeysockets/baileys");

// Reply to a status with .save (or just "save")
async function saveStatus(conn, mek, from, reply) {
    const context = mek.message?.extendedTextMessage?.contextInfo;
    let quoted = context?.quotedMessage;
    if (quoted?.ephemeralMessage) quoted = quoted.ephemeralMessage.message;
    if (!quoted) return reply("*Kisi status par reply karke .save likhen.*");

    // Own number: the file goes to "Message yourself"
    const target = mek.key.fromMe ? jidNormalizedUser(conn.user.id) : from;

    const type = ["image", "video", "audio"].find(t => quoted[`${t}Message`]);
    if (!type) {
        const text = quoted.conversation || quoted.extendedTextMessage?.text;
        if (text) return conn.sendMessage(target, { text });
        return reply("*Yeh status save nahi ho sakta.*");
    }

    const media = quoted[`${type}Message`];
    const chunks = [];
    for await (const chunk of await downloadContentFromMessage(media, type)) chunks.push(chunk);
    await conn.sendMessage(target, {
        [type]: Buffer.concat(chunks),
        mimetype: media.mimetype,
        caption: media.caption || ""
    });
}

async function run(conn, mek, from, reply) {
    try {
        await saveStatus(conn, mek, from, reply);
    } catch (e) {
        console.error("Status save error:", e);
        await reply("❌ Status save nahi hua. Shayad purana ho chuka hai.");
    }
}

cmd({
    pattern: "save",
    alias: ["statussave", "savestatus"],
    desc: "Reply to a status to save it",
    category: "download",
    react: "📤"
}, async (conn, mek, m, { from, isOwner, reply }) => {
    if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
    await run(conn, mek, from, reply);
});

// Without prefix: "save" / "send" as a reply to a status
cmd({ on: "body", dontAddCommandList: true }, async (conn, mek, m, { from, body, isOwner, reply }) => {
    if (!isOwner || !["save", "send", "sendme"].includes(body.toLowerCase().trim())) return;
    if (mek.message?.extendedTextMessage?.contextInfo?.remoteJid !== "status@broadcast") return;
    await run(conn, mek, from, reply);
});
