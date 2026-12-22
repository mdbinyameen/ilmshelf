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
const defaults = {
  "nur.saved": [],
  "nur.pages": [],
  "nur.reading": null,
  prayers: { logs: {} },
};

export function readPreference(key, fallback, valid) {
  try {
    const raw = localStorage.getItem(key);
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
  const { logs, drafts } = readPrayers(scope);
  records.prayers = { logs, drafts };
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
    !backupKeys.every((key) => shapes[key](backup.records[key]))
  ) {
    throw new Error("This file is not a supported IlmShelf profile backup.");
  }
  const records = Object.fromEntries(
    backupKeys.map((key) => [key, backup.records[key]]),
  );
  records.prayers = {
    logs: records.prayers.logs || {},
    drafts: records.prayers.drafts || {},
  };
  return records;
}

export function restoreProfileBackup(scope, records) {
  const updated = [];
  try {
    for (const key of backupKeys) {
      const storageKey = scope(key);
      const old = localStorage.getItem(storageKey);
      const value =
        key === "prayers"
          ? { ...readPrayers(scope), ...records.prayers }
          : records[key];
      localStorage.setItem(storageKey, JSON.stringify(value));
      updated.push([storageKey, old]);
    }
  } catch (error) {
    for (const [key, value] of updated.reverse()) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    throw error;
  }
}
