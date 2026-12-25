import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { lessonUrdu, lessonWords } from "./lesson-urdu.js";
import { qaida } from "./qaida.js";
import { afterMim, afterNun, alphabet, questions, taught, tajweed } from "./tajweed.js";
import { toRoman } from "./urdu-roman.js";

const file = "public/quran/verses.json", built = existsSync(file);
const plain = (text) => text.replace(/[[\]]/g, "");

test("every lesson sentence has Urdu, and none is left over", () => {
  const used = new Set(questions.map(({ answer }) => answer));
  const add = (text) => text && used.add(text);
  for (const { title, goal, counts, name, notes, groups = [], words, examples, parts = [] } of [...tajweed, ...qaida]) {
    [title, goal, counts, name, ...notes].forEach(add);
    for (const group of groups) { add(group.title); group.cells.forEach(({ note, more }) => { add(note); add(more); }); }
    for (const part of parts) { add(part.title); add(part.name); }
    for (const { note } of [...(words || []), ...(examples || []), ...parts.flatMap((part) => part.examples)]) add(note);
  }
  for (const letter of alphabet) for (const [name, how] of [afterNun(letter), afterMim(letter)]) { add(name); add(how); }
  const screens = ["Qaida.jsx", "Tajweed.jsx", "LessonSteps.jsx"].map((name) => readFileSync(name, "utf8")).join("\n");
  for (const [, text] of screens.matchAll(/<T[^>]*>([^<{]+)<\/T>/g)) add(text);
  for (const [, text] of screens.matchAll(/(?:title|intro|advice|nextLabel)="([^"]+)"/g)) add(text);
  ["Start: %1", "Continue: %1", "Read again", "Finish"].forEach(add);
  assert.deepEqual([...used].filter((text) => !lessonUrdu[text]), []);
  assert.deepEqual(Object.keys(lessonUrdu).filter((text) => !used.has(text)), []);
});
test("Roman Urdu has no Urdu letters left outside quoted Arabic", () => {
  const words = { ...JSON.parse(readFileSync("public/roman-words.json", "utf8")), ...lessonWords };
  for (const text of Object.values(lessonUrdu)) for (const part of text.split(/\{[^}]*\}/)) assert.doesNotMatch(toRoman(part, words), /[\u0620-\u06ff]/, text);
});
test("the finder gives each letter its rule", () => {
  const count = (rule, after) => alphabet.filter((letter) => after(letter)[0] === rule).length;
  assert.equal(alphabet.length, 28);
  assert.deepEqual(["Izhar", "Idgham with ghunnah", "Idgham without ghunnah", "Iqlab", "Ikhfa"].map((rule) => count(rule, afterNun)), [6, 4, 2, 1, 15]);
  assert.deepEqual(["Idgham shafawi", "Ikhfa shafawi", "Izhar shafawi"].map((rule) => count(rule, afterMim)), [1, 1, 26]);
});
test("examples match the Quran text, and the packaged Tajweed data marks the same letters", { skip: !built && "library not built" }, () => {
  const verses = JSON.parse(readFileSync(file, "utf8")), letter = /[ء-غف-يٱ]/;
  // Letters of a word, each with the rules on it.
  const units = (spans) => {
    const words = [[]];
    for (const [rule, text] of spans) for (const char of text) {
      if (/\s/.test(char)) words.push([]);
      else if (letter.test(char)) words.at(-1).push(new Set([rule]));
      else words.at(-1).at(-1)?.add(rule);
    }
    return words.filter((word) => word.length);
  };
  for (const { title, rule, examples } of taught) for (const { surah, ayah, ar } of examples) {
    const [arabic] = verses[surah - 1][ayah - 1], where = `${title} ${surah}:${ayah} ${ar}`;
    const start = (" " + arabic).indexOf(" " + plain(ar));
    assert.ok(start >= 0, where);
    if (!rule) continue;
    const study = JSON.parse(gunzipSync(readFileSync(`public/study/${surah}.bin`)))[ayah - 1][0];
    const words = units(study), before = units([["", arabic.slice(0, start)]]).length;
    const marked = units(ar.split(/\[([^\]]*)\]/).map((part, i) => [i % 2 ? "marked" : "", part]));
    assert.ok(marked.some((word, w) => word.some((on, i) => on.has("marked") && words[before + w]?.[i]?.has(rule))), where + " is not " + rule);
  }
});
