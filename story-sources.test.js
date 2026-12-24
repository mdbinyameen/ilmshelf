import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { prophets, seerah } from "./prophets.js";
import { companions, passages, prophetReports, seerahReports } from "./story-sources.js";

const file = (path) => new URL("./public/" + path, import.meta.url);
const built = existsSync(file("quran/verses.json"));
const verses = built && JSON.parse(readFileSync(file("quran/verses.json")));
const plain = (text) => text.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "").replace(/[ٱأإآ]/g, "ا");

test("every prophet has complete Quran passages that exist and name them", { skip: !built && "library not built" }, () => {
  assert.deepEqual(Object.keys(passages).sort(), prophets.map(({ id }) => id).sort());
  const name = { dhulkifl: "الكفل", alyasa: "اليسع", muhammad: "محمد", idris: "ادريس", adam: "ادم|ءادم" };
  for (const { id, arabic } of prophets) {
    let text = "";
    for (const range of passages[id]) {
      const [surah, first, last] = range.split(/[:-]/).map(Number);
      assert.ok(first <= last && verses[surah - 1][last - 1], id + " " + range);
      text += plain(verses[surah - 1].slice(first - 1, last).map(([ayah]) => ayah).join(" "));
    }
    const letters = (value) => plain(value).replace(/[اويىئء]/g, "");
    assert.ok((name[id] || arabic).split("|").some((word) => letters(text).includes(letters(word))), id + " is not named");
  }
});
test("every report exists and is about the person or event", { skip: !existsSync(file("research/eng-bukhari.bin")) && "library not built" }, () => {
  const bukhari = JSON.parse(gunzipSync(readFileSync(file("research/eng-bukhari.bin"))));
  const about = {
    adam: /Adam/, nuh: /Noah/, hud: /'Ad/, salih: /Thamud|camel|ruined/, ibrahim: /Abraham/, lut: /Lot/, ismail: /Ishmael/, ishaq: /Isaac/, yaqub: /Jacob/,
    yusuf: /Joseph/, ayyub: /Job/, musa: /Moses/, harun: /Aaron/, dawud: /David/, sulayman: /Solomon/, yunus: /Jonah|Yunus/, zakariyya: /John/, yahya: /John/, isa: /Jesus|Mary/, muhammad: /./,
  };
  for (const [id, numbers] of Object.entries(prophetReports)) for (const n of numbers) assert.match(bukhari[n] || "", about[id], id + " " + n);
  assert.equal(seerahReports.length, seerah.length);
  const event = [, , , /Ka`ba/, /Hira/, /Safa/, /Ethiopia/, /Abu Talib|Khadija/, /heaven|Jerusalem/, /Medina|Suraqa/, /Ka.?ba|Mecca|Baitul/, /Badr|Miqdad/, /Uhud/, /Khandaq|trench|Ahzab|Trench/i, /Hudaibiya/, /Khaibar/, /Mecca|Makkah|Khakh/, /Hunain/, /Nahr|Hajj|Verse/, /ailment|expired|died/];
  seerahReports.forEach((numbers, i) => numbers.forEach((n) => assert.match(bukhari[n] || "", event[i], seerah[i].title + " " + n)));
  const key = [/Abu Bakr|her father/i, /Umar/, /Uthman/, /Ali/, /Khadija/, /Aisha/, /Fatima/, /Hasan|Husain|family/, /Bilal/, /Zubair/, /Talha/, /Sa`d/, /Ubaida|trust/, /Usama|Zaid/, /Ja.?far/, /Abbas/, /Ibn `Abbas/, /Abdullah/, /Mas.?ud|Um.? .?Abd|Abdullah/i, /Ammar|Hudhaifa|Satan/, /Khalid|Sword/, /Sa.?d/, /Ubai/, /Zaid/, /Abu Talha/, /Abdullah bin Salam/, /Dhar/, /Salman/, /Ka.b/];
  companions.forEach(({ name, reports }, i) => reports.forEach((n) => assert.match(bukhari[n] || "", key[i], name + " " + n)));
});
