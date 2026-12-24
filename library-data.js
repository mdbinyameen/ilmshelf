import { get, loadBook } from "./database.js";
import { gunzipSync, strFromU8 } from "fflate";
import { withoutNoteMarks } from "./verse-text.js";
export async function unpack(path, signal) {
  const b = await (await get(path, signal)).arrayBuffer();
  return JSON.parse(strFromU8(gunzipSync(new Uint8Array(b))));
}
export const digital = (n, signal) =>
  unpack("/tafsir/text/" + n + ".bin", signal);
export const quran = (signal) =>
  get("/quran/verses.json", signal)
    .then((r) => r.json())
    .then((chapters) => chapters.map((verses) => verses.map(
      ([arabic, ...translations]) => [arabic, ...translations.map(withoutNoteMarks)],
    )));
export const volumeDb = (book, v, s) =>
  loadBook(
    "/" +
      (v.classic
        ? "classics"
        : book.kind === "imported"
          ? "books"
          : book.kind === "tafsir"
            ? "tafsir"
            : "hadith") +
      "/" +
      v.id +
      ".bin",
    s,
  );
export { versePlace } from "./verse-place.js";
