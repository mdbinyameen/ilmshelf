import { fold } from "./text-normalization.js";
import { expandRomanUrdu } from "./hybrid-ranking.js";
import { findTopic, topics } from "./topic-guide.js";
import { findKnowledge, wantsFact } from "./knowledge.js";
import { romanToUrdu } from "./roman-query.js";

const synonyms = [
  "pray praying prayed prays prayer prayers salah salat salaah namaz الصلاة صلاة نماز",
  "charity zakat zakah alms sadaqah الزكاة زكاة زکوٰۃ صدقہ",
  "fasting fast fasts fasted sawm الصيام صيام روزہ",
  "ramadan ramazan رمضان",
  "ablution wudu wudoo الوضوء وضوء وضو",
  "tayammum dust earth تیمم",
  "pilgrimage hajj حج الحج",
  "marriage marry married marries nikah wed الزواج زواج نکاح",
  "divorce divorced divorces talaq طلاق الطلاق",
  "interest usury riba الربا سود",
  "patience patient patiently sabr steadfast صبر الصبر",
  "travel traveling travels travellers travelers travelling traveler traveller journey سفر السفر",
  "shorten short shortened shortening qasr قصر",
  "combine combining combined joined join جمع",
  "sick illness ill sickness disease مرض مریض بیمار",
  "miss missed missing qada qadha قضا",
  "forget forgetting forgetful forgetfully forgot forgets forgotten بھول",
  "water پانی ماء",
  "break breaks breaking invalidates invalidate nullifies nullify",
  "eat eats eating ate food کھانا طعام",
  "drink drinks drinking drank پینا",
  "alcohol wine liquor khamr intoxicant intoxicants intoxicated شراب خمر",
  "gambling gamble maysir جوا ميسر",
  "pork swine pig flesh خنزیر خنزير",
  "wife wives spouse spouses بیوی زوجة",
  "husband husbands شوہر زوج",
  "child children kids offspring اولاد بچے",
  "inheritance inherit inherits heirs estate میراث وراثت",
  "debt debts debtor loan loans قرض",
  "money wealth property مال",
  "gold سونا ذهب",
  "business trade trading commerce تجارت",
  "backbiting backbite gossip slander غیبت غيبة",
  "forgive forgives forgiveness forgiven forgiving pardon مغفرت معافی",
  "repent repents repentance repented tawbah tawba توبہ توبة",
  "dua duas supplication supplications supplicate invocation invocations دعا دعاء",
  "mosque masjid mosques مسجد",
  "friday jumuah jummah jumma jumah juma jumua جمعہ الجمعة",
  "women woman female عورت خواتین نساء",
  "menstruation menses menstrual menstruating periods حیض",
  "parents parent والدین والدين الوالدين",
  "mother mothers ماں ام",
  "father fathers باپ اب",
  "knowledge learn learning علم العلم",
  "neighbour neighbours neighbor neighbors پڑوسی جار",
  "orphan orphans یتیم يتيم",
  "poor needy poverty غریب مسکین فقير",
  "anger angry غصہ غضب",
  "lie lies lying liar falsehood جھوٹ كذب",
  "truth truthful truthfulness honest honesty سچ صدق",
  "death die dies dying dead موت",
  "paradise jannah heaven garden gardens جنت جنة",
  "hell hellfire fire جہنم نار جهنم",
  "judgement judgment resurrection قیامت قيامة",
  "intention intentions niyyah نیت نية",
  "pillars pillar principles based ارکان",
  "jesus isa عیسی عيسى",
  "moses musa موسی موسى",
  "abraham ibrahim ابراہیم ابراهيم",
  "noah nuh نوح",
  "joseph yusuf یوسف يوسف",
  "adam آدم ادم",
  "solomon sulaiman sulayman سلیمان سليمان",
  "david dawud dawood داود",
  "jonah yunus یونس يونس",
  "job ayyub ayub ایوب ايوب",
  "lot lut لوط",
  "jacob yaqub یعقوب يعقوب",
  "isaac ishaq اسحاق",
  "ishmael ismail اسماعیل اسماعيل",
  "aaron harun ہارون",
  "zechariah zakariyya zakariya زکریا",
  "pharaoh firaun فرعون",
  "satan iblis shaytan devil شیطان ابلیس",
  "kaaba kabah kaba house کعبہ الكعبة",
  "promise promises covenant covenants pledge pledges عہد وعدہ",
  "fight fighting jihad strive battle جہاد قتال",
  "whale fish مچھلی",
  "waste wasteful wasting extravagant extravagance squander اسراف",
  "angel angels فرشتہ فرشتے ملائكة",
  "messenger messengers prophet prophets رسول نبی",
  "mary maryam مریم مريم",
  "hijab veil veils headcovers khimar modesty حجاب پردہ",
  "greet greeting greetings salam salaam سلام",
  "kill kills killing murder قتل",
  "steal steals theft thief چوری سرقة",
  "adultery fornication zina زنا",
  "sin sins گناہ ذنب",
  "smile smiling cheerful مسکرانا",
  "clean cleanliness purity purification طہارت طهارة پاکی",
  "brother brothers brotherhood بھائی",
  "hope despair despairing امید",
  "grateful gratitude thankful thanks شکر",
  "trust reliance rely tawakkul توکل",
].map((line) => line.split(" ").map(fold));

