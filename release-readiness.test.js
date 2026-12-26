import assert from "node:assert/strict";
import test from "node:test";
import { Capacitor } from "@capacitor/core";
import { decryptBackup, encryptBackup, unlockBackup } from "./backup-encryption.js";
import { upcomingPrayerReminders } from "./prayer-reminders.js";

test("encrypted backups restore Unicode and require the original passphrase", async () => {
  const text = JSON.stringify({ name: "الفاتحة", records: ["Fajr"] });
  const passphrase = "quiet morning reading";
  const encrypted = await encryptBackup(text, passphrase);
  const second = await encryptBackup(text, passphrase);
  assert.notEqual(encrypted, second);
  assert.doesNotMatch(encrypted, /Fajr|الفاتحة/);
  assert.equal(await decryptBackup(JSON.parse(encrypted), passphrase), text);
  await assert.rejects(decryptBackup(JSON.parse(encrypted), "different passphrase"));
  // A phone keyboard adds a capital or a space, now or when the backup was made.
  for (const typed of ["Quiet morning reading", "quiet morning reading ", " Quiet morning reading "])
    assert.equal(await unlockBackup(JSON.parse(encrypted), typed), text);
  assert.equal(await unlockBackup(JSON.parse(await encryptBackup(text, "Quiet morning reading ")), passphrase), text);
  await assert.rejects(unlockBackup(JSON.parse(encrypted), "quiet morning readings"));
});

test("prayer reminders use future valid times and fit into the phone notification limit", () => {
  const now = new Date("2026-06-21T10:00:00Z");
  const entries = upcomingPrayerReminders({ coords: [51.5, -0.12] }, now);
  assert.ok(entries.length >= 45 && entries.length <= 50);
  assert.ok(entries.every(({ schedule }) => schedule.at > now));
  assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length);
  assert.ok(entries.every(({ isExactNotification }) => !isExactNotification));
  assert.ok(upcomingPrayerReminders({ coords: [51.5, -0.12] }, now, true).every((each) => each.isExactNotification && each.extra.exact));
  const more = upcomingPrayerReminders({ coords: [51.5, -0.12], extraReminders: ["Tahajjud", "Chasht"] }, now);
  assert.ok(more.length <= 60 && more.some(({ title }) => title === "Tahajjud") && !more.some(({ title }) => title === "Ishraq"));
  assert.equal(new Set(more.map(({ id }) => id)).size, more.length);
  assert.deepEqual(upcomingPrayerReminders({ coords: ["bad", 0], extraReminders: ["Ishraq"] }, now), []);
  const polar = upcomingPrayerReminders({ coords: [69.65, 18.96] }, now);
  assert.ok(polar.length < entries.length && polar.every(({ schedule }) => schedule.at > now));
});

test("native migration retains legacy profiles and subsequent writes use native preferences", async () => {
  // Use an isolated module after registering a fake native bridge.
  Capacitor.isNativePlatform = () => true;
  Capacitor.PluginHeaders = [{ name: "Preferences", methods: [
    { name: "get", rtype: "promise" }, { name: "set", rtype: "promise" },
  ] }];
  const legacy = new Map([
    ["activeProfile", "child"],
    ["profiles", '{"default":"Me","child":"Reader"}'],
    ["child.nur.saved", '["ayah"]'],
    ["prayers", '{"logs":{}}'],
    ["other-site-state", "ignore"],
  ]);
  globalThis.localStorage = new Proxy({}, {
    ownKeys: () => [...legacy.keys()],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    get: (_, method) => ({ getItem: (key) => legacy.get(key) ?? null, removeItem: (key) => legacy.delete(key) })[method],
  });
  let native = null;
  Capacitor.nativePromise = async (_plugin, method, { value }) => {
    if (method === "get") return { value: native };
    native = value;
  };

  const { initializeStorage, readStorage, writeStorage } = await import("./app-storage.js");
  await initializeStorage();
  assert.equal(readStorage("activeProfile"), "child");
  assert.equal(readStorage("child.nur.saved"), '["ayah"]');
  assert.equal(readStorage("other-site-state"), null);
  // The old copy goes once it is moved, and also on a phone where an earlier version left it.
  assert.deepEqual([...legacy.keys()], ["other-site-state"]);
  legacy.set("child.nur.saved", "left behind");

  await Promise.all([
    writeStorage({ "child.nur.saved": '["new-ayah"]' }),
    writeStorage({ prayers: '{"logs":{"example":true}}' }),
  ]);
  await initializeStorage();
  assert.deepEqual([...legacy.keys()], ["other-site-state"]);
  assert.equal(readStorage("child.nur.saved"), '["new-ayah"]');
  assert.equal(readStorage("prayers"), '{"logs":{"example":true}}');
});
