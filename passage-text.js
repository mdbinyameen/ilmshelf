import { digital, unpack, volumeDb } from "./library-data.js";
import { get } from "./packaged-file.js";
import { quranMarks } from "./quran-marks.js";

// The same spaces that Python's str.split() uses, because the index counted words that way.
const SPACES = /[\t-\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/;
export const wordsAt = (text, number, { step, length }) =>
  String(text ?? "").split(SPACES).filter(Boolean).slice(number * step, number * step + length).join(" ");

let verses;
async function pageReader(book, vi) {
  if (book.kind === "quran") {
    verses ??= get("/quran/verses.json").then((r) => r.json()).catch((error) => { verses = undefined; throw error; });
    const chapters = await verses;
    return { text: ({ at, ayah, part }) => part ? chapters[at - 1][ayah - 1][part] : quranMarks(chapters[at - 1][ayah - 1][0]) };
  }
  if (book.kind === "digital") {
    const chapters = new Map();
    return {
      async text({ at, ayah }) {
        if (!chapters.has(at)) chapters.set(at, await digital(at));
        return chapters.get(at).find(({ first }) => first === ayah)?.text;
      },
    };
  }
  const db = await volumeDb(book, book.vols[vi]);
  const row = (sql, at) => {
    const found = db.prepare(sql);
    try { found.bind([at]); return found.step() ? found.get() : []; } finally { found.free(); }
  };
  let english;
  return {
    close: () => db.close(),
    async text({ at, part }) {
      const [number, arabic, urdu] = row("SELECT number,arabic,urdu FROM readings WHERE rowid = ?", at);
      if (part) return part === 1 ? arabic : urdu;
      english ??= await unpack("/research/eng-" + book.id + ".bin");
      return english[String(number)];
    },
  };
}

/** Reads passages from the books they come from, opening each volume once. A passage that cannot be read is "". */
export async function passageTexts(places, size) {
  const volumes = group(places);
  const texts = new Map();
  await Promise.all([...volumes.values()].map(async (list) => {
    let reader;
    try {
      reader = await pageReader(list[0].book, list[0].vi);
      for (const place of list) texts.set(place, wordsAt(await reader.text(place), place.number, size));
    } catch (error) {
      console.warn("A book could not be read for its search results", list[0].book.id, error);
    } finally {
      reader?.close?.();
    }
  }));
  return places.map((place) => texts.get(place) ?? "");
}
const key = ({ book, vi }) => book.id + "/" + vi;
function group(places) {
  const groups = new Map();
  for (const place of places) groups.set(key(place), [...(groups.get(key(place)) || []), place]);
  return groups;
}
