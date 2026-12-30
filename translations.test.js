import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { buttonName, credit, editions, inLanguage, isUsual, mainTranslation, plainAyah, searchTranslation, secondTranslation, setTranslations, translationFor, translationsKey } from "./translations.js";

test("a choice that is unknown or missing falls back to the first translations", () => {
  setTranslations({ main: "tamil_baqavi", second: "french_rashid" });
  assert.deepEqual([mainTranslation().lang, secondTranslation().lang, translationFor("Urdu").lang, isUsual()], ["ta", "fr", "fr", false]);
  setTranslations({ main: "urdu_jalandhry", second: "" });
  assert.deepEqual([secondTranslation(), translationFor("Urdu").by, buttonName(mainTranslation())], [undefined, "Fateh Muhammad Jalandhry", "Urdu"]);
  assert.equal(credit(mainTranslation()), "Source: Tanzil.net · Fateh Muhammad Jalandhry");
  setTranslations({ main: "persian_ih", second: "persian_ih" });
  assert.deepEqual([inLanguage(mainTranslation()), secondTranslation()], [{ lang: "fa", dir: "rtl" }, undefined]);
  setTranslations({ main: "gone", second: "gone too" });
  assert.equal(translationsKey(), "english_rwwad/urdu_junagarhi");
  assert.ok(isUsual());
  assert.equal(credit(mainTranslation()), "Source: QuranEnc.com · Rowwad Translation Center, v1.0.22");
});
test("note marks and ayah numbers are hidden, and numbers in the text stay", () => {
  assert.equal(plainAyah("In the name of Allāh,[2] the Merciful.[3]", 1), "In the name of Allāh, the Merciful.");
  assert.equal(plainAyah("ধারক[১]। তাঁকে", 255), "ধারক। তাঁকে");
  assert.equal(plainAyah("255. அல்லாஹ்", 255, "tamil_baqavi"), "அல்லாஹ்");
  assert.equal(plainAyah("19. Over it", 30), "19. Over it");
  assert.equal(plainAyah("their number (19) only", 31, "english_hilali_khan"), "their number (19) only");
  assert.equal(plainAyah("അടുപ്പമുള്ളവരാകുന്നു.(7) നിങ്ങള്‍", 6, "malayalam_kunhi"), "അടുപ്പമുള്ളവരാകുന്നു. നിങ്ങള്‍");
  assert.equal(plainAyah("アッラー*の御名", 1, "japanese_saeedsato"), "アッラーの御名");
});
test("words are found in any script", () => {
  const rows = [[["", "忍耐と礼拝によって"], ["", "La patience et la prière"], ["", "பொறுமை கொண்டு"]]];
  assert.deepEqual(["忍耐", "PRIERE patience", "பொறுமை", "!", "zzz"].map((q) => searchTranslation(rows, q).map(({ ayah }) => ayah)), [[1], [2], [3], [], []]);
});
const folder = new URL("./public/quran/", import.meta.url);
test("every packed translation has the same ayahs as the Quran text", { skip: !existsSync(new URL("translations/english_saheeh.bin", folder)) && "library not built" }, () => {
  const verses = JSON.parse(readFileSync(new URL("verses.json", folder)));
  for (const { key } of editions) {
    if (["english_rwwad", "urdu_junagarhi"].includes(key)) continue;
    const chapters = JSON.parse(gunzipSync(readFileSync(new URL(`translations/${key}.bin`, folder))));
    assert.deepEqual(chapters.map((chapter) => chapter.length), verses.map((chapter) => chapter.length), key);
    for (const [i, chapter] of chapters.entries()) for (const [j, text] of chapter.entries()) {
      const plain = plainAyah(text, j + 1, key);
      assert.ok(plain && !/<[a-z/]|\[\p{Nd}+\]|�/iu.test(plain), `${key} ${i + 1}:${j + 1} ${plain}`);
    }
  }
});
