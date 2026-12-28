import { editions } from "./translations.js";

/** Every language of the selected hadith: Arabic, and those of the Quran translations. */
export const languages = [{ lang: "ar", name: "العربية", language: "Arabic", rtl: true },
  ...editions.filter(({ lang }, i) => editions.findIndex((other) => other.lang === lang) === i)];
const languageOf = (lang) => languages.find((each) => each.lang === lang) ?? languages[1];

/** Joins one language with the Arabic. The rows are described in tools/hadeethenc.py. */
export function readSelected({ lang, rtl }, pack, arabicPack, topics) {
  const originals = new Map(arabicPack.rows.map((row) => [row[0], row[2]]));
  return {
    lang, rtl, version: pack.version, feed: topics.feed,
    topics: Object.entries(topics.reports).map(([id, reports]) => ({ id, name: topics.names[lang][id], reports: new Set(reports) })),
    reports: pack.rows.map(([id, title, text, explanation, lessons, grade, reference, own]) =>
      ({ id, title, text, explanation, lessons, grade, reference, arabic: own ?? originals.get(id) })),
  };
}
/** Shown where the publisher's translation belongs to another hadith or stops early. tools/text-corrections.json lists them. */
export const noTranslation = "Translation unavailable for this hadith.";
let last;
/** The selected hadith in one language. The last one opened is kept. */
export function openSelected(lang) {
  const language = languageOf(lang);
  if (last?.lang === language.lang) return last.found;
  const found = import("./library-data.js").then(({ unpack }) =>
    Promise.all([language.lang, "ar", "topics"].map((name) => unpack("/hadith/selected/" + name + ".bin")))).then((packs) => readSelected(language, ...packs));
  last = { lang: language.lang, found };
  found.catch(() => { if (last?.found === found) last = undefined; });
  return found;
}
export const selectedCredit = ({ version }) => "HadeethEnc.com · " + version;
export const selectedLink = (lang, id) => `https://hadeethenc.com/${lang}/browse/hadith/${id}`;

/** Short reports for Today, in their exact wording. */
export function selectedCards({ lang, rtl, version, feed, reports }) {
  const suits = new Set(feed);
  return reports.filter(({ id, text }) => suits.has(id) && text && text.length <= 520).map(({ id, text }) => ({
    id: "selected-" + id, type: 1, exact: true, text, lang, rtl,
    source: `Selected hadith ${id} · ${selectedCredit({ version })}`, place: ["selected", String(id), lang], url: selectedLink(lang, id),
  }));
}
