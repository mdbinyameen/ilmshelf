import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { closeQuote, duaBooks, duaFeed, duaReports } from "./duas.js";
import list from "./dua-list.json" with { type: "json" };

test("no weak narration is listed and numbers are unique", () => {
  for (const [book, rows] of Object.entries(list)) {
    assert.ok(duaBooks[book], book);
    assert.equal(new Set(rows.map(([number]) => number)).size, rows.length, book);
    for (const [number, grade] of rows) {
      assert.match(grade, /Sahih|Hasan/, book + " " + number);
      assert.doesNotMatch(grade, /Graded weak|Al-Albani: Daif|Maqtu/, book + " " + number);
    }
  }
});

test("an open quotation is closed once", () => {
  assert.equal(closeQuote('He said:"O Allah'), 'He said: "O Allah."');
  assert.equal(closeQuote("He prayed."), "He prayed.");
});

test("every report has packaged wording", { skip: !existsSync(new URL("./public/research/eng-nasai.bin", import.meta.url)) && "library not built" }, () => {
  for (const book of Object.keys(duaBooks)) {
    const english = JSON.parse(gunzipSync(readFileSync(new URL(`./public/research/eng-${book}.bin`, import.meta.url))));
    const reports = duaReports(book, english);
    assert.equal(reports.length, list[book].length, book);
    assert.ok(duaFeed(reports).length > 5, book);
  }
});
