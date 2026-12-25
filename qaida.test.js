import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { letters, qaida } from "./qaida.js";
import { moreWords } from "./qaida-words.js";

const file = "public/quran/verses.json";
test("the qaida has 28 letters and every cell says how it is read", () => {
  assert.equal(new Set(letters.map(({ ar }) => ar)).size, 28);
  for (const { title, notes, groups = [], words, more, fatihah } of qaida) {
    assert.ok(notes.length && (groups.length || words || fatihah), title);
    for (const cell of [...groups.flatMap((group) => group.cells), ...(words || []), ...(more || [])]) assert.ok(cell.ar && (cell.say || cell.note), title + " " + JSON.stringify(cell));
  }
});
test("every example word is in the Quran exactly as written", { skip: !existsSync(file) && "library not built" }, () => {
  const text = " " + JSON.parse(readFileSync(file, "utf8")).flat().map(([arabic]) => arabic.replace(/[\u06d6-\u06dc\u06de\u06e9]/g, "").replace(/\s+/g, " ").trim()).join(" ") + " ";
  // A shaddah on a first letter only joins it to the word before, so a word on its own may drop it.
  const alone = text.replace(/ (\p{L})([\u064b-\u0650]?)\u0651/gu, " $1$2");
  const missing = qaida.flatMap(({ words, more }) => [...(words || []), ...(more || [])]).filter(({ ar }) => !text.includes(" " + ar + " ") && !alone.includes(" " + ar + " ")).map(({ ar }) => ar);
  assert.deepEqual(missing, []);
});
test("no practice word is given twice in a step, and every list belongs to a step", () => {
  assert.equal(qaida.filter(({ more }) => more).length, Object.keys(moreWords).length);
  for (const { title, words, more = [] } of qaida) {
    const all = [...(words || []), ...(more || [])].map(({ ar }) => ar);
    assert.equal(new Set(all).size, all.length, title);
  }
});
