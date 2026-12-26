import test from "node:test";
import assert from "node:assert/strict";
import { namesOfAllah } from "./names-of-allah.js";
import { hadith, libraryReady, quran } from "./agent/library.js";

// Letters only. Long vowels and doubled letters are written differently in the Quran and in the hadith.
const bare = (text) => text.replace(/ٱ/g, "ا").replace(/[ؤئء]/g, "").replace(/[أإآاٰى]/g, "").replace(/[^\u0621-\u064a]/g, "").replace(/ـ/g, "").replace(/(.)\1+/g, "$1");
const stem = (arabic) => bare(arabic.replace(/^ال(?=.)/, "")).replace(/ي$/, "");

test("the 99 names follow Tirmidhi 3507, and each ayah has the word", { skip: !libraryReady() }, async () => {
  assert.equal(namesOfAllah.length, 99);
  assert.equal(new Set(namesOfAllah.map((n) => n.name)).size, 99);
  assert.ok(namesOfAllah.every((n) => n.english && n.urdu));
  const list = bare((await hadith({ book: "tirmidhi", number: 3507 })).text);
  let at = list.indexOf(bare("الله الذي"));
  for (const { arabic, name, ayah, related, word } of namesOfAllah) {
    const found = list.indexOf(stem(arabic), at - 1); // a name can share its first letter with the end of the last one
    assert.ok(found >= 0 && found - at < (name === "Ar-Rahman" ? 24 : 6), name + " is out of order or misspelt");
    at = found + stem(arabic).length;
    if (ayah) assert.ok(bare((await quran({ place: ayah.join(":") }))[0].arabic).includes(stem(arabic)), `${name} is not in ${ayah.join(":")}`);
    if (related) assert.ok(bare((await quran({ place: related.join(":") }))[0].arabic).includes(bare(word)), `${word} is not in ${related.join(":")}`);
  }
});
