const { cmd, commands } = require("../arslan");
const moment = require("moment-timezone");
const config = require('../config');
const { sendAudio } = require('../lib/audio');
const { channelContext } = require('../lib/channel');
const fs = require('fs');

// Menu image: local file (cache), taake har baar download na ho
let _menuImg = null;
const MENU_IMAGE = () => (_menuImg = _menuImg || fs.readFileSync(config.IMAGE_PATH));

// Adult / leaked-video commands are not listed in the shared menu
const HIDDEN = ["xxxvideo", "leakvideo", "leakvideo2", "boobs", "xgirl"];
const HIDDEN_CATEGORIES = ["adult"];
const ALIAS = { downloader: "download", general: "main", system: "main" };

// MK MODZ 313 menu design
const FOOT_SEP = "♥━━⊱✿⊰━━♥";

// Monospace letters (A-Z, a-z) - digits normal rehte hain, jaise reference design mein
function mono(str) {
    const U = [..."𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉"];
    return [...String(str)].map(ch => {
        if (ch >= "A" && ch <= "Z") return U[ch.charCodeAt(0) - 65];
        if (ch >= "a" && ch <= "z") return U[ch.charCodeAt(0) - 97];
        return ch;
    }).join("");
}

// One framed block:
// ╭┈〔 TITLE 〕
// > ┆𖤍╭────↯
// > ┃𖤍│  → `SUBTITLE`
// > ┃𖤍│➣ row
// > ┆𖤍╰────↯
function box(title, subtitle, rows, asCommands = true) {
    const lines = [];
    lines.push(`╭┈〔 *${mono(title)}* 〕`);
    lines.push("┇ ┆𖤍╭────↯");
    lines.push(`┇ ┃𖤍│  → *\`${mono(subtitle)}\`*`);
    for (const r of rows) lines.push(r && r.raw ? `┇ ┃𖤍│➣ *${mono(r.raw)}*` : asCommands ? `┇ ┃𖤍│➣ *${mono(r)}*` : `┇ ┃𖤍│➣ ${r}`);
    lines.push("┇ ┆𖤍╰────↯");
    return lines.join("\n");
}

const MAX_ROWS = 100000;     // WhatsApp ek quote-block mein zyada lines ho to ">" dikhne lagta hai
function boxes(title, subtitle, rows, asCommands = true) {
    const out = [];
    for (let i = 0; i < rows.length; i += MAX_ROWS) {
        const n = Math.floor(i / MAX_ROWS) + 1, tot = Math.ceil(rows.length / MAX_ROWS);
        out.push(box(tot > 1 ? `${title} ${n}/${tot}` : title, subtitle, rows.slice(i, i + MAX_ROWS), asCommands));
    }
    return out;
}
// boxes ko messages mein jodo (har message ~1300 chars tak)
function pack(list, limit = 1100) {
    const msgs = []; let cur = "";
    for (const b of list) {
        if (cur && (cur.length + b.length + 2) > limit) { msgs.push(cur); cur = ""; }
        cur = cur ? cur + "\n\n" + b : b;
    }
    if (cur) msgs.push(cur);
    return msgs;
}

const ANIME_NAMES = "akira akiyama anna asuna ayuzawa boruto chiho chitoge deidara erza elaina eba emilia hestia hinata inori isuzu itachi itori kaga kagura kaori keneki kotori kurumi madara mikasa miku minato naruto nezuko sagiri sasuke sakura".split(" ");
const IMAGE_CATS = "chinese hijab malaysia japanese korean malay random random2 thai vietnamese indo boneka blackpink3 bike antiwork aesthetic justina doggo cosplay2 cat car profile2 ppcouple2 notnot kpop kayes ulzzanggirl ulzzangboy ryujin rose pubg wallml wallhp".split(" ");
const numbered = list => list.map((n, i) => ({ raw: `${i + 1}. ${n}` }));

// anime / images menu: upar usage + example, phir poori list
function specialRows(category, cmds, p) {
    if (category === "anime") return [
        { raw: "USAGE:" }, { raw: `${p}animes <name>` }, { raw: "EXAMPLE:" }, { raw: `${p}animes naruto` },
        { raw: "AVAILABLE ANIMES:" }, ...numbered(ANIME_NAMES),
        ...cmds.filter(c => c !== "animes").map(c => `${p}${c}`),
    ];
    if (category === "images") return [
        { raw: "USAGE:" }, { raw: `${p}images <category>` }, { raw: "EXAMPLE:" }, { raw: `${p}images cat` },
        { raw: "AVAILABLE CATEGORIES:" }, ...numbered(IMAGE_CATS),
        ...cmds.filter(c => c !== "images").map(c => `${p}${c}`),
    ];
    return null;
}

