import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  trees,
  observed,
  conjugationTable,
  verbClass,
} from "./grammar-engine.js";

test("all study tree links resolve without cycles and cover the verse", () => {
  for (const [key, links] of Object.entries(trees)) {
    const [s, a] = key.split(":");
    const words = JSON.parse(
      gunzipSync(readFileSync("public/study/" + s + ".bin")),
    )[a - 1][1];
    assert.equal(links.length, words.length, key);
    for (let i = 1; i <= links.length; i++) {
      const seen = new Set();
      for (let j = i; j !== 0; j = links[j - 1][0]) {
        assert.ok(links[j - 1]?.[1] && !seen.has(j), key);
        seen.add(j);
      }
    }
  }
});
test("weak and augmented paradigms distinguish gender, person and short stems", () => {
  assert.equal(verbClass("مدد"), "Doubled root");
  assert.equal(verbClass("قلق"), "Sound root");
  assert.match(verbClass("وقي"), /Separated/);
  assert.deepEqual(conjugationTable("قول", "I")[3], [
    "هي",
    "قَالَتْ",
    "تَقُولُ",
    "—",
  ]);
  assert.equal(conjugationTable("قول", "I")[6][3], "قُلْ");
  assert.equal(conjugationTable("هدي", "I")[6][3], "اِهْدِ");
  assert.equal(conjugationTable("وعد", "I")[6][3], "عِدْ");
  assert.equal(conjugationTable("قوم", "IV")[6][3], "أَقِمْ");
  assert.equal(conjugationTable("عون", "X")[12][2], "نَسْتَعِينُ");
  assert.equal(conjugationTable("علم", "II")[0][1], "عَلَّمَ");
  assert.deepEqual(conjugationTable("وقي", "VIII"), []);
});
test("attested forms keep verse coordinates and exclude other forms and participles", () => {
  const notes = JSON.parse(
    gunzipSync(readFileSync("public/study/word-notes.bin")),
  );
  const forms = observed(notes, "عون", "X");
  assert.ok(
    forms.some((r) => r.locations.some((p) => p.join(":") === "1:5:4")),
  );
  assert.ok(
    forms.every(
      (r) => r.features.includes("(X)") && !r.features.includes("PCPL"),
    ),
  );
});
