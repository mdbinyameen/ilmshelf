import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { findTopic, topics } from "./topic-guide.js";
import { authority, bestQuote, parse, sentences, smartSearch } from "./smart-rank.js";

const file = (path) => new URL("./public/" + path, import.meta.url);
const unpack = (path) => JSON.parse(gunzipSync(readFileSync(file(path))));
const installed = existsSync(file("research/bounds.bin")) && existsSync(file("hybrid/refs.bin"));
const read = async (key) => unpack("research/" + key + ".bin");
const topicOf = (query) => findTopic(parse(query), query)?.title;

test("questions find their topic in several languages", () => {
  assert.equal(topicOf("Can I shorten my prayers while travelling?"), "Shortening prayer on a journey");
  assert.equal(topicOf("سفر میں نماز قصر"), "Shortening prayer on a journey");
  assert.equal(topicOf("sabr"), "Patience");
  assert.equal(topicOf("quantum physics"), undefined);
});

test("gradings decide which hadith are preferred", () => {
  assert.equal(authority("Sahih al-Bukhari · 1").grade, "Sahih");
  assert.match(authority("Sunan Abi Dawud · 1", "Al-Albani — Daif · Zubair Ali Zai — Daif").grade, /weak/);
  assert.equal(authority("Jami at-Tirmidhi · 1", "Al-Albani — Hasan").grade, "Hasan");
  assert.equal(authority("Musnad Ahmad · §1", "OpenITI · Digital section").grade, "");
});

test("quotations are exact text from the source", () => {
  const body = "Narrated Someone: A long opening sentence about another matter that is not relevant at all. " +
    "The strong person is the one who controls himself when he is angry, not the one who overcomes others.";
  const quote = bestQuote(body, parse("controlling anger"), "en").text;
  assert.ok(body.includes(quote) && quote.startsWith("The strong"));
  assert.ok(sentences(body, "en").every((sentence) => body.includes(sentence)));
});

test("every key reference exists and is about its topic", { skip: !installed && "library not built" }, () => {
  const verses = JSON.parse(readFileSync(file("quran/verses.json")));
  const refs = unpack("hybrid/refs.bin");
  for (const topic of topics) {
    for (const ref of topic.quran) {
      const [surah, ayah] = ref.split(":").map(Number);
      const text = verses[surah - 1]?.[ayah - 1]?.[1].toLowerCase() || "";
      assert.ok(topic.phrases.some((phrase) => text.includes(phrase)), topic.title + " " + ref);
    }
    for (const ref of topic.hadith) {
      const [book, number] = ref.split(":");
      assert.ok(refs[book]?.some((entry) => entry[1] === number), topic.title + " " + ref);
    }
  }
});

test("answers cite the right verse and never lead with a weak hadith", { skip: !installed && "library not built" }, async () => {
  for (const [query, expected] of [
    ["Is alcohol haram?", "5:90"], ["What if there is no water for ablution?", "4:43"],
    ["splitting of the moon", "54:1"], ["والدین کے حقوق", "17:23"],
  ]) {
    const { answer } = await smartSearch({ query, read });
    assert.ok(answer.points.some((point) => point.source === "Quran · " + expected), query);
    assert.ok(answer.points.every((point) => !/weak/.test(point.grade)));
  }
});

test("answers stay on the question or say there is none", { skip: !installed && "library not built" }, async () => {
  const refs = unpack("hybrid/refs.bin");
  const meaning = { refs, nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query, read, meaning })).answer.points;
  assert.deepEqual(await ask("how do I cook pasta"), []);
  assert.deepEqual((await ask("is music haram")).map((p) => p.source), ["Quran · 31:6", "Sahih al-Bukhari · 5590"]);
  assert.match((await ask("how to do wudu"))[0].quote, /wash your faces/);
  assert.ok((await ask("rights of parents")).some((p) => p.source === "Quran · 17:23"));
  assert.ok((await ask("Can I shorten my prayers while travelling?")).some((p) => p.source === "Sahih al-Bukhari · 1090"));
});
