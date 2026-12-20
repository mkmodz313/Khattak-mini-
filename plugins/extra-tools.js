// MK MODZ 313 - extra tools (weather, wiki, tts, fancy text, image effects, encoders, utilities)
const axios = require('axios')
const crypto = require('crypto')
const { cmd } = require('../arslan')
const config = require('../config')
const { getQuotedMedia } = require('../lib/media')
const UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36' }
const foot = `\n\n> ${config.BOT_FOOTER}`
const qo = (from, mek) => (from.endsWith('@newsletter') ? {} : { quoted: mek })

function add(pattern, alias, desc, category, react, fn) {
    cmd({ pattern, alias, desc, category, react, filename: __filename }, async (conn, mek, m, ctx) => {
        try { await fn(conn, mek, m, ctx) }
        catch (e) { console.error(`[${pattern}]`, e.message); ctx.reply(`❌ .${pattern} nahi chala: ${e.message}`) }
    })
}
const need = (ctx, ex) => { if (!ctx.q) { ctx.reply(`❌ Text likho.\nExample: \`${ex}\``); return false } return true }

// ---------- info / search ----------
add('weather', ['mausam', 'wthr'], 'Kisi shehar ka mausam', 'info', '🌦️', async (conn, mek, m, ctx) => {
    if (!need(ctx, '.weather Lahore')) return
    const { data: d } = await axios.get(`https://wttr.in/${encodeURIComponent(ctx.q)}?format=j1`, { timeout: 20000, headers: UA })
    const c = d.current_condition[0], a = d.nearest_area[0]
    ctx.reply(`🌦️ *${a.areaName[0].value}, ${a.country[0].value}*\n\n🌡️ Temp: ${c.temp_C}°C (feels ${c.FeelsLikeC}°C)\n☁️ ${c.weatherDesc[0].value}\n💧 Humidity: ${c.humidity}%\n💨 Hawa: ${c.windspeedKmph} km/h${foot}`)
})
add('wiki', ['wikipedia', 'wikisearch'], 'Wikipedia summary', 'search', '📚', async (conn, mek, m, ctx) => {
    if (!need(ctx, '.wiki Pakistan')) return
    const { data: d } = await axios.get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(ctx.q)}`, { timeout: 20000, headers: UA })
    if (!d.extract) throw new Error('kuch nahi mila')
    const text = `📚 *${d.title}*\n\n${d.extract}\n\n🔗 ${d.content_urls && d.content_urls.desktop.page}${foot}`
    if (d.thumbnail) await conn.sendMessage(ctx.from, { image: { url: d.thumbnail.source }, caption: text }, qo(ctx.from, mek))
    else ctx.reply(text)
})
add('ghuser', ['githubuser', 'ghinfo'], 'GitHub user info', 'stalk', '🐙', async (conn, mek, m, ctx) => {
    if (!need(ctx, '.ghuser torvalds')) return
    const { data: d } = await axios.get(`https://api.github.com/users/${encodeURIComponent(ctx.q.trim())}`, { timeout: 20000, headers: UA })
    ctx.reply(`🐙 *${d.name || d.login}* (@${d.login})\n\n📝 ${d.bio || '-'}\n📦 Repos: ${d.public_repos}\n👥 Followers: ${d.followers} | Following: ${d.following}\n📍 ${d.location || '-'}\n🔗 ${d.html_url}${foot}`)
})
add('timenow', ['worldtime', 'time2'], 'Kisi shehar/timezone ka waqt', 'info', '🕒', async (conn, mek, m, ctx) => {
    const tz = ctx.q || 'Asia/Karachi'
    const t = new Date().toLocaleString('en-GB', { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' })
    ctx.reply(`🕒 *${tz}*\n${t}\n\n_Format: Asia/Karachi, America/New_York, Europe/London_${foot}`)
})

// ---------- tts ----------
add('tts', ['say', 'speak'], 'Text ko awaaz mein: .tts <lang> <text>  (ur, hi, en, ar...)', 'tools', '🗣️', async (conn, mek, m, ctx) => {
    if (!need(ctx, '.tts ur aap kaise hain')) return
    let [lang, ...rest] = ctx.args
    if (!/^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(lang) || !rest.length) { rest = ctx.args; lang = 'ur' }
    const text = rest.join(' ').slice(0, 200)
    const r = await axios.get('https://translate.google.com/translate_tts', { params: { ie: 'UTF-8', q: text, tl: lang, client: 'tw-ob' }, responseType: 'arraybuffer', timeout: 30000, headers: UA })
    await conn.sendMessage(ctx.from, { audio: Buffer.from(r.data), mimetype: 'audio/mpeg', ptt: false }, qo(ctx.from, mek))
})

// ---------- text styles ----------
const MAPS = {
    bold: ['𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭', '𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇'],
    italic: ['𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡', '𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻'],
    script: ['𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵', '𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏'],
    gothic: ['𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ', '𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷'],
    double: ['𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ', '𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫'],
    mono: ['𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉', '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣'],
    bubble: ['ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ', 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ'],
}
function stylize(text, [U, L]) {
    const u = [...U], l = [...L]
    return [...text].map(ch => ch >= 'A' && ch <= 'Z' ? u[ch.charCodeAt(0) - 65] : ch >= 'a' && ch <= 'z' ? l[ch.charCodeAt(0) - 97] : ch).join('')
}
add('fancy', ['fancytext', 'fonts'], 'Text ko alag fonts mein', 'tools', '✨', async (conn, mek, m, ctx) => {
    if (!need(ctx, '.fancy MK MODZ')) return
    ctx.reply(Object.entries(MAPS).map(([k, v]) => `*${k}:*\n${stylize(ctx.q, v)}`).join('\n\n') + foot)
})
add('upper', ['uppercase', 'caps'], 'TEXT BARA', 'tools', '🔠', async (c, k, m, ctx) => { if (need(ctx, '.upper hello')) ctx.reply(ctx.q.toUpperCase()) })
add('lower', ['lowercase'], 'text chota', 'tools', '🔡', async (c, k, m, ctx) => { if (need(ctx, '.lower HELLO')) ctx.reply(ctx.q.toLowerCase()) })
add('vaporwave', ['wide', 'aesthetic'], 'Ａｅｓｔｈｅｔｉｃ text', 'tools', '🌸', async (c, k, m, ctx) => {
    if (!need(ctx, '.vaporwave hello')) return
    ctx.reply([...ctx.q].map(ch => ch === ' ' ? '　' : ch.charCodeAt(0) > 32 && ch.charCodeAt(0) < 127 ? String.fromCharCode(ch.charCodeAt(0) + 0xFEE0) : ch).join(''))
})
add('clap', ['clapify'], 'Words ke beech 👏', 'tools', '👏', async (c, k, m, ctx) => { if (need(ctx, '.clap great job')) ctx.reply('👏 ' + ctx.args.join(' 👏 ') + ' 👏') })
add('mock', ['spongebob'], 'mOcKiNg TeXt', 'fun', '🧽', async (c, k, m, ctx) => { if (need(ctx, '.mock hello')) ctx.reply([...ctx.q].map((ch, i) => i % 2 ? ch.toUpperCase() : ch.toLowerCase()).join('')) })

// ---------- encoders ----------
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' }
const RMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
add('morse', ['tomorse'], 'Text <-> Morse code', 'tools', '📡', async (c, k, m, ctx) => {
    if (!need(ctx, '.morse sos')) return
    if (/^[.\-/\s]+$/.test(ctx.q)) return ctx.reply(ctx.q.trim().split(/\s*\/\s*|\s{3,}/).map(w => w.trim().split(/\s+/).map(x => RMORSE[x] || '?').join('')).join(' '))
    ctx.reply(ctx.q.toLowerCase().split(' ').map(w => [...w].map(ch => MORSE[ch] || '').join(' ')).join(' / '))
})
add('binary', ['tobinary'], 'Text -> binary', 'tools', '0️⃣', async (c, k, m, ctx) => { if (need(ctx, '.binary hi')) ctx.reply([...Buffer.from(ctx.q)].map(b => b.toString(2).padStart(8, '0')).join(' ')) })
add('unbinary', ['frombinary'], 'Binary -> text', 'tools', '1️⃣', async (c, k, m, ctx) => {
    if (!need(ctx, '.unbinary 01101000 01101001')) return
    ctx.reply(Buffer.from(ctx.q.trim().split(/\s+/).map(b => parseInt(b, 2))).toString())
})
add('hex', ['tohex'], 'Text -> hex', 'tools', '#️⃣', async (c, k, m, ctx) => { if (need(ctx, '.hex hello')) ctx.reply(Buffer.from(ctx.q).toString('hex')) })
add('unhex', ['fromhex'], 'Hex -> text', 'tools', '#️⃣', async (c, k, m, ctx) => { if (need(ctx, '.unhex 68656c6c6f')) ctx.reply(Buffer.from(ctx.q.replace(/\s/g, ''), 'hex').toString()) })
add('hash', ['md5', 'sha256'], 'Text ka hash: .hash <text>', 'tools', '🔐', async (c, k, m, ctx) => {
    if (!need(ctx, '.hash hello')) return
    ctx.reply(`MD5: ${crypto.createHash('md5').update(ctx.q).digest('hex')}\nSHA1: ${crypto.createHash('sha1').update(ctx.q).digest('hex')}\nSHA256: ${crypto.createHash('sha256').update(ctx.q).digest('hex')}`)
})

// ---------- utilities ----------
add('password', ['genpass', 'passgen'], 'Strong password banao: .password 16', 'utility', '🔑', async (c, k, m, ctx) => {
    const n = Math.min(Math.max(parseInt(ctx.args[0]) || 16, 6), 64)
    const set = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*-_'
    let p = ''; for (let i = 0; i < n; i++) p += set[crypto.randomInt(set.length)]
    ctx.reply(`🔑 \`${p}\`\n_Isay kisi ko share na karein._`)
})
add('uuid', ['guid'], 'Random UUID', 'utility', '🆔', async (c, k, m, ctx) => ctx.reply(crypto.randomUUID()))
add('wordcount', ['wc', 'count'], 'Words/letters ginti', 'utility', '🔢', async (c, k, m, ctx) => {
    if (!need(ctx, '.wordcount your text')) return
    ctx.reply(`📝 Words: ${ctx.args.length}\n🔤 Letters: ${ctx.q.length}\n🔡 Bina space: ${ctx.q.replace(/\s/g, '').length}`)
})
add('pick', ['choose', 'select'], 'Options mein se ek chuno: .pick a | b | c', 'fun', '🎯', async (c, k, m, ctx) => {
    const o = ctx.q.split(/[|,]/).map(s => s.trim()).filter(Boolean)
    if (o.length < 2) return ctx.reply('❌ Kam az kam 2 options likho.\nExample: `.pick chai | coffee`')
    ctx.reply(`🎯 Main chunta hoon: *${o[Math.floor(Math.random() * o.length)]}*`)
})
add('coinflip', ['coin', 'toss', 'headtail'], 'Sikka uchhalo', 'games', '🪙', async (c, k, m, ctx) => ctx.reply(Math.random() < 0.5 ? '🪙 *HEADS*' : '🪙 *TAILS*'))
add('rate', ['rateme', 'percent'], 'Kisi cheez ko % do', 'fun', '📊', async (c, k, m, ctx) => ctx.reply(`📊 *${ctx.q || 'Aap'}* : ${Math.floor(Math.random() * 101)}%`))
add('lovetest', ['lovemeter', 'lovecalc'], 'Do naam ka love %: .lovetest Ali | Sara', 'fun', '💘', async (c, k, m, ctx) => {
    const [a, b] = ctx.q.split(/[|&]/).map(s => s.trim())
    if (!a || !b) return ctx.reply('❌ Example: `.lovetest Ali | Sara`')
    const h = crypto.createHash('md5').update([a, b].map(s => s.toLowerCase()).sort().join('|')).digest()[0]
    ctx.reply(`💘 *${a}* ❤️ *${b}*\n\nLove: *${h % 101}%*`)
})

// ---------- image effects (reply to an image) ----------
function fx(pattern, alias, desc, op) {
    add(pattern, alias, `${desc} (image ko reply karo)`, 'tools', '🎨', async (conn, mek, m, ctx) => {
        const media = await getQuotedMedia(m)
        if (!media || media.type !== 'imageMessage') return ctx.reply(`❌ Kisi *image* ko reply karke \`.${pattern}\` likho.`)
        let sharp
        try { sharp = require('sharp') } catch (_) { throw new Error('sharp module install nahi (npm install chalayein)') }
        const out = await op(sharp(media.buffer)).jpeg({ quality: 90 }).toBuffer()
        await conn.sendMessage(ctx.from, { image: out, caption: `> ${config.BOT_FOOTER}` }, qo(ctx.from, mek))
    })
}
fx('grayscale', ['greyscale', 'bw'], 'Black & white', s => s.grayscale())
fx('invert', ['negative'], 'Rang ulte', s => s.negate())
fx('sepia', ['vintage'], 'Sepia look', s => s.modulate({ saturation: 0.6 }).tint({ r: 112, g: 66, b: 20 }))
fx('blurimg', ['blurpic'], 'Blur', s => s.blur(12))
fx('sharpen', ['hd2', 'crisp'], 'Sharp', s => s.sharpen({ sigma: 2 }))
fx('mirror', ['flipimg'], 'Mirror image', s => s.flop())
fx('rotate', ['rotateimg'], '90° ghumao', s => s.rotate(90))
