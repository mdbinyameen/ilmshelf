// Finds the Quran verse behind scanned, spoken or typed Arabic. Only packaged
// verses are ever returned; recognised text is never shown as Quran.
export const normalizeArabic = (value) => String(value ?? "").normalize("NFKC")
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/gu, "")
  .replace(/[أإآٱ]/gu, "ا").replace(/ى/gu, "ي")
  .replace(/[^\p{Script=Arabic}\s]/gu, " ").replace(/\s+/gu, " ").trim();

// Uthmani and everyday spelling differ mostly in alif, hamza and spacing.
export const skeleton = (value) => normalizeArabic(value)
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
  const result = (status, ids) => ({
    status,
    verse: status === "matched" ? verses[ids[0]] : null,
    candidates: ids.map((id) => verses[id]),
  });

  return (text) => {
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
      return { id, heard, score, both: heard + covered };
    }).filter(({ score }) => score >= 0.4)
      .sort((a, b) => b.score - a.score || b.both - a.both).slice(0, 6);
    if (!ranked.length) return result("unknown", []);
    const [best, next] = ranked;
    // Choose for the reader only when one verse explains the input far better.
    const clear = best.heard >= 0.5 && (!next || best.heard - next.score >= 0.12);
    return result(clear ? "matched" : "ambiguous", (clear ? [best] : ranked).map(({ id }) => id));
  };
}
