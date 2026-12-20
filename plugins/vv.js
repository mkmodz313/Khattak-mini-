// MK MODZ 313 - .vv / .vv2  (view-once image / video / audio / document kholo)
// FEI-XMD ki working vv.js ka system (downloadMediaMessage + reuploadRequest + recovered-media cache) is bot ke liye port kiya gaya hai.
// Chalane ka tareeqa: kisi view-once media ko reply karke .vv likho  (.vv2 = media aapke apne DM mein)  — sirf owner
const { cmd } = require('../arslan')
const { downloadMediaMessage } = require('@whiskeysockets/baileys')
const config = require('../config')
const { getViewOnce } = require('../lib/extras')   // bot ka apna "aate hi save" cache (extra safety)

const FOOTER = config.BOT_FOOTER || '© ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴍᴋ ᴍᴏᴅᴢ 313'

// ---------------------------------------------------------------- helpers (FEI message-utils se)
const WRAPPER_KEYS = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension',
    'viewOnceMessageV3', 'documentWithCaptionMessage', 'deviceSentMessage']

function normalizeJid(value) {
    if (typeof value !== 'string' || !value.includes('@')) return ''
    const [name, ...domain] = value.trim().toLowerCase().split('@')
    return name.split(':')[0] + '@' + domain.join('@')
}

function unwrapMessage(message) {
    let current = message
    for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth += 1) {
        const wrapper = WRAPPER_KEYS.find(key => current[key] && current[key].message)
        if (!wrapper) break
        current = current[wrapper].message
    }
    return current || {}
}

function getContextInfo(message) {
    const value = unwrapMessage(message)
    for (const key of ['extendedTextMessage', 'imageMessage', 'videoMessage', 'audioMessage', 'documentMessage',
        'stickerMessage', 'buttonsResponseMessage', 'listResponseMessage', 'templateButtonReplyMessage']) {
        if (value[key]?.contextInfo) return value[key].contextInfo
    }
    return null
}

function getQuotedMessage(msg) {
    const info = getContextInfo(msg?.message)
    return info?.stanzaId && info?.quotedMessage ? info.quotedMessage : null
}

function getQuotedKey(conn, msg, jid) {
    const info = getContextInfo(msg?.message)
    if (!info?.stanzaId || !info?.quotedMessage) return null
    const participant = normalizeJid(info.participant || '')
    const selfIds = [conn?.user?.id, conn?.user?.lid].map(normalizeJid).filter(Boolean)
    const key = {
        remoteJid: String(msg?.key?.remoteJid || jid || ''),
        id: String(info.stanzaId),
        fromMe: Boolean(participant && selfIds.includes(participant))
    }
    if (participant) key.participant = participant
    return key
}

function viewOnceMedia(message) {
    const body = unwrapMessage(message)
    if (body.imageMessage) return { kind: 'image', media: body.imageMessage }
    if (body.videoMessage) return { kind: 'video', media: body.videoMessage }
    if (body.audioMessage) return { kind: 'audio', media: body.audioMessage }
    if (body.documentMessage) return { kind: 'document', media: body.documentMessage }
    return null
}

function hasViewOnceWrapper(message) {
    let current = message
    for (let depth = 0; current && depth < 10; depth += 1) {
        if (Object.keys(current).some(key => /viewOnceMessage/i.test(key))) return true
        current = current.ephemeralMessage?.message || current.documentWithCaptionMessage?.message || current.deviceSentMessage?.message
    }
    return false
}

// ---------------------------------------------------------------- recovered media cache (FEI jaisa)
const MAX_ENTRIES = 50
const MAX_BYTES = 64 * 1024 * 1024
const recovered = new Map()
let recoveredBytes = 0
const ckey = key => (key && key.remoteJid && key.id ? String(key.remoteJid) + ':' + String(key.id) : '')

function getRecovered(key) {
    const k = ckey(key)
    const entry = k && recovered.get(k)
    if (!entry) return null
    recovered.delete(k); recovered.set(k, entry)
    return entry.result
}

function rememberRecovered(key, result) {
    const k = ckey(key)
    const buffer = result?.buffer
    if (!k || !Buffer.isBuffer(buffer) || !buffer.length || buffer.length > MAX_BYTES) return
    const prev = recovered.get(k)
    if (prev) { recoveredBytes -= prev.size; recovered.delete(k) }
    recovered.set(k, { result, size: buffer.length })
    recoveredBytes += buffer.length
    while (recovered.size > MAX_ENTRIES || recoveredBytes > MAX_BYTES) {
        const oldestKey = recovered.keys().next().value
        const oldest = recovered.get(oldestKey)
        if (!oldest) break
        recoveredBytes -= oldest.size
        recovered.delete(oldestKey)
    }
}

