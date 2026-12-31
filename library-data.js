import { get, loadBook } from "./database.js";
import { unzip } from "./packaged-file.js";
import { corrected } from "./corrections.js";
import { quranMarks } from "./quran-marks.js";
import { mainTranslation, plainAyah, secondTranslation, setTranslations } from "./translations.js";
export async function unpack(path, signal) {
  return corrected(path, JSON.parse(new TextDecoder().decode(await unzip(await get(path, signal)))));
}
/** The Quran as packed: [Arabic, English, Urdu] for every ayah. */
export const packedQuran = async (signal) => corrected("/quran/verses.json", await (await get("/quran/verses.json", signal)).json());
export const digital = (n, signal) =>
  unpack("/tafsir/text/" + n + ".bin", signal);
const packaged = { english_rwwad: 1, urdu_junagarhi: 2 }; // their columns in verses.json
/** Every ayah as [Arabic, first translation, second translation], as the reader chose them. With no second one its text is empty. */
export async function quran(signal) {
  let chosen = [mainTranslation(), secondTranslation()];
  const verses = packedQuran(signal);
  verses.catch(() => {}); // awaited below, unless a translation stops first
  const others = await Promise.all(chosen.map((edition) => !edition || packaged[edition.key] ? null : unpack("/quran/translations/" + edition.key + ".bin", signal))).catch((error) => {
    if (signal?.aborted) throw error;
    console.warn("The chosen translation could not be opened", error);
    setTranslations(); // so that the name shown fits the words
    chosen = [mainTranslation(), secondTranslation()];
    return [];
  });
  return (await verses).map((chapter, i) => chapter.map((ayah, j) => [
    quranMarks(ayah[0]),
    ...chosen.map((edition, n) => edition ? plainAyah(others[n] ? others[n][i][j] : ayah[packaged[edition.key]], j + 1, edition.key) : ""),
  ]));
}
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
