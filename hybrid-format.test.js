import test from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { findTerms, scoreOf, scoreTable } from "./hybrid-format.js";

test("reads word lists written by tools/search_format.py", () => {
  const shard = new Uint8Array(gunzipSync(Buffer.from("H4sIAAAAAAAC/5NiYGAQAuJEroLEkszUvORUroKixMrUIq4bW2+23Fh+YyXTh0UsjMwMjIyMrMwMa5h+7FNhYmZqYGRmYvzPCAC+yGhvPgAAAA==", "base64")));
  const words = { "صلاة": [0, 1, 300, 2, 598180, 255], prayer: [5, 1], patience: [0, 3, 1, 1, 2, 128], a: [70000, 1, 70001, 1] };
  assert.deepEqual(Object.fromEntries(findTerms(shard, [...Object.keys(words), "missing"])), words);
  for (const word of Object.keys(words)) assert.deepEqual(findTerms(shard, [word]).get(word), words[word]);
  assert.equal(findTerms(shard, ["missing"]).size, 0);
});

test("packed vectors give the same score as the numbers they hold", () => {
  const steps = [0.1, 0.2, 0.05, 0.1], question = [0.5, -0.25, 1, 0.75];
  const levels = [[-7, 7, 0, 3], [1, -2, 7, -7]];
  const codes = Uint8Array.from(levels.flatMap(([a, b, c, d]) => [(a + 7) | (b + 7) << 4, (c + 7) | (d + 7) << 4]));
  const table = scoreTable(question, steps);
  levels.forEach((level, id) => {
    const expected = level.reduce((sum, value, k) => sum + value * steps[k] * question[k], 0);
    assert.ok(Math.abs(scoreOf(codes, table, id, 2) - expected) < 1e-6);
  });
});