// Quoted copy mein url/directPath/mediaKey nahi hoti => phone se asli message dobara maango (placeholder resend)
// aur jawab (messages.upsert, wahi key.id) aate hi us se download karo.
async function recoverViaResend(conn, key, waitMs = 15000) {
    if (typeof conn.requestPlaceholderResend !== 'function' || !conn.ev) return null
    return new Promise(resolve => {
        let done = false
        const finish = v => { if (done) return; done = true; clearTimeout(timer); try { (conn.ev.off || conn.ev.removeListener).call(conn.ev, 'messages.upsert', handler) } catch (_) {} resolve(v) }
        const handler = async ({ messages }) => {
            for (const m of messages || []) {
                if (!m?.key || m.key.id !== key.id || !m.message) continue
                const found = viewOnceMedia(m.message)
                if (!found) continue
                try {
                    const buffer = await downloadMediaMessage(m, 'buffer', {}, { reuploadRequest: conn.updateMediaMessage })
                    if (Buffer.isBuffer(buffer) && buffer.length) return finish({ ...found, buffer })
                } catch (e) { console.error('[vv] resend download error:', e?.message || e) }
            }
        }
        const timer = setTimeout(() => finish(null), waitMs)
        conn.ev.on('messages.upsert', handler)
        Promise.resolve(conn.requestPlaceholderResend(key)).then(r => console.log('[vv] placeholder resend requested ->', r))
            .catch(e => { console.log('[vv] placeholder resend fail:', e?.message || e); finish(null) })
    })
}

// ---------------------------------------------------------------- asal recovery
async function recoverViewOnce(conn, msg, jid, prefix, command) {
    const key = getQuotedKey(conn, msg, jid)
    if (!key) return { error: 'Reply to a view-once image, video, voice note or document with ' + prefix + command + '.' }

    const cachedResult = getRecovered(key)
    if (cachedResult) return cachedResult

    const quoted = getQuotedMessage(msg)
    const found = viewOnceMedia(quoted)

    // Bot ka apna cache (view-once aate hi save hota hai) — sabse bharosemand, pehle isi se try
    const early = getViewOnce(key.id)
    if (early && early.buffer && early.buffer.length) {
        const kind = String(early.type || '').replace('Message', '') || found?.kind || 'image'
        const result = { kind, media: { ...(found?.media || {}), mimetype: early.mime || found?.media?.mimetype, caption: early.caption || found?.media?.caption, ptt: early.ptt }, buffer: early.buffer }
        rememberRecovered(key, result)
        return result
    }

    // Naye WhatsApp mein view-once ka flag media ke andar (viewOnce:true) aa sakta hai, wrapper ke baghair
    const isViewOnce = hasViewOnceWrapper(quoted) || !!found?.media?.viewOnce
    const body = unwrapMessage(quoted)
    console.log('[vv] quoted keys=' + Object.keys(quoted || {}).join(',') + ' | inner=' + Object.keys(body || {}).join(',') +
        ' | viewOnce=' + isViewOnce + ' | mediaKey=' + !!(found?.media?.mediaKey && found.media.mediaKey.length))

    if (!found) {
        return { error: 'WhatsApp ne is view-once ka media bot tak nahi pohnchaya (sirf khali message mila: ' +
            (Object.keys(body || {}).join(', ') || 'empty') + '). Bot ke online hote huay naya view-once aaye to dobara try karo.' }
    }
    // (owner-only command hai, is liye wrapper na ho tab bhi download try karte hain)

    // 1) FEI tareeqa: quoted message se Baileys downloadMediaMessage (+ reupload request)
    let buffer = null
    let detail = ''
    const m0 = found.media || {}
    const hasData = !!(m0.directPath || m0.url) && !!(m0.mediaKey && m0.mediaKey.length)
    if (!hasData) detail = 'No valid media URL or directPath present in message'
    else try {
        buffer = await downloadMediaMessage(
            { key, message: quoted, messageTimestamp: msg?.messageTimestamp },
            'buffer',
            {},
            { reuploadRequest: conn.updateMediaMessage }
        )
    } catch (error) {
        detail = String(error?.message || error || 'unknown download error').slice(0, 160)
        console.error('vv download error:', detail)
    }

    // 2) Bot ka apna cache (view-once aate hi save hua tha) — upar wala fail ho to yeh bachata hai
    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        const hit = getViewOnce(key.id)
        if (hit && hit.buffer && hit.buffer.length) {
            const kind = String(hit.type || '').replace('Message', '') || found.kind
            const result = { kind, media: { ...found.media, mimetype: hit.mime || found.media?.mimetype, caption: hit.caption || found.media?.caption, ptt: hit.ptt }, buffer: hit.buffer }
            rememberRecovered(key, result)
            return result
        }
    }

    // 3) Aakhri koshish: phone se asli message dobara maango
    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        const viaResend = await recoverViaResend(conn, key)
        if (viaResend) { rememberRecovered(key, viaResend); return viaResend }
        const late = getViewOnce(key.id)
        if (late && late.buffer && late.buffer.length) {
            const result = { kind: String(late.type || '').replace('Message', '') || found.kind, media: { ...found.media, mimetype: late.mime || found.media?.mimetype, caption: late.caption || found.media?.caption, ptt: late.ptt }, buffer: late.buffer }
            rememberRecovered(key, result)
            return result
        }
    }

    if (!Buffer.isBuffer(buffer) || !buffer.length) {
        if (detail) return { error: "I couldn't download this media (Baileys: " + detail + '). WhatsApp ne reply wali copy mein download ka link/key nahi diya, aur phone se dobara maangne par bhi media nahi aaya.' }
        return { error: 'WhatsApp did not return the view-once media data.' }
    }

    const result = { ...found, buffer }
    rememberRecovered(key, result)
    return result
}

