// MK MODZ 313 - WhatsApp channel helper
// Channel link se JID nikalta hai (runtime pe) aur "forwarded from channel" contextInfo banata hai.
const config = require('../config');

const LINK_RE = /whatsapp\.com\/channel\/([0-9A-Za-z_-]+)/i;

function extractInviteCode(text) {
    const m = String(text || '').match(LINK_RE);
    return m ? m[1] : null;
}

const DEFAULT_CODE = extractInviteCode(config.CHANNEL_LINK);

// invite code -> { jid, name, subscribers }
const cache = new Map();
if (config.CHANNEL_JID) {
    cache.set(DEFAULT_CODE, { jid: config.CHANNEL_JID, name: config.CHANNEL_NAME || 'MK MODZ 313', subscribers: null });
}

// WhatsApp se channel ki info lao (invite code ya link dono chalega)
async function resolveChannel(conn, linkOrCode) {
    const code = extractInviteCode(linkOrCode) || String(linkOrCode || '').trim() || DEFAULT_CODE;
    if (!code) throw new Error('Channel link invalid hai');
    if (cache.has(code)) return cache.get(code);

    const meta = await conn.newsletterMetadata('invite', code);
    if (!meta || !meta.id) throw new Error('Channel nahi mila (link galat ya channel private hai)');

    const info = {
        jid: meta.id,
        name: meta.name || (meta.thread_metadata && meta.thread_metadata.name && meta.thread_metadata.name.text) || null,
        subscribers: meta.subscribers != null
            ? meta.subscribers
            : (meta.thread_metadata && meta.thread_metadata.subscribers_count) || null,
        description: meta.description || (meta.thread_metadata && meta.thread_metadata.description && meta.thread_metadata.description.text) || null,
        verified: meta.verification === 'VERIFIED' || (meta.thread_metadata && meta.thread_metadata.verification === 'VERIFIED'),
        link: `https://whatsapp.com/channel/${code}`,
    };
    cache.set(code, info);
    return info;
}

// Bot ka apna (config wala) channel
let failedAt = 0;
async function getBotChannel(conn) {
    if (Date.now() - failedAt < 60000) return null;   // fail hone par 1 minute tak dobara network call nahi
    try { return await resolveChannel(conn, DEFAULT_CODE); }
    catch (_) { failedAt = Date.now(); return null; }
}

// Menu/alive jaisi messages ke liye: "Forwarded many times" + "View channel" + mention
async function channelContext(conn, mentionedJid = []) {
    const ctx = {
        mentionedJid,
        forwardingScore: 999,
        isForwarded: true,
    };
    const ch = await getBotChannel(conn);
    if (ch && ch.jid) {
        ctx.forwardedNewsletterMessageInfo = {
            newsletterJid: ch.jid,
            newsletterName: ch.name || 'MK MODZ 313',
            serverMessageId: 143,
        };
    }
    return ctx;
}

module.exports = { extractInviteCode, resolveChannel, getBotChannel, channelContext, LINK_RE };
