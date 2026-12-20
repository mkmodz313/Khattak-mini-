const { cmd } = require('../arslan');
const { setMute, clearMute } = require('../data/Features');
const { findMember, isOwnerMember } = require('../lib/auto-features');

// Checks permissions and finds the mentioned (or replied-to) member
async function getTarget(conn, mek, { from, isGroup, isOwner, reply }) {
    if (!isGroup) return reply("❌ Yeh command sirf group mein chalti hai.").then(() => null);

    const { participants } = await conn.groupMetadata(from);
    const sender = mek.key.fromMe
        ? findMember(participants, [conn.user.id, conn.user.lid])
        : findMember(participants, [mek.key.participant, mek.key.participantAlt]);
    if (!isOwner && !sender?.admin) return reply("❌ Sirf group admin ya owner.").then(() => null);

    const bot = findMember(participants, [conn.user.id, conn.user.lid]);
    if (!bot?.admin) return reply("❌ Pehle bot ko group admin banayen.").then(() => null);

    const context = mek.message?.extendedTextMessage?.contextInfo;
    const jid = context?.mentionedJid?.[0] || context?.participant;
    const target = jid && findMember(participants, [jid]);
    if (!target) return reply("❌ Member ko mention karein ya uske message par reply karein.").then(() => null);

    if (target === bot || target.admin || isOwnerMember(target)) {
        return reply("❌ Admin, owner ya bot par yeh command nahi chalti.").then(() => null);
    }
    return target;
}

const tag = (member) => `@${member.id.split('@')[0]}`;

cmd({
    pattern: "remove",
    alias: ["kick", "k"],
    desc: "Remove a mentioned member",
    category: "group",
    react: "🗑️"
}, async (conn, mek, m, ctx) => {
    try {
        const target = await getTarget(conn, mek, ctx);
        if (!target) return;
        await conn.groupParticipantsUpdate(ctx.from, [target.id], 'remove');
        await conn.sendMessage(ctx.from, { text: `🚫 ${tag(target)} remove kar diya gaya.`, mentions: [target.id] });
    } catch (e) {
        console.error("Remove error:", e);
        await ctx.reply("❌ Member remove nahi hua.");
    }
});

cmd({
    pattern: "mute",
    alias: ["gblock"],
    desc: "Delete a member's messages for some hours: .mute @user 8",
    category: "group",
    react: "🔇"
}, async (conn, mek, m, ctx) => {
    try {
        const target = await getTarget(conn, mek, ctx);
        if (!target) return;
        const hours = Number(ctx.args.find(a => /^\d+(\.\d+)?h?$/i.test(a))?.replace(/h/i, ''));
        if (!(hours > 0 && hours <= 720)) return ctx.reply("❌ Ghante likhen (1 se 720): .mute @user 8");

        const ids = [target.id, target.lid, target.phoneNumber].filter(Boolean);
        await setMute(ctx.from, ids, Date.now() + hours * 3600000);
        await conn.sendMessage(ctx.from, {
            text: `🔇 ${tag(target)} ${hours} ghante ke liye mute. Is dauran message delete honge.`,
            mentions: [target.id]
        });
    } catch (e) {
        console.error("Mute error:", e);
        await ctx.reply("❌ Mute save nahi hua.");
    }
});

cmd({
    pattern: "unmute",
    alias: ["gunblock"],
    desc: "Unmute a member: .unmute @user",
    category: "group",
    react: "🔊"
}, async (conn, mek, m, ctx) => {
    try {
        const target = await getTarget(conn, mek, ctx);
        if (!target) return;
        await clearMute(ctx.from, [target.id, target.lid, target.phoneNumber].filter(Boolean));
        await conn.sendMessage(ctx.from, { text: `🔊 ${tag(target)} unmute ho gaya.`, mentions: [target.id] });
    } catch (e) {
        console.error("Unmute error:", e);
        await ctx.reply("❌ Unmute nahi hua.");
    }
});