function viewOncePayload(result) {
    const content = { [result.kind]: result.buffer }
    const caption = String(result.media?.caption || '').trim()
    if (['image', 'video', 'document'].includes(result.kind) && caption) content.caption = caption.slice(0, 1000)
    if (result.kind === 'image' || result.kind === 'video') content.mimetype = result.media?.mimetype || (result.kind === 'image' ? 'image/jpeg' : 'video/mp4')
    if (result.kind === 'audio') {
        content.mimetype = result.media?.mimetype || 'audio/mpeg'
        content.ptt = Boolean(result.media?.ptt)
    }
    if (result.kind === 'document') {
        content.mimetype = result.media?.mimetype || 'application/octet-stream'
        content.fileName = String(result.media?.fileName || 'view-once').slice(0, 180)
    }
    return content
}

function buildCaption(result) {
    const originalCaption = String(result?.media?.caption || '').trim().slice(0, 750)
    return ['Media extracted from view-once successfully ✅', ...(originalCaption ? [originalCaption] : []), FOOTER].join('\n\n')
}

// ---------------------------------------------------------------- commands
async function run(conn, message, from, isCreator, command) {
    const opts = from.endsWith('@newsletter') ? {} : { quoted: message }
    const say = text => conn.sendMessage(from, { text }, opts)
    try {
        if (!isCreator) return say('*YEH COMMAND SIRF BOT OWNER KE LIYE HAI 😎*')

        const result = await recoverViewOnce(conn, message, from, config.PREFIX || '.', command)
        if (result.error) return say('⚠️ ' + result.error)

        if (command === 'vv2') {
            const target = normalizeJid(conn.user?.id || '') // owner = bot ka apna number (Message yourself)
            const dmTarget = target || from
            await conn.sendMessage(dmTarget, viewOncePayload(result))
            return say('✅ The media was sent to your private chat.')
        }

        const payload = viewOncePayload(result)
        const caption = buildCaption(result)
        if (result.kind === 'audio') {
            await conn.sendMessage(from, payload, opts)
            await say(caption)
            return
        }
        payload.caption = caption
        await conn.sendMessage(from, payload, opts)
    } catch (err) {
        console.error('vv.js error:', err)
        await say('⚠️ Failed to open view-once media: ' + String(err?.message || err).slice(0, 160))
    }
}

cmd({
    pattern: 'vv',
    alias: ['viewonce', 'view', 'open', 'retrive'],
    desc: 'Open view-once image, video or audio (reply to it)',
    category: 'utility',
    react: '🙉',
    filename: __filename
}, async (conn, message, m, { from, isCreator }) => run(conn, message, from, isCreator, 'vv'))

cmd({
    pattern: 'vv2',
    desc: 'Open view-once media and send it to your own chat',
    category: 'utility',
    react: '🙉',
    filename: __filename
}, async (conn, message, m, { from, isCreator }) => run(conn, message, from, isCreator, 'vv2'))
