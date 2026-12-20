// shizoapi.onrender.com free hosting par hai (kabhi so jati/band ho jati hai).
// Isliye: pehle API try, na chale to ye built-in list - command kabhi error nahi dega.
const L = {
  dare: ['Apne phone ki last photo group mein bhejo 📸', 'Kisi ko voice note mein gaana gao 🎤', 'Apne best friend ko "I love you" text karo 😂', 'Agle 10 minute tak sirf emoji mein baat karo', 'Apni pehli DP wali photo group mein share karo', '1 minute tak bina hanse serious chehra banao', 'Apne crush ka naam bina rukay likho (ya kisi aur ka 😜)', 'Group mein ek funny joke sunao', 'Apne contact ki 5th wali chat ka screenshot bhejo (blur kar ke)', 'Ek tongue-twister 3 baar jaldi bolo aur voice note bhejo'],
  truth: ['Aapka sab se bada darr kya hai?', 'Aapne aakhri jhoot kab aur kya bola tha?', 'Aapki life ka sab se embarrassing moment kya hai?', 'Aapko is group mein sab se zyada kaun pasand hai?', 'Kya aapne kabhi exam mein nakal ki hai?', 'Aapka sab se ajeeb habit kya hai?', 'Aap kis cheez ke baghair nahi reh sakte?', 'Aapki secret talent kya hai?', 'Aapne kisi se jhoot bol kar plan cancel kiya hai?', 'Aap kis ko sab se zyada miss karte hain?'],
  flirt: ['Kya aapke paas map hai? Main aapki aankhon mein kho gaya hoon 😍', 'Aap WiFi ho kya? Kyunke mujhe aapse strong connection mehsoos ho raha hai 📶', 'Aapki muskurahat meri battery 100% kar deti hai 🔋', 'Kya aap thak gaye? Kyunke poora din mere dimaag mein ghoom rahe the 😉', 'Agar khubsurti jurm hoti to aap umar qaid mein hotay 😎'],
  lovenight: ['Shab bakhair! Meethe khwab dekhna 🌙✨', 'Raat ka chand tumhari neend ka pehra dega. Good night 🌛', 'Aaj ki thakan khwabon mein ghul jaye. Allah hafiz, good night 😴', 'Sitare tumhare khwabon ko roshan karein. Good night 🌟', 'Aankhein band karo, dil se dua nikalo, neend sukoon ki aaye. Good night 💤'],
  quotes: ['Mushkil waqt mein sabr hi sab se bari taqat hai.', 'Jo kal nahi kiya, wo aaj shuru karo — wahi kamyabi ka raasta hai.', 'Insaan ki pehchan uske alfaaz se nahi, uske kirdar se hoti hai.', 'Waqt sab se bara ustad hai, magar fees bohat zyada leta hai.', 'Choti choti koshishein hi barri kamyabiyon ki buniyad hoti hain.', 'Khud ko badlo, duniya khud badal jayegi.'],
  shayari: ['Dil ki baat labon par aa ke ruk jati hai,\nTeri yaad aaye to saans bhi thehar jati hai.', 'Zindagi ek safar hai suhana,\nYahan kal kya ho kisne jaana.', 'Mohabbat mein na poocho haal-e-dil,\nKhamoshi bhi kabhi sab kuch keh jati hai.', 'Tere bina adhoora hai har ek lamha,\nTu saath ho to har raat chandni lagti hai.', 'Kuch log dil mein aise bas jate hain,\nJaise dua mein ek naam beh jata hai.']
};
const pick = a => a[Math.floor(Math.random() * a.length)];
async function fetchShizo(url, opts) {
  const m = String(url).match(/\/api\/texts\/(\w+)/);
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(url, { ...(opts || {}), signal: ctl.signal }); clearTimeout(t);
    if (r.ok) return r;
    throw new Error('api ' + r.status);
  } catch (e) {
    if (m && L[m[1]]) return { ok: true, json: async () => ({ result: pick(L[m[1]]) }) };
    throw e;
  }
}
module.exports = { fetchShizo };
