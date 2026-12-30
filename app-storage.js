import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const key = "ilmshelf.state.v1";
const profileKeys = [
  "appearance", "feedTopics", "prayers", "nur.saved", "nur.pages", "nur.reading",
  "nur.quiz", "nur.pageColor", "nur.quranPageColor", "nur.quranStudyMode",
  "nur.size", "nur.language", "nur.urdu", "nur.translations", "nur.selectedHadith", "nur.glass",
];
const globalKeys = [
  "profiles", "activeProfile", "nur.deviceWatchReports", "nur.deviceWatchReportsHiddenBefore", "nur.setup", "nur.usage", "nur.touch",
];

export class DamagedStorage extends Error {}

/** Earlier versions kept the same data in the web view, where a deleted profile would stay behind. */
function clearLegacy() {
  try {
    for (const name of Object.keys(localStorage))
      if (globalKeys.includes(name) || profileKeys.some((key) => name === key || name.endsWith("." + key))) localStorage.removeItem(name);
  } catch {} // Tried again at the next start.
}

let records;
let persisted;
let pending = Promise.resolve();

export async function initializeStorage() {
  if (!Capacitor.isNativePlatform()) return;
  const { value } = await Preferences.get({ key });
  if (value !== null) {
    let stored;
    try { stored = JSON.parse(value); } catch {}
    if (!stored || Array.isArray(stored) || typeof stored !== "object" ||
        Object.values(stored).some((item) => typeof item !== "string")) {
      throw new DamagedStorage("Invalid IlmShelf device storage");
    }
    records = persisted = stored;
    clearLegacy();
    return;
  }

  const legacy = globalThis.localStorage;
  let profiles = {};
  try { profiles = JSON.parse(legacy.getItem("profiles")) || {}; } catch {}
  const keys = new Set([...globalKeys, ...profileKeys]);
  for (const id of Object.keys(profiles)) {
    if (id === "default") continue;
    for (const suffix of profileKeys) keys.add(id + "." + suffix);
  }
  const migrated = Object.fromEntries(
    [...keys].map((name) => [name, legacy.getItem(name)]).filter(([, item]) => item !== null),
  );
  await Preferences.set({ key, value: JSON.stringify(migrated) });
  records = persisted = migrated;
  clearLegacy();
}

/** Starts again with empty data. The damaged text is set aside, not erased. */
export async function resetDamagedStorage() {
  const { value } = await Preferences.get({ key });
  await Preferences.set({ key: key + ".damaged", value: value ?? "" });
  await Preferences.set({ key, value: "{}" });
}

/** True in a new install of the app, before anything has been saved. */
export const isNewInstall = () => Boolean(records) && !Object.keys(records).length;

export function readStorage(name) {
  return records ? (Object.hasOwn(records, name) ? records[name] : null) : localStorage.getItem(name);
}

function writeBrowser(changes) {
  const saved = [];
  try {
    for (const [name, value] of Object.entries(changes)) {
      const previous = readStorage(name);
      if (value === null) localStorage.removeItem(name);
      else localStorage.setItem(name, value);
      saved.push([name, previous]);
    }
  } catch (error) {
    for (const [name, value] of saved.reverse()) {
      if (value === null) localStorage.removeItem(name);
      else localStorage.setItem(name, value);
    }
    throw error;
  }
}

export function writeStorage(changes) {
  if (!records) {
    writeBrowser(changes);
    return Promise.resolve();
  }

  const next = { ...records };
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) delete next[name];
    else next[name] = value;
  }
  records = next;
  const save = pending.catch(() => {}).then(async () => {
    await Preferences.set({ key, value: JSON.stringify(next) });
    persisted = next;
  });
  pending = save;
  save.catch(() => {
    // A later write includes this one. Only revert if there is no successor.
    if (records === next) records = persisted;
    window.dispatchEvent(new Event("ilmshelfStorageError"));
  });
  return save;
}

export function setStorage(name, value) {
  return writeStorage({ [name]: value });
}

/** Everything saved for one added profile. The first profile has no prefix, so it is never matched. */
export function profileRecords(id) {
  const names = records ? Object.keys(records) : Object.keys(localStorage);
  return names.filter((name) => name.startsWith(id + "."));
}
