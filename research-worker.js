import { unpack } from "./library-data";
import { meaning } from "./hybrid-search.js";
import { allowed } from "./research-sources";
import { searchPdfs } from "./pdf-search.js";
import { clarify, repair, smartSearch } from "./smart-rank.js";

const cache = new Map();
function read(key) {
  if (!cache.has(key)) {
    if (cache.size > 90) cache.delete(cache.keys().next().value);
    cache.set(key, unpack("/research/" + key + ".bin").catch((error) => {
      cache.delete(key);
      throw error;
    }));
  }
  return cache.get(key);
}

// The last answers, in memory only, so that asking again or going back is immediate.
const answers = new Map();
const remember = (key, answer) => {
  answers.delete(key);
  answers.set(key, answer);
  if (answers.size > 40) answers.delete(answers.keys().next().value);
  return answer;
};
const own = (names, query, similarity) => searchPdfs(names, query, similarity).catch((error) => {
  console.warn("Your PDFs could not be searched", error);
  return [];
});

let latest;
self.onmessage = async ({ data: { query, request, offset = 0, pdfs = {}, pdfVersion = "" } }) => {
  latest = request;
  const current = () => latest === request;
  const key = JSON.stringify([query.trim(), offset, pdfVersion]);
  try {
    if (answers.has(key)) return postMessage({ request, ...remember(key, answers.get(key)) });
    const policy = await read("source-policy");
    if (policy.version !== 2 || policy.islamqaInfo !== "external-link-only")
      throw Error("Stale research corpus");
    // Word matches appear at once. Meaning takes longer on a phone.
    const words = await smartSearch({ query, read, offset, current });
    if (!words || !current()) return;
    const mine = await own(pdfs, query);
    if (!current()) return;
    postMessage({ request, refining: true, ...allowed(words), mine });
    const near = await meaning(clarify(await repair(query, read))).catch(() => null);
    if (!current()) return;
    const found = near && await smartSearch({ query, read, meaning: near, offset, current });
    const closer = near && mine.length ? await own(pdfs, query, near.similarity) : mine;
    if (!current()) return;
    const answer = { ...allowed(found || words), mine: closer };
    // Word matches alone may only mean that the library is still arriving.
    postMessage({ request, ...(found ? remember(key, answer) : answer) });
  } catch (error) {
    console.warn("Smart search failed", error);
    if (current()) postMessage({ request, error: true });
  }
};
