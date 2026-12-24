import { daily, dayNumber, groups } from "./content.js";
import names from "./tools/surah-names.json" with { type: "json" };
export const anniversaries = (d) =>
  groups[3]
    .filter(
      (e) =>
        e.day === d.getMonth() + 1 + "/" + d.getDate() &&
        e.year <= d.getFullYear(),
    )
    .sort((a, b) => a.year - b.year);
export function verseCards(rows) {
  const known = new Set(groups[0].map((c) => c.source.split(" · ")[1]));
  return rows.flatMap((chapter, i) =>
    chapter.flatMap(([ar, text, ur], j) => {
      const ref = i + 1 + ":" + (j + 1);
      return known.has(ref)
        ? []
        : [
            {
              id: "verse-" + ref,
              type: 0,
              ar,
              ur,
              text,
              source: "Surah " + names[i] + " · " + ref,
              url: "https://quran.com/" + ref.replace(":", "/"),
            },
          ];
    }),
  );
}
export function feed(d, length, verses = [], study) {
  const first = daily(d);
  const events = anniversaries(d);
  if (first[3].year > d.getFullYear() && !first[3].fallback)
    first[3] = { ...first[3], fallback: true };
  const queues = groups.map((list, i) => {
    const at = list.findIndex((c) => c.id === first[i].id);
    return [...list.slice(at + 1), ...list.slice(0, at)];
  });
  const more = events.filter((c) => c.id !== first[3].id);
  queues[3] = [...more, ...queues[3].filter((c) => !more.includes(c))];
  const result = first.slice();
  const offset = Math.abs(dayNumber(d));
  if (study) {
    first[2] = study.facts[offset % study.facts.length];
    first[4] = study.quizzes[offset % study.quizzes.length];
    result[2] = first[2];
    result[4] = first[4];
  }
  let v = 0;
  for (let n = 0; result.length < length; n++) {
    for (const type of [0, 1, 2, 3, 4]) {
      if (result.length >= length) break;
      if (study && (type === 2 || type === 4)) {
        const pool = type === 2 ? study.facts : study.quizzes;
        result.push(pool[(offset + n + 1) % pool.length]);
        continue;
      }
      if (n >= 13 && type !== 3) {
        if (type === 0 && verses.length)
          result.push(verses[(offset + v++) % verses.length]);
        else if (type === 2 && n % 6 === 0)
          result.push({ ...groups[2][n % 14], review: true });
        else if (type === 1 && n % 5 === 0)
          result.push({ ...groups[1][n % 14], review: true });
        else if (type === 4 && n % 7 === 0)
          result.push({ ...groups[4][(n + 3) % 14], review: true });
        continue;
      }
      const q = queues[type];
      const card = q[n % q.length];
      result.push(
        type === 3
          ? { ...card, fallback: !events.includes(card), review: n >= q.length }
          : card,
      );
    }
  }
  return result;
}

// Keep the original daily order, then mix in the additional reading collections.
export function chooseFeed(date, length, verses, extras, chosen, study) {
  const offset = Math.abs(dayNumber(date));
  const pools = [...groups, ...extras];
  if (study) {
    pools[2] = [...study.facts, ...groups[2]];
    pools[4] = [...study.quizzes, ...groups[4]];
  }
  const enabled = chosen.filter((t) => pools[t]?.length);
  if (!enabled.length) return feed(date, length, verses, study);
  const cards = [];
  const first = daily(date);
  const extra = (t, i) => pools[t][(offset + i) % pools[t].length];
  for (let i = 0; cards.length < length; i++) {
    for (const t of enabled) {
      if (cards.length >= length) break;
      if (t >= 5 || (study && (t === 2 || t === 4))) cards.push(extra(t, i));
      else if (t === 0 && i >= groups[0].length && verses.length)
        cards.push(verses[(offset + i - groups[0].length) % verses.length]);
      else {
        const q = pools[t],
          start = q.findIndex((c) => c.id === first[t].id);
        const c = i ? q[(start + i) % q.length] : first[t];
        cards.push({
          ...c,
          review: i >= q.length,
          fallback: t === 3 && !anniversaries(date).includes(c),
        });
      }
    }
  }
  return cards;
}


// Keep the daily ayah first, followed by a supplication and the short learning cards.
export function todayMix(cards, date, duas) {
  const fallback = groups[0].find((card) => card.source.endsWith("20:114"));
  const dua = duas[Math.abs(dayNumber(date)) % duas.length] ?? {
    ...fallback, id: "dua-20:114", type: 5, title: "Increase me in knowledge",
  };
  const [ayah, hadith, fact, history, quiz, ...rest] = cards;
  return [ayah, dua, fact, quiz, hadith, history, ...rest].filter(Boolean);
}

export function fullAyah(card, rows) {
  const [surah, ayah] = card.source.split(" · ").at(-1).split(":").map(Number);
  const verse = rows?.[surah - 1]?.[ayah - 1];
  if (!verse) return card;
  const [ar, text, ur] = verse;
  return { ...card, ar, text, ur, translation: "QuranEnc · Rowwad Translation Center" };
}
