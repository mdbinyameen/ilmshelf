import { get } from "./packaged-file.js";
import { readWord } from "./urdu-roman.js";

// People write Roman Urdu as it sounds: namaz, namaaz, nimaz. These keys are the same for all of them.
const sounds = (word) => word.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "")
  .replace(/(ch|sh|kh|gh|th|dh|bh)\1/g, "$1").replace(/cch/g, "ch").replace(/ph/g, "f").replace(/ck|q/g, "k").replace(/w/g, "v").replace(/x/g, "ks").replace(/c(?!h)/g, "k")
  .replace(/(.)\1+/g, "$1").replace(/ee|ie|ea|y(?![aeiou])/g, "i").replace(/oo|ou/g, "u").replace(/e(?=[aeiou])/g, "i");
const bones = (word) => sounds(word).replace(/(?!^)[aeiouy]|(?<=[aeiou])h$|n$/g, "").replace(/(.)\1+/g, "$1").replace(/^[aeiou]/, "a");

// Written one way, but another word sounds the same.
const usual = { ke: "کے", peer: "پیر", sehri: "سحری", par: "پر", din: "دن", god: "گود" };
const vowel = (letter) => "aeiou".includes(letter);

/** How differently two words sound. Mixing up two vowels counts half. */
function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : vowel(a[i - 1]) && vowel(b[j - 1]) ? 0.5 : 1));
    row = next;
  }
  return row[b.length];
}

// Everyday words of a question. English questions do not have them.
const markers = new Set("ka ki ke ko se mein mai hai hain kya kaise kaisay kab kaun kon kis kitna kitni kitne kyun kyon aur nahi nahin karna karne karni kare karein kar hota hoti hote sakta sakti sakte jata jati jate wala wale wali chahiye liye saath sath baad pehle pehla bagair baghair bina parhna parhne rakhna dena lena lene khana peena pani apne".split(" "));

let table;
const load = () => (table ??= Promise.all([
  get("/roman-words.json").then((response) => response.json()),
  get("/urdu-words.txt").then((response) => response.text()),
]).then(([words, more]) => {
  const byBones = new Map();
  const add = (urdu, roman) => {
    if (!roman || roman.includes(" ")) return;
    const key = bones(roman);
    if (!byBones.has(key)) byBones.set(key, []);
    byBones.get(key).push([sounds(roman), urdu, roman.toLowerCase()]);
  };
  for (const [urdu, roman] of [...Object.entries(words), ...more.trim().split("\n").map((urdu) => [urdu, readWord(urdu, words)])]) {
    add(urdu, roman);
    // This letter is written as r or as d.
    if (urdu.includes("ڑ") && roman?.includes("d")) add(urdu, roman.replace(/d/g, "r"));
  }
  return byBones;
}).catch((error) => { table = undefined; throw error; }));

/**
 * The question in Urdu letters, or "" when it is not Roman Urdu.
 * `uses` tells how often the library has a word.
 */
export async function romanToUrdu(query, uses) {
  if (/[^\u0000-\u024f\u2000-\u206f]/.test(query)) return "";
  const words = query.toLowerCase().match(/[a-z']+/g) || [];
  if (!words.length) return "";
  const list = await load();
  const marked = words.filter((word) => markers.has(word)).length;
  const english = await Promise.all(words.map(async (word) => await uses(word) > 0));
  const unknown = words.filter((word, i) => !markers.has(word) && !english[i]).length;
  if (!marked && unknown * 2 < words.length || marked && marked === 1 && words.length > 3 && unknown === 0 && english.filter(Boolean).length > words.length - 2) return "";
  let found = 0;
  const out = [];
  for (const word of words) {
    const sound = sounds(word);
    let best = usual[word] ? [0, Infinity, usual[word]] : [Infinity, 0, ""];
    for (const [other, urdu, roman] of list.get(bones(word)) || []) {
      const far = roman === word ? 0 : other === sound ? 0.4
        // Many people leave out the last, nasal n: qabro for qabron.
        : other === sound + "n" ? 0.45 : distance(other, sound);
      if (far > Math.max(1, sound.length / 3) || far > best[0]) continue;
      const often = await uses(urdu);
      if (far < best[0] || often > best[1]) best = [far, often, urdu];
    }
    if (best[2]) found++;
    out.push(best[2] || word);
  }
  return found * 2 >= words.length ? out.join(" ") : "";
}
