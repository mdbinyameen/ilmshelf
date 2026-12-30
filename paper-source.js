import { gradeLine } from "./hadith-grade.js";
import { credit, mainTranslation, secondTranslation } from "./translations.js";
import { missingTafsir, mokhtasar } from "./mokhtasar.js";
import { digital, quran, unpack, versePlace, volumeDb } from "./library-data.js";
import { urduText } from "./Urdu.jsx";
import { pieces } from "./paper-chunks.js";
import names from "./tools/surah-names.json";

const arabic = /[\u0621-\u064a]/, urdu = /[ٹڈڑںےہکگچپ]/;
/** Splits plain text into headings and paragraphs, each with its language. */
export function blocks(text, at) {
  return text.split(/\n+/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const rtl = /^[^a-zA-Z\u0621-\u064a]*[\u0621-\u064a]/.test(part);
    const head = !rtl && /^[A-Z]/.test(part) && part.length < 86 && !/[,.!?):;]$/.test(part);
    return { text: part, at, head, lang: !rtl ? "en" : urdu.test(part) ? "ur" : "ar" };
  });
}
const rowsBetween = async (book, volume, from, to, columns, where = "rowid") => {
  const db = await volumeDb(book, volume);
  try {
    return db.exec(`SELECT ${where},${columns} FROM readings WHERE ${where} BETWEEN ? AND ? ORDER BY ${where}`, [from, to])[0]?.values || [];
  } finally {
    db.close();
  }
};
const known = (text, lang, at) => (text?.trim() ? text.split(/\n\s*\n/).map((part) => {
  const words = lang === "ur" ? urduText(part.trim()) : part.trim();
  return { text: words, lang: lang === "ur" && !arabic.test(words) ? "ur-Latn" : lang, at };
}) : []);

/** A text book for the paper reader. Every block keeps `at`, the ayah or row it came from. `shown` adds translations to the Quran. */
export function paperSource(book, vi = 0, shown = []) {
  const volume = book.vols[vi];
  if (book.kind === "quran") return {
    rtl: true,
    chapters: names.map((title, i) => ({
      title, holds: (place) => place.at === i + 1, place: (ayah) => ({ id: book.id, vi, at: i + 1, ayah }),
      // The ayahs run on, as in a mushaf, unless a translation follows each one.
      load: async () => {
        const all = await quran();
        const english = shown.includes("english"), urdu = shown.includes("urdu") && secondTranslation(), runs = !english && !urdu;
        return [{ text: title, head: true, lang: "en", at: 1 },
          ...(i === 0 || i === 8 ? [] : [{ text: all[0][0][0], lang: "ar", at: 1 }]),
          ...all[i].flatMap(([arabic, en, ur], j) => [
            { text: `${arabic} \u06dd${(j + 1).toLocaleString("ar-EG", { useGrouping: false })} `, lang: "ar", at: j + 1, runs },
            ...(english ? known(en, mainTranslation().lang, j + 1) : []), ...(urdu ? known(ur, urdu.lang, j + 1) : []),
          ])];
      },
    })),
    start: (place) => place.ayah || 1,
  };
  if (book.kind === "mokhtasar") return {
    rtl: Boolean(book.rtl),
    chapters: names.map((title, i) => ({
      title, holds: (place) => place.at === i + 1, place: (ayah) => ({ id: "quran", vi: 0, at: i + 1, ayah }),
      load: async () => {
        const [texts, ayahs] = await Promise.all([mokhtasar(book), quran()]);
        return [{ text: title, head: true, lang: "en", at: 1 }, ...texts[i].flatMap((text, j) => [
          { text: `${ayahs[i][j][0]} ﴿${j + 1}﴾`, lang: "ar", at: j + 1 },
          ...(text ? text.split(/\n+/).map((part) => ({ text: part, lang: book.lang, at: j + 1 })) : [{ text: missingTafsir, lang: "en", at: j + 1 }]),
        ]), { text: credit(book), lang: "en", at: texts[i].length }];
      },
    })),
    start: (place) => place.ayah || 1,
  };
  if (book.id === "ibn") return {
    chapters: names.map((title, i) => ({
      title, holds: (place) => place.at === i + 1, place: (at) => versePlace(book, i + 1, at),
      load: async () => (await digital(i + 1)).flatMap(({ text, first }) => blocks(text, first)),
    })),
    start: (place) => place.ayah,
  };
  if (book.original === "tafheem") return {
    rtl: true,
    chapters: names.map((title, i) => {
      const { vi: at, at: first } = versePlace(book, i + 1, 1);
      return {
        title, holds: (place) => place.vi === at && chapterOf(book.vols[at], place.at) === i + 1, place: (row) => ({ id: book.id, vi: at, at: row }),
        load: async () => {
          const ayahs = (await quran())[i];
          return (await rowsBetween(book, book.vols[at], first, first + ayahs.length - 1, "urdu")).flatMap(([row, text]) => [
            { text: `${ayahs[row - first][0]} ﴿${row - first + 1}﴾`, lang: "ar", at: row }, ...known(text.replace(/^\d+:\d+\s*/, ""), "ur", row),
          ]);
        },
      };
    }),
    start: (place) => place.at,
  };
  const row = (at) => ({ id: book.id, vi, at });
  const parts = pieces(volume.chapters.map(([title, start]) => [title, start]), volume.count);
  const chapter = (load) => parts.map(({ title, from, to, more }) => ({ title, more, holds: ({ at }) => from <= at && at <= to, place: row, load: (language) => load(from, to, language) }));
  if (book.kind === "imported") return {
    chapters: chapter(async (from, to) => (await rowsBetween(book, volume, from, to, "text", "page")).flatMap(([page, text]) => blocks(text || "", page))),
    start: ({ at }) => at,
  };
  const translated = !book.original;
  return {
    languages: translated ? ["English", "Urdu"] : undefined,
    chapters: chapter(async (from, to, language) => {
      const english = translated && language !== "Urdu" ? await unpack("/research/eng-" + volume.id + ".bin") : null;
      const grades = translated && !/^(bukhari|muslim)$/.test(volume.id) ? await unpack("/research/grades-" + volume.id + ".bin") : {};
      return (await rowsBetween(book, volume, from, to, "number,urdu,arabic")).flatMap(([at, number, text, original]) => {
        const body = [...known(original, "ar", at), ...known(english ? english[number] : text, english ? "en" : translated ? "ur" : "ar", at)];
        return [{ text: translated ? "Hadith " + number : String(number), head: true, lang: "en", at },
          ...(body.length ? body : [{ text: "This edition has no text for this number.", lang: "en", at }]),
          ...(translated ? [{ text: gradeLine(book.title, grades[number]), lang: "en", at }] : [])];
      });
    }),
    start: ({ at }) => at,
  };
}
const chapterOf = (volume, row) => parseInt(volume.chapters.findLast(([, start]) => start <= row)?.[0]);
export const canReadOnPaper = (book) => ["quran", "numbered", "imported"].includes(book.kind) || book.id === "ibn";
/** Mostly Arabic or Urdu text turns from left to right, like its printed book. */
export const mostlyRtl = (list) => list.filter(({ text }) => arabic.test(text) && !/[a-z]{4}/.test(text)).length > list.length / 2;
