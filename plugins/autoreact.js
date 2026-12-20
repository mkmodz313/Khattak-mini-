const { cmd } = require('../arslan');
const { getFeature, setFeature } = require('../data/Features');

cmd({
    pattern: "autoreact",
    alias: ["autoreacts", "areact"],
    desc: "Auto react to chats, groups and channels",
    category: "settings",
    react: "👑"
}, async (conn, mek, m, { args, isOwner, botNumber, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");

        const mode = args[0]?.toLowerCase();
        if (mode === 'on' || mode === 'off') {
            await setFeature(`autoreact:${botNumber}`, mode === 'on');
            return reply(`*AUTO REACT ${mode.toUpperCase()}*`);
        }
        const current = await getFeature(`autoreact:${botNumber}`);
        reply(`*AUTO REACT:* ${current ? 'ON' : 'OFF'}\n.autoreact on / .autoreact off`);
    } catch (e) {
        console.error("Autoreact command error:", e);
        reply("❌ Setting save nahi hui.");
    }
});
