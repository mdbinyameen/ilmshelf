// How often Smart search finds the right passage for common questions.
// node tools/search/measure.mjs          the questions used while improving it
// node tools/search/measure.mjs fair     the questions kept aside. Do not tune the search to these.
// Add "list" to see every miss.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { meaning } from "../../hybrid-search.js";
import { loadFilesWith } from "../../packaged-file.js";
import { repair, smartSearch } from "../../smart-rank.js";

const root = new URL("../../public/", import.meta.url);
loadFilesWith(async (path) => new Response(readFileSync(new URL("." + path, root))));
const packets = new Map();
export const read = async (key) => {
  if (!packets.has(key)) packets.set(key, JSON.parse(gunzipSync(readFileSync(new URL("research/" + key + ".bin", root)))));
  return packets.get(key);
};
const plain = (text) => text.toLowerCase().replace(/[`'’‘]/g, "");
const right = (rule) => {
  const parts = rule.split("&&").map((part) => new RegExp("\\b(?:" + part.trim().replace(/^\(|\)$/g, "").replace(/'/g, "") + ")", "i"));
  return (body) => parts.every((part) => part.test(plain(body)));
};

const fair = process.argv.includes("fair"), list = process.argv.includes("list");
const lines = readFileSync(new URL("questions.txt", import.meta.url), "utf8").split("\n").filter((line) => line && !line.startsWith("#"));
const total = {};
for (const [i, line] of lines.entries()) {
  if ((i % 2 === 1) !== fair) continue;
  const [en, roman, urdu, ...rule] = line.split(" | ");
  const matches = right(rule.join(" | "));
  for (const [language, query] of Object.entries({ en, roman, urdu })) {
    const near = await meaning(await repair(query, read)).catch(() => null);
    const { answer, results } = await smartSearch({ query, read, meaning: near });
    const shown = results.map(({ rows }) => rows.slice(0, 5).map(({ body }) => matches(body)));
    const bodies = new Map(results.flatMap(({ rows }) => rows.map((row) => [row.id, row.body])));
    const points = answer.points.map(({ id }) => matches(bodies.get(id) || ""));
    const score = (total[language] ??= { questions: 0, answeredRight: 0, answeredWrong: 0, firstRow: 0, inTop5: 0 });
    score.questions++;
    if (points.length) score[points.some(Boolean) ? "answeredRight" : "answeredWrong"]++;
    if (shown.some((rows) => rows[0])) score.firstRow++;
    if (shown.some((rows) => rows.some(Boolean))) score.inTop5++;
    else if (list) console.log(language, "|", query, "|", results.map(({ rows }) => rows[0]?.source).join(", "));
    if (list && points.length && !points.some(Boolean)) console.log("  WRONG", query, "→", answer.points.map(({ source }) => source).join(", "));
  }
}
console.table(total);
