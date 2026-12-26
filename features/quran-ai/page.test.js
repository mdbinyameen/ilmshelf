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
test("a short ayah at the top of a page is listed", { skip }, () => {
  // Read from a photo of the first page of Juz 30.
  const found = match("جر يتسا لون عن لني\nالعظيرة الزى هم فيه\nمختلقون لا سيعلبون\nثم لا سيعلبون الم نجعل\nاه مهدا الجبال\nاليل لباما وجعذنا النهار");
  assert.deepEqual([found.sure, found.verses[0].surah, found.verses[0].ayah, found.verses.at(-1).surah], [true, 78, 1, 78]);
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
test("the ayah under the mark is chosen, not the longer one beside it", { skip }, () => {
  const text = (surah, ayah) => verses.find((verse) => verse.surah === surah && verse.ayah === ayah).arabic;
  // Short and long ayahs, one to a line. The mark is at 0.5.
  const lines = [2, 3, 4, 5, 6, 7].map((ayah) => text(1, ayah));
  const pointAt = (row, along = 0.5) => match([lines.join("\n")], [lines.map((_, i) => ({ down: 0.5 + (i - row) * 0.09, along }))]);
  for (const row of [1, 2, 3, 4]) {
    const { aimed, verse } = pointAt(row);
    assert.deepEqual([aimed, verse.surah, verse.ayah], [true, 1, row + 2]);
  }
  // Two ayahs on one line: the part of the line under the mark decides.
  const both = [text(78, 6) + " " + text(78, 7), text(78, 8) + " " + text(78, 9), text(78, 10) + " " + text(78, 11)];
  const at = (along) => match([both.join("\n")], [both.map((_, i) => ({ down: 0.4 + i * 0.1, along }))]).verse.ayah;
  assert.deepEqual([at(0.15), at(0.85)], [8, 9]);
  assert.equal(match([lines.join("\n")]).aimed, false);
  // The line under the mark was not read. The next line is not taken for it, but lines on both sides show what it holds.
  const without = (kept) => match([kept.map((i) => lines[i]).join("\n")], [kept.map((i) => ({ down: 0.5 + (i - 2) * 0.09, along: 0.5 }))]);
  assert.equal(without([3, 4, 5]).aimed, false);
  assert.deepEqual([without([0, 1, 3, 4, 5]).aimed, without([0, 1, 3, 4, 5]).verse.ayah], [true, 4]);
});
