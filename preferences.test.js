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
