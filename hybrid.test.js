import test from "node:test";
import assert from "node:assert/strict";
import { fold, originalIndex } from "./text-normalization.js";
import {
  searchTokens,
  termBucket,
  exactReference,
  fuseRanks,
  bm25,
} from "./hybrid-ranking.js";

test("normalizes Arabic vowels, Urdu spelling and three numeral sets", () => {
  assert.deepEqual(searchTokens("صَلَاة صلاة ٢۳ 23 PRAYER"), [
    "صلاة",
    "23",
    "prayer",
  ]);
  assert.deepEqual(exactReference("Quran ۲:٢٥٥"), {
    book: "quran",
    at: 2,
    ayah: 255,
  });
  assert.deepEqual(exactReference("Hadith ١٢a"), { label: "Hadith 12a" });
  assert.equal(termBucket("نماز", 512), 450);
});

test("hybrid ranking rewards agreement and rare lexical matches", () => {
  assert.deepEqual(
    fuseRanks([{ id: 1 }, { id: 2 }], [{ id: 3 }, { id: 2 }]),
    [2, 1, 3],
  );
  assert.ok(bm25(2, 10, 94, 100, 94) > bm25(2, 80, 94, 100, 94));
});

test("finds a normalized match at the same place in vowelled text", () => {
  const text = "قَالَ رَسُولُ ٱللَّهِ ﷺ إِنَّمَا ٱلْأَعْمَالُ بِٱلنِّيَّاتِ";
  const query = "بالنيات";
  const normalized = fold(text);
  const start = originalIndex(text, normalized, normalized.indexOf(fold(query)));
  assert.ok(fold(text.slice(start)).startsWith(fold(query)));
  assert.equal(originalIndex("plain text", "plain text", 6), 6);
});
