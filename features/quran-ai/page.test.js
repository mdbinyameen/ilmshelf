import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createPageMatcher } from "./page.js";

const file = new URL("../../public/quran/verses.json", import.meta.url);
const skip = !existsSync(file) && "library not built";
const verses = skip ? [] : JSON.parse(readFileSync(file)).flatMap((chapter, i) => chapter.map(([arabic], j) => ({ arabic, surah: i + 1, ayah: j + 1 })));
const match = createPageMatcher(verses);
// What the reader made of blurred pictures of printed Madani pages, with the ayahs on each page.
const readings = JSON.parse(readFileSync(new URL("./page-readings.json", import.meta.url)));

test("badly read lines of a printed page still give their place", { skip }, () => {
  for (const [page, text] of readings) {
    const found = match(text);
    assert.ok(found.likely, page[0]);
    assert.ok(page.includes(found.verse.surah + ":" + found.verse.ayah), page[0]);
  }
});
test("one stray line from far away does not stretch the page", { skip }, () => {
  const text = (surah, ayah) => verses.find((verse) => verse.surah === surah && verse.ayah === ayah).arabic;
  const found = match([text(77, 20), ...[8, 9, 10, 11, 12, 13, 14, 15].map((ayah) => text(78, ayah))].join("\n"));
  assert.deepEqual([found.verses[0], found.verses.at(-1)].map(({ surah, ayah }) => surah + ":" + ayah), ["78:8", "78:15"]);
});
test("the same letters out of order are nowhere in the Quran", { skip }, () => {
  for (const [page, text] of readings)
    assert.equal(match(text.split("\n").map((line) => [...line].sort().join("")).join("\n")).sure, false, page[0]);
  assert.equal(match("").likely, false);
  for (const nothing of [[], [""], ["", ""]]) assert.deepEqual([match(nothing).likely, match(nothing).verses], [false, []]);
});
