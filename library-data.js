import { get, loadBook } from "./database.js";
import { unzip } from "./packaged-file.js";
import { quranMarks } from "./quran-marks.js";
import { withoutNoteMarks } from "./verse-text.js";
export async function unpack(path, signal) {
  return JSON.parse(new TextDecoder().decode(await unzip(await get(path, signal))));
}
export const digital = (n, signal) =>
  unpack("/tafsir/text/" + n + ".bin", signal);
export const quran = (signal) =>
  get("/quran/verses.json", signal)
    .then((r) => r.json())
    .then((chapters) => chapters.map((verses) => verses.map(
      ([arabic, ...translations]) => [quranMarks(arabic), ...translations.map(withoutNoteMarks)],
    )));
export const volumeDb = (book, v, s) =>
  loadBook(
    "/" +
      (v.classic
        ? "classics"
        : book.kind === "tafsir"
            ? "tafsir"
            : "hadith") +
      "/" +
      v.id +
      ".bin",
    s,
  );
export { versePlace } from "./verse-place.js";