const ignored = new Set(
  "a an the of on in as or for by to can is am are do does did i me my we you and with that it be this during from when if have has how about what which where why while should there at must please tell explain regarding islam islamic muslim muslims fatwas fatwa issue issues ruling rulings allowed allowable permissible permitted forbidden haram halal would could may need want know says say said give given according evidence sources hadith ayah tafseer tafsir quran answer question correct way any all someone person one who whom his her he she they their our your been being was were will then after before into get got also make made much many perform performs happen happens receive treat being someone mean meaning others story کیوں کب کہاں کتنے کتنی کتنا ہوتا ہوتی کرنا کرنے کریں چاہیے طریقہ جائز حرام حلال لماذا متى كيف اين till until time times kab tak ka ki ke ko hai hain ho hota hoti hote kaise kya kyun kyu parh parhna parhein padh padhna sakte sakta sakti karna karte karein mein main se par aur agar ta te waqt best good important importance virtue virtues reward rewards سب کیسے پڑھیں کیا ہے ہیں میں کے کو کی کا پر سے اور اگر تو مجھے بارے لئے لیے کون حکم هل ما في من على عن حكم هو هي کا کی کے کو سے میں پر ہے ہیں ہو ہوتا ہوتی ہوتے ہونا کیا کیسے کب کون کس کتنا کتنی کتنے کیوں اور نے یہ وہ جو تو بھی ہی نہیں کرنا کرنے کرنی کرے کریں کر کرتے سکتا سکتی سکتے جاتا جاتی جاتے جا چاہیے چاہئے لیے لئے والا والے والی دینا لینا اسلام"
    .split(" ")
    .map(fold),
);

// Words that fit any subject say little about which one is asked.
const general = new Set("right rights rule rules ruling importance important virtue virtues reward benefits meaning huqooq حقوق حق حکم احکام فضیلت اہمیت ثواب طریقہ مطلب".split(" ").map(fold));

export const tokens = (text) => fold(text).match(/[a-z0-9\u0621-\u06ff]+/g) || [];

