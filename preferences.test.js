import assert from "node:assert/strict";
import test from "node:test";
import {
  parseProfileBackup,
  profileBackup,
  readPrayers,
  restoreProfileBackup,
} from "./preferences.js";

test("profile backups preserve records and exclude location and other profiles", () => {
  const logs = { "2026-12-22": [{ name: "Fajr", type: "Fard", count: 2 }] };
  const storage = new Map([
    ["source.prayers", JSON.stringify({ logs, coords: [51.51, -0.12] })],
    ["source.nur.saved", JSON.stringify(["first-card"])],
    ["target.prayers", JSON.stringify({ coords: [5, 5], logs: {} })],
    ["nur.deviceWatchReports", JSON.stringify([{ id: "watch" }])],
  ]);
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const source = (key) => "source." + key;
  const target = (key) => "target." + key;
  const backup = profileBackup(source);
  assert.doesNotMatch(backup, /coords|deviceWatchReports/);
  const records = parseProfileBackup(backup);
  restoreProfileBackup(target, records);
  assert.deepEqual(readPrayers(target).logs, logs);
  assert.deepEqual(readPrayers(target).coords, [5, 5]);
  assert.equal(storage.get("target.nur.saved"), '["first-card"]');
  assert.throws(() =>
    parseProfileBackup(backup.replace('"Fajr"', '"Unknown"')),
  );
  storage.set("target.prayers", "broken JSON");
  assert.deepEqual(readPrayers(target).logs, {});
  assert.equal(storage.get("target.prayers"), "broken JSON");
});

test("profile backups carry Arabic learning progress and still accept older files", () => {
  const course = { done: [1, 2], cards: { "كتاب": { gap: 1, due: 5 } }, pace: 3 };
  const review = [{ id: "2:255", due: 5, interval: 2 }];
  const storage = new Map([
    ["source.quran.course", JSON.stringify(course)],
    ["source.quran.review", JSON.stringify(review)],
  ]);
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const backup = profileBackup((key) => "source." + key);
  restoreProfileBackup((key) => "target." + key, parseProfileBackup(backup));
  assert.deepEqual(JSON.parse(storage.get("target.quran.course")), course);
  assert.deepEqual(JSON.parse(storage.get("target.quran.review")), review);

  const older = JSON.parse(backup);
  delete older.records["quran.course"];
  delete older.records["quran.review"];
  restoreProfileBackup((key) => "target." + key, parseProfileBackup(JSON.stringify(older)));
  assert.deepEqual(JSON.parse(storage.get("target.quran.course")), course);
  older.records["quran.course"] = { done: "all" };
  assert.throws(() => parseProfileBackup(JSON.stringify(older)));
});

test("profile backups carry settings, without the location, and ignore unknown values", () => {
  const settings = { appearance: "Dark", "nur.glass": "Clear", "nur.urdu": "Roman", "nur.size": 1.2, "nur.quranOptions": ["ayah", "urdu"], feedTopics: [0, 5] };
  const storage = new Map(Object.entries(settings).map(([key, value]) => ["source." + key, JSON.stringify(value)]));
  storage.set("source.prayers", JSON.stringify({ logs: {}, coords: [51.51, -0.12], method: "Karachi", hanafi: true, reminders: true }));
  storage.set("source.nur.autoBackup", JSON.stringify({ key: "secret" }));
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const backup = profileBackup((key) => "source." + key);
  assert.doesNotMatch(backup, /coords|51\.51|reminders|secret|autoBackup/);
  const changed = JSON.parse(backup);
  changed.records["nur.glass"] = "Invisible";
  changed.records.other = "x";
  restoreProfileBackup((key) => "target." + key, parseProfileBackup(JSON.stringify(changed)));
  for (const key of Object.keys(settings))
    assert.deepEqual(JSON.parse(storage.get("target." + key) ?? "null"), key === "nur.glass" ? null : settings[key], key);
  assert.deepEqual(readPrayers((key) => "target." + key), { logs: {}, drafts: {}, method: "Karachi", hanafi: true });
  assert.equal(storage.has("target.other"), false);
});
