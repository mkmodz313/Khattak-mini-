const { cmd } = require('../arslan');
const { getFeature, setFeature } = require('../data/Features');

// .autostatussave on/off -> contacts ke status bot ki apni chat mein save ho jate hain
// (WhatsApp bot seedha phone ki gallery mein save nahi kar sakta; "Message yourself" chat se gallery mein save hota hai)
cmd({
    pattern: "autostatussave",
    alias: ["autosavestatus", "statusautosave"],
    desc: "Contacts ke status automatically save karo",
    category: "settings",
    react: "📥"
}, async (conn, mek, m, { args, isOwner, botNumber, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
        const mode = (args[0] || '').toLowerCase();
        if (mode === 'on' || mode === 'off') {
            await setFeature(`statussave:${botNumber}`, mode === 'on');
            return reply(`*AUTO STATUS SAVE ${mode.toUpperCase()}* ✅\n${mode === 'on' ? '_Ab jo bhi status lagega, aapki "Message yourself" chat mein aa jayega._' : ''}`);
        }
        const cur = await getFeature(`statussave:${botNumber}`);
        reply(`*AUTO STATUS SAVE:* ${cur ? 'ON' : 'OFF'}\n.autostatussave on / .autostatussave off`);
    } catch (e) {
        console.error('statussave error:', e);
        reply('❌ Setting save nahi hui.');
    }
});
