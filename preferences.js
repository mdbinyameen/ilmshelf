import { readStorage, writeStorage } from "./app-storage.js";
import { names, types } from "./prayer.js";

const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const dateKey = /^\d{4}-\d{2}-\d{2}$/;
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const place = (value) =>
  object(value) &&
  typeof value.id === "string" &&
  count(value.vi) &&
  count(value.at) &&
  value.at > 0 &&
  (value.ayah === undefined || (count(value.ayah) && value.ayah > 0)) &&
  (value.title === undefined || typeof value.title === "string") &&
  (value.study === undefined ||
    (object(value.study) &&
      (value.study.word === undefined || count(value.study.word))));
const prayerRow = (value) =>
  object(value) &&
  names.includes(value.name) &&
  types.includes(value.type) &&
  count(value.count) &&
  value.count > 0 &&
  (value.watchStart === undefined || count(value.watchStart));
const dateMap = (value, valid) =>
  object(value) &&
  Object.entries(value).every(
    ([day, item]) => dateKey.test(day) && valid(item),
  );
const prayerLogs = (value) =>
  dateMap(value, (rows) => Array.isArray(rows) && rows.every(prayerRow));
const draft = (value) =>
  object(value) &&
  (value.selected === undefined ||
    value.selected === "" ||
    names.includes(value.selected)) &&
  (value.type === undefined || types.includes(value.type)) &&
  (value.count === undefined || count(value.count));

const shapes = {
  "nur.saved": (value) =>
    Array.isArray(value) && value.every((id) => typeof id === "string"),
  "nur.pages": (value) => Array.isArray(value) && value.every(place),
  "nur.reading": (value) => value === null || place(value),
  prayers: (value) =>
    object(value) &&
    prayerLogs(value.logs || {}) &&
    (value.drafts === undefined || dateMap(value.drafts, draft)),
};
const backupKeys = Object.keys(shapes);
// Added after the first backup format, so older files may not have them.
const learningShapes = {
  "quran.course": (value) =>
    object(value) &&
    Array.isArray(value.done) && value.done.every(count) &&
    object(value.cards) &&
    Object.values(value.cards).every((card) =>
      object(card) && Number.isFinite(card.gap) && Number.isFinite(card.due)) &&
    [1, 2, 3, 5, 7].includes(value.pace),
  "quran.qaida": (value) => Array.isArray(value) && value.every(count),
  "quran.tajweed": (value) => Array.isArray(value) && value.every(count),
  "quran.review": (value) =>
    Array.isArray(value) &&
    value.every((item) =>
      object(item) && /^\d{1,3}:\d{1,3}$/.test(item.id) &&
      Number.isFinite(item.due) && Number.isFinite(item.interval)),
};
const oneOf = (...values) => (value) => values.includes(value);
const word = (value) => typeof value === "string" && value.length > 0 && value.length <= 40;
// How the app looks and reads. An unknown value is left out, never an error.
const settingShapes = {
  appearance: oneOf("System", "Light", "Dark"),
  "nur.glass": oneOf("Frosted", "Clear"),
  "nur.urdu": oneOf("Urdu", "Roman"),
  "nur.lessonLanguage": oneOf("English", "Urdu", "Roman"),
  "nur.pageColor": word,
  "nur.quranPageColor": word,
  "nur.quranOptions": (value) => Array.isArray(value) && value.length < 20 && value.every(word),
  "nur.size": (value) => Number.isFinite(value) && value >= 0.5 && value <= 3,
  "nur.language": word,
  "nur.tafsir": word,
  feedTopics: (value) => Array.isArray(value) && value.length < 20 && value.every(count),
  "quran.lens": object,
  "nur.paper": object,
};
// Kept beside the prayer log. The saved location and reminders are left out.
const prayerSettings = (value) => Object.fromEntries(
  Object.entries({ method: word, highLatitudeRule: word, hanafi: (on) => typeof on === "boolean" })
    .filter(([key, valid]) => valid(value?.[key])).map(([key]) => [key, value[key]]),
);
const defaults = {
  "nur.saved": [],
  "nur.pages": [],
  "nur.reading": null,
  prayers: { logs: {} },
};

export function readPreference(key, fallback, valid) {
  try {
    const raw = readStorage(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return (valid ? valid(value) : value !== null) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function readProfilePreference(scope, key, fallback) {
  return readPreference(
    scope(key),
    fallback,
    shapes[key] ||
      (Array.isArray(fallback)
        ? Array.isArray
        : fallback && typeof fallback === "object"
          ? object
          : (value) => typeof value === typeof fallback),
  );
}

export function readPrayers(scope) {
  const stored = readPreference(scope("prayers"), {}, object);
  const logs = Object.fromEntries(
    Object.entries(object(stored.logs) ? stored.logs : {})
      .filter(([day, rows]) => dateKey.test(day) && Array.isArray(rows))
      .map(([day, rows]) => [day, rows.filter(prayerRow)]),
  );
  const drafts = Object.fromEntries(
    Object.entries(object(stored.drafts) ? stored.drafts : {}).filter(
      ([day, value]) => dateKey.test(day) && draft(value),
    ),
  );
  return { ...stored, logs, drafts };
}

export function profileBackup(scope) {
  const records = Object.fromEntries(
    backupKeys.map((key) => [
      key,
      readProfilePreference(scope, key, defaults[key]),
    ]),
  );
  const { logs, drafts, ...prayers } = readPrayers(scope);
  records.prayers = { logs, drafts, ...prayerSettings(prayers) };
  for (const [key, valid] of Object.entries({ ...learningShapes, ...settingShapes })) {
    const value = readPreference(scope(key), null, valid);
    if (value !== null) records[key] = value;
  }
  return JSON.stringify(
    { format: "IlmShelf profile backup", version: 1, records },
    null,
    2,
  );
}

export function parseProfileBackup(text) {
  const backup = JSON.parse(text);
  if (
    backup?.format !== "IlmShelf profile backup" ||
    backup.version !== 1 ||
    !object(backup.records) ||
    !backupKeys.every((key) => shapes[key](backup.records[key])) ||
    !Object.entries(learningShapes).every(([key, valid]) =>
      backup.records[key] === undefined || valid(backup.records[key]))
  ) {
    throw new Error("This file is not a supported IlmShelf profile backup.");
  }
  const records = Object.fromEntries(
    backupKeys.map((key) => [key, backup.records[key]]),
  );
  records.prayers = {
    logs: records.prayers.logs || {},
    drafts: records.prayers.drafts || {},
    ...prayerSettings(records.prayers),
  };
  for (const key of Object.keys(learningShapes)) {
    if (backup.records[key] !== undefined) records[key] = backup.records[key];
  }
  for (const [key, valid] of Object.entries(settingShapes)) {
    if (valid(backup.records[key])) records[key] = backup.records[key];
  }
  return records;
}

export function restoreProfileBackup(scope, records) {
  return writeStorage(Object.fromEntries(Object.keys(records).map((key) => [
    scope(key),
    JSON.stringify(key === "prayers" ? { ...readPrayers(scope), ...records.prayers } : records[key]),
  ])));
}