function collect() {
    const groups = {};
    const seen = new Set();
    for (const c of commands) {
        if (!c.pattern || !c.category || HIDDEN.includes(c.pattern) || seen.has(c.pattern)) continue;
        const category = ALIAS[c.category] || c.category;
        if (HIDDEN_CATEGORIES.includes(category)) continue;
        seen.add(c.pattern);
        (groups[category] = groups[category] || []).push(c.pattern);
    }
    return { groups, total: seen.size };
}

function buildMenu(pushname, only) {
    const { groups, total } = collect();
    const now = moment().tz("Asia/Karachi");
    const up = Math.floor(process.uptime());
    const uptime = `${Math.floor(up / 3600)}h ${Math.floor(up / 60) % 60}m ${up % 60}s`;
    const p = config.PREFIX;

    const info = box("INFO BOT", "BOT INFORMATION", [
        `𝗢𝗪𝗡𝗘𝗥: ${config.BOT_NAME}`,
        `𝗨𝗦𝗘𝗥: ${pushname}`,
        `𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦: ${total}`,
        `𝗣𝗥𝗘𝗙𝗜𝗫: ${p}`,
        `𝗧𝗢𝗗𝗔𝗬: ${now.format("dddd")}`,
        `𝗗𝗔𝗧𝗘: ${now.format("DD/MM/YYYY")}`,
        `𝗧𝗜𝗠𝗘: ${now.format("hh:mm A")}`,
        `𝗨𝗣𝗧𝗜𝗠𝗘: ${uptime}`,
        `𝗥𝗨𝗡𝗧𝗜𝗠𝗘: ${process.version}`,
        `𝗠𝗢𝗗𝗘: 🌍 ${config.WORK_TYPE}`,
    ], false);

    const names = Object.keys(groups).sort();
    let parts = [];   // body messages

    if (only && groups[only]) {
        parts = pack(boxes(`${only} MENU`, `${only} COMMANDS`, (specialRows(only, groups[only].sort(), p) || groups[only].sort().map(c => `${p}${c}`))));
    } else if (only === "list" || !only) {
        const hub = boxes("MAIN HUB", "MENU CATEGORIES", [`${p}menu <category>`, ...names.map(n => `${p}menu ${n}`)]);
        if (only === "list") parts = pack(hub);
        else {
            const all = [];
            for (const n of names) all.push(...boxes(`${n} MENU`, `${n} COMMANDS`, (specialRows(n, groups[n].sort(), p) || groups[n].sort().map(c => `${p}${c}`))));
            parts = [hub.join("\n\n"), ...pack(all)];
        }
    } else {
        parts = [`❌ "${only}" naam ki category nahi mili.\n\n` + boxes("CATEGORIES", "MENU CATEGORIES", names.map(n => `${p}menu ${n}`)).join("\n\n")];
    }

    return { caption: `${config.BOT_NAME}\n\n${info}`, parts, footer: `${FOOT_SEP}\n\n> ${config.BOT_FOOTER}` };
}

cmd({
    pattern: "menu",
    alias: ["commandlist", "allmenu", "help", "botmenu"],
    desc: "Fetch and display all available bot commands",
    category: "main",
    filename: __filename,
}, async (conn, mek, m, { from, sender, pushname, args, reply }) => {
    try {
        const channel = from.endsWith("@newsletter");
        const options = channel ? {} : { quoted: mek };
        const only = args[0] ? (ALIAS[args[0].toLowerCase()] || args[0].toLowerCase()) : undefined;
        const built = buildMenu(pushname, only);
        const caption = [built.caption, ...built.parts, built.footer].join("\n\n");

        // "Forwarded many times" + "View channel" + mention (same system as alive)
        // Channel post mein forwarded/mention info nahi lagti (WhatsApp reject kar sakta hai)
        const contextInfo = channel ? undefined : await channelContext(conn, [sender || m.sender].filter(Boolean));

        try {
            await conn.sendMessage(from, { image: MENU_IMAGE(), caption, contextInfo }, options);
        } catch (e) {
            console.error("Menu image failed:", e.message);
            await conn.sendMessage(from, { text: caption, contextInfo }, options);
        }

        if (!channel) await sendAudio(conn, from, "menu.mp3");
    } catch (err) {
        console.error("AllMenu Error:", err);
        reply("❌ Error while generating menu.");
    }
});
