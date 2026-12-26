// The tools offered on the command line and to AI assistants, and how their results read.
import { books, calculationMethods, hadith, kinds, prayerTimes, quran, search, tafsir } from "./library.js";

const text = (description, more) => ({ type: "string", description, ...more });
const translators = "Arabic and translations from QuranEnc.com: Rowwad English v1.0.22 and Muhammad Junagarhi Urdu v1.1.3";
const quote = ({ source, grade, quote: words }) => `- ${source}${/^Quran /.test(source) ? " (QuranEnc.com)" : ""}${grade ? ` [${grade}]` : ""}: ${words}`;
const place = text("Surah and ayah, such as 2:255");

export const tools = {
  search: {
    title: "Search the library",
    description: "Answer a question about Islam with short quotations from the Quran, hadith and Ibn Kathir's tafsir. Works in English, Urdu, Roman Urdu and Arabic. It quotes and never writes a ruling.",
    properties: { query: text("The question or words to look for"), kind: text("Search only one kind of source", { enum: kinds }), limit: { type: "integer", minimum: 1, maximum: 12, description: "Closest passages to list for each kind. Default 5" } },
    required: ["query"], words: "query", run: search,
    show({ topic, sure, fact, answers, closest, events, searched }) {
      const found = sure && (fact || answers.length);
      return [
        searched && "Searched for: " + searched, found ? topic && "# " + topic : "No passage in the library answers this directly.", fact && fact + "\n(Short fact written for IlmShelf. The sources below support it.)",
        answers.length && (sure ? "Quoted answers:\n" : "Partly related passages:\n") + answers.map(quote).join("\n"),
        events.length && "Dated events:\n" + events.map((e) => `- ${e.when}: ${[e.title, e.text].filter(Boolean).join(". ")} (${e.source})`).join("\n"),
        closest.length && "Closest passages, which may not answer the question:\n" + closest.map(quote).join("\n"),
      ].filter(Boolean).join("\n\n");
    },
  },
  quran: {
    title: "Read the Quran",
    description: "Read ayahs in Arabic with the Rowwad English and Junagarhi Urdu translations. At most 50 ayahs at a time.",
    properties: { place: text("An ayah, a range or a surah: 2:255, 2:255-257 or 112") },
    required: ["place"], words: "place", run: quran,
    show: (ayahs) => ayahs.map((a) => `Quran ${a.place}\n${a.arabic}\n${a.english}\n${a.urdu}`).join("\n\n") + "\n\n" + translators + ".",
  },
  hadith: {
    title: "Read a hadith",
    description: "Read one hadith by collection and number, with its grading. Numbers follow the packaged edition and can differ from other sites, above all for Muslim.",
    properties: { book: text("The collection", { enum: Object.keys(books) }), number: text("The hadith number in this edition") },
    required: ["book", "number"], words: "book number", run: hadith,
    show: (h) => [h.source + (h.grade ? ` [${h.grade}]` : ""), h.title, h.text, h.gradings].filter(Boolean).join("\n\n"),
  },
  tafsir: {
    title: "Read Ibn Kathir",
    description: "Read Ibn Kathir's abridged English commentary on one ayah. Long commentary comes in parts.",
    properties: { place, part: { type: "integer", minimum: 1, description: "Which part to read. Default 1" } },
    required: ["place"], words: "place", run: tafsir,
    show: (t) => `${t.source}${t.parts > 1 ? ` · part ${t.part} of ${t.parts}` : ""}\n\n${t.text}`,
  },
  prayer_times: {
    title: "Prayer times and Qibla",
    description: "Calculate prayer times and the Qibla direction for a location. Times are calculated, so the local mosque comes first where they differ.",
    properties: {
      latitude: { type: "number", minimum: -90, maximum: 90 }, longitude: { type: "number", minimum: -180, maximum: 180 },
      date: text("YYYY-MM-DD. Default today"), timezone: text("Such as Europe/London. Default is this computer's timezone"),
      method: text("Calculation method. Default MuslimWorldLeague", { enum: Object.keys(calculationMethods) }), hanafi: { type: "boolean", description: "Use the later Hanafi Asr" },
    },
    required: ["latitude", "longitude"], words: "latitude longitude", run: prayerTimes,
    show: (p) => `${p.date} · ${p.timezone} · ${p.method} · ${p.asr} Asr\n${Object.entries(p.times).map(([name, time]) => name.padEnd(8) + time).join("\n")}\nQibla   ${p.qibla}\nCalculated times. Follow your local mosque where they differ.`,
  },
};

/** A message naming the first wrong input, or nothing when all are right. */
export function wrongInput({ properties, required }, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "Inputs must be named.";
  for (const name of required) if (input[name] === undefined) return `Missing ${name}.`;
  for (const [name, value] of Object.entries(input)) {
    if (!Object.hasOwn(properties, name)) return `Unknown input ${name}.`;
    const { type, enum: choices, minimum = -Infinity, maximum = Infinity } = properties[name];
    if (type === "integer" ? !Number.isInteger(value) : type === "number" ? !Number.isFinite(value) : typeof value !== type) return `${name} must be ${type === "integer" ? "a whole number" : "a " + type}.`;
    if (choices && !choices.includes(value)) return `${name} must be one of: ${choices.join(", ")}.`;
    if (type !== "string" && (value < minimum || value > maximum)) return `${name} must be from ${minimum} to ${maximum === Infinity ? "the last part" : maximum}.`;
  }
}
