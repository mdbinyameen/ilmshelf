import { Tokenizer } from "@huggingface/tokenizers";
import { gunzipSync, strFromU8 } from "fflate";
import { fold, get } from "./database.js";
import {
  bm25,
  exactReference,
  fuseRanks,
  searchTokens,
  termBucket,
} from "./hybrid-ranking.js";

const ROOT = "/hybrid/";
const cache = new Map();
function cached(key, load) {
  if (!cache.has(key)) {
    if (cache.size >= 48) cache.delete(cache.keys().next().value);
    cache.set(
      key,
      load().catch((error) => {
        cache.delete(key);
        throw error;
      }),
    );
  }
  return cache.get(key);
}
async function binary(file) {
  return (await get(ROOT + file)).arrayBuffer();
}
function packet(file) {
  return cached(file, async () =>
    JSON.parse(strFromU8(gunzipSync(new Uint8Array(await binary(file))))),
  );
}
let indexPromise;
function index() {
  return (indexPromise ??= Promise.all([
    get(ROOT + "index.json").then((r) => r.json()),
    packet("locations.bin"),
    binary("lengths.u16").then((b) => new Uint16Array(b)),
  ]).catch((error) => {
    indexPromise = undefined;
    throw error;
  }));
}
let semanticPromise;
function semanticIndex() {
  return (semanticPromise ??= Promise.all([
    get(ROOT + "tokenizer.json")
      .then((r) => r.json())
      .then((t) => new Tokenizer(t, {})),
    binary("tokens.i8").then((b) => new Int8Array(b)),
    binary("scales.f32").then((b) => new Float32Array(b)),
    binary("passages.i8").then((b) => new Int8Array(b)),
  ]).catch((error) => {
    semanticPromise = undefined;
    throw error;
  }));
}

function getVector(query, tokenizer, table, scales, dimension) {
  const vector = new Float32Array(dimension);
  const ids = tokenizer
    .encode(query.replace(/[\u0640\u064b-\u065f\u0670]/g, ""))
    .ids.slice(0, 128);
  for (const id of ids) {
    if (id < 2 || id >= scales.length) continue;
    for (let k = 0; k < dimension; k++)
      vector[k] += table[id * dimension + k] * scales[id];
  }
  const norm = Math.hypot(...vector);
  return norm ? vector.map((v) => v / (norm * 127)) : null;
}

function best(scores, limit = 85) {
  const heap = [];
  for (const entry of scores) {
    if (heap.length < limit) {
      let i = heap.length;
      heap.push(entry);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent].score <= entry.score) break;
        heap[i] = heap[parent];
        i = parent;
      }
      heap[i] = entry;
    } else if (entry.score > heap[0].score) {
      let i = 0;
      while (2 * i + 1 < heap.length) {
        const left = 2 * i + 1;
        const right = left + 1;
        const least =
          right < heap.length && heap[right].score < heap[left].score
            ? right
            : left;
        if (heap[least].score >= entry.score) break;
        heap[i] = heap[least];
        i = least;
      }
      heap[i] = entry;
    }
  }
  return heap.sort((a, b) => b.score - a.score);
}
export async function bookSearch(books, query) {
  const [meta, locations, lengths] = await index();
  const catalog = new Map(books.map((book) => [book.id, book]));
  const allowedBooks = meta.books.map((id) => catalog.has(id));
  const allowed = (id) => allowedBooks[locations[id][0]];
  const wordMatches = new Float32Array(meta.count);
  const queryTerms = searchTokens(query);
  if (!queryTerms.length) return { results: [], semantic: false };
  const terms = await Promise.all(
    queryTerms.map(async (token) => {
      const shard = await packet(
        "terms-" + termBucket(token, meta.shards) + ".bin",
      );
      return Object.hasOwn(shard, token) ? shard[token] : [];
    }),
  );
  for (const posting of terms) {
    for (let slot = 0; slot < posting.length; slot += 2) {
      const id = posting[slot];
      if (!allowed(id)) continue;
      const score = bm25(
        posting[slot + 1],
        posting.length / 2,
        lengths[id],
        meta.count,
        meta.average,
      );
      wordMatches[id] += score;
    }
  }
  const lexical = best(
    (function* () {
      for (let id = 0; id < wordMatches.length; id++) {
        if (wordMatches[id]) yield { id, score: wordMatches[id] };
      }
    })(),
  );
  const reference = exactReference(query);
  const exact = [];
  if (reference) {
    for (let id = 0; id < locations.length; id++) {
      if (!allowed(id)) continue;
      const [book, , page, ayah, label] = locations[id];
      if (
        reference.book
          ? meta.books[book] === reference.book &&
            page === reference.at &&
            ayah === reference.ayah
          : fold(label) === fold(reference.label)
      )
        exact.push(id);
    }
  }
  let related = [],
    semantic = false;
  if (!exact.length) {
    const model = await semanticIndex().catch(() => null);
    if (model && model[3].length === meta.count * meta.dim) {
      const [tokenizer, table, scales, vectors] = model;
      const queryVector = getVector(query, tokenizer, table, scales, meta.dim);
      if (queryVector) {
        semantic = true;
        const scores = (function* () {
          for (let id = 0; id < meta.count; id++) {
            if (!allowed(id)) continue;
            let score = 0;
            const offset = id * meta.dim;
            for (let k = 0; k < meta.dim; k++)
              score += vectors[offset + k] * queryVector[k];
            if (score >= 0.36) yield { id, score };
          }
        })();
        related = best(scores);
      }
    }
  }

  const ids = [...new Set([...exact, ...fuseRanks(lexical, related)])];
  const seen = new Set();
  const picked = [];
  for (const id of ids) {
    const [book, vi, at, ayah] = locations[id];
    const place = [book, vi, at, ayah].join(":");
    if (seen.has(place)) continue;
    seen.add(place);
    picked.push(id);
    if (picked.length === 36) break;
  }
  const exactIds = new Set(exact);
  const relatedIds = new Set(related.map(({ id }) => id));
  const results = await Promise.all(
    picked.map(async (id) => {
      const [b, vi, at, ayah, label, scanned] = locations[id];
      const book = catalog.get(meta.books[b]);
      const text = (
        await packet("text-" + Math.floor(id / meta.block) + ".bin")
      )[id % meta.block];
      const volume = book.vols[vi];
      const normalized = fold(text);
      const phrase = normalized.indexOf(fold(query));
      const pos = phrase < 0 ? 0 : phrase;
      // Keep preview boundaries in the displayed excerpt and keep citations bound to this page.
      return {
        id: book.id,
        vi,
        at,
        ayah: ayah || undefined,
        title: book.title,
        label,
        volume: volume.name,
        scanned,
        match: exactIds.has(id)
          ? "Reference"
          : phrase >= 0
            ? "Exact phrase"
            : wordMatches[id] > 0
              ? relatedIds.has(id)
                ? "Keyword + related"
                : "Keyword"
              : "Related",
        preview:
          (pos > 36 ? "…" : "") +
          text.slice(Math.max(0, pos - 36), pos + 215) +
          (text.length > pos + 215 ? "…" : ""),
      };
    }),
  );
  const priority = { Reference: 0, "Exact phrase": 1 };
  results.sort((a, b) => (priority[a.match] ?? 2) - (priority[b.match] ?? 2));
  return { results: results.slice(0, 24), semantic };
}
