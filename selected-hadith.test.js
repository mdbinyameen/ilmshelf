import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { languages, readSelected, selectedCards } from "./selected-hadith.js";

const folder = new URL("./public/hadith/selected/", import.meta.url);
const read = (name) => JSON.parse(gunzipSync(readFileSync(new URL(name + ".bin", folder))));
test("every language has its reports with the Arabic, topics and cards for Today", { skip: !existsSync(new URL("ar.bin", folder)) && "library not built" }, () => {
  const arabic = read("ar"), topics = read("topics");
  const { selected } = JSON.parse(readFileSync(new URL("./tools/text-corrections.json", import.meta.url)));
  assert.equal(languages.length, 16);
  for (const language of languages) {
    const book = readSelected(language, read(language.lang), arabic, topics);
    assert.match(book.version, /^v\d/);
    assert.ok(book.topics.length === 7 && book.topics.every(({ name }) => name), language.lang);
    assert.ok(book.reports.length > 200);
    for (const { id, title, text, grade, arabic } of book.reports) {
      const hidden = selected[language.lang]?.[id] ?? [];
      assert.deepEqual([!title, !text], [hidden.includes("title"), hidden.includes("hadith_text")], language.lang + " " + id);
      assert.ok(grade && /[\u0621-\u064a]/.test(arabic), language.lang + " " + id);
    }
    const cards = selectedCards(book);
    assert.ok(cards.length > 50, language.lang + " " + cards.length);
    assert.ok(cards.every((card) => book.reports.some(({ id, text }) => card.id === "selected-" + id && card.text === text)));
  }
});
