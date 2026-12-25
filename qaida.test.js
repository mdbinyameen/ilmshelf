import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { letters, qaida } from "./qaida.js";

const file = "public/quran/verses.json";
test("the qaida has 28 letters and every cell says how it is read", () => {
  assert.equal(new Set(letters.map(({ ar }) => ar)).size, 28);
  for (const { title, notes, groups = [], words, fatihah } of qaida) {
    assert.ok(notes.length && (groups.length || words || fatihah), title);
    for (const cell of [...groups.flatMap((group) => group.cells), ...(words || [])]) assert.ok(cell.ar && cell.say, title + " " + JSON.stringify(cell));
  }
});
test("every example word is in the Quran exactly as written", { skip: !existsSync(file) && "library not built" }, () => {
  const text = " " + JSON.parse(readFileSync(file, "utf8")).flat().map(([arabic]) => arabic.replace(/[\u06d6-\u06dc\u06de\u06e9]/g, "").replace(/\s+/g, " ").trim()).join(" ") + " ";
  const missing = qaida.flatMap(({ words = [] }) => words || []).filter(({ ar }) => !text.includes(" " + ar + " ")).map(({ ar }) => ar);
  assert.deepEqual(missing, []);
});
