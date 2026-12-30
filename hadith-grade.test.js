import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { gradeLine } from "./hadith-grade.js";

test("a hadith shows its gradings, and says when there are none", () => {
  assert.equal(gradeLine("Jami at-Tirmidhi", "Al-Albani — Sahih · Bashar Awad Maarouf — Hasan"), "Grading: Al-Albani: Sahih · Bashar Awad Maarouf: Hasan");
  assert.match(gradeLine("Sunan Ibn Majah", "Al-Albani — Mawdu"), /^Grading: Graded weak · Al-Albani: Mawdu$/);
  assert.equal(gradeLine("Sunan Ibn Majah", undefined), "This source gives no grading for this hadith.");
  assert.match(gradeLine("Sahih Muslim"), /^From Sahih Muslim/);
});

const file = (book) => new URL(`./public/research/grades-${book}.bin`, import.meta.url);
test("the packed gradings are the source's own", { skip: !existsSync(file("nasai")) && "library not built" }, () => {
  const read = (book) => JSON.parse(gunzipSync(readFileSync(file(book))));
  // Ibn Majah 21 is graded Mawdu, so it must never look sound.
  assert.match(gradeLine("Sunan Ibn Majah", read("ibnmajah")["21"]), /Graded weak · Al-Albani: Mawdu/);
  for (const book of ["abudawud", "tirmidhi", "nasai", "ibnmajah"])
    for (const [number, grade] of Object.entries(read(book))) assert.match(grade, /^[^—]+ — ./, book + " " + number);
});
