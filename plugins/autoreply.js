const { cmd } = require('../arslan');
const { getFeature, setFeature, getText, setText, resetGreetings, DEFAULT_REPLY } = require('../data/Features');

cmd({
    pattern: "autoreply",
    alias: ["autoreplay", "greeting"],
    desc: "Auto reply to first personal message",
    category: "settings",
    react: "💬"
}, async (conn, mek, m, { args, body, isOwner, botNumber2, botNumber, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");

        const key = `autoreply:${botNumber}`;
        const mode = args[0]?.toLowerCase().split('\n')[0];

        if (mode === 'on') {
            await resetGreetings(botNumber);
            await setFeature(key, true);
            return reply(`*✅ AUTO REPLY ON*\n\nMessage:\n${await getText(key) || DEFAULT_REPLY}`);
        }
        if (mode === 'off') {
            await setFeature(key, false);
            return reply("*❌ AUTO REPLY OFF*");
        }
        if (mode && mode.startsWith('set')) {
            const text = body.replace(/^\S+\s+set/i, '').trim();
            if (!text) return reply("Message bhi likhen:\n.autoreply set Assalam o Alaikum! Main jald jawab dunga.");
            await setText(key, text);
            return reply("*✅ Auto reply message save ho gaya.*");
        }
        reply(`*AUTO REPLY:* ${await getFeature(key) ? 'ON' : 'OFF'}\n\n.autoreply on\n.autoreply off\n.autoreply set <message>\n\nMessage:\n${await getText(key) || DEFAULT_REPLY}`);
    } catch (e) {
        console.error("Autoreply command error:", e);
        reply("❌ Setting save nahi hui.");
    }
});
