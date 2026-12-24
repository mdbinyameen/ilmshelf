// Writes Urdu in Roman letters. Common words come from a checked list, their
// other forms follow Urdu endings, and the rest are spelled by sound.
export const plainUrdu = (text) => text.normalize("NFKC")
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/ه/g, "ہ").replace(/ة/g, "ۃ")
  .replace(/[\u064b-\u065f\u0610-\u061a\u0640\u200b-\u200f\u06d6-\u06ed\u0670\u0674]/g, "");

const consonants = {
  ب: "b", پ: "p", ت: "t", ٹ: "t", ث: "s", ج: "j", چ: "ch", ح: "h", خ: "kh", د: "d", ڈ: "d", ذ: "z",
  ر: "r", ڑ: "r", ز: "z", ژ: "zh", س: "s", ش: "sh", ص: "s", ض: "z", ط: "t", ظ: "z", غ: "gh", ف: "f",
  ق: "q", ک: "k", گ: "g", ل: "l", م: "m", ن: "n", ہ: "h",
};
/** Spells a word that is not in the list. Urdu leaves out short vowels, so this is a guess. */
export function spell(word) {
  const parts = []; // [text, is a vowel]
  const letters = [...word];
  letters.forEach((letter, i) => {
    const before = parts.at(-1), next = letters[i + 1], last = i === letters.length - 1;
    const vowel = (text) => parts.push([text, true]), sound = (text) => parts.push([text, false]);
    if (letter === "ھ") { if (before) before[0] += "h"; }
    else if (letter === "ں") sound("n");
    else if (letter === "آ") vowel("aa");
    else if (letter === "ا" || letter === "أ") vowel(i === 0 && ["ی", "و"].includes(next) ? "" : "a");
    else if (letter === "إ") vowel("i");
    else if (letter === "ع") { if (!before || !before[1]) vowel(next && "اویےآ".includes(next) ? "" : "a"); }
    else if (letter === "ء" || letter === "ئ") return;
    else if (letter === "ؤ") vowel("o");
    else if (letter === "ۃ") { if (before?.[1]) sound("t"); else vowel("a"); }
    else if (letter === "ۂ") vowel("a");
    else if (letter === "ے") vowel("e");
    else if (letter === "و") {
      if (i === 0 && word.length > 1) sound("w");
      else if (next && "اآیے".includes(next)) sound("w");
      else if (before?.[1] && before[0]) sound(before[0].startsWith("a") && !last ? "w" : "o");
      else vowel("o");
    } else if (letter === "ی") {
      if (i === 0 && word.length > 1) sound("y");
      else if (next && "اآو".includes(next)) { if (!before?.[1]) vowel("i"); sound("y"); }
      else vowel(last || next === "ہ" && i === letters.length - 2 ? "i" : next === "ں" ? "e" : before?.[1] && before[0] ? "i" : "ee");
    } else if (letter === "ہ" && last && before && !before[1]) vowel("a");
    else if (consonants[letter]) sound(consonants[letter]);
  });
  let out = "";
  for (let i = 0; i < parts.length;) {
    if (parts[i][1]) { out += parts[i++][0]; continue; }
    let end = i;
    while (end < parts.length && !parts[end][1]) end++;
    const run = parts.slice(i, end).map(([text]) => text), closes = end === parts.length;
    // After a long "a" the missing vowel is usually "i": qasim, khalid, hakim.
    const short = out.endsWith("a") && out.length < 5 ? "i" : "a";
    run.forEach((text, k) => {
      out += text;
      const left = run.length - 1 - k;
      if (!left) return;
      const open = i === 0 ? k % 2 === 0 : k % 2 === 1;
      if (open || (closes && left === 1)) if (!(left === 1 && !closes && !open)) out += closes && i > 0 ? short : "a";
    });
    if (closes && i > 0 && run.length === 2 && !/[aeiou]..?h?$/.test(out)) out = out.replace(/(.)$/, "$1");
    i = end;
  }
  return out.replace(/([a-z]h?)\1\1+/g, "$1$1").replace(/aaa+/g, "aa").replace(/^$/, word);
}

