import test from "node:test";
import assert from "node:assert/strict";
import { askedPrayers } from "./prayer-question.js";

test("only questions about the clock get today's times", () => {
  for (const [query, expected] of [["when does fajr end", [0]], ["what time is maghrib today", [3]], ["isha ka waqt kab tak hai", [4]],
    ["عشاء کا وقت کب تک ہے", [4]], ["when is next prayer", "next"], ["prayer times", [0, 1, 2, 3, 4]], ["sehri time", [0]]])
    assert.deepEqual(askedPrayers(query), expected, query);
  for (const query of ["how many rakats in isha", "when was the prophet born", "last prophet", "who is allah", "virtues of fajr", "when should I pay zakat"])
    assert.equal(askedPrayers(query), null, query);
});
