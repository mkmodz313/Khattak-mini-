const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const config = require('../config');
const { sendAudio } = require('./audio');
const { getFeature, getText, addStrike, resetStrikes, claimGreeting, getMutes, DEFAULT_REPLY } = require('../data/Features');

// http/www/invite links, plus plain domains like example.com
const LINK_REGEX = /(https?:\/\/|www\.)[^\s]+|\b(chat\.whatsapp\.com|wa\.me|whatsapp\.com\/channel|t\.me)\/[^\s]+|(?<![@\w.])([a-z0-9-]+\.)+((com|net|org|info|xyz|online|site|app|link|top)\b|(me|io|co|pk|in|tv|gg|ly|live|club)\/)/i;

const MAX_WARNINGS = 3; // removed on the next link

const EMOJIS = ['❤️', '👍', '🔥', '😍', '😂', '😮', '🥰', '✨', '💯', '🌹'];

function unwrap(message) {
    let m = message;
    while (m) {
        const inner = m.ephemeralMessage || m.viewOnceMessage || m.viewOnceMessageV2 || m.documentWithCaptionMessage || m.editedMessage;
        if (!inner) break;
        m = inner.message;
    }
    return m || {};
}

function textOf(m) {
    return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption
        || m.videoMessage?.caption || m.documentMessage?.caption || '';
}

const clean = (jid) => (jid ? jidNormalizedUser(jid) : '');

// Matches a group member by phone JID or LID
function findMember(participants, jids) {
    const wanted = jids.map(clean).filter(Boolean);
    return participants.find(p => [p.id, p.lid, p.phoneNumber].map(clean).some(j => j && wanted.includes(j)));
}

function isOwnerMember(member, altJid) {
    const owner = String(config.OWNER_NUMBER).replace(/[^0-9]/g, '');
    return [member.id, member.phoneNumber, altJid]
        .filter(j => j && !j.endsWith('@lid'))
        .some(j => clean(j).split('@')[0] === owner);
}

async function enforceMute(conn, mek) {
    const from = mek.key.remoteJid;
    if (!from.endsWith('@g.us') || mek.key.fromMe) return false;
    const message = unwrap(mek.message);
    if (message.protocolMessage && !message.protocolMessage.editedMessage) return false;

    const sender = [mek.key.participant, mek.key.participantAlt].map(clean).filter(Boolean);
    const muted = (await getMutes(from)).some(r => r.ids.map(clean).some(id => sender.includes(id)));
    if (!muted) return false;

    await conn.sendMessage(from, { delete: mek.key });
    return true;
}

async function antiLink(conn, mek) {
    const from = mek.key.remoteJid;
    if (!from.endsWith('@g.us') || mek.key.fromMe) return false;

    let message = unwrap(mek.message);
    let key = mek.key;
    // A link added later by editing a message
    const edit = message.protocolMessage;
    if (edit?.editedMessage) {
        message = unwrap(edit.editedMessage);
        key = { ...mek.key, id: edit.key.id };
    }

    if (!message.groupInviteMessage && !LINK_REGEX.test(textOf(message))) return false;
    if (!(await getFeature(`antilink:${from}`))) return false;

    const { participants } = await conn.groupMetadata(from);
    const sender = findMember(participants, [mek.key.participant, mek.key.participantAlt]);
    if (!sender || sender.admin) return false; // admins may post links

    if (isOwnerMember(sender, mek.key.participantAlt)) return false;

    const bot = findMember(participants, [conn.user.id, conn.user.lid]);
    if (!bot?.admin) return false; // bot must be admin to delete and remove

    await conn.sendMessage(from, { delete: key });
    const count = await addStrike(from, sender.id);
    const tag = `@${sender.id.split('@')[0]}`;

    if (count <= MAX_WARNINGS) {
        await conn.sendMessage(from, {
            text: `⚠️ ${tag} link allowed nahi hai. Warning ${count}/${MAX_WARNINGS}`,
            mentions: [sender.id]
        });
        return true;
    }

    await conn.groupParticipantsUpdate(from, [sender.id], 'remove');
    await resetStrikes(from, sender.id);
    await conn.sendMessage(from, {
        text: `🚫 ${tag} ko bar bar link bhejne par remove kar diya gaya.`,
        mentions: [sender.id]
    });
    return true;
}


// Media types that can be blocked per group (.antiphoto on, .antivoice on ...)
const MEDIA_TYPES = {
    photo:    { label: 'Photo',    test: m => !!m.imageMessage },
    video:    { label: 'Video',    test: m => !!m.videoMessage && !m.videoMessage.gifPlayback },
    gif:      { label: 'GIF',      test: m => !!m.videoMessage && !!m.videoMessage.gifPlayback },
    voice:    { label: 'Voice',    test: m => !!m.audioMessage && !!m.audioMessage.ptt },
    audio:    { label: 'Audio',    test: m => !!m.audioMessage && !m.audioMessage.ptt },
    sticker:  { label: 'Sticker',  test: m => !!m.stickerMessage },
    document: { label: 'Document', test: m => !!m.documentMessage },
    contact:  { label: 'Contact',  test: m => !!m.contactMessage || !!m.contactsArrayMessage },
    location: { label: 'Location', test: m => !!m.locationMessage || !!m.liveLocationMessage },
    poll:     { label: 'Poll',     test: m => !!m.pollCreationMessage || !!m.pollCreationMessageV2 || !!m.pollCreationMessageV3 },
};

