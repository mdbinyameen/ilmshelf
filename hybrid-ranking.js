import { fold } from "./text-normalization.js";

const romanAliases = new Map([
  ["namaz", "prayer"], ["salah", "prayer"], ["salat", "prayer"],
  ["roza", "fasting"], ["rozah", "fasting"], ["ramzan", "ramadan"],
  ["ramazan", "ramadan"], ["wuzu", "ablution"], ["wudhu", "ablution"],
  ["zakat", "charity"], ["khairat", "charity"], ["hajj", "pilgrimage"],
  ["nikah", "marriage"], ["talaq", "divorce"], ["sood", "interest"],
  ["sabr", "patience"], ["dua", "supplication"], ["duain", "supplications"],
  ["masjid", "mosque"], ["jumma", "friday"], ["juma", "friday"],
  ["ilm", "knowledge"], ["walidain", "parents"], ["maa", "mother"],
  ["baap", "father"], ["aurat", "woman"], ["mard", "men"],
]);
export function expandRomanUrdu(query) {
  return query.replace(/[A-Za-z]+/g, (word) => romanAliases.get(word.toLowerCase()) || word);
}

const encoder = new TextEncoder();

export function searchTokens(query) {
  query = expandRomanUrdu(query);
  return [...new Set(fold(query).match(/[\p{L}\p{N}]+/gu) ?? [])].slice(0, 24);
}

export function termBucket(token, shards) {
  let bucket = 0;
  for (const byte of encoder.encode(token))
    bucket = (bucket * 31 + byte) % shards;
  return bucket;
}

export function exactReference(query) {
  const normalized = fold(expandRomanUrdu(query));
  const verse = normalized.match(
    /^(?:quran\s+|قران\s+|قرآن\s+)?(\d{1,3}):(\d{1,3})$/,
  );
  if (verse)
    return { book: "quran", at: Number(verse[1]), ayah: Number(verse[2]) };
  const hadith = normalized.match(/^(?:hadith|حدیث)\s+(\d{1,6}[a-z]?)$/);
  return hadith ? { label: "Hadith " + hadith[1] } : null;
}

export function bm25(tf, df, length, count, average) {
  const idf = Math.log1p((count - df + 0.5) / (df + 0.5));
  return (idf * tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (length / average)));
}

export function fuseRanks(keyword, semantic) {
  const scores = new Map();
  for (const [list, weight] of [
    [keyword, 1.2],
    [semantic, 1],
  ]) {
    for (const [i, entry] of list.entries()) {
      scores.set(entry.id, (scores.get(entry.id) || 0) + weight / (32 + i));
    }
  }
  return [...scores].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
