// MK MODZ 313 - donor commands loader (ported from MEGA-MDX).
// File ka naam "zz-" hai taake ye sab se aakhir mein load ho aur apne commands/aliases kisi se na takrayein.
const fs = require('fs')
const path = require('path')
const { cmd, commands } = require('../arslan')
const config = require('../config')

const dir = path.join(__dirname, '..', 'lib', 'mega')
const CAT = { menu: 'tools', stickers: 'sticker', general: 'main', images: 'images', music: 'download' }
const REACT = { download: '📥', tools: '🛠️', fun: '🎉', games: '🎮', quotes: '💬', stalk: '🔎', info: 'ℹ️', search: '🔍', ai: '🤖', group: '👥', admin: '🛡️', sticker: '🧩', images: '🖼️', utility: '🧮' }

const taken = new Set()
for (const c of commands) { if (c.pattern) taken.add(String(c.pattern).toLowerCase()); (c.alias || []).forEach(a => taken.add(String(a).toLowerCase())) }

const megaConfig = {
    ...config,
    giphyApiKey: process.env.GIPHY_API_KEY || 'qnl7ssQChTdPjsKta2Ax2LMaGXz303tq',
    prefix: config.PREFIX,
    prefixes: [config.PREFIX],
    botName: config.BOT_NAME,
    timeZone: 'Asia/Karachi',
}

let loaded = 0
const skipped = []
let files = []
try { files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('_')).sort() } catch (_) {}

for (const f of files) {
    let mod
    try { mod = require(path.join(dir, f)) } catch (e) { skipped.push(`${f}: load error ${e.message}`); continue }
    if (!mod || !mod.command || typeof mod.handler !== 'function') { skipped.push(`${f}: bad format`); continue }
    const pattern = String(mod.command).toLowerCase()
    if (taken.has(pattern)) { skipped.push(`${f}: .${pattern} pehle se maujood`); continue }
    taken.add(pattern)
    const alias = []
    for (const a of (mod.aliases || [])) {
        const al = String(a).toLowerCase()
        if (!taken.has(al)) { taken.add(al); alias.push(al) }
    }
    const category = (pattern === 'animes' ? 'anime' : pattern === 'images' ? 'images' : CAT[mod.category]) || mod.category || 'tools'

    cmd({
        pattern, alias, desc: mod.description || '', category,
        react: REACT[category] || '✨', filename: __filename
    }, async (conn, mek, m, ctx) => {
        const { from, args, body, reply, isOwner, isGroup, isAdmins, isBotAdmins, sender } = ctx
        try {
            if (mod.ownerOnly && !isOwner) return reply('*Ye command sirf bot owner ke liye hai 😎*')
            if (mod.groupOnly && !isGroup) return reply('*Ye command sirf group mein chalti hai.*')
            if (mod.adminOnly && !(isAdmins || isOwner)) return reply('*Ye command sirf group admins ke liye hai.*')
            const context = {
                chatId: from, senderId: sender, isGroup,
                isSenderAdmin: !!isAdmins, isBotAdmin: !!isBotAdmins,
                senderIsOwnerOrSudo: !!isOwner, isOwnerOrSudoCheck: !!isOwner,
                channelInfo: {}, rawText: body, userMessage: String(body || '').toLowerCase(),
                messageText: body, config: megaConfig
            }
            await mod.handler(conn, mek, args, context)
        } catch (e) {
            console.error(`[mega:${pattern}]`, e)
            try { await reply(`❌ .${pattern} mein error aaya: ${e.message}`) } catch (_) {}
        }
    })
    loaded++
}
console.log(`[zz-mega] ${loaded} donor commands loaded` + (skipped.length ? `, skipped: ${skipped.join(' | ')}` : ''))