// Urdu ending, its Roman form, and the endings the listed word may have instead.
const endings = [
  ["یوں", "iyon", [["ی", "i"]]], ["یاں", "iyan", [["ی", "i"]]], ["ؤں", "aon", [["", ""]]],
  ["وں", "on", [["", ""], ["ا", "a"], ["ہ", "a"], ["نا", "na"]]], ["یں", "en", [["", ""]]], ["ات", "aat", [["", ""], ["ہ", "a"]]],
  ["ئیں", "en", [["", ""]]], ["ئے", "e", [["", ""]]], ["ئی", "i", [["", ""]]],
  ["ے", "e", [["ا", "a"], ["ہ", "a"], ["ی", "i"], ["", ""]]], ["ی", "i", [["ا", "a"], ["ے", "e"], ["", ""]]], ["ا", "a", [["ے", "e"], ["ی", "i"], ["", ""]]],
  ...[["نا", "na"], ["نے", "ne"], ["نی", "ni"], ["تا", "ta"], ["تے", "te"], ["تی", "ti"], ["تیں", "teen"]].map(([ur, roman]) =>
    [ur, roman, [["", ""], ["نا", "na"], ["نے", "ne"], ["تا", "ta"], ["تے", "te"], ["تی", "ti"]]]),
  ...[["گا", "ga"], ["گے", "ge"], ["گی", "gi"], ["کر", "kar"], ["کو", "ko"], ["سے", "se"], ["کے", "ke"], ["کا", "ka"], ["کی", "ki"], ["ہے", "hai"], ["ہوں", "hoon"], ["نہ", "na"], ["پر", "par"]]
    .map(([ur, roman]) => [ur, " " + roman, [["", ""]]]),
];
export function readWord(word, words, spelled = true) {
  if (Object.hasOwn(words, word)) return words[word];
  for (const [part, roman] of suffixes) if (part.length > 2 && word.endsWith(part) && Object.hasOwn(words, word.slice(0, -part.length)) && word.length - part.length > 1) return words[word.slice(0, -part.length)] + roman;
  for (const [ending, roman, swaps] of endings) {
    if (!word.endsWith(ending) || word.length - ending.length < (ending.length > 1 ? 2 : 3)) continue;
    const stem = word.slice(0, -ending.length);
    for (const [letters, sound] of swaps) {
      const known = Object.hasOwn(words, stem + letters) && words[stem + letters];
      if (known && known.endsWith(sound)) return known.slice(0, known.length - sound.length) + roman;
    }
  }
  const listed = (part) => part.length > 1 && Object.hasOwn(words, part) ? words[part] : null;
  const name = (roman) => roman[0].toUpperCase() + roman.slice(1);
  if (word.startsWith("ابوال") && word.length > 7) return "Abul " + name(listed(word.slice(5)) || spell(word.slice(5)));
  if (word.startsWith("ابو") && word.length > 5) return "Abu " + name(listed(word.slice(3)) || spell(word.slice(3)));
  if (word.startsWith("عبدال") && word.length > 6) return "Abdul " + name(listed(word.slice(5)) || spell(word.slice(5)));
  if (/^ال./.test(word) && listed(word.slice(2))) return "al-" + listed(word.slice(2));
  // "ے" always ends a word, so letters after it belong to the next one.
  const joint = word.search(/ے./) + 1;
  if (joint > 0) return readWord(word.slice(0, joint), words) + (word.startsWith("بے") ? "" : " ") + readWord(word.slice(joint), words);
  for (const [part, roman] of prefixes) if (word.startsWith(part) && word.length - part.length > (part === "اور" ? 1 : 2)) {
    const rest = readWord(word.slice(part.length), words, false);
    if (rest) return roman + rest;
  }
  for (const [part, roman] of suffixes) if (word.endsWith(part) && word.length - part.length > (part.length > 2 ? 1 : 2)) {
    const rest = readWord(word.slice(0, -part.length), words, false);
    if (rest) return rest + roman;
  }
  return spelled ? spell(word) : null;
}
const prefixes = [["اور", "aur "], ["خیر", "khair"], ["نا", "na"], ["بد", "bad"], ["با", "ba"], ["کر", "kar "], ["پر", "par "], ["جو", "jo "], ["تو", "to "], ["ہر", "har "], ["کو", "ko "], ["کا", "ka "], ["بر", "bar"]];
const suffixes = [
  ...["دار", "داری", "داروں", "مند", "مندوں", "گار", "گاروں", "کار", "کاروں", "کاری", "گزار", "گزاری", "باز", "بازی"]
    .map((part, i) => [part, ["dar", "dari", "daron", "mand", "mandon", "gar", "garon", "kar", "karon", "kari", "guzar", "guzari", "baaz", "baazi"][i]]),
  ...["دیا", "دی", "دے", "دیں", "دو", "دیتا", "دیتے", "دینے", "دینا", "لیا", "لی", "لے", "لیں", "لو", "لیتا", "لیتے", "لینے", "لینا", "گیا", "گئے", "گئی", "چکا", "چکے", "چکی", "سکتا", "سکتے", "سکتی", "سکا", "سکے", "سکیں", "جائے", "جائیں", "جاؤ", "جاتا", "جاتے", "جانے", "ڈالا", "ڈالو", "رہا", "رہے", "رہی"]
    .map((part, i) => [part, " " + ["diya", "di", "de", "dein", "do", "deta", "dete", "dene", "dena", "liya", "li", "le", "lein", "lo", "leta", "lete", "lene", "lena", "gaya", "gaye", "gayi", "chuka", "chuke", "chuki", "sakta", "sakte", "sakti", "saka", "sake", "sakein", "jaye", "jayein", "jao", "jata", "jate", "jane", "dala", "dalo", "raha", "rahe", "rahi"][i]]),
];

