// Writes public/urdu-words.txt: Urdu words of the library that roman-words.json does not list.
// roman-query.js spells them in Roman letters to recognise what people type.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { languageOf } from "../../smart-rank.js";
import { plainUrdu } from "../../urdu-roman.js";

const root = new URL("../../public/", import.meta.url);
const listed = new Set(Object.keys(JSON.parse(readFileSync(new URL("roman-words.json", root)))).map(plainUrdu));
const counts = new Map();
for (const file of readdirSync(new URL("research/", root)).filter((name) => /^\d+\.bin$/.test(name)))
  for (const [, , , body] of JSON.parse(gunzipSync(readFileSync(new URL("research/" + file, root)))))
    for (const text of body.split(/\n+/)) if (languageOf(text) === "ur")
      for (const word of new Set(plainUrdu(text).match(/[\u0621-\u06d3]{2,}/g))) counts.set(word, (counts.get(word) || 0) + 1);
const words = [...counts].filter(([word, count]) => count >= 5 && word.length < 12 && !listed.has(word)).map(([word]) => word).sort();
writeFileSync(new URL("urdu-words.txt", root), words.join("\n") + "\n");
console.log(words.length + " words");
