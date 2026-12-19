// MK MODZ 313 - AUTO FORWARD: .g2c  .c2g  .g2s  .autofwd   (sab owner only)
const { cmd } = require('../arslan');
const { resolveChannel, getBotChannel } = require('../lib/channel');
const { getFwdState, saveFwdState, subscribeChannel } = require('../lib/extras');

const onoff = a => String(a || '').toLowerCase();
const GROUP_ONLY = "❌ Ye command *group* ke andar chalao.";

async function pickChannel(conn, linkArg) {
    if (linkArg) return resolveChannel(conn, linkArg);
    const ch = await getBotChannel(conn);
    if (!ch) throw new Error('Channel resolve nahi hua (bot connected hai? CHANNEL_LINK sahi hai?)');
    return ch;
}

const toggleList = (list, id, on) => { const i = list.indexOf(id); if (on && i < 0) list.push(id); if (!on && i >= 0) list.splice(i, 1); };

// ---- GROUP -> CHANNEL
cmd({
    pattern: "g2c", desc: "Group ke messages channel par auto forward", category: "settings", react: "📡"
}, async (conn, mek, m, { from, args, isOwner, isGroup, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
        if (!isGroup) return reply(GROUP_ONLY);
        const st = await getFwdState();
        const mode = onoff(args[0]);
        if (mode !== 'on' && mode !== 'off')
            return reply(`*GROUP ➜ CHANNEL:* ${st.g2c.groups.includes(from) ? 'ON' : 'OFF'}\n.g2c on [channel link]\n.g2c off\n\n_Bot us channel ka *admin* hona chahiye._`);
        if (mode === 'on') {
            const ch = await pickChannel(conn, args[1]);
            st.g2c.channelJid = ch.jid;
            toggleList(st.g2c.groups, from, true);
            await saveFwdState();
            return reply(`*GROUP ➜ CHANNEL ON* ✅\nChannel: ${ch.name || ch.jid}\n_Is group ke naye messages channel par jayenge (commands nahi)._`);
        }
        toggleList(st.g2c.groups, from, false);
        await saveFwdState();
        reply('*GROUP ➜ CHANNEL OFF* ✅');
    } catch (e) { reply(`❌ ${e.message}`); }
});

// ---- CHANNEL -> GROUP
cmd({
    pattern: "c2g", desc: "Channel ke posts is group mein auto forward", category: "settings", react: "📡"
}, async (conn, mek, m, { from, args, isOwner, isGroup, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
        if (!isGroup) return reply(GROUP_ONLY);
        const st = await getFwdState();
        const mode = onoff(args[0]);
        if (mode !== 'on' && mode !== 'off')
            return reply(`*CHANNEL ➜ GROUP:* ${st.c2g.groups.includes(from) ? 'ON' : 'OFF'}\n.c2g on [channel link]\n.c2g off`);
        if (mode === 'on') {
            const ch = await pickChannel(conn, args[1]);
            st.c2g.channelJid = ch.jid;
            toggleList(st.c2g.groups, from, true);
            await saveFwdState();
            await subscribeChannel(conn, ch.jid);
            return reply(`*CHANNEL ➜ GROUP ON* ✅\nChannel: ${ch.name || ch.jid}\n_Channel ke naye posts is group mein aayenge._`);
        }
        toggleList(st.c2g.groups, from, false);
        await saveFwdState();
        reply('*CHANNEL ➜ GROUP OFF* ✅');
    } catch (e) { reply(`❌ ${e.message}`); }
});

// ---- GROUP -> STATUS
cmd({
    pattern: "g2s", desc: "Group ke messages status par auto post", category: "settings", react: "📡"
}, async (conn, mek, m, { from, args, isOwner, isGroup, reply }) => {
    try {
        if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
        if (!isGroup) return reply(GROUP_ONLY);
        const st = await getFwdState();
        const mode = onoff(args[0]);
        if (mode !== 'on' && mode !== 'off')
            return reply(`*GROUP ➜ STATUS:* ${st.g2s.groups.includes(from) ? 'ON' : 'OFF'}\n.g2s on\n.g2s off\n\n_Status sirf is group ke members ko dikhega._`);
        toggleList(st.g2s.groups, from, mode === 'on');
        await saveFwdState();
        reply(`*GROUP ➜ STATUS ${mode.toUpperCase()}* ✅`);
    } catch (e) { reply(`❌ ${e.message}`); }
});

// ---- overview
cmd({
    pattern: "autofwd", alias: ["autoforward", "fwdstatus"], desc: "Auto forward settings dekho", category: "settings", react: "📡"
}, async (conn, mek, m, { isOwner, reply }) => {
    if (!isOwner) return reply("*YEH COMMAND SIRF OWNER KE LIYE HAI 😎*");
    const st = await getFwdState();
    reply(
`*AUTO FORWARD*

*Group ➜ Channel:* ${st.g2c.groups.length} group(s)
*Channel ➜ Group:* ${st.c2g.groups.length} group(s)
*Group ➜ Status:* ${st.g2s.groups.length} group(s)

Group ke andar chalao:
.g2c on/off
.c2g on/off
.g2s on/off`);
});