/** "Isa" written next to a prayer word is the night prayer, unless a title shows it is the Prophet Isa. */
export const clarify = (query) => query
  .replace(/(?<!\b(?:prophet|nabi|hazrat|hazrath|jesus|sayyiduna|paighambar)\s+)\b(?:isa|esa|ishaa|esha)(?='?\s+(?:ki\s+)?(?:salah|salat|salaah|namaz|prayers?|time)\b)/gi, "isha")
  // Marks inside a word and a stray space would split these into parts that mean nothing.
  .replace(/\b(rak|jumu)[’'‘`ʿ]+(?=a)/gi, "$1")
  .replace(/\b(?:rka|rak|raka) ?t(s?)\b/gi, "rakat$1")
  .replace(/\b((?:pray|prayed|praying|miss|missed|offer|offered|delay|delayed)\s+(?:my\s+|the\s+)?)(?:isa|esa)\b/gi, "$1isha");

/** Word forms of a plain English word. The index stores exact words. */
function forms(word) {
  if (!/^[a-z]{3,}$/.test(word)) return [word];
  const stem = word.replace(/(?:ies|ying|ied)$/, "y").replace(/(?:ing|ed|es|s)$/, "");
  if (stem.length < 3) return [word];
  const single = stem.replace(/([b-df-hj-np-tv-z])\1$/, "$1");
  return [...new Set([word, stem, single, single + "s", stem + "e", stem + "s", stem + "es", stem + "ed", stem + "ing", stem + "ings"])];
}

export function parse(query) {
  const cleaned = query.replace(/[’']s\b/g, "").replace(/\b(?:pay|paying|paid)\s+(?=zak(?:at|ah)\b)/gi, "");
  const every = [...new Set([...tokens(cleaned), ...tokens(expandRomanUrdu(cleaned))])];
  const kept = every.filter((word) => !ignored.has(word));
  const groups = [];
  for (const word of (kept.length ? kept : every).slice(0, 12)) {
    const known = synonyms.find((list) => list.includes(word));
    if (known && groups.some((group) => group.known === known)) continue;
    groups.push({ word, known, words: new Set(known || forms(word)) });
  }
  return groups;
}

const bucketOf = (word) => "i" + [...word].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 128, 0);
const vocabulary = [...new Set([...synonyms.flat(), ...topics.flatMap((topic) => topic.match.flat().map(fold))])].filter((word) => /^[a-z]{4,}$/.test(word));

/** 1 when two neighbouring letters are swapped, 2 for one letter wrong, missing or extra, otherwise 0. */
function slip(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return 0;
  let i = 0;
  while (a[i] === b[i]) i++;
  if (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)) return 1;
  return a.slice(i + (a.length >= b.length)) === b.slice(i + (b.length >= a.length)) ? 2 : 0;
}

/** Puts Roman Urdu in Urdu letters, and repairs a word that the library never uses, when one known word is a single slip away. */
export async function repair(query, read) {
  const uses = async (word) => {
    const entries = await read(bucketOf(fold(word)));
    return Object.hasOwn(entries, fold(word)) ? entries[fold(word)].length : 0;
  };
  const urdu = await romanToUrdu(query, uses).catch(() => "");
  if (urdu) return urdu;
  let fixed = query;
  for (const word of new Set(query.toLowerCase().match(/[a-z]{4,}/g) || [])) {
    if (ignored.has(word) || vocabulary.includes(word) || expandRomanUrdu(word) !== word) continue;
    let used = false;
    for (const form of [word, word.replace(/(?:ing|ed|es|s)$/, "")]) used ||= Object.hasOwn(await read(bucketOf(form)), form);
    if (used) continue;
    const near = vocabulary.map((known) => [slip(word, known), known]).filter(([kind, known]) => (kind === 1 || kind && word.length > 4) && known[0] === word[0] && !word.startsWith(known));
    const best = near.filter(([kind]) => kind === Math.min(...near.map(([k]) => k))).map(([, known]) => known);
    // Several candidates are fine only when they are forms of the same word.
    const same = best.length > 1 && (synonyms.some((list) => best.every((known) => list.includes(known))) || best.every((known) => known.startsWith(best[0].slice(0, -1))));
    if (best.length === 1 || same) fixed = fixed.replace(new RegExp(`\\b${word}\\b`, "gi"), best[0]);
  }
  return fixed;
}

export function languageOf(text) {
  if (!/[\u0600-\u06ff]/.test(text)) return "en";
  return /[ٹڈڑںےہگچپ]/.test(text) ? "ur" : "ar";
}

// In this data the gradings under these names repeat those of al-Albani in 95 to 97 of 100 hadith, so they are not a second opinion.
const copies = new Set(["Muhammad Muhyi Al-Din Abdul Hamid", "Abu Ghuddah", "Muhammad Fouad Abd al-Baqi", "Ahmad Muhammad Shakir"]);

/** What each scholar graded the narration, by name, and how much it counts. */
export function authority(source, info = "") {
  if (/^Sahih (?:al-Bukhari|Muslim)/.test(source)) return { grade: "Sahih", weight: 1 };
  const graders = info.split(" · ").map((line) => line.split(" — ")).filter(([name, grade]) => grade && grade !== "-" && !copies.has(name));
  if (!graders.length) return { grade: "", weight: 0.35 };
  const grades = graders.map(([, grade]) => grade);
  const named = graders.map(([name, grade]) => name + ": " + grade.replace(/\bM(?:u|au)quf\b/, "Mawquf (a companion’s words)").replace(/\bMaqtu\b/, "Maqtu (a later Muslim’s words)")).join(" · ");
  const weak = grades.filter((g) => /da.?if|weak|munkar|mawdu|maudu|fabricat|shadh|ضعيف|موضوع|منكر|باطل|واه/i.test(g)).length;
  const sahih = grades.filter((g) => /sahih|صحيح|متفق/i.test(g)).length;
  if (weak * 2 >= grades.length) return { grade: "Graded weak · " + named, weight: -0.8, weak };
  if (sahih * 2 >= grades.length) return { grade: named, weight: weak ? 0.6 : 0.85, weak };
  return { grade: named, weight: weak ? 0.4 : 0.65, weak };
}

/** Mishkat prints its editor's grade before each hadith, and one passage holds several hadith. */
export function mishkatGrade(source, body, quote) {
  if (!source.startsWith("Mishkat")) return "";
  const before = body.slice(0, Math.max(0, body.indexOf(quote.slice(0, 40))));
  const label = [...before.matchAll(/\[\d+\]\s*\(([^)]{2,40})\)/g)].at(-1)?.[1].replace(/\s+/g, " ");
  return label ? "Mishkat edition — " + label : "";
}

/** The sentence of a checked reference that states the topic. */
function keyQuote(body, phrases, language) {
  if (!phrases?.length) return null;
  const options = sentences(body, language);
  const at = options.findIndex((text) => phrases.some((phrase) => text.toLowerCase().includes(phrase)));
  return at < 0 ? null : trim(options[at]);
}

const NARRATOR = /^(?:narrated|it (?:was|is|has been) (?:narrated|reported)|it was related)[^:]{0,90}:\s*/i;

/** Whole sentences only, so a quotation is never cut in the middle. */
export function sentences(body, language) {
  const paragraphs = body.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const matching = paragraphs.filter((x) => languageOf(x) === language);
  const out = [];
  for (const text of matching.length ? matching : paragraphs) {
    const parts = text.replace(/([.!?۔؟]["”’)]*)\s+(?=\S)/gu, "$1\n").split("\n");
    for (let i = 0; i < parts.length; i++) {
      let quote = parts[i];
      // A very short sentence needs its neighbour to make sense.
      while (quote.length < 70 && i + 1 < parts.length) quote += " " + parts[++i];
      out.push(quote.trim());
    }
  }
  return out;
}

function trim(quote) {
  if (quote.length <= 420) return quote;
  const cut = quote.slice(0, 420);
  const stop = Math.max(cut.lastIndexOf(", "), cut.lastIndexOf("; "), cut.lastIndexOf("، "));
  return (stop > 200 ? cut.slice(0, stop) : cut.replace(/\s+\S*$/, "")) + " …";
}

const coverage = (text, groups) => {
  const found = new Set(tokens(text));
  let hit = 0, all = 0;
  for (const group of groups) {
    const weight = group.weight || 1;
    all += weight;
    if ([...group.words].some((word) => found.has(word))) hit += weight;
  }
  return all ? hit / all : 0;
};

export function bestQuote(body, groups, language, similarity) {
  let best = { text: "", score: -1, covered: 0 };
  const options = sentences(body, language);
  for (const [i, text] of options.entries()) {
    if (i > 60) break;
    const covered = coverage(text, groups);
    const score = 1.1 * covered + (similarity ? 1.3 * similarity(text) : 0)
      - (NARRATOR.test(text) && text.length < 110 ? 0.25 : 0) - (text.length > 600 ? 0.1 : 0);
    if (score > best.score) best = { text, score, covered };
  }
  return { ...best, text: trim(best.text) };
}

/** Finds passages in the packaged library. Without `meaning` it matches words only. */
export async function smartSearch({ query, read, meaning, offset = 0, size = 12, current = () => true }) {
  const asked = query;
  query = clarify(await repair(query, read));
  // The topics know many Roman Urdu words too.
  const both = query === asked ? query : asked + " " + query;
  const groups = parse(query);
  const language = languageOf(query);
  const bounds = await read("bounds");
  const kinds = ["Quran", "Hadith", "Tafsir"].filter((kind) => bounds[kind]);
  const scores = new Map();
  let totalWeight = 0;
  for (const group of groups) {
    const ids = new Map();
    for (const word of group.words) {
      const entries = await read(bucketOf(word));
      if (!current()) return null;
      if (!Object.hasOwn(entries, word)) continue;
      let id = 0;
      for (const step of entries[word]) {
        id += step;
        ids.set(id, Math.max(ids.get(id) || 0, word === group.word ? 1 : 0.8));
      }
    }
    group.weight = (Math.log(60000 / (1 + ids.size)) + 0.5) * (general.has(group.word) ? 0.3 : 1);
    // A word the library never uses means the question is probably not covered.
    totalWeight += group.weight;
    for (const [id, value] of ids) scores.set(id, (scores.get(id) || 0) + value * group.weight);
  }
  const semantic = new Map();
  if (meaning) {
    const [quranStart] = bounds.Quran;
    for (const place of meaning.nearest.Quran || [])
      semantic.set(quranStart + verseStart(place.at) + place.ayah - 1, place.score);
    const tables = {};
    for (const place of meaning.nearest.Hadith || []) {
      const table = (tables[place.book] ??= new Map((meaning.refs[place.book] || []).map(([id, n]) => ["Hadith " + n, id])));
      const id = table.get(place.label);
      if (id !== undefined) semantic.set(id, place.score);
    }
  }
  const known = findKnowledge(asked === query || languageOf(query) === languageOf(asked) ? query : both);
  const guide = findTopic(groups, both);
  const topic = !guide?.fact && known.entry ? factTopic(known.entry) : guide;
  // A topic that covers only part of the question is a hint, not the answer.
  const inTopic = topic ? groups.filter((g) => topic.match.some((words) => words.some((w) => g.words.has(w) || g.word === w))) : [];
  const matched = inTopic.length;
  // "Prayer for rain" is not answered by what is said about prayer. The rarer a word, the more it matters.
  const sure = Boolean(topic?.fact) || matched > 0 && inTopic.reduce((sum, g) => sum + g.weight, 0) >= (topic.match.length > 1 ? 0.5 : 0.7) * totalWeight;
  const key = new Map();
  const phrases = new Map();
  for (const [i, ref] of (topic?.quran || []).entries()) {
    const [surah, ayah] = ref.split(":").map(Number);
    key.set(bounds.Quran[0] + verseStart(surah) + ayah - 1, i);
  }
  for (const [i, ref] of (topic?.hadith || []).entries()) {
    const [book, number] = ref.split(":");
    const id = meaning?.refs[book]?.find((entry) => entry[1] === number)?.[0];
    if (id === undefined) continue;
    key.set(id, i);
    if (topic.words[ref]) phrases.set(id, [topic.words[ref]]);
  }
  const headings = new Map(await read("headings"));
  const results = [];
  const cited = new Map();
  for (const kind of [...kinds].sort((a, b) => (b === "Tafsir") - (a === "Tafsir"))) {
    const [start, end] = bounds[kind];
    const pool = new Map();
    for (const [id, score] of scores) {
      if (id < start || id > end) continue;
      let value = score / totalWeight;
      const heading = headings.get(id);
      if (heading) {
        const found = new Set(tokens(heading));
        value += 0.25 * groups.filter((g) => [...g.words].some((w) => found.has(w))).length / groups.length;
      }
      pool.set(id, value);
    }
    const strong = [...pool.values()].filter((value) => value >= 0.5).length;
    const near = [...semantic].filter(([id]) => id >= start && id <= end);
    for (const [id, score] of near) pool.set(id, (pool.get(id) || 0) + Math.max(0, score - 0.25) * 1.1);
    for (const id of key.keys()) if (id >= start && id <= end) pool.set(id, sure ? 3 : (pool.get(id) || 0) + 0.5);
    const shortlist = [...pool].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, offset + 90);
    const ranked = [];
    for (const [id, first] of shortlist) {
      const row = (await read(Math.floor(id / 64)))[id % 64];
      if (!current()) return null;
      if (row[0] !== kind) throw Error("Index mismatch");
      const [, source, title, body, info, url] = row;
      let quote = bestQuote(body, groups, language, meaning?.similarity);
      if (kind === "Quran") {
        const verse = body.split("\n\n").find((text) => languageOf(text) === language) || body.split("\n\n")[0];
        const covered = coverage(verse, groups);
        const near = meaning ? 0.9 * meaning.similarity(verse) : 0;
        quote = { covered, score: Math.max(quote.score, 1.1 * covered + near), text: verse.length <= 420 ? verse : quote.text };
      }
      if (key.has(id)) {
        const whole = body.split("\n\n").includes(quote.text);
        const exact = whole ? null : keyQuote(body, kind === "Quran" ? topic.phrases : phrases.get(id), language);
        if (exact) quote = { ...quote, text: exact };
      }
      const trusted = kind === "Hadith" ? authority(source, mishkatGrade(source, body, quote.text) || info) : { grade: "", weight: 0.5 };
      const readable = languageOf(quote.text) === language ? 0.25 : -0.35;
      ranked.push({
        id, source, title, body, info, url, preview: quote.text, grade: trusted.grade,
        coverage: quote.covered,
        key: sure && key.has(id),
        rank: (key.has(id) ? (sure ? 4 : 0.7) - key.get(id) * 0.1 : 0) + (cited.get(id) || 0) + 0.55 * first + quote.score + 0.22 * trusted.weight + readable,
      });
    }
    ranked.sort((a, b) => b.rank - a.rank);
    if (kind === "Tafsir") citeVerses(ranked, cited, bounds.Quran[0]);
    const rows = ranked.slice(offset, offset + size);
    if (rows.length) results.push({ key: kind, total: Math.max(strong, Math.min(ranked.length, offset + rows.length)), rows });
  }
  results.sort((a, b) => kinds.indexOf(a.key) - kinds.indexOf(b.key));
  return { results, searched: query === clarify(asked) ? "" : query, topic: topic?.title, answer: offset ? null : { ...compose(results, groups, sure && (topic.fact || !wantsFact(query) || matched === groups.length) ? topic : null, language, wantsFact(query), asksRuling(query)), events: known.events }, terms: groups.map((g) => g.word) };
}

const factTopic = ({ title, text, refs }) => ({
  title, fact: text, match: [], alone: true,
  quran: refs.filter(({ place }) => /^\d/.test(place)).map(({ place }) => place),
  hadith: refs.filter(({ place }) => !/^\d/.test(place)).map(({ place }) => place),
  phrases: refs.filter(({ place }) => /^\d/.test(place)).flatMap(({ hints }) => hints),
  words: Object.fromEntries(refs.filter(({ place, hints }) => !/^\d/.test(place) && hints.length).map(({ place, hints }) => [place, hints[0]])),
});

const COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const verseStart = (surah) => COUNTS.slice(0, surah - 1).reduce((sum, n) => sum + n, 0);

/** Commentary that matches the whole question points at the verse it explains. */
function citeVerses(ranked, cited, quranStart) {
  const add = (surah, ayah, boost) => {
    if (surah < 1 || surah > 114 || ayah < 1 || ayah > COUNTS[surah - 1]) return;
    const id = quranStart + verseStart(surah) + ayah - 1;
    cited.set(id, Math.min(1, Math.max(cited.get(id) || 0, boost)));
  };
  for (const row of ranked.slice(0, 8)) {
    if (row.coverage < 0.9) continue;
    for (const [, surah, ayah] of row.preview.matchAll(/\b(\d{1,3}):(\d{1,3})\b/g)) add(+surah, +ayah, 0.9);
    const range = row.source.match(/(\d+):(\d+)[–-](\d+)/);
    if (!range) continue;
    const [surah, first, last] = range.slice(1).map(Number);
    for (let ayah = first; ayah <= last; ayah++) add(surah, ayah, Math.max(0.15, 0.7 / Math.sqrt(last - first + 1)));
  }
}

const explains = (source, refs) => {
  const range = source.match(/(\d+):(\d+)(?:[–-](\d+))?/);
  return Boolean(range) && refs.some((ref) => {
    const [surah, ayah] = ref.split(":").map(Number);
    return surah === +range[1] && ayah >= +range[2] && ayah <= +(range[3] || range[2]);
  });
};

const asksRuling = (query) => /\b(?:halal|halala|haram|haraam|allowed|permissible|permitted|forbidden|prohibited|jaiz|makruh|sin)\b|حلال|حرام|جائز|يجوز/i.test(query);
const givesRuling = /forb[ia]d|prohibit|unlawful|lawful|permi(?:t|ss)|allow|curse|\bsins?\b|sinful|disliked|حرام|حلال|حرم|جائز|لعن|لعنت|منع|گناہ/i;

/** The answer quotes the library or states a listed fact. It never writes a ruling of its own. */
function compose(results, groups, topic, language, factOnly, ruling) {
  // A passage that only shares a word does not say who, when, where or how many.
  if (factOnly && !topic) return { fact: "", points: [], confident: false };
  const pick = (kind, most) => {
    let rows = results.find((group) => group.key === kind)?.rows || [];
    const top = rows[0]?.rank ?? 0;
    if (topic?.fact) rows = rows.filter((row) => row.key);
    // A topic with checked references is answered by those alone.
    else if (topic && kind !== "Tafsir" && topic.quran.length + topic.hadith.length) rows = rows.filter((row) => row.key);
    // Checked references answer alone. Otherwise a quotation must contain the question's own words.
    else rows = rows.filter((row) => row.coverage >= (groups.length < 2 ? 1 : 0.85));
    // Sharing a word with a passage does not say whether something is allowed.
    if (ruling) rows = rows.filter((row) => row.key || givesRuling.test(row.preview));
    // Headings, fragments and other languages do not answer anything on their own.
    if (kind !== "Quran") rows = rows.filter((row) => row.key || languageOf(row.preview) === language && row.preview.length >= 60 && /^[\p{L}"“'‘]/u.test(row.preview) && /[.!?۔؟…]["”’')]*$/u.test(row.preview));
    if (topic && kind === "Tafsir") rows = rows.filter((row) => explains(row.source, topic.quran));
    const seen = [];
    return rows.filter((row) => {
      if (/weak/.test(row.grade) || (!row.key && row.rank < top - (topic ? 9 : 0.3)) || row.rank < 0.95) return false;
      const words = new Set(tokens(row.preview));
      // The same narration appears in several collections.
      if (seen.some((other) => [...words].filter((w) => other.has(w)).length > 0.6 * words.size)) return false;
      seen.push(words);
      return seen.length <= most;
    }).map(({ id, source, grade, preview, coverage, key }) => ({ kind, id, source, grade, quote: preview, coverage, key }));
  };
  const points = [...pick("Quran", 3), ...pick("Hadith", 3), ...pick("Tafsir", 1)];
  const covered = Math.max(0, ...points.map((point) => point.coverage));
  return { fact: topic?.fact || "", points, confident: Boolean(topic?.fact) || points.some((point) => point.key) || points.length > 0 && (groups.length < 2 ? covered === 1 : covered >= 0.85) };
}
