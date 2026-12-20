// MK MODZ 313 - extras: har reply par channel mention, view-once cache, status auto-save, auto-forward
const { downloadContentFromMessage, jidNormalizedUser } = require('@whiskeysockets/baileys');
const config = require('../config');
const { getFeature, getText, setText } = require('../data/Features');
const { channelContext, getBotChannel } = require('./channel');

const MEDIA = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];
const MAX_MEDIA = 40 * 1024 * 1024;

function unwrap(message) {
    let msg = message || {};
    for (let i = 0; i < 5; i++) {
        const inner = msg.viewOnceMessageV2?.message || msg.viewOnceMessageV2Extension?.message
            || msg.viewOnceMessage?.message || msg.ephemeralMessage?.message
            || msg.documentWithCaptionMessage?.message;
        if (!inner) break;
        msg = inner;
    }
    return msg;
}
const mediaType = inner => MEDIA.find(k => inner[k]);
const bodyOf = inner => inner.conversation || inner.extendedTextMessage?.text || '';

async function dl(node, type) {
    const stream = await downloadContentFromMessage(node, type.replace('Message', ''));
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
}

// ------------------------------------------------------------------ 1) har reply par channel mention
const sentIds = new Set();
function rememberSent(res) {
    const id = res && res.key && res.key.id;
    if (!id) return;
    sentIds.add(id);
    if (sentIds.size > 2000) sentIds.delete(sentIds.values().next().value);
}

function decoratable(jid, c) {
    if (!c || typeof c !== 'object' || typeof jid !== 'string') return false;
    if (jid.endsWith('@newsletter') || jid === 'status@broadcast') return false;
    if (c.react || c.delete || c.edit || c.forward || c.poll || c.disappearingMessagesInChat) return false;
    if (!['text', 'image', 'video', 'audio', 'document'].some(k => c[k] !== undefined)) return false;
    if (c.contextInfo && c.contextInfo.forwardedNewsletterMessageInfo) return false;
    return true;
}

function patchSend(conn) {
    if (conn.__mkPatched) return;
    conn.__mkPatched = true;
    const original = conn.sendMessage.bind(conn);
    conn.sendMessage = async (jid, content, options) => {
        let c = content;
        try {
            if (decoratable(jid, content)) {
                const mentions = (content.contextInfo && content.contextInfo.mentionedJid) || [];
                const ctx = await channelContext(conn, mentions);
                if (ctx.forwardedNewsletterMessageInfo) {          // channel resolve hua tabhi lagao
                    if (!mentions.length) delete ctx.mentionedJid;
                    c = { ...content, contextInfo: { ...ctx, ...(content.contextInfo || {}) } };
                }
            }
        } catch (e) { c = content; }
        const res = await original(jid, c, options);
        rememberSent(res);
        return res;
    };
}

// ------------------------------------------------------------------ 2) view-once cache (.vv isi se kholta hai)
const vvCache = new Map();
function isViewOnce(original) {
    const m = original || {};
    if (m.viewOnceMessage || m.viewOnceMessageV2 || m.viewOnceMessageV2Extension) return true;
    const inner = unwrap(m);
    const t = mediaType(inner);
    return !!(t && inner[t].viewOnce);
}
async function captureViewOnce(mek, original) {
    if (!isViewOnce(original)) return;
    const inner = unwrap(original);
    const type = mediaType(inner);
    if (!type) return;
    const node = inner[type];
    if (Number(node.fileLength || 0) > MAX_MEDIA) return;
    const buffer = await dl(node, type);
    vvCache.set(mek.key.id, { type, buffer, mime: node.mimetype || '', caption: node.caption || '', ptt: !!node.ptt, ts: Date.now() });
    const cutoff = Date.now() - 6 * 3600 * 1000;
    for (const [k, v] of vvCache) if (v.ts < cutoff || vvCache.size > 60) vvCache.delete(k);
}
const getViewOnce = id => vvCache.get(id) || null;

