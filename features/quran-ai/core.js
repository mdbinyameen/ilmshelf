// Finds the Quran verse behind scanned, spoken or typed Arabic. Only packaged
// verses are ever returned; recognised text is never shown as Quran.
export const normalizeArabic = (value) => String(value ?? "").normalize("NFKC")
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/gu, "")
  .replace(/[أإآٱ]/gu, "ا").replace(/ى/gu, "ي")
  .replace(/[^\p{Script=Arabic}\s]/gu, " ").replace(/\s+/gu, " ").trim();

// Uthmani and everyday spelling differ mostly in alif, hamza and spacing.
const skeleton = (value) => normalizeArabic(value)
  .replace(/[اءؤئ\s\u06dd]/gu, "").replace(/ة/gu, "ه").replace(/ک/gu, "ك").replace(/ی/gu, "ي");

const basmala = skeleton("بسم الله الرحمن الرحيم");

const trigrams = (text) => {
  const grams = new Set();
  for (let i = 0; i + 3 <= text.length; i++) grams.add(text.slice(i, i + 3));
  return grams;
};

export function createMatcher(verses) {
  const postings = new Map(), exact = new Map(), keys = [], sizes = [];
  verses.forEach((verse, id) => {
    const key = skeleton(verse.arabic);
    keys.push(key);
    if (!key) return;
    exact.set(key, [...(exact.get(key) ?? []), id]);
    for (const gram of trigrams(key)) {
      if (!postings.has(gram)) postings.set(gram, []);
      postings.get(gram).push(id);
    }
  });
  // Letter groups that never occur in the Quran are recognition noise.
  const weight = (gram) => postings.has(gram) ? Math.log(1 + verses.length / postings.get(gram).length) : 1;
  keys.forEach((key, id) => {
    sizes[id] = 0;
    for (const gram of trigrams(key)) sizes[id] += weight(gram);
  });
  const result = (status, ids, heard = 1, covered = 1, letters = 0) => ({
    status,
    heard, // how much of the input the best verse explains, from 0 to 1
    covered, // how much of that verse was given
    letters, // how much text there was to go on
    verse: status === "matched" ? verses[ids[0]] : null,
    candidates: ids.map((id) => verses[id]),
  });

  const match = (text) => {
    let query = skeleton(text);
    // Reciters and pages often begin with Bismillah before the verse itself.
    if (query.startsWith(basmala) && query.length - basmala.length >= 3) query = query.slice(basmala.length);
    const same = exact.get(query);
    if (query && same) return result(same.length === 1 ? "matched" : "ambiguous", same.slice(0, 6));
    // Too little text to identify a verse safely.
    if (query.length < 6) return result("unknown", []);
    let total = 0;
    const shared = new Map();
    for (const gram of trigrams(query)) {
      const value = weight(gram);
      total += value;
      for (const id of postings.get(gram) ?? []) shared.set(id, (shared.get(id) ?? 0) + value);
    }
    const ranked = [...shared].map(([id, value]) => {
      const heard = value / total; // how much of the input this verse explains
      const covered = value / sizes[id]; // how much of the verse was given
      // A longer recitation or page can contain several complete verses.
      const score = Math.max(heard, keys[id].length >= 12 ? covered * 0.8 : 0);
      return { id, heard, covered, score, both: heard + covered };
    }).filter(({ score }) => score >= 0.4)
      .sort((a, b) => b.score - a.score || b.both - a.both).slice(0, 6);
    if (!ranked.length) return result("unknown", []);
    const [best, next] = ranked;
    // Choose for the reader only when one verse explains the input far better.
    const clear = best.heard >= 0.5 && (!next || best.heard - next.score >= 0.12);
    return result(clear ? "matched" : "ambiguous", (clear ? [best] : ranked).map(({ id }) => id), best.heard, best.covered, query.length);
  };
  /** How well some words fit one known verse, such as the next one in a recitation. */
  match.fit = (text, id) => {
    const query = skeleton(text), grams = trigrams(query);
    if (!keys[id] || !grams.size) return { heard: 0, covered: 0, letters: query.length };
    const own = trigrams(keys[id]);
    let total = 0, shared = 0;
    for (const gram of grams) {
      total += weight(gram);
      if (own.has(gram)) shared += weight(gram);
    }
    return { heard: shared / total, covered: shared / sizes[id], letters: query.length };
  };
  /** True when several verses begin with these words, as 3:2 and 2:255 do. */
  match.shared = (text) => {
    const query = skeleton(text);
    return keys.filter((key) => key.startsWith(query)).length > 1;
  };
  match.verses = verses;
  return match;
}

