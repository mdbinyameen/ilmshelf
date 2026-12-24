import { unpack } from "./library-data";
import { meaning } from "./hybrid-search.js";
import { isExternalOnlyResearchSource } from "./research-sources";
import { smartSearch } from "./smart-rank.js";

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

const allowed = (found) => {
  const results = found.results.map((group) => ({
    ...group,
    rows: group.rows.filter((row) => !isExternalOnlyResearchSource(row.source, row.url)),
  })).filter((group) => group.rows.length);
  const shown = new Set(results.flatMap((group) => group.rows.map((row) => row.id)));
  return { ...found, results, answer: found.answer && { ...found.answer, points: found.answer.points.filter((p) => shown.has(p.id)) } };
};

let latest;
self.onmessage = async ({ data: { query, request, offset = 0 } }) => {
  latest = request;
  const current = () => latest === request;
  try {
    const policy = await read("source-policy");
    if (policy.version !== 2 || policy.islamqaInfo !== "external-link-only")
      throw Error("Stale research corpus");
    // Word matches appear at once. Meaning takes longer on a phone.
    const words = await smartSearch({ query, read, offset, current });
    if (!words || !current()) return;
    postMessage({ request, refining: true, ...allowed(words) });
    const near = await meaning(query).catch(() => null);
    if (!current()) return;
    const found = near && await smartSearch({ query, read, meaning: near, offset, current });
    if (current()) postMessage({ request, ...allowed(found || words) });
  } catch (error) {
    console.warn("Smart search failed", error);
    if (current()) postMessage({ request, error: true });
  }
};
