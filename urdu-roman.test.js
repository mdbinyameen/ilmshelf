import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { romanPieces, toRoman } from "./urdu-roman.js";

const words = JSON.parse(readFileSync(new URL("./public/roman-words.json", import.meta.url)));
const library = new URL("./public/quran/verses.json", import.meta.url);
const built = existsSync(library);
const verses = built && JSON.parse(readFileSync(library));
const roman = (text) => toRoman(text, words);

test("the app's own Urdu is written word for word", { skip: !built && "library not built" }, () => {
  assert.equal(roman(verses[1][18][2]), "Ya aasmani barsaat ki tarah jis mein andheriyan aur garaj aur bijli ho, maut se dar kar karake ki wajah se apni ungliyan apne kaanon mein daal lete hain. Aur Allah Taala kaafiron ko gherne wala hai.");
});
test("no ayah is lost or left in Urdu letters", { skip: !built && "library not built" }, () => {
  for (const chapter of verses) for (const [, , urdu] of chapter) {
    const text = roman(urdu.replace(/\[\d+\]/g, ""));
    assert.ok(/[a-z]/i.test(text), urdu);
    assert.doesNotMatch(text, /[\u0620-\u06ff]/, urdu);
    const ratio = text.split(/\s+/).length / urdu.split(/\s+/).length;
    if (urdu.length > 25) assert.ok(ratio > 0.7 && ratio < 1.8, urdu + "\n" + text);
  }
});
test("honorifics, numbers and vowel marks", () => {
  assert.equal(roman("رسول اللہ صلی اللہ علیہ وسلم نے فرمایا"), "Rasoolullah ﷺ ne farmaya");
  assert.equal(roman("عمر رضی اللہ عنہ"), "Umar Razi Allahu anhu");
  assert.equal(roman("مُردوں کو زندہ کریں گے"), "Murdon ko zinda karein ge");
  assert.equal(roman("۲۵ دن؟"), "25 din?");
});
test("Arabic quotations stay Arabic", () => {
  const pieces = romanPieces("آپ نے فرمایا «إنما الأعمال بالنيات» پھر", words);
  assert.deepEqual(pieces.filter(([, arabic]) => arabic).map(([text]) => text.trim()), ["«إنما الأعمال بالنيات»"]);
});
