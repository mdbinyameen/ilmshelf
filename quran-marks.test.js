import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { normalizeArabic } from "./features/quran-ai/core.js";
import { likeVerse, quranMarks } from "./quran-marks.js";
import { fold } from "./text-normalization.js";

const file = (name) => new URL("./public/" + name, import.meta.url);

test("a joined tanwin gets the mark that Amiri draws, and searches the same", () => {
  assert.equal(quranMarks("مَالٗا خَيۡرٞ شَهۡرٖ"), "مَالࣰا خَيۡرࣱ شَهۡرࣲ");
  for (const same of [fold, normalizeArabic]) assert.equal(same("مَالࣰا خَيۡرࣱ"), same("مَالًا خَيۡرٌ"));
});

test("Tajweed colours and words lie on the published text of every ayah", { skip: !existsSync(file("quran/verses.json")) }, () => {
  const verses = JSON.parse(readFileSync(file("quran/verses.json")));
  const left = { colours: [], words: [] };
  verses.forEach((chapter, s) => {
    const study = JSON.parse(gunzipSync(readFileSync(file(`study/${s + 1}.bin`))));
    chapter.forEach(([verse], a) => {
      const [segments, words] = study[a];
      for (const [name, pieces] of [["colours", segments.map(([, part]) => part)], ["words", words.map(([word]) => word + " ")]]) {
        const cut = likeVerse(pieces, verse);
        if (cut) assert.equal(cut.join(""), quranMarks(verse), `${s + 1}:${a + 1}`);
        else left[name].push(`${s + 1}:${a + 1}`);
      }
    });
  });
  // The two editions divide or spell these differently, so they keep the text of the study data.
  assert.deepEqual(left, { colours: ["2:72", "7:46"], words: ["2:72", "17:107", "56:23", "108:1"] });
});

test("the sample verse on the setup page is the app's own first verse", { skip: process.env.ILMSHELF_CORE_TESTS === "1" && "Requires the generated library" }, () => {
  const [, sample] = readFileSync(new URL("./Welcome.jsx", import.meta.url), "utf8").match(/quranMarks\("([^"]+)"\)/);
  const first = (value) => (typeof value === "string" ? value : first(Object.values(value)[0]));
  assert.equal(sample, first(JSON.parse(readFileSync(new URL("./public/quran/verses.json", import.meta.url), "utf8"))));
});
