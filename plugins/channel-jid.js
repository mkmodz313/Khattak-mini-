const { cmd } = require('../arslan');
const config = require('../config');
const { resolveChannel, extractInviteCode } = require('../lib/channel');

// .cid <whatsapp channel link>  ->  channel ka JID (@newsletter)
cmd({
    pattern: "cid",
    alias: ["channeljid", "newsletterjid", "chjid", "cjid"],
    desc: "WhatsApp channel link se JID nikalo",
    category: "tools",
    react: "🆔",
    filename: __filename
}, async (conn, mek, m, { from, args, q, reply }) => {
    try {
        // link: argument se, ya reply kiye hue message se
        const qm = (m && m.quoted && m.quoted.message) || {};
        const quotedText = qm.conversation
            || (qm.extendedTextMessage && qm.extendedTextMessage.text)
            || (qm.imageMessage && qm.imageMessage.caption)
            || (qm.videoMessage && qm.videoMessage.caption)
            || '';
        const input = [q, quotedText].find(t => extractInviteCode(t));

        if (!input) {
            return reply(
`⋆｡°✩𝐌𝐊𝐌𝐎𝐃𝐙𝟑𝟏𝟑↟⚜

♥━━⊱✿⊰━━♥

   ┇☠┇➣ 𝗖𝗛𝗔𝗡𝗡𝗘𝗟 𝗝𝗜𝗗

╭━━━━✮━━━━☠━☛
┇☠┇➣ Channel ka link do
┇☠┇➣ Example:
┇☠┇➣ ${config.PREFIX}cid https://whatsapp.com/channel/0029VbDRuV990x2tlVt0FW2Y
╰━━━━✮━━━━☠━☛

> ${config.BOT_FOOTER}`);
        }

        const ch = await resolveChannel(conn, input);

        const text =
`⋆｡°✩𝐌𝐊𝐌𝐎𝐃𝐙𝟑𝟏𝟑↟⚜

♥━━⊱✿⊰━━♥

   ┇☠┇➣ 𝗖𝗛𝗔𝗡𝗡𝗘𝗟 𝗝𝗜𝗗

╭━━━━✮━━━━☠━☛
┇☠┇➣ *Name:* ${ch.name || 'N/A'}
┇☠┇➣ *Followers:* ${ch.subscribers != null ? ch.subscribers : 'N/A'}
┇☠┇➣ *Link:* ${ch.link}
╰━━━━✮━━━━☠━☛

*JID:*
${ch.jid}

> ${config.BOT_FOOTER}`;

        await conn.sendMessage(from, { text }, { quoted: mek });
        // JID alag message mein, taake copy karna asaan ho
        await conn.sendMessage(from, { text: ch.jid }, { quoted: mek });
    } catch (e) {
        console.error('CID Error:', e);
        reply(`❌ JID nahi mila: ${e.message}`);
    }
});
