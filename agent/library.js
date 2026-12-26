// Reads the offline library for the command line and for AI assistants.
// Everything returned is quoted from the library with its source.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { duaBooks as books } from "../duas.js";
import { meaning } from "../hybrid-search.js";
import { loadFilesWith } from "../packaged-file.js";
import { calculationMethods, names, schedule, validPrayerTime } from "../prayer.js";
import { allowed } from "../research-sources.js";
import { authority, repair, smartSearch } from "../smart-rank.js";
import { quranMarks } from "../quran-marks.js";
import { withoutNoteMarks } from "../verse-text.js";

export { books, calculationMethods };
/** A problem the person can fix. Its message is safe to show. */
export class Problem extends Error {}

const folder = process.env.ILMSHELF_LIBRARY || fileURLToPath(new URL("../public", import.meta.url));
export const libraryReady = () => existsSync(join(folder, "research/bounds.bin")) && existsSync(join(folder, "quran/verses.json"));
function needLibrary() {
  if (!libraryReady()) throw new Problem(`The IlmShelf library is not in ${folder}. Build it with "npm run library", or set ILMSHELF_LIBRARY to a folder that has it.`);
}
loadFilesWith(async (path) => new Response(await readFile(join(folder, path))));

const packets = new Map();
function read(key) {
  if (!packets.has(key)) {
    if (packets.size > 400) packets.delete(packets.keys().next().value);
    packets.set(key, readFile(join(folder, "research", key + ".bin")).then((data) => JSON.parse(gunzipSync(data))));
  }
  return packets.get(key);
}
const row = async (id) => (await read(Math.floor(id / 64)))[id % 64];

const clean = (kind, words) => kind === "Quran" ? withoutNoteMarks(words) : words;

export const kinds = ["Quran", "Hadith", "Tafsir"];
export async function search({ query, kind, limit = 5 }) {
  needLibrary();
  if (!query?.trim()) throw new Problem("Enter a question or some words to search for.");
  const near = await meaning(await repair(query, read)).catch(() => null);
  const { topic, answer, results, searched } = allowed(await smartSearch({ query: query.slice(0, 500), read, meaning: near }));
  const wanted = (item) => !kind || item.kind === kind;
  const points = answer.points.filter(wanted);
  const quoted = new Set(points.map(({ id }) => id));
  return {
    query, searched, topic: topic || "", sure: Boolean(answer.confident), fact: answer.fact, events: answer.events.map(({ title, when, text, source }) => ({ title, when, text, source })),
    answers: points.map(({ kind, source, grade, quote }) => ({ kind, source, grade, quote: clean(kind, quote) })),
    closest: results.flatMap(({ key, rows }) => rows.filter(({ id }) => !quoted.has(id)).slice(0, limit)
      .map(({ source, grade, preview }) => ({ kind: key, source, grade, quote: clean(key, preview) }))).filter(wanted),
  };
}

let verses;
async function chapters() {
  needLibrary();
  verses ??= JSON.parse(await readFile(join(folder, "quran/verses.json")));
  return verses;
}
const most = 50;
/** "2:255", "2:255-257" or a whole surah such as "112". */
export async function quran({ place }) {
  const all = await chapters();
  const [, surah, from, to] = String(place ?? "").trim().match(/^(\d{1,3})(?::(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/)?.map((n) => n && Number(n)) || [];
  const chapter = all[surah - 1];
  if (!chapter) throw new Problem("Give a place such as 2:255, 2:255-257 or 112. Surahs run from 1 to 114.");
  const first = from ?? 1, last = to ?? from ?? chapter.length;
  if (first < 1 || last < first || last > chapter.length) throw new Problem(`Surah ${surah} has ayahs 1 to ${chapter.length}.`);
  if (last - first >= most) throw new Problem(`Ask for at most ${most} ayahs at a time. Surah ${surah} has ${chapter.length}.`);
  return chapter.slice(first - 1, last).map(([arabic, english, urdu], i) => ({
    place: surah + ":" + (first + i), arabic: quranMarks(arabic), english: withoutNoteMarks(english), urdu: withoutNoteMarks(urdu),
  }));
}

export async function hadith({ book, number }) {
  needLibrary();
  if (!Object.hasOwn(books, book)) throw new Problem("Choose a collection: " + Object.keys(books).join(", ") + ".");
  const refs = JSON.parse(gunzipSync(await readFile(join(folder, "hybrid/refs.bin"))));
  const id = refs[book]?.find((entry) => entry[1] === String(number).trim())?.[0];
  if (id === undefined) throw new Problem(`${books[book][1]} has no hadith numbered ${number} in this edition.`);
  const [, source, title, body, info] = await row(id);
  return { source, title, grade: authority(source, info).grade, gradings: info, text: body };
}

const partLength = 12000;
/** Ibn Kathir's commentary on one ayah, in parts because some are very long. */
export async function tafsir({ place, part = 1 }) {
  const [ayah] = await quran({ place });
  const [surah, number] = ayah.place.split(":").map(Number);
  const [first, last] = (await read("bounds")).Tafsir;
  for (let id = first; id <= last; id++) {
    const [, source, title, body] = await row(id);
    const range = source.match(/^Ibn Kathir · (\d+):(\d+)(?:[–-](\d+))?/)?.slice(1).map(Number);
    if (!range || range[0] !== surah || number < range[1] || number > (range[2] || range[1])) continue;
    const parts = Math.ceil(body.length / partLength);
    if (part < 1 || part > parts) throw new Problem(`This commentary has ${parts} part${parts > 1 ? "s" : ""}.`);
    return { source, title, part, parts, text: body.slice((part - 1) * partLength, part * partLength) };
  }
  throw new Problem(`The library has no Ibn Kathir commentary for ${ayah.place}.`);
}

/** Calculated on this device. No library or internet is needed. */
export function prayerTimes({ latitude, longitude, date, method = "MuslimWorldLeague", hanafi = false, timezone }) {
  const now = new Date();
  const [year, month, dayOfMonth] = date ? String(date).match(/^(\d{4})-(\d\d)-(\d\d)$/)?.slice(1).map(Number) || [] : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const day = new Date(year, month - 1, dayOfMonth, 12);
  if (day.getMonth() !== month - 1) throw new Problem("Write the date as YYYY-MM-DD.");
  if (!Object.hasOwn(calculationMethods, method)) throw new Problem("Choose a method: " + Object.keys(calculationMethods).join(", ") + ".");
  const { times, sunrise, bearing } = schedule({ coords: [latitude, longitude], method, hanafi }, day);
  if (!times) throw new Problem("Give a latitude from -90 to 90 and a longitude from -180 to 180.");
  let clock;
  try {
    clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: timezone });
  } catch {
    throw new Problem("Write the timezone like Europe/London.");
  }
  const show = (time) => validPrayerTime(time) ? clock.format(time) : "not available here";
  return {
    date: [year, String(month).padStart(2, "0"), String(dayOfMonth).padStart(2, "0")].join("-"),
    timezone: clock.resolvedOptions().timeZone, method: calculationMethods[method], asr: hanafi ? "Hanafi" : "Standard",
    times: { Fajr: show(times[0]), Sunrise: show(sunrise), ...Object.fromEntries(names.slice(1).map((name, i) => [name, show(times[i + 1])])) },
    qibla: Math.round(bearing) + "° from north",
  };
}
