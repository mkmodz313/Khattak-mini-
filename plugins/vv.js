const { cmd } = require('../arslan')
const { getViewOnce, unwrap } = require('../lib/extras')

// .vv  -> kisi view-once photo / video / audio ko reply karke likho
// Bot view-once ko aate hi save kar leta hai (cache), isliye baad mein bhi khul jata hai.
cmd({
    pattern: "vv",
    alias: ["viewonce", "view", "open"],
    react: "🥺",
    desc: "Retrieve view-once media (Owner only)",
    category: "owner",
    filename: __filename
},
async (conn, mek, m, { from, isCreator, reply }) => {
    try {
        if (!isCreator)
            return reply("*YEH COMMAND SIRF BOT OWNER KE LIYE HAI 😎*")

        if (!m.quoted)
            return reply(
                "*🥺 KISI VIEW ONCE PHOTO / VIDEO / AUDIO KO REPLY KARO*\n\n" +
                "*Phir likho:* `.vv`\n\n" +
                "*Phir dekho kamal 😎*"
            )

        const quoted = m.quoted
        let media = getViewOnce(quoted.stanzaId)       // 1) bot ne jo aate waqt save kiya

        if (!media) {                                   // 2) seedha download try karo
            const msg = unwrap(quoted.message || {})
            const type = ["imageMessage", "videoMessage", "audioMessage"].find(t => msg[t])
            if (!type) return reply("*❌ YE VIEW ONCE MEDIA SUPPORT NAHI KARTA 🥺*")
            let buffer
            try { buffer = await quoted.download() }
            catch (e) {
                console.log("VV download error:", e.message)
                return reply(
                    "*❌ YE VIEW ONCE KHUL NAHI SAKA 🥺*\n\n" +
                    "Ye message bot ke online hone se pehle aaya tha ya WhatsApp se expire ho chuka hai.\n" +
                    "_Ab se jo view once bot ke online rehte aayega woh save ho jayega, tab .vv chalega._"
                )
            }
            if (!buffer) return reply("*❌ MEDIA NAHI MILA 🥺*")
            media = { type, buffer, mime: msg[type].mimetype || "", caption: msg[type].caption || "", ptt: !!msg[type].ptt }
        }

        let content
        if (media.type === "imageMessage") content = { image: media.buffer, caption: media.caption }
        else if (media.type === "videoMessage") content = { video: media.buffer, caption: media.caption }
        else if (media.type === "audioMessage") content = { audio: media.buffer, mimetype: media.mime || "audio/mp4", ptt: media.ptt }
        else return reply("*❌ YE VIEW ONCE MEDIA SUPPORT NAHI KARTA 🥺*")

        await conn.sendMessage(from, content, { quoted: mek })
    } catch (e) {
        console.log("VV ERROR:", e)
        reply(`*❌ VIEW ONCE OPEN KARNE ME ERROR AYA 🥺*\n_${e.message}_`)
    }
})