// WhatsApp (Nov 2026 update) view-once media linked devices ko deta hi nahi: sirf khali stub aata hai
const vvUnavailable = new Set();
function noteUnavailable(mek) {
    if (!mek.key || !mek.key.id) return;
    vvUnavailable.add(mek.key.id);
    if (vvUnavailable.size > 300) vvUnavailable.delete(vvUnavailable.values().next().value);
    console.log(`[vv] view-once ${mek.key.id} bot ko khali stub ke taur par mila (WhatsApp ne media nahi diya)`);
}
const wasViewOnceUnavailable = id => vvUnavailable.has(id);

// ------------------------------------------------------------------ 3) status auto-save -> bot ki apni chat ("Message yourself")
async function saveStatus(conn, mek, original, me) {
    if (mek.key.fromMe) return;
    if (!(await getFeature(`statussave:${me}`))) return;
    const inner = unwrap(original);
    const type = mediaType(inner);
    if (type === 'stickerMessage') return;
    const self = jidNormalizedUser(conn.user.id);
    const who = String(mek.key.participant || '').split('@')[0];
    const head = `📥 *STATUS SAVED*\n👤 wa.me/${who}${mek.pushName ? ` (${mek.pushName})` : ''}`;
    if (type) {
        const node = inner[type];
        if (Number(node.fileLength || 0) > MAX_MEDIA) return;
        const buffer = await dl(node, type);
        const caption = `${head}${node.caption ? `\n\n${node.caption}` : ''}`;
        if (type === 'imageMessage') return conn.sendMessage(self, { image: buffer, caption });
        if (type === 'videoMessage') return conn.sendMessage(self, { video: buffer, caption });
        if (type === 'audioMessage') { await conn.sendMessage(self, { text: head }); return conn.sendMessage(self, { audio: buffer, mimetype: node.mimetype || 'audio/mp4', ptt: !!node.ptt }); }
        return;
    }
    const text = bodyOf(inner);
    if (text) await conn.sendMessage(self, { text: `${head}\n\n${text}` });
}

// ------------------------------------------------------------------ 4) auto-forward (g2c, c2g, g2s)
let STATE = null;
async function getFwdState() {
    if (STATE) return STATE;
    try { const t = await getText('fwd:state'); STATE = t ? JSON.parse(t) : {}; } catch (_) { STATE = {}; }
    STATE.g2c = STATE.g2c || { groups: [], channelJid: null };
    STATE.c2g = STATE.c2g || { groups: [], channelJid: null };
    STATE.g2s = STATE.g2s || { groups: [] };
    return STATE;
}
async function saveFwdState() {
    try { await setText('fwd:state', JSON.stringify(STATE)); } catch (e) { console.error('fwd state save failed:', e.message); }
}
async function subscribeChannel(conn, jid) {
    if (!jid) return;
    for (const fn of ['newsletterFollow', 'subscribeNewsletterUpdates']) {
        try { if (typeof conn[fn] === 'function') await conn[fn](jid); } catch (_) {}
    }
}

const recentFp = new Map();
const fingerprint = inner => { const t = mediaType(inner); return `${t || 'text'}|${(t ? inner[t].caption : bodyOf(inner)) || ''}|${t ? inner[t].fileLength || '' : ''}`; };
const wasForwarded = fp => { const t = recentFp.get(fp); return !!t && Date.now() - t < 120000; };
const markForwarded = fp => { recentFp.set(fp, Date.now()); if (recentFp.size > 300) recentFp.delete(recentFp.keys().next().value); };

let chain = Promise.resolve();
const enqueue = fn => { chain = chain.then(fn).then(() => new Promise(r => setTimeout(r, 1200))).catch(e => console.error('[fwd]', e.message)); };

