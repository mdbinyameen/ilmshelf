import list from "./tools/translations.json" with { type: "json" };

// The reader's two Quran translations, each in any language. The second can be left out.
// Saved settings call the first one "English" and the second one "Urdu", which is what a new install shows.
export const editions = list;
const byKey = (key) => editions.find((edition) => edition.key === key);
const usual = { main: byKey("english_rwwad"), second: byKey("urdu_junagarhi") };
let { main, second } = usual;
const listeners = new Set();
export const subscribeTranslations = (listener) => (listeners.add(listener), () => listeners.delete(listener));

export const mainTranslation = () => main;
/** Undefined when the reader wants one translation only. */
export const secondTranslation = () => second;
/** The translation that a saved setting stands for. */
export const translationFor = (language) => (language === "Urdu" && second) || main;
/** The button for a translation. */
export const buttonName = ({ lang, name }) => lang === "ur" ? "Urdu" : name;
export const isUsual = () => main === usual.main && second === usual.second;
/** Changes with either choice. */
export const translationsKey = () => main.key + "/" + (second?.key ?? "");
/** An empty second key means none. */
export function setTranslations({ main: first, second: other } = {}) {
  main = byKey(first) ?? usual.main;
  second = other === "" ? undefined : byKey(other) ?? usual.second;
  if (second === main) second = undefined;
  listeners.forEach((listener) => listener());
}

/** The attributes for a piece of a translation. */
export const inLanguage = ({ lang, rtl }) => ({ lang, dir: rtl ? "rtl" : "ltr" });
/** QuranEnc asks for "Source: QuranEnc.com", the name and the version beside its texts. */
export const credit = ({ by, from, version }) => `Source: ${from} · ${by}${version ? ", v" + version : ""}`;

/** Hides what the publisher adds around the words: the ayah's own number, and marks for notes that are not shown. */
export function plainAyah(text, ayah, key = "") {
  let plain = text.replace(/\s*\[\p{Nd}+\]/gu, "").replace(new RegExp(`^\\s*${ayah}\\.\\s*`), "");
  if (key.startsWith("japanese")) plain = plain.replaceAll("*", "");
  if (key.startsWith("malayalam")) plain = plain.replace(/\s*\(\d+\)/g, "");
  return plain.trim();
}

const letters = (text) => text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").toLowerCase();
/** The items whose text holds every word of the question, shortest first. */
export function searchWords(items, question, most = 8) {
  // Marks are kept for scripts that write vowels with them.
  const simple = /^[\p{Script=Latin}\p{Script=Arabic}\p{P}\p{Z}\p{N}\p{M}]+$/u.test(question) ? letters : (text) => text.normalize("NFC").replace(/\p{Cf}/gu, "");
  const words = simple(question).split(/[\p{P}\p{Z}\s]+/u).filter(Boolean);
  if (!words.length || words.join("").length < 2) return [];
  return items.filter(({ text }) => {
    const plain = simple(text);
    return words.every((word) => plain.includes(word));
  }).sort((a, b) => a.text.length - b.text.length).slice(0, most);
}
/** The same for ayahs, in the first translation (column 1) or the second (column 2). */
export const searchTranslation = (rows, question, column = 1) =>
  searchWords(rows.flatMap((chapter, i) => chapter.map((ayah, j) => ({ surah: i + 1, ayah: j + 1, arabic: ayah[0], text: ayah[column] }))), question);
