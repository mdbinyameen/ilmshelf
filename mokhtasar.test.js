import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import mokhtasars from "./tools/mokhtasar.json" with { type: "json" };

const folder = new URL("./public/", import.meta.url), file = (lang) => new URL(`tafsir/mokhtasar/${lang}.bin`, folder);
test("every short tafsir has one text for each ayah, and only the listed ones are hidden", { skip: !existsSync(file("fr")) && "library not built" }, () => {
  const quran = JSON.parse(readFileSync(new URL("quran/verses.json", folder)));
  const { mokhtasar: hidden } = JSON.parse(readFileSync(new URL("./tools/text-corrections.json", import.meta.url)));
  for (const { key, lang } of mokhtasars) {
    const chapters = JSON.parse(gunzipSync(readFileSync(file(lang))));
    assert.deepEqual(chapters.map((texts) => texts.length), quran.map((ayahs) => ayahs.length), key);
    assert.deepEqual(chapters.flatMap((texts, i) => texts.flatMap((text, j) => text ? [] : [`${i + 1}:${j + 1}`])), hidden[key] ?? [], key);
  }
});
