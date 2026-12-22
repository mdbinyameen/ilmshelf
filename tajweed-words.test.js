import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { tajweedWords } from "./tajweed-words.js";

const generatedAssets = { skip: process.env.ILMSHELF_CORE_TESTS === "1" && "Requires the generated library" };
test("all study words have morphology and Tajweed preserves every character and rule", generatedAssets, () => {
  let count = 0;
  for (let s = 1; s <= 114; s++) {
    const rows = JSON.parse(gunzipSync(readFileSync(`public/study/${s}.bin`)));
    rows.forEach(([segments, words], i) => {
      const key = s + ":" + (i + 1);
      for (const [, , tags, morphology] of words) {
        assert.ok(tags.length && tags.length === morphology.length, key);
        count++;
      }
      if (!segments.length) return assert.equal(key, "32:3");
      const groups = tajweedWords(segments, words);
      assert.equal(groups?.length, words.length, key);
      const expand = (spans) =>
        spans.flatMap(([rule, text]) => [...text].map((c) => rule + "|" + c));
      assert.deepEqual(expand(groups.flat(2)), expand(segments), key);
    });
  }
  assert.equal(count, 77429);
});
