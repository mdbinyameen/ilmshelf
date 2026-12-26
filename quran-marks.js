// The Quran text is published for a font of its own, where these three codes draw a tanwin whose sound joins the next word.
// Other fonts draw different marks for them. Unicode has codes for the same marks, and Amiri knows those.
const tanwin = { "\u0657": "\u08f0", "\u065e": "\u08f1", "\u0656": "\u08f2" };
/** An ayah with marks that Amiri draws correctly. Only for Arabic: Urdu uses two of these codes for its own vowels. */
export const quranMarks = (text) => text.replace(/[\u0656\u0657\u065e]/g, (mark) => tanwin[mark]);

// The Tajweed and word texts come from another edition. It writes some marks and forms of a letter differently.
const alike = {
  "\u08f0": "\u064b", "\u08f1": "\u064c", "\u08f2": "\u064d", "\u0672": "\u0670", "\u06e1": "\u0652", "\u06df": "\u0652", "\u06e0": "\u0652",
  "\u0649": "ي", "\u066e": "ي", "\u06cc": "ي", "\u00a0": " ",
};
const plain = (char) => alike[char] ?? char;
// A ya that only carries a small alif, and the seat of a hamza, are written in one edition and not in the other.
const letters = (text) => [...text].filter((char) => char !== "\u0640").map(plain).join("")
  .replace(/ي(?=\u0670)/g, "").replace(/ء[\u064b-\u0650\u0653\u06ed]*(?=ا)/g, "").replace(/[أآ]/g, "ا").replace(/ئ/g, "ي")
  .replace(/[^\u0621-\u063a\u0641-\u064a\u0671]/g, "");

/**
 * Cuts `verse` where `pieces`, the same ayah in the other edition, are cut. Every view then shows one text.
 * Returns null when a piece would not keep exactly its letters.
 */
export function likeVerse(pieces, verse) {
  const text = [...quranMarks(verse)], from = [];
  pieces.forEach((piece, i) => { for (const char of piece) if (!/[\u0640\u200c]/.test(char)) from.push([plain(char), i]); });
  const owner = [];
  let a = 0, b = 0;
  while (a < text.length && b < from.length) {
    if (plain(text[a]) === from[b][0]) { owner[a++] = from[b++][1]; continue; }
    // The nearest place where both agree again.
    let step = 1, skip = 0;
    find: for (; step < 12; step++) for (skip = 0; skip <= step; skip++)
      if (a + skip < text.length && plain(text[a + skip]) === from[b + step - skip]?.[0]) break find;
    if (step === 12) return null;
    a += skip;
    b += step - skip;
  }
  const cut = pieces.map(() => "");
  let last = 0;
  // A sign that only this edition has stays with the letter before it. A silent ya goes with its small alif.
  text.forEach((char, i) => { last = owner[i] ?? (plain(char) === "ي" && text[i + 1] === "\u0670" ? owner[i + 1] : undefined) ?? last; cut[last] += char; });
  return cut.every((piece, i) => letters(piece) === letters(pieces[i])) ? cut : null;
}

/** The Tajweed pieces and the words of one ayah, `[segments, words]`, in the text of `verse`. */
export function studyLikeVerse([segments, words, ...more], verse) {
  const parts = likeVerse(segments.map(([, part]) => part), verse), spelled = likeVerse(words.map(([word]) => word + " "), verse);
  return [
    parts ? segments.map(([rule], i) => [rule, parts[i]]) : segments,
    spelled ? words.map(([, ...rest], i) => [spelled[i].trim(), ...rest]) : words,
    ...more,
  ];
}
