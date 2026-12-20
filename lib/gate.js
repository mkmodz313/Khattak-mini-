// MK MODZ 313 - channel follow gate
// Jab tak bot wala WhatsApp account channel follow na kare, commands (menu waghera) band rehti hain.
// Follow karne ke liye: .follow  (ya channel manually follow karke .follow likho - verify ho jayega)
// Band karne ke liye hosting mein env: FOLLOW_GATE=off
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { resolveChannel } = require('./channel');

const FLAG = path.join(__dirname, '..', 'data', 'follow.flag');
let unlocked = false;
try { unlocked = fs.existsSync(FLAG); } catch (_) {}
const disabled = () => String(process.env.FOLLOW_GATE || '').toLowerCase() === 'off';

function markUnlocked() {
    unlocked = true;
    try { fs.writeFileSync(FLAG, new Date().toISOString()); } catch (_) {}
}

const ROLES = ['SUBSCRIBER', 'ADMIN', 'OWNER'];
async function viewerFollows(conn) {
    try {
        const ch = await resolveChannel(conn, config.CHANNEL_LINK);
        const meta = await conn.newsletterMetadata('jid', ch.jid);
        const role = meta && ((meta.viewer_metadata && meta.viewer_metadata.role) ||
            (meta.thread_metadata && meta.thread_metadata.viewer_metadata && meta.thread_metadata.viewer_metadata.role));
        return !!role && ROLES.includes(String(role).toUpperCase());
    } catch (_) { return false; }
}

let lastCheck = 0;
async function isUnlocked(conn) {
    if (disabled() || unlocked) return true;
    if (Date.now() - lastCheck > 60000) {        // har minute mein ek baar auto-verify
        lastCheck = Date.now();
        if (await viewerFollows(conn)) markUnlocked();
    }
    return unlocked;
}

// .follow: channel follow karo (user ke khud likhne par) aur verify karo
async function followNow(conn) {
    const ch = await resolveChannel(conn, config.CHANNEL_LINK);
    let err = null;
    try { await conn.newsletterFollow(ch.jid); } catch (e) { err = e; }
    if (!err || /already|subscrib|exist/i.test(String(err.message))) { markUnlocked(); return true; }
    if (await viewerFollows(conn)) { markUnlocked(); return true; }
    throw err;
}

const notice = () =>
    `🔒 *Bot locked hai*\n\nPehle hamara channel follow karo, phir bot chalega:\n${config.CHANNEL_LINK}\n\n` +
    `Follow karne ke baad ye likho: *${config.PREFIX}follow*\n(ya seedha *${config.PREFIX}follow* likho — bot khud follow kar lega)\n\n> ${config.BOT_FOOTER}`;

module.exports = { isUnlocked, followNow, notice, markUnlocked };
