import assert from "node:assert/strict";
import test from "node:test";
import { Capacitor } from "@capacitor/core";
import { editions } from "./translations.js";

test("nothing is counted before the choice is seen or after a no, and only fixed names are sent", async () => {
  const stored = new Map(), calls = [];
  globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) };
  Capacitor.getPlatform = () => "android";
  Capacitor.PluginHeaders = [{ name: "UsageCounts", methods: ["state", "count", "stop"].map((name) => ({ name, rtype: "promise" })) }];
  Capacitor.nativePromise = async (_plugin, method, options) => { calls.push([method, options]); return method === "state" ? { available: true } : {}; };
  const counts = () => calls.filter(([method]) => method === "count").map(([, options]) => options);
  const { canCount, chooseUsage, countTab, finishSetup, keepUsageChoice, noticeSeen, usageChoice, usageCounts } = await import("./usage.js");

  await keepUsageChoice();
  await countTab(8);
  assert.equal(usageChoice(), null);
  assert.deepEqual(counts(), []);
  assert.equal(calls.filter(([method]) => method === "stop").length, 1);

  await chooseUsage(true);
  await countTab("search");
  await countTab("quran/2:255"); // not a section
  assert.deepEqual(counts(), [
    { tab: "quran", translation: "english_rwwad", second: "urdu_junagarhi" },
    { tab: "search", translation: "english_rwwad", second: "urdu_junagarhi" },
  ]);

  await chooseUsage(false);
  await countTab(5);
  assert.equal(usageChoice(), "off");
  assert.equal(calls.at(-1)[0], "stop");
  assert.equal(counts().length, 2);

  // A no stays a no, whatever is skipped later.
  finishSetup(); noticeSeen(); await keepUsageChoice();
  assert.equal(usageChoice(), "off");
  // An unanswered notice counts from the next start, an unanswered setup at once.
  await canCount();
  stored.clear();
  noticeSeen();
  await countTab(4);
  assert.deepEqual([usageChoice(), counts().length], [null, 2]);
  await keepUsageChoice();
  assert.equal(usageChoice(), "on");
  stored.clear();
  finishSetup();
  assert.equal(usageChoice(), "on");
  // The phone accepts only names like these, up to 36 letters: Google Analytics cuts longer values.
  for (const { key } of editions) assert.match(key, /^[a-z0-9_-]{1,36}$/);
  for (const section of [0, 2, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14, "profiles", "search"]) assert.match(usageCounts(section).tab, /^[a-z]+$/);
});
