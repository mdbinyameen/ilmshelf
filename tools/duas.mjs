// Lists the supplication reports of the six packaged collections for dua-list.json.
// Only numbers and gradings are stored. The wording always comes from the library.
// Run after `npm run library`: node tools/duas.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { authority } from "../smart-rank.js";

const books = { bukhari: [80], muslim: [48], abudawud: [2, 8, 43], tirmidhi: [3, 48], nasai: [12, 13, 50], ibnmajah: [5, 34] };
const words = /O Allah|O our Lord|Our Lord|my Lord|O Lord|I seek refuge|Allahumma/i;
const list = {};
for (const [book, chapters] of Object.entries(books)) {
  const { hadiths } = JSON.parse(readFileSync(new URL(`../library/research/eng-${book}.json`, import.meta.url)));
  list[book] = hadiths.flatMap(({ hadithnumber, text, grades, reference }) => {
    if (!chapters.includes(Number(reference.book)) || !text?.trim()) return [];
    // Bukhari's book of invocations is short enough to list whole.
    if (book !== "bukhari" && !words.test(text)) return [];
    if (book === "bukhari" || book === "muslim") return [[String(hadithnumber), "Sahih"]];
    const { grade, weight } = authority("", grades.map((g) => g.name + " — " + g.grade).join(" · "));
    // Left out: weak by al-Albani or by most graders, or the words of a later Muslim.
    return grade && weight > 0 && !/Al-Albani: [^·]*(?:Da.?if|Munkar|Shadh|Mawdu)|Maqtu/i.test(grade) ? [[String(hadithnumber), grade]] : [];
  });
}
writeFileSync(new URL("../dua-list.json", import.meta.url), JSON.stringify(list) + "\n");
console.log(Object.entries(list).map(([book, rows]) => book + " " + rows.length).join(", "));
