import { skeleton } from "./core.js";

/**
 * Finds the place in the Quran that lines read from a picture come from.
 * A camera sees parts of several ayahs, and vowel marks turn into noise, so one
 * line is weak evidence. True lines all point at the same place, one after the
 * other, and noise points everywhere.
 */
const STEP = 6; // letters a line may drift before it counts as another place
const REACH = 420; // letters on both sides of a place that one picture can show

export function createPageMatcher(verses) {
  const starts = [];
  let all = "";
  for (const { arabic } of verses) {
    starts.push(all.length);
    all += skeleton(arabic);
  }
  const places = new Map();
  for (let i = 0; i + 3 <= all.length; i++) {
    const gram = all.slice(i, i + 3);
    if (!places.has(gram)) places.set(gram, []);
    places.get(gram).push(i);
  }
  const verseAt = (place) => {
    let low = 0, high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= place) low = middle; else high = middle - 1;
    }
    return low;
  };

  /** The places that one line fits best: where it would start, and how well it fits. */
  function fits(line) {
    const found = new Map();
    for (let i = 0; i + 3 <= line.length; i++) {
      const list = places.get(line.slice(i, i + 3));
      if (!list) continue;
      const weight = Math.log(all.length / list.length) - 4;
      if (weight <= 0) continue;
      for (const place of list) {
        const key = Math.floor((place - i + line.length) / STEP);
        found.set(key, (found.get(key) || 0) + weight);
      }
    }
    return [...found].map(([key, value]) => ({ start: key * STEP - line.length, score: value + (found.get(key + 1) || 0) }))
      .filter(({ score }) => score > 5).sort((a, b) => b.score - a.score).slice(0, 40);
  }

  return (text) => {
    const lines = String(text ?? "").split("\n").map(skeleton).map((line, row, { length }) => ({ line, row: (row + 0.5) / length }))
      .filter(({ line }) => line.length >= 8);
    const read = lines.map((item) => ({ ...item, fits: fits(item.line) }));
    const seeds = read.flatMap(({ fits }) => fits.slice(0, 8));
    let before = 0;
    for (const item of read) { item.before = before; before += item.line.length; }
    const regions = seeds.map((seed) => {
      const used = [];
      let score = 0, last = -Infinity;
      for (const item of read) {
        const best = item.fits.find(({ start }) => Math.abs(start - seed.start) <= REACH && start > last - 12);
        if (!best) continue;
        // Weak fits happen by chance, so only the part above chance counts.
        score += Math.max(0, best.score - 9);
        if (best.score > 9) { used.push({ ...item, start: best.start, score: best.score }); last = best.start; }
      }
      return { score, used, at: seed.start };
    }).filter(({ used }) => used.length).sort((a, b) => b.score - a.score);
    const [best] = regions;
    if (!best) return { sure: false, likely: false, verses: [], score: 0, rival: 0 };
    const rival = regions.find(({ at }) => Math.abs(at - best.at) > REACH * 2)?.score ?? 0;
    // How many letters of each ayah were read, counted most near the middle of the picture.
    const seen = new Map();
    for (const { start, line, row } of best.used) {
      for (let i = 0; i < line.length; i++) {
        const verse = verseAt(Math.max(0, Math.min(all.length - 1, start + i)));
        const part = seen.get(verse) ?? { letters: 0, middle: 0 };
        part.letters++;
        part.middle += 1 - Math.abs(row - 0.5) * 1.6;
        seen.set(verse, part);
      }
    }
    const shown = [...seen].filter(([, { letters }]) => letters >= 6).sort((a, b) => a[0] - b[0]);
    const main = [...shown].sort((a, b) => b[1].middle - a[1].middle)[0]?.[0];
    const above = (least, ratio) => main !== undefined && best.score >= least && best.score >= rival * ratio;
    return {
      sure: above(28, 2), // enough on its own
      likely: above(14, 1.4), // enough when a second picture agrees
      verse: verses[main], verses: shown.map(([verse]) => verses[verse]), score: best.score, rival,
    };
  };
}