const honours = [
  [/صلی اللہ علیہ (?:و ?)?(?:آلہ ?و ?)?سلم|صلی اللہ علیہ وسلم/g, "ﷺ"],
  [/رضی اللہ (?:تعالی )?(عنہما|عنہم|عنہن|عنہا|عنہ)/g, (_, who) => ({ عنہما: "Razi Allahu anhuma", عنہم: "Razi Allahu anhum", عنہن: "Razi Allahu anhunna", عنہا: "Razi Allahu anha", عنہ: "Razi Allahu anhu" })[who]],
  [/علیہ السلام/g, "alaihis salam"], [/علیہا السلام/g, "alaihas salam"], [/علیہم السلام/g, "alaihimus salam"],
  [/رحمہ اللہ/g, "rahimahullah"], [/ان ?شا ?ءاللہ|ان شاء اللہ/g, "insha Allah"], [/رسول اللہ/g, "Rasoolullah"], [/عبد اللہ/g, "Abdullah"], [/عبد ال(?=\p{L}{3})/gu, "عبدال"], [/ابو (?=\p{L}{3})/gu, "ابو"],
  [/الحمد ?للہ/g, "Alhamdulillah"], [/سبحان اللہ/g, "Subhan Allah"], [/اللہ اکبر/g, "Allahu Akbar"], [/لا الہ الا اللہ/g, "la ilaha illallah"], [/السلام علیکم/g, "Assalamu alaikum"],
];
const near = new Set("لیے لئے طرح وقت کتاب بات قرآن دنیا میں سے لحاظ قدر دن آیت سورت سورہ حکم حدیث جگہ معاملے باب صورت کے زمین دین".split(" "));
/** Words whose reading depends on their neighbours. */
function inContext(word, before, after, starts) {
  if (word === "میں") return after === "نے" || starts || ["کہ", "اور", "تو", "جب", "اگر", "کیا", "پھر", "لیکن", "ہاں", "بیشک"].includes(before) || /^(ہی|بھی|تو|تم|تمہیں|تجھے|اپنے|اپنی|اس|ان|اللہ)$/.test(after) && !before ? "main" : "mein";
  if (word === "کیا") {
    if (starts || !before) return "kya";
    if (before === "کو" && after === "ہو") return "kya";
    if (/^(ہے|ہیں|تھا|گیا|کرتے|کرتا|کرو|کریں|جاتا|جائے|ہو|جا|کرے|تو|اور|کہ|کرتی|جاتے|ہوا|کر|کروں|۔)$/.test(after) || !after) return "kiya";
    return /^(کہ|اور|تو|تم|وہ|یہ|پھر|اب|آپ|بھلا|کو)$/.test(before) ? "kya" : "kiya";
  }
  if (word === "تو") return after === "نے" || (after === "ہی" && !before) ? "tu" : "to";
  if (word === "عمر") return /^(بن|ابن|حضرت|سیدنا|اور)$/.test(before) || /^(بن|رضی|فاروق|Razi)$/.test(after) ? "Umar" : "umr";
  if (word === "ہوں") return /(تا|تی|یا|رہا|رہی|والا|میں|گیا|چکا|سے)$/.test(before) ? "hoon" : "hon";
  if (word === "اس") return near.has(after) && !["میں", "سے", "کے"].includes(after) ? "is" : "us";
  if (word === "ان") return near.has(after) && !["میں", "سے", "کے"].includes(after) ? "in" : "un";
  return null;
}

