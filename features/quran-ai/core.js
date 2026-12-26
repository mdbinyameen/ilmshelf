// Finds the Quran verse behind scanned, spoken or typed Arabic. Only packaged
// verses are ever returned; recognised text is never shown as Quran.
export const normalizeArabic = (value) => String(value ?? "").normalize("NFKC")
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u08f0-\u08f2]/gu, "")
  .replace(/[أإآٱ]/gu, "ا").replace(/ى/gu, "ي")
  .replace(/[^\p{Script=Arabic}\s]/gu, " ").replace(/\s+/gu, " ").trim();

// Uthmani and everyday spelling differ mostly in alif, hamza and spacing.
export const skeleton = (value) => normalizeArabic(value)
  .replace(/[اءؤئ\s\u06dd]/gu, "").replace(/ة/gu, "ه").replace(/ک/gu, "ك").replace(/ی/gu, "ي");

// Letters that speech services often mix up. Used only for what is heard, never for what is read.
const alike = { ص: "س", ث: "س", ط: "ت", ظ: "ز", ذ: "ز", ض: "د", ق: "ك", ح: "ه", غ: "خ" };
export const bySound = (value) => skeleton(value).replace(/[صثطظذضقحغ]/gu, (letter) => alike[letter]);

const trigrams = (text) => {
  const grams = new Set();
  for (let i = 0; i + 3 <= text.length; i++) grams.add(text.slice(i, i + 3));
  return grams;
};

/** With `sound`, letters that are heard alike count as the same. */
export function createMatcher(verses, sound = false) {
  const skeletonOf = sound ? bySound : skeleton, basmala = skeletonOf("بسم الله الرحمن الرحيم");
  const postings = new Map(), exact = new Map(), keys = [], sizes = [];
  verses.forEach((verse, id) => {
    const key = skeletonOf(verse.arabic);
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
    let query = skeletonOf(text);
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
    const query = skeletonOf(text), grams = trigrams(query);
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
    const query = skeletonOf(text);
    return keys.filter((key) => key.startsWith(query)).length > 1;
  };
  match.verses = verses;
  return match;
}

/**
 * Follows a recitation. Each call gets the words of the phrase so far, or several guesses at them, best first,
 * and returns the verse being recited or null. `sound` forgives letters heard alike in the next verse only.
 */
export function createFollower(match, sound = match) {
  const { verses } = match;
  let at = -1, seen = "", waiting = null;
  const expected = ({ heard, covered, letters }) => heard >= 0.6 && (covered >= 0.5 || letters >= 12);
  // A verse just after the next one, when some were recited while the translation played.
  const further = (words, id) => {
    const { heard, covered, letters } = match.fit(words, id);
    return heard >= 0.7 && letters >= 8 && (covered >= 0.6 || letters >= 16) && heard > match.fit(words, at).heard + 0.25
      && heard > match.fit(words, at + 1).heard + 0.25;
  };
  const follow = (text, finished = false) => {
    const guesses = [...new Set([].concat(text).map(normalizeArabic))].filter(Boolean);
    const all = guesses.join("|");
    if (!finished && all === seen) return null; // the same words again prove nothing new
    seen = finished ? "" : all;
    // The last few words of each guess, shortest first.
    const tails = (from) => guesses.flatMap((guess, i) => {
      const words = guess.split(" "), least = Math.min(from, words.length);
      return [...new Set([2, 3, 4, 6, 9, 14, words.length])].filter((n) => n >= least && n <= words.length)
        .map((n) => ({ n, i, words: words.slice(-n).join(" ") }));
    }).sort((a, b) => a.n - b.n);
    // The next verse is expected, so a few words are enough, even when it is repeated elsewhere.
    if (at >= 0 && verses[at + 1]?.surah === verses[at].surah && tails(2).some(({ n, words }) => {
      if (n < 2) return false;
      return [match, sound].some((matcher) => {
        const next = matcher.fit(words, at + 1);
        return expected(next) && next.heard > matcher.fit(words, at).heard + 0.15;
      });
    })) {
      waiting = null;
      return verses[++at];
    }
    // The best guess alone decides here. An ayah can hold the words of the one before it, so the closest fit wins.
    const [ahead, ...others] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((step) => at >= 0 && verses[at + step]?.surah === verses[at].surah)
      .flatMap((step) => tails(3).filter(({ i, n, words }) => i === 0 && n >= 2 && further(words, at + step)).map(({ words }) => {
        const { heard, covered } = match.fit(words, at + step);
        return { step, fit: heard * covered };
      })).sort((a, b) => b.fit - a.fit);
    // Far ahead, no other ayah may fit nearly as well.
    if (ahead && (ahead.step <= 3 || others.every(({ step, fit }) => step === ahead.step || fit < ahead.fit - 0.15))) {
      waiting = null;
      return verses[at += ahead.step];
    }
    // A whole short verse, word for word, needs no second result.
    for (const guess of guesses) {
      const whole = guess.split(" ").length >= 3 ? match(guess) : null;
      if (whole?.verse && whole.heard === 1 && whole.covered === 1 && !match.shared(guess)) {
        waiting = null;
        at = verses.indexOf(whole.verse);
        return whole.verse;
      }
    }
    // Anywhere else in the Quran needs more words, and two results that agree.
    // A verse from a lower guess counts only when a second guess agrees.
    let found = null;
    const backed = new Map();
    for (const { i, words } of tails(4)) {
      const result = match(words);
      if (result.verse && result.heard >= 0.7 && (result.covered >= 0.6 || result.letters >= 16)) {
        const first = backed.get(result.verse) ?? i;
        if (i === 0 || first !== i) { found = result.verse; break; }
        backed.set(result.verse, first);
      }
    }
    if (!found || found === verses[at]) { waiting = null; return found; }
    if (!finished && waiting !== found) { waiting = found; return null; }
    waiting = null;
    at = verses.indexOf(found);
    return found;
  };
  /** Says which verse is being recited when it was found in another way. The next one is then expected. */
  follow.from = (verse) => { at = verses.indexOf(verse); waiting = null; };
  return follow;
}

/**
 * Adds the verse now heard to those waiting to be spoken, with any that passed while a translation played.
 * When more than `most` letters wait, the oldest are dropped, so the voice does not fall far behind the reciter.
 */
export function speakNext(waiting, verses, before, now, text, most = 500) {
  const passed = before >= 0 && now > before && now - before <= 12 && verses[before].surah === verses[now].surah;
  const list = [...waiting, ...(passed ? verses.slice(before + 1, now + 1) : [verses[now]])];
  let letters = list.reduce((sum, verse) => sum + text(verse).length, 0);
  while (list.length > 1 && letters > most) letters -= text(list.shift()).length;
  return list;
}

/** Finds the verse in text read from a picture. Vowel marks add noise lines, so lines are tried alone and in pairs. */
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