async function antiMedia(conn, mek) {
    const from = mek.key.remoteJid;
    if (!from.endsWith('@g.us') || mek.key.fromMe) return false;

    const message = unwrap(mek.message);
    if (message.protocolMessage) return false;

    let hit = null;
    for (const [name, t] of Object.entries(MEDIA_TYPES)) {
        if (t.test(message)) { hit = name; break; }
    }
    if (!hit) return false;
    if (!(await getFeature(`anti${hit}:${from}`))) return false;

    const { participants } = await conn.groupMetadata(from);
    const sender = findMember(participants, [mek.key.participant, mek.key.participantAlt]);
    if (!sender || sender.admin) return false; // admins are allowed
    if (isOwnerMember(sender, mek.key.participantAlt)) return false;

    const bot = findMember(participants, [conn.user.id, conn.user.lid]);
    if (!bot?.admin) return false; // bot must be admin to delete

    await conn.sendMessage(from, { delete: mek.key });
    await conn.sendMessage(from, {
        text: `🚫 @${sender.id.split('@')[0]} is group mein *${MEDIA_TYPES[hit].label}* bhejna allowed nahi hai.`,
        mentions: [sender.id]
    });
    return true;
}

async function autoReply(conn, mek, botNumber) {
    const from = mek.key.remoteJid;
    // Personal chats only
    if (!from.endsWith('@s.whatsapp.net') && !from.endsWith('@lid')) return;

    const contact = clean([from, mek.key.remoteJidAlt].find(j => j?.endsWith('@s.whatsapp.net')) || from);
    if (contact === '0@s.whatsapp.net' || [conn.user.id, conn.user.lid].map(clean).includes(clean(from))) return;

    const message = unwrap(mek.message);
    if (message.reactionMessage || message.protocolMessage || message.pollUpdateMessage) return;

    const key = `autoreply:${botNumber}`;
    if (!(await getFeature(key))) return;

    const isNew = await claimGreeting(botNumber, contact);
    // If you wrote to them yourself, no auto reply is needed
    if (!isNew || mek.key.fromMe) return;

    await conn.sendMessage(from, { text: await getText(key) || DEFAULT_REPLY });
    await sendAudio(conn, from, 'autoreply.mp3', true);
}

async function autoReact(conn, mek, botNumber) {
    const from = mek.key.remoteJid;
    // Status is skipped (status likes use AUTO_LIKE_STATUS)
    if (from === 'status@broadcast') return;

    const message = unwrap(mek.message);
    // Skip reactions (prevents a loop), deletes, votes and hidden key messages
    if (message.reactionMessage || message.encReactionMessage || message.protocolMessage || message.pollUpdateMessage) return;
    if (Object.keys(message).every(k => k === 'senderKeyDistributionMessage' || k === 'messageContextInfo')) return;

    // The command stores the switch under the socket's own number; accept both spellings
    const me = String(conn.user?.id || '').split(':')[0].split('@')[0];
    const enabled = (await getFeature(`autoreact:${botNumber}`)) || (me && me !== botNumber && await getFeature(`autoreact:${me}`));
    if (!enabled) return;

    const emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    if (from.endsWith('@newsletter')) {
        const serverId = mek.newsletterServerId || mek.key.server_id || mek.key.serverId;
        if (serverId) await conn.newsletterReactMessage(from, String(serverId), emoji);
        return;
    }
    // Use the original key, same as command reactions
    await conn.sendMessage(from, { react: { text: emoji, key: mek.key } });
    console.log(`Auto react ${emoji} -> ${from} (${mek.key.fromMe ? 'own' : mek.key.participant || 'private'})`);
}

async function safe(name, fn) {
    try { return await fn(); }
    catch (e) { console.error(`${name} error:`, e.message); return false; }
}

function registerAutoFeatures(conn, botNumber) {
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
        for (const mek of messages) {
            try {
                if (!mek.message || !mek.key?.remoteJid) continue;
                // Skip old messages delivered after a reconnect
                const age = Date.now() / 1000 - Number(mek.messageTimestamp || 0);
                if (type !== 'notify' && age > 60) continue;
                if (await safe('Mute', () => enforceMute(conn, mek))) continue;
                if (await safe('Anti-link', () => antiLink(conn, mek))) continue;
                if (await safe('Anti-media', () => antiMedia(conn, mek))) continue;
                // Live messages are always reacted to, even if the server clock is off.
                // Not awaited, so a slow auto reply never delays the reaction.
                if (type === 'notify' || age <= 60) safe('Auto react', () => autoReact(conn, mek, botNumber));
                if (age > 300) continue;
                await safe('Auto reply', () => autoReply(conn, mek, botNumber));
            } catch (e) {
                console.error('Auto feature error:', e.message);
            }
        }
    });
}

module.exports = { MEDIA_TYPES, registerAutoFeatures, findMember, isOwnerMember, LINK_REGEX };
