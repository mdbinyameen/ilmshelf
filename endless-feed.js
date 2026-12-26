import { dayNumber, groups } from "./content.js";
import { entries } from "./knowledge.js";
import { prophets } from "./prophets.js";
import { closeQuote } from "./duas.js";
import { moodPicks } from "./heart.js";
import { AYAH_NEEDS_CONTEXT } from "./quran-study.js";

// Books of Sahih al-Bukhari on faith, illness, manners, supplication and softening the heart.
const HADITH = [[8, 58], [5640, 5677], [5971, 6226], [6304, 6411], [6412, 6593]];
// These need the context of the full chapter, so they are not shown on their own.
const NEEDS_CONTEXT = /kill|slave|fight|jew|christian|hell|fire|sex|menses|intercourse|wine|pagan|infidel|curse|punish|adulter|fornic|sword|blood|captive|hypocrit|believer!|disbeliev|apost|stone|whip|poison|urine|divorc|naked|spit/i;

/** Short authentic narrations, with the exact packaged wording. */
export function hadithCards(book) {
  return HADITH.flatMap(([first, last]) => {
    const cards = [];
    for (let number = first; number <= last; number++) {
      const text = book[number]?.trim();
      if (!text || text.length < 70 || text.length > 420 || NEEDS_CONTEXT.test(text)) continue;
      cards.push({
        id: "hadith-" + number, type: 1, exact: true, text: closeQuote(text),
        source: "Sahih al-Bukhari " + number, place: ["bukhari", String(number)], url: "https://sunnah.com/bukhari:" + number,
      });
    }
    return cards;
  });
}

const quranRef = (refs) => refs.find(({ place }) => /^\d/.test(place))?.place;
export const factCards = entries
  .filter((entry) => !/ was a prophet\b/.test(entry.text))
  .map(({ title, text, refs }, i) => {
    const ref = quranRef(refs);
    return { id: "know-" + i, type: 2, title, text, ref, source: ref ? "Related ayah: Quran " + ref : "IlmShelf summary", url: ref ? "https://quran.com/" + ref.replace(":", "/") : "" };
  });
export const storyCards = prophets.flatMap((prophet) => prophet.chapters.map((chapter, i) => ({
  id: "story-" + prophet.id + "-" + i, type: 2, story: true, title: chapter.title, person: prophet.name,
  text: chapter.text, ref: chapter.ref, source: "Quran " + chapter.ref, url: "https://quran.com/" + chapter.ref.replace(":", "/"),
})));

/** The same order all day, a new one tomorrow. */
function shuffled(list, seed) {
  const result = list.slice();
  let state = (seed * 2654435761) >>> 0 || 1;
  for (let i = result.length - 1; i > 0; i--) {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const order = ["ayah", "story", "hadith", "fact", "quiz", "ayah", "dua", "hadith", "hadithDua", "history"];
const typeOf = { ayah: 0, hadith: 1, story: 2, fact: 2, history: 3, quiz: 4, dua: 5, hadithDua: 5 };
let cache = {};

/** Endless cards after today's first readings. A kind repeats only after all of its cards were shown. */
export function endless(date, length, { verses = [], hadith = [], study, duas = [], hadithDuas = [] }, chosen = []) {
  const day = Math.abs(dayNumber(date));
  const key = [day, verses.length, hadith.length, Boolean(study), duas.length, hadithDuas.length].join();
  if (cache.key !== key) {
    const pools = {
      ayah: verses.filter(({ text }) => text.length >= 40 && text.length <= 280 && !AYAH_NEEDS_CONTEXT.test(text)),
      hadith: hadith.length ? hadith : groups[1],
      story: storyCards,
      fact: [...factCards, ...(study?.facts || groups[2])],
      history: groups[3],
      quiz: study?.quizzes || groups[4],
      dua: duas,
      hadithDua: hadithDuas,
    };
    if (!pools.ayah.length) pools.ayah = groups[0];
    cache = { key, pools: Object.fromEntries(Object.entries(pools).map(([kind, list], i) => [kind, shuffled(list, day + i * 7919)])) };
  }
  const kinds = order.filter((kind) => cache.pools[kind].length && (!chosen.length || chosen.includes(typeOf[kind])));
  if (!kinds.length) return [];
  const used = {};
  return Array.from({ length }, (_, i) => {
    const kind = kinds[i % kinds.length];
    const list = cache.pools[kind];
    const at = (used[kind] = (used[kind] ?? -1) + 1);
    const card = list[at % list.length];
    return { ...card, ...(kind === "history" && { fallback: true }), ...(at >= list.length && { review: true }) };
  });
}

const moodOrder = ["ayah", "story", "ayah", "dua", "ayah", "hadith"];
/** The cards chosen for a feeling, mixed, each shown once. Anything not loaded yet is left out. */
export function moodFeed(mood, { verses = [], hadith = [], duas = [], hadithDuas = [] }) {
  const byRef = (cards) => new Map(cards.map((card) => [card.source.split(/[ ·]+/).at(-1), card]));
  const byId = (cards, prefix) => new Map(cards.map((card) => [card.id.slice(prefix.length), card]));
  const found = {
    ayah: byRef([...verses, ...groups[0]]),
    hadith: byId(hadith, "hadith-"),
    dua: byId([...duas, ...hadithDuas], "dua-"),
    story: byId(storyCards, "story-"),
  };
  const queues = Object.fromEntries(Object.entries(moodPicks[mood]).map(([kind, picks]) =>
    [kind, picks.split(" ").map((pick) => found[kind].get(pick)).filter(Boolean)]));
  const cards = [];
  while (Object.values(queues).some((queue) => queue.length))
    for (const kind of moodOrder) if (queues[kind].length) cards.push(queues[kind].shift());
  return cards;
}