// Hamza and the short "i" under a last letter join two words: raah-e-haq.
const joins = /[\u0650\u0654\u0674]$|[ۂۓ]$/;
const isArabic = (token) => /[أإٱ]/.test(token) && !/[ٹڈڑںےگچپہ]/.test(token) || (token.match(/[\u064b-\u0652\u0670]/g)?.length > 1 && !/[ٹڈڑںےگچپہھ]/.test(token) && !/ٰ$/.test(token));
const marks = { "۔": ".", "،": ",", "؟": "?", "؛": ";", "٪": "%", "٫": ".", "٬": "," };

/** Returns [text, isArabic] pieces. Arabic quotations stay in Arabic letters. */
export function romanPieces(text, words) {
  const pieces = [], add = (value, arabic) => {
    if (pieces.at(-1)?.[1] === arabic) pieces.at(-1)[0] += value;
    else if (value) pieces.push([value, arabic]);
  };
  const letters = "[\\p{L}\\p{M}\\u0674\\u200c\\u200d]";
  for (const part of String(text ?? "").normalize("NFKC").split(/(«[^»]*»|﴿[^﴾]*﴾|\{[^}]*\})/)) {
    // Some editors put their own Urdu words in these brackets too.
    const inside = /^[«﴿{]/.test(part) && (part.match(/[\p{L}\p{M}]+/gu) || []);
    if (inside && !/[ٹڈڑںےگچپھہ]/.test(part) && !inside.every((token) => Object.hasOwn(words, plainUrdu(token)) && !/[\u064b-\u0652]/.test(token))) { add(part, true); continue; }
    let clean = part.split(/\s+/).some(isArabic) ? part : null;
    if (clean === null) {
      clean = part.replace(new RegExp(letters + "+", "gu"), (token) => joins.test(token) || token.startsWith("مُرد") || /^[اُ]*[اِاُ][سن]$/.test(token) || /^ا[ُِ][سن]/.test(token) ? token : plainUrdu(token));
      for (const [from, to] of honours) clean = clean.replace(from, to);
    }
    const tokens = clean.match(new RegExp(letters + "+|[^\\p{L}\\p{M}\\u0674\\u200c\\u200d]+", "gu")) || [];
    const word = (i) => (/^\s+$/.test(tokens[i + (i < 0 ? 0 : 0)] ?? "") ? "" : plainUrdu(tokens[i] ?? ""));
    tokens.forEach((token, i) => {
      if (!/\p{L}/u.test(token)) return add(token.replace(/[۔،؟؛٪٫٬]/g, (mark) => marks[mark]).replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15)), Boolean(pieces.at(-1)?.[1]) && /^\s+$/.test(token) && isArabic(tokens[i + 1] ?? ""));
      if (/^[A-Za-zﷺ]/.test(token)) return add(token, false);
      // A single marked word inside an Urdu sentence is Urdu, not a quotation.
      const alone = !isArabic(tokens[i - 2] ?? "") && !isArabic(tokens[i + 2] ?? "");
      if (isArabic(token) && !(alone && Object.hasOwn(words, plainUrdu(token)))) return add(token, true);
      const plain = plainUrdu(token);
      if (!plain) return;
      const gap = tokens[i - 1] ?? "", next = tokens[i + 1] ?? "";
      const before = /^\s+$/.test(gap) ? word(i - 2) : "", after = /^\s+$/.test(next) ? word(i + 2) : "";
      const marked = /^ا(ِ|ُ)/.exec(token)?.[1];
      let roman = token.startsWith("مُرد") ? "murd" + readWord(plain, words).slice(4) : marked && /^ا[سن]$/.test(plain) ? (marked === "ِ" ? "i" : "u") + (plain[1] === "س" ? "s" : "n")
        : inContext(plain, before, after, i === 0 || /[۔.:؟?!"'“‘،]/.test(gap)) ?? readWord(plain, words);
      if (joins.test(token) && !/^[iu][sn]$/.test(roman) && /^\s+$/.test(next)) roman += "-e";
      add(roman, false);
    });
  }
  return pieces.map(([value, arabic]) => [arabic ? value : value.replace(/ +([.,?!;:])/g, "$1").replace(/(^\s*["'“‘(]*|[.?!]["'”’)]*\s+["'“‘(]*)([a-z])/g, (_, start, letter) => start + letter.toUpperCase()), arabic]);
}
export const toRoman = (text, words) => romanPieces(text, words).map(([value]) => value).join("");
