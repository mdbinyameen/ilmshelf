import { skeleton } from "./core.js";

/**
 * Finds the place in the Quran that lines read from a picture come from.
 * One line is weak evidence, but true lines point at the same place in order and noise points everywhere.
 */
const STEP = 6; // letters a line may drift before it counts as another place
const REACH = 420; // letters on both sides of a place that one picture can show

// Bismillah stands above almost every surah, so it says nothing about the place.
const basmala = skeleton("بسم الله الرحمن الرحيم");
const isBasmala = (line) => {
  let same = 0;
  for (let i = 0; i + 3 <= line.length; i++) if (basmala.includes(line.slice(i, i + 3))) same++;
  return line.length < 45 && same >= 5 && same > (line.length - 2) * 0.35;
};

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

  /** The place of one letter of a line. Wrong letters shift the rest of a line, so those nearest to it count most. */
  const placeOf = (line, start, letter) => {
    let best = start, most = -Infinity;
    for (let at = start - STEP; at <= start + STEP * 2; at++) {
      let same = -Math.abs(at - start - 2) * 0.2;
      for (let i = 0; i + 3 <= line.length; i++) if (all.startsWith(line.slice(i, i + 3), at + i)) same += 1 / (1 + (Math.abs(i + 1 - letter) / 8) ** 2);
      if (same > most) { most = same; best = at; }
    }
    return best + letter;
  };

  /** Where a line really starts. `fits` only knows it to within two steps, which is longer than a short ayah. */
  const exact = (line, start) => {
    let best = start, most = -1;
    for (let at = Math.max(0, start - 2); at <= start + STEP * 2; at++) {
      let same = 0;
      for (let i = 0; i + 3 <= line.length; i++) if (all.slice(Math.max(0, at + i - 2), at + i + 5).includes(line.slice(i, i + 3))) same++;
      if (same > most) { most = same; best = at; }
    }
    return best;
  };

  const readOne = (text, spots) => {
    const lines = String(text ?? "").split("\n").map(skeleton).map((line, row, { length }) => ({ line, spot: spots?.[row], row: spots?.[row]?.down ?? (row + 0.5) / length }))
      .filter(({ line }) => line.length >= 8 && !isBasmala(line));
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
    if (!best) return { sure: false, likely: false, aimed: false, verses: [], score: 0, rival: 0 };
    const rival = regions.find(({ at }) => Math.abs(at - best.at) > REACH * 2)?.score ?? 0;
    // How many letters of each ayah were read, counted most near the middle of the picture.
    const seen = new Map();
    for (const { start: near, line, row } of best.used) {
      const start = exact(line, near);
      for (let i = 0; i + 3 <= line.length; i++) {
        // Noise beside a line must not count for the ayah next to it.
        if (!all.slice(Math.max(0, start + i - STEP), start + i + STEP + 3).includes(line.slice(i, i + 3))) continue;
        const verse = verseAt(Math.max(0, Math.min(all.length - 1, start + i)));
        const part = seen.get(verse) ?? { letters: 0, middle: 0 };
        part.letters++;
        part.middle += 1 - Math.abs(row - 0.5) * 1.6;
        seen.set(verse, part);
      }
    }
    let shown = [...seen].filter(([, { letters }]) => letters >= 2).sort((a, b) => a[0] - b[0]);
    // A line that was read far from the others is noise. Filling up to it would list ayahs that are not on the page.
    const parts = [];
    for (const item of shown) {
      const before = parts.at(-1)?.at(-1);
      if (before && starts[item[0]] - (starts[before[0] + 1] ?? all.length) <= 170) parts.at(-1).push(item);
      else parts.push([item]);
    }
    const letters = (part) => part.reduce((sum, [, seen]) => sum + seen.letters, 0);
    shown = parts.sort((a, b) => letters(b) - letters(a))[0] ?? [];
    // Lines drift by a few letters, so an ayah at either end counts only when much of it was read.
    const partly = ([id, { letters }]) => letters < Math.min(8, ((starts[id + 1] ?? all.length) - starts[id]) * 0.3);
    while (shown.length > 1 && partly(shown[0])) shown.shift();
    while (shown.length > 1 && partly(shown.at(-1))) shown.pop();
    // The ayah under the mark in the middle of the picture. Without places, the one that was read most near the middle.
    const placed = best.used.filter(({ spot }) => spot);
    const over = placed.filter(({ row }) => row <= 0.5).at(-1), below = placed.find(({ row }) => row > 0.5);
    const nearest = !below || (over && 0.5 - over.row <= below.row - 0.5) ? over : below;
    // The line under the mark is often the one that was not read. The line above or below it is another ayah.
    const touches = nearest && Math.abs(nearest.row - 0.5) < (nearest.spot.high ?? 0.08) * 0.7;
    let pointed;
    if (touches) pointed = placeOf(nearest.line, nearest.start, Math.round(nearest.spot.along * nearest.line.length));
    else if (over && below) {
      // It holds what the Quran has between the lines around it.
      const end = placeOf(over.line, over.start, over.line.length), next = placeOf(below.line, below.start, 0);
      if (next - end >= 5 && next - end < 120) pointed = end + (next - end) * nearest.spot.along;
    }
    if (pointed !== undefined) pointed = verseAt(Math.max(0, Math.min(all.length - 1, Math.round(pointed))));
    // The lines around a badly read line still prove its place.
    const aimed = shown.length > 0 && pointed >= shown[0][0] - 6 && pointed <= shown.at(-1)[0] + 6;
    const main = aimed ? pointed : [...shown].sort((a, b) => b[1].middle - a[1].middle)[0]?.[0];
    const above = (least, ratio) => main !== undefined && best.score >= least && best.score >= rival * ratio;
    return {
      sure: above(28, 2), // enough on its own
      likely: above(14, 1.4), // enough when a second picture agrees
      aimed, verse: verses[main], verses: between(aimed ? Math.min(main, shown[0][0]) : shown[0]?.[0], aimed ? Math.max(main, shown.at(-1)[0]) : shown.at(-1)?.[0]), score: best.score, rival,
    };
  };
  // A page has no holes: ayahs between two that were read are on it too.
  const between = (first, last) => first === undefined ? [] : verses.slice(first, last + 1);

  /** Takes the text of a picture, or a list with the text of each page in it, and where each line of a text is. */
  return (text, spots = []) => {
    const texts = [].concat(text);
    // A picture without any writing gives an empty list.
    const pages = (texts.length ? texts : [""]).map((each, i) => readOne(each, spots[i])).sort((a, b) => b.score - a.score);
    // With two pages in the picture, the one under the mark counts.
    const best = pages.find((page) => page.aimed && page.sure) ?? pages[0], main = verses.indexOf(best.verse);
    // Facing pages are close together in the Quran. A weaker match far away is a mistake.
    const sure = pages.filter((page) => page.sure && (page.score >= 90 || Math.abs(verses.indexOf(page.verse) - main) <= 60));
    if (sure.length < 2) return best;
    let ends = sure.map((page) => [verses.indexOf(page.verses[0]), verses.indexOf(page.verses.at(-1))]).sort((a, b) => a[0] - b[0]);
    // An ayah that runs over from one page to the next is read on neither.
    ends = ends.reduce((list, [first, last]) => {
      const before = list.at(-1);
      if (before && first - before[1] <= 4) before[1] = Math.max(before[1], last);
      else list.push([first, last]);
      return list;
    }, []);
    return { ...best, verses: ends.flatMap(([first, last]) => between(first, last)) };
  };
}
