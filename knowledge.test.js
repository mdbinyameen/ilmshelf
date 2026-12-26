import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { entries, findKnowledge, wantsFact } from "./knowledge.js";

const file = (path) => new URL("./public/" + path, import.meta.url);
const title = (query) => findKnowledge(query).entry?.title;

test("every reference exists and contains its words", { skip: !existsSync(file("research/eng-bukhari.bin")) && "library not built" }, () => {
  const verses = JSON.parse(readFileSync(file("quran/verses.json")));
  const books = {};
  for (const { title, refs } of entries)
    for (const { place, hints } of refs) {
      const [book, number] = place.split(":");
      const text = /^\d/.test(place)
        ? verses[book - 1]?.[number - 1]?.[1]
        : (books[book] ??= JSON.parse(gunzipSync(readFileSync(file(`research/eng-${book}.bin`)))))[number];
      assert.ok(text, title + " " + place);
      assert.ok(!hints.length || hints.some((hint) => text.toLowerCase().includes(hint)), title + " " + place);
    }
});

test("general questions find the right entry", () => {
  for (const [query, expected] of [
    ["when was the prophet born", /Birth/], ["who was the first prophet", /first prophet/], ["who was prophet muhammad", /^Prophet Muhammad/],
    ["mohammed bin qasim", /al-Qasim/], ["How old was the Prophet when he died?", /Death/],
    ["how many wives did the prophet have", /Wives/], ["who was the first caliph", /^Abu Bakr/],
    ["who were the four caliphs", /four rightly guided/], ["what is the battle of badr", /Badr/],
    ["who was umar", /Umar ibn al-Khattab/], ["umar bin abdul aziz", /Abd al-Aziz/], ["who built the kaaba", /Kaaba/],
    ["when did the ottoman empire end", /Ottoman/], ["who invented algebra", /Khwarizmi/], ["who was prophet musa", /^Musa/],
    ["mecca conquered when", /conquest of Makkah/], ["who was ayesha", /^Aisha/], ["hazrat umar kaun the", /^Umar ibn al-Khattab/],
    ["karbala kab hua", /Karbala/], ["غزوہ بدر کب ہوئی", /Badr/], ["حضرت ابوبکر کون تھے", /^Abu Bakr/],
  ]) assert.match(title(query) || "", expected, query);
});

test("questions it cannot answer get no entry", () => {
  for (const query of ["who is the president of france", "who won the world cup", "who was albert einstein", "who was the tallest prophet", "prophet qasim",
    "how many people died at karbala", "when did aisha marry", "is music haram", "is alcohol haram", "how do I cook pasta", "prayer times", "when is isha", "the", ""])
    assert.equal(title(query), undefined, query);
});

test("history events are found by all their words", () => {
  assert.ok(findKnowledge("founds delhi sultanate").events.some((event) => /1206/.test(event.when)));
  assert.deepEqual(findKnowledge("battle").events, []);
});

test("only who, when, where and number questions need a fact", () => {
  for (const query of ["who was Umar", "how many prophets", "کتنے نبی ہیں"]) assert.ok(wantsFact(query), query);
  for (const query of ["how should I treat my parents", "what breaks the fast"]) assert.ok(!wantsFact(query), query);
});
