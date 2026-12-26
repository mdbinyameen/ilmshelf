import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { endless, factCards, hadithCards, moodFeed, storyCards } from "./endless-feed.js";
import { duaBooks, duaFeed, duaReports } from "./duas.js";
import { verseCards } from "./feed.js";
import { feelings, moodPicks } from "./heart.js";

const verses = Array.from({ length: 900 }, (_, i) => ({ id: "verse-" + i, type: 0, text: "x".repeat(60), source: "Surah · 2:" + i }));
const hadith = Array.from({ length: 280 }, (_, i) => ({ id: "hadith-" + i, type: 1, text: "x", source: "Sahih al-Bukhari " + i }));
const date = new Date(2026, 11, 24);

test("the feed keeps going and does not repeat early", () => {
  const cards = endless(date, 5000, { verses, hadith });
  assert.equal(cards.length, 5000);
  const ayahs = cards.filter((card) => card.type === 0).slice(0, verses.length);
  assert.equal(new Set(ayahs.map((card) => card.id)).size, verses.length);
  for (let i = 1; i < 300; i++) assert.notEqual(cards[i].id, cards[i - 1].id);
  assert.equal(new Set(cards.slice(0, 100).map((card) => card.id)).size >= 95, true);
});

test("the order is stable today, grows in place, and changes tomorrow", () => {
  const ids = (day, length) => endless(day, length, { verses }).map((card) => card.id);
  assert.deepEqual(ids(date, 20), ids(date, 60).slice(0, 20));
  assert.notDeepEqual(ids(date, 20), ids(new Date(2026, 11, 25), 20));
});

test("chosen topics are the only ones shown", () => {
  assert.deepEqual([...new Set(endless(date, 50, { verses }, [2]).map((card) => card.type))], [2]);
  assert.deepEqual(endless(date, 10, { verses }, [5]), []);
});

test("ayahs that need their context are not shown on their own", { skip: !existsSync(new URL("./public/quran/verses.json", import.meta.url)) && "library not built" }, () => {
  const rows = verseCards(JSON.parse(readFileSync(new URL("./public/quran/verses.json", import.meta.url))));
  const shown = new Set(endless(date, rows.length, { verses: rows }, [0]).map((card) => card.id));
  assert.ok(shown.size > 3000, String(shown.size));
  for (const ref of ["9:5", "9:29", "5:38", "2:223", "2:191", "4:34"]) assert.ok(!shown.has("verse-" + ref), ref);
});

test("ids are unique across facts and stories", () => {
  const ids = [...factCards, ...storyCards].map((card) => card.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("hadith cards quote the packaged text and stay short", { skip: !existsSync(new URL("./public/research/eng-bukhari.bin", import.meta.url)) && "library not built" }, () => {
  const book = JSON.parse(gunzipSync(readFileSync(new URL("./public/research/eng-bukhari.bin", import.meta.url))));
  const cards = hadithCards(book);
  assert.ok(cards.length > 200, String(cards.length));
  for (const card of cards) {
    const plain = (text) => text.replace(/[\s."]/g, "");
    assert.equal(plain(card.text), plain(book[card.place[1]]), card.id);
    assert.equal((card.text.match(/"/g) || []).length % 2, 0, card.id);
  }
});

test("every card picked for a feeling is found, once", { skip: !existsSync(new URL("./public/research/eng-bukhari.bin", import.meta.url)) && "library not built" }, () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url));
  const book = (name) => JSON.parse(gunzipSync(read(`./public/research/eng-${name}.bin`)));
  // The Quran duas are built in a page component, so only their places are read here.
  const quranDuas = [...read("./Learning.jsx").toString().matchAll(/^  \[(\d+), (\d+), "/gm)].map(([, surah, ayah]) => ({ id: `dua-${surah}:${ayah}`, type: 5 }));
  const pools = {
    verses: verseCards(JSON.parse(read("./public/quran/verses.json"))),
    hadith: hadithCards(book("bukhari")),
    duas: quranDuas,
    hadithDuas: Object.keys(duaBooks).flatMap((name) => duaFeed(duaReports(name, book(name)))),
  };
  for (const { name, refs } of feelings) {
    const cards = moodFeed(name, pools);
    const picks = Object.values(moodPicks[name]).join(" ").split(" ");
    const ids = cards.map((card) => card.source?.split(" · ").at(-1) + " " + card.id).join("\n");
    for (const pick of picks) assert.ok(ids.includes(pick), name + " " + pick);
    assert.equal(cards.length, picks.length, name);
    assert.equal(new Set(cards.map((card) => card.id)).size, cards.length, name);
    assert.ok(!cards.some((card) => card.type === 4 || card.type === 3), name);
    for (const ref of refs) assert.ok(!moodPicks[name].ayah.split(" ").includes(ref), name + " repeats " + ref);
  }
});