async function buildContent(inner) {
    const type = mediaType(inner);
    if (!type) { const text = bodyOf(inner); return text ? { text } : null; }
    const node = inner[type];
    if (Number(node.fileLength || 0) > MAX_MEDIA) return null;
    try {
        const buffer = await dl(node, type);
        if (type === 'imageMessage') return { image: buffer, caption: node.caption || '' };
        if (type === 'videoMessage') return { video: buffer, caption: node.caption || '', gifPlayback: !!node.gifPlayback };
        if (type === 'audioMessage') return { audio: buffer, mimetype: node.mimetype || 'audio/mp4', ptt: !!node.ptt };
        if (type === 'stickerMessage') return { sticker: buffer };
        return { document: buffer, mimetype: node.mimetype, fileName: node.fileName || 'file', caption: node.caption || '' };
    } catch (e) {
        console.error('[fwd] media download failed:', e.message);
        const text = node.caption || '';   // media na mile to caption hi forward ho
        return text ? { text } : null;
    }
}

const groupCache = new Map();
async function groupJids(conn, gid) {
    const hit = groupCache.get(gid);
    if (hit && Date.now() - hit.t < 600000) return hit.ids;
    const md = await conn.groupMetadata(gid);
    const ids = md.participants.map(p => p.id).filter(Boolean);
    groupCache.set(gid, { t: Date.now(), ids });
    return ids;
}

async function autoForward(conn, mek, original, from) {
    const st = await getFwdState();
    const inner = unwrap(original);
    if (!mediaType(inner) && !bodyOf(inner)) return;
    if (bodyOf(inner).startsWith(config.PREFIX)) return;     // commands forward nahi hoti
    const fp = fingerprint(inner);
    if (wasForwarded(fp)) return;                            // loop se bachao

    const isGroup = from.endsWith('@g.us');
    if (isGroup) {
        const toChannel = st.g2c.groups.includes(from) && st.g2c.channelJid;
        const toStatus = st.g2s.groups.includes(from);
        if (!toChannel && !toStatus) return;
        const content = await buildContent(inner);
        if (!content) return;
        markForwarded(fp);
        if (toChannel) enqueue(() => conn.sendMessage(st.g2c.channelJid, content));
        if (toStatus) enqueue(async () => {
            const list = new Set(await groupJids(conn, from));
            list.add(jidNormalizedUser(conn.user.id));
            const c = content.text ? { text: content.text } : content;
            await conn.sendMessage('status@broadcast', c, { statusJidList: [...list], backgroundColor: '#075E54', font: 2 });
        });
    } else if (from.endsWith('@newsletter') && st.c2g.channelJid === from && st.c2g.groups.length) {
        const content = await buildContent(inner);
        if (!content) return;
        markForwarded(fp);
        for (const g of st.c2g.groups) enqueue(() => conn.sendMessage(g, content));
    }
}

// ------------------------------------------------------------------ register
function registerExtras(conn) {
    patchSend(conn);

    conn.ev.on('messages.upsert', ({ messages, type }) => {
        for (const mek of messages) {
            const original = mek.message;               // sync pakdo (main.js baad mein message badal deta hai)
            const from = mek.key && mek.key.remoteJid;
            if (!original && mek.key && mek.key.isViewOnce) { noteUnavailable(mek); continue; }
            if (!original || !from) continue;
            if (mek.key.id && sentIds.has(mek.key.id)) continue;           // bot ke apne messages
            const age = Date.now() / 1000 - Number(mek.messageTimestamp || 0);
            if (type !== 'notify' && age > 60) continue;
            const me = String(conn.user && conn.user.id || '').split(':')[0];

            (async () => {
                try { await captureViewOnce(mek, original); } catch (e) { console.error('[vv] capture failed:', e.message); }
                try {
                    if (from === 'status@broadcast') return await saveStatus(conn, mek, original, me);
                    if (age <= 120) await autoForward(conn, mek, original, from);
                } catch (e) { console.error('[extras]', e.message); }
            })();
        }
    });

    conn.ev.on('connection.update', async ({ connection }) => {
        if (connection !== 'open') return;
        try { const st = await getFwdState(); await subscribeChannel(conn, st.c2g.channelJid); } catch (_) {}
    });
}

module.exports = { registerExtras, getViewOnce, wasViewOnceUnavailable, getFwdState, saveFwdState, subscribeChannel, unwrap };
