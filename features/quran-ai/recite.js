// Follows someone who recites from memory, so each word can be shown once it was said.
import { bySound, normalizeArabic } from "./core.js";

/** Changes needed to turn one word into the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const alike = (a, b) => {
  const longest = Math.max(a.length, b.length);
  return longest > 0 && distance(a, b) <= (longest < 3 ? 0 : longest < 5 ? 1 : longest * 0.34);
};

/** From guesses at the phrase heard, finds the next of `words` to say, starting at `from`, the words passed over,
 * and how many words at the end did not fit (`rest`). */
export function reciteStep(words, from, texts) {
  const letters = (i) => bySound(words[i] ?? "");
  const steps = [].concat(texts).map((text) => {
    const heard = normalizeArabic(text).split(" ").map(bySound).filter(Boolean), missed = [];
    let at = from, fitted = 0;
    const marks = () => { while (at < words.length && !letters(at)) at++; }; // pause marks are not spoken
    marks();
    for (let i = 0; i < heard.length && at < words.length; i++) {
      // The Quran joins some words that speech services write apart, and the other way round.
      const said = [heard[i], heard[i] + (heard[i + 1] ?? "")];
      // Words may be passed over only for a longer word, because short ones are everywhere.
      const ahead = [0, 1, 2].find((skip) => letters(at + skip) && (skip === 0 || letters(at + skip).length > 3) && said.some((word) => alike(word, letters(at + skip))));
      if (ahead !== undefined) {
        for (let k = 0; k < ahead; k++) if (letters(at + k)) missed.push(at + k);
        if (!alike(said[0], letters(at + ahead))) i++;
        at += ahead + 1;
        fitted = i + 1;
      } else if (letters(at + 1) && alike(heard[i], letters(at) + letters(at + 1))) {
        at += 2;
        fitted = i + 1;
      }
      marks();
    }
    return { at, missed, rest: at < words.length ? Math.max(0, heard.length - fitted) : 0 };
  });
  return steps.sort((a, b) => (b.at - b.missed.length) - (a.at - a.missed.length))[0] ?? { at: from, missed: [], rest: 0 };
}
