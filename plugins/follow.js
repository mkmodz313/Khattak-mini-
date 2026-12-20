// MK MODZ 313 - .follow : channel follow + bot unlock
const { cmd } = require('../arslan');
const config = require('../config');
const gate = require('../lib/gate');

cmd({
    pattern: "follow",
    alias: ["followchannel", "verify"],
    desc: "Channel follow karke bot unlock karo",
    category: "main",
    react: "📢",
    filename: __filename
}, async (conn, mek, m, { reply }) => {
    try {
        await gate.followNow(conn);
        reply(`✅ *Channel follow ho gaya — bot unlock!* 😎\nAb ${config.PREFIX}menu likho.\n\n${config.CHANNEL_LINK}`);
    } catch (e) {
        console.error('follow error:', e.message);
        reply(`❌ Auto-follow nahi hua.\n\nManually follow karo:\n${config.CHANNEL_LINK}\n\nPhir dobara *${config.PREFIX}follow* likho.`);
    }
});
