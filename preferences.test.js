import assert from "node:assert/strict";
import test from "node:test";
import { parseProfileBackup, profileBackup, readPrayers, restoreProfileBackup } from "./preferences.js";

const ali = "6f1c2a34-0000-4000-8000-000000000001", own = (key) => key;
/** Stands for one phone. Values are stored as the app stores them. */
function phone(values = {}) {
  const storage = new Map(Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)]));
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  return { storage, saved: (key) => JSON.parse(storage.get(key) ?? "null") };
}
const restore = (text, names = { default: "Me" }, open = "default") => restoreProfileBackup(parseProfileBackup(text), names, open);
/** The older file, which held one profile and no name. */
const older = (records) => JSON.stringify({ format: "IlmShelf profile backup", version: 1, records });

test("a backup brings back every profile with its name and reading place", () => {
  const place = (at, ayah) => ({ id: "quran", vi: 0, at, ayah });
  phone({ "nur.reading": place(2, 28), [ali + ".nur.reading"]: place(5, 3), [ali + ".quran.qaida"]: [0, 1] });
  const backup = profileBackup({ default: "Sara", [ali]: "علی" }, ali);
  const { storage, saved } = phone({ "other.nur.saved": ["kept"] });
  restore(backup, { default: "Me", other: "Guest" });
  assert.deepEqual(saved("profiles"), { default: "Sara", other: "Guest", [ali]: "علی" });
  assert.equal(storage.get("activeProfile"), ali);
  assert.deepEqual([saved("nur.reading"), saved(ali + ".nur.reading")], [place(2, 28), place(5, 3)]);
  assert.deepEqual([saved(ali + ".quran.qaida"), saved("other.nur.saved")], [[0, 1], ["kept"]]);
  for (const change of [(b) => { b.profiles[1].id = "../x"; }, (b) => { b.profiles[1].id = "default"; }, (b) => { b.active = "gone"; }, (b) => { b.profiles[0].name = " "; }, (b) => { b.profiles = []; }]) {
    const wrong = JSON.parse(backup);
    change(wrong);
    assert.throws(() => parseProfileBackup(JSON.stringify(wrong)));
  }
});

test("profile backups keep prayer records and leave out location and watch reports", () => {
  const logs = { "2026-12-22": [{ name: "Fajr", type: "Fard", count: 2 }] };
  phone({ prayers: { logs, coords: [51.51, -0.12] }, "nur.saved": ["first-card"], "nur.deviceWatchReports": [{ id: "watch" }] });
  const backup = profileBackup({ default: "Me" }, "default");
  assert.doesNotMatch(backup, /coords|deviceWatchReports/);
  const { storage, saved } = phone({ prayers: { coords: [5, 5], logs: {} } });
  restore(backup);
  assert.deepEqual(readPrayers(own).logs, logs);
  assert.deepEqual(readPrayers(own).coords, [5, 5]);
  assert.deepEqual(saved("nur.saved"), ["first-card"]);
  assert.throws(() => parseProfileBackup(backup.replace('"Fajr"', '"Unknown"')));
  storage.set("prayers", "broken JSON");
  assert.deepEqual(readPrayers(own).logs, {});
  assert.equal(storage.get("prayers"), "broken JSON");
});

test("profile backups carry Arabic learning progress, and older files go to the open profile", () => {
  const course = { done: [1, 2], cards: { "كتاب": { gap: 1, due: 5 } }, pace: 3 };
  const review = [{ id: "2:255", due: 5, interval: 2 }];
  phone({ "quran.course": course, "quran.review": review });
  const [{ records }] = JSON.parse(profileBackup({ default: "Me" }, "default")).profiles;
  const { storage, saved } = phone();
  restore(older(records), { default: "Me", [ali]: "Ali" }, ali);
  assert.deepEqual([saved(ali + ".quran.course"), saved(ali + ".quran.review")], [course, review]);
  assert.ok(!storage.has("quran.course") && !storage.has("profiles") && !storage.has("activeProfile"));
  const { "quran.course": gone, "quran.review": left, ...before } = records;
  restore(older(before), { default: "Me", [ali]: "Ali" }, ali);
  assert.deepEqual(saved(ali + ".quran.course"), course);
  assert.throws(() => parseProfileBackup(older({ ...before, "quran.course": { done: "all" } })));
});

test("profile backups carry settings, without the location, and ignore unknown values", () => {
  const settings = { appearance: "Dark", "nur.glass": "Clear", "nur.urdu": "Roman", "nur.size": 1.2, "nur.quranOptions": ["ayah", "urdu"], feedTopics: [0, 5] };
  phone({ ...settings, prayers: { logs: {}, coords: [51.51, -0.12], method: "Karachi", hanafi: true, reminders: true }, "nur.autoBackup": { key: "secret" } });
  const backup = profileBackup({ default: "Me" }, "default");
  assert.doesNotMatch(backup, /coords|51\.51|reminders|secret|autoBackup/);
  const changed = JSON.parse(backup);
  Object.assign(changed.profiles[0].records, { "nur.glass": "Invisible", other: "x" });
  const { storage, saved } = phone();
  restore(JSON.stringify(changed));
  for (const key of Object.keys(settings)) assert.deepEqual(saved(key), key === "nur.glass" ? null : settings[key], key);
  assert.deepEqual(readPrayers(own), { logs: {}, drafts: {}, method: "Karachi", hanafi: true });
  assert.equal(storage.has("other"), false);
});