/**
 * Follows a recitation from unfinished speech results. Each call gets all the
 * words of the current phrase so far and returns the verse being recited, or null.
 */
export function createFollower(match) {
  const { verses } = match;
  let at = -1, seen = "", waiting = null;
  const strong = ({ heard, covered, letters }) => heard >= 0.7 && (covered >= 0.6 || letters >= 14);
  return (text, finished = false) => {
    const clean = normalizeArabic(text);
    if (!finished && clean === seen) return null; // the same words again prove nothing new
    seen = finished ? "" : clean;
    const words = clean.split(" ").filter(Boolean);
    const tail = (count) => words.slice(-count).join(" ");
    const sizes = (from) => [...new Set([2, 3, 4, 6, 9, 14, words.length])].filter((n) => n >= from && n <= words.length);
    // The next verse is expected, so a few words are enough, even when it is repeated elsewhere.
    if (at >= 0 && verses[at + 1]?.surah === verses[at].surah && sizes(2).some((n) => {
      const next = match.fit(tail(n), at + 1);
      return strong(next) && next.heard > match.fit(tail(n), at).heard + 0.15;
    })) {
      waiting = null;
      return verses[++at];
    }
    // A whole short verse, word for word, needs no second result.
    const whole = words.length >= 3 ? match(clean) : null;
    if (whole?.verse && whole.heard === 1 && whole.covered === 1 && !match.shared(clean)) {
      waiting = null;
      at = verses.indexOf(whole.verse);
      return whole.verse;
    }
    // Anywhere else in the Quran needs more words, and two results that agree.
    let found = null;
    for (const n of sizes(Math.min(4, words.length))) {
      const result = match(tail(n));
      if (result.verse && result.heard >= 0.7 && (result.covered >= 0.6 || result.letters >= 16)) { found = result.verse; break; }
    }
    if (!found || found === verses[at]) { waiting = null; return found; }
    if (!finished && waiting !== found) { waiting = found; return null; }
    waiting = null;
    at = verses.indexOf(found);
    return found;
  };
}

/**
 * Finds the verse in text read from a picture. Vowel marks are often read as
 * extra lines of noise, so each line is tried alone and joined to the next one.
 */
export function matchReading(match, text) {
  const lines = String(text ?? "").split("\n").map(normalizeArabic)
    .filter((line) => line.split(" ").filter((word) => word.length > 2).length >= 2);
  const tries = [text, lines.join(" "), ...lines, ...lines.slice(1).map((line, i) => lines[i] + " " + line)];
  const found = tries.map(match);
  // Noise can look like a few letters of a verse, so a picture needs stronger evidence than typing:
  // enough text, or most of a short verse.
  const verses = [...new Set(found.filter(({ verse, heard, covered, letters }) =>
    verse && heard >= 0.66 && (letters >= 16 || covered >= 0.6)).map(({ verse }) => verse))];
  if (verses.length === 1) return found.find(({ verse }) => verse === verses[0]);
  // Two different verses can share a picture. Let the reader choose.
  if (verses.length) return { status: "ambiguous", verse: null, candidates: verses.slice(0, 6) };
  // Random letters fit some verse a little, so even a suggestion needs half of the text to fit.
  // Repeated verses that were read exactly have no letter count.
  const close = found.filter(({ candidates, heard, covered, letters }) =>
    candidates.length && (!letters || (heard >= 0.5 && (letters >= 10 || covered >= 0.6)))).sort((a, b) => b.heard - a.heard)[0];
  return close ? { ...close, status: "ambiguous", verse: null } : { ...found[0], status: "unknown", verse: null, candidates: [] };
}
