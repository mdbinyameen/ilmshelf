import { Tokenizer } from "@huggingface/tokenizers";
import { findTerms, scoreOf, scoreTable } from "./hybrid-format.js";
import { get, unzip } from "./packaged-file.js";
import { fold, originalIndex } from "./text-normalization.js";
import {
  bm25,
  exactReference,
  fuseRanks,
  searchTokens,
  termBucket,
} from "./hybrid-ranking.js";

const FULL = "/hybrid/";
const STARTER = "/hybrid-starter/";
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
async function binary(root, file) {
  return (await get(root + file)).arrayBuffer();
}
const unzipped = (root, file) =>
  cached(root + file, async () => unzip(await get(root + file)));
const packet = async (root, file) => JSON.parse(new TextDecoder().decode(await unzipped(root, file)));
const indexes = new Map();
const models = new Map();
const passages = new Map();

function loadOnce(entries, key, load) {
  if (!entries.has(key)) {
    entries.set(key, load().catch((error) => {
      entries.delete(key);
      throw error;
    }));
  }
  return entries.get(key);
}

function index(root) {
  return loadOnce(indexes, root, async () => {
    // Check the manifest first so a pending pack costs only one request.
    const meta = await get(root + "index.json").then((r) => r.json());
    const [locations, lengths, parts] = await Promise.all([
      packet(root, "locations.bin"),
      binary(root, "lengths.u16").then((b) => new Uint16Array(b)),
      binary(root, "parts.u16").then((b) => new Uint16Array(b)),
    ]);
    return [meta, locations, lengths, parts];
  });
}

async function semanticIndex(root, modelRoot) {
  const [model, vectors] = await Promise.all([
    loadOnce(models, modelRoot, () => Promise.all([
      get(modelRoot + "tokenizer.json")
        .then((r) => r.json())
        .then((t) => new Tokenizer(t, {})),
      binary(modelRoot, "tokens.i8").then((b) => new Int8Array(b)),
      binary(modelRoot, "scales.f32").then((b) => new Float32Array(b)),
    ])),
    loadOnce(passages, root, () => binary(root, "passages.i4").then((b) => new Uint8Array(b))),
  ]);
  return [...model, vectors];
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
  return norm ? vector.map((v) => v / norm) : null;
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
const SMART_BOOKS = ["quran", "ibn", "bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah"];

/** Meaning search for Smart search: the closest places, and a way to compare sentences. */
export async function meaning(query) {
  for (const root of [FULL, STARTER]) {
    try {
      const [meta, locations] = await index(root);
      const modelRoot = meta.modelRoot === STARTER ? STARTER : root;
      const [[tokenizer, table, scales, vectors], refs] = await Promise.all([
        semanticIndex(root, modelRoot),
        packet(modelRoot, "refs.bin"),
      ]);
      const vector = getVector(query, tokenizer, table, scales, meta.dim);
      if (!vector || vectors.length !== meta.count * meta.dim / 2) return null;
      const width = meta.dim / 2, scores = scoreTable(vector, meta.steps);
      const wanted = meta.books.map((id) => SMART_BOOKS.includes(id));
      const places = new Map();
      for (let id = 0; id < meta.count; id++) {
        const place = locations[id];
        if (!wanted[place[0]]) continue;
        const score = scoreOf(vectors, scores, id, width);
        if (score < 0.3) continue;
        const key = place[0] + ":" + place[4];
        if (!(places.get(key)?.score >= score))
          places.set(key, { book: meta.books[place[0]], label: place[4], at: place[2], ayah: place[3], score });
      }
      const nearest = {};
      for (const place of [...places.values()].sort((a, b) => b.score - a.score)) {
        const kind = place.book === "quran" ? "Quran" : place.book === "ibn" ? "Tafsir" : "Hadith";
        const list = (nearest[kind] ??= []);
        if (list.length < 60) list.push(place);
      }
      return {
        nearest,
        refs,
        similarity(text) {
          const other = getVector(text, tokenizer, table, scales, meta.dim);
          if (!other) return 0;
          let score = 0;
          for (let k = 0; k < meta.dim; k++) score += other[k] * vector[k];
          return score;
        },
      };
    } catch {
      // Try the starter pack, then word search alone.
    }
  }
  return null;
}

/** `read` gives the words of the passages found. passage-text.js has it, because only the app can open books. */
export async function bookSearch(books, query, read) {
  try {
    return await searchIndex(FULL, books, query, read);
  } catch (fullError) {
    try {
      return { ...await searchIndex(STARTER, books, query, read), starter: true };
    } catch {
      throw fullError;
    }
  }
}

async function searchIndex(root, books, query, read) {
  const [meta, locations, lengths, parts] = await index(root);
  const catalog = new Map(books.map((book) => [book.id, book]));
  const allowedBooks = meta.books.map((id) => catalog.has(id));
  const allowed = (id) => allowedBooks[locations[id][0]];
  const wordMatches = new Float32Array(meta.count);
  const queryTerms = searchTokens(query);
  if (!queryTerms.length) return { results: [], semantic: false };
  const terms = await Promise.all(
    queryTerms.map(async (token) => {
      const shard = await unzipped(root, "terms-" + termBucket(token, meta.shards) + ".bin");
      return findTerms(shard, [token]).get(token) || [];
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
    const model = await semanticIndex(root, meta.modelRoot === STARTER ? STARTER : root).catch(() => null);
    if (model && model[3].length === meta.count * meta.dim / 2) {
      const [tokenizer, table, scales, vectors] = model;
      const queryVector = getVector(query, tokenizer, table, scales, meta.dim);
      if (queryVector) {
        semantic = true;
        const width = meta.dim / 2, scoring = scoreTable(queryVector, meta.steps);
        const scores = (function* () {
          for (let id = 0; id < meta.count; id++) {
            if (!allowed(id)) continue;
            const score = scoreOf(vectors, scoring, id, width);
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
  const texts = await read(picked.map((id) => {
    const [b, vi, at, ayah] = locations[id];
    return { book: catalog.get(meta.books[b]), vi, at, ayah, part: parts[id] & 3, number: parts[id] >> 2 };
  }), meta);
  const results = picked.map((id, i) => {
    const [b, vi, at, ayah, label, scanned] = locations[id];
    const book = catalog.get(meta.books[b]);
    const text = texts[i];
    const volume = book.vols[vi];
    const normalized = fold(text);
    const phrase = normalized.indexOf(fold(query));
    const pos = phrase < 0 ? 0 : originalIndex(text, normalized, phrase);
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
  });
  const priority = { Reference: 0, "Exact phrase": 1 };
  results.sort((a, b) => (priority[a.match] ?? 2) - (priority[b.match] ?? 2));
  return { results: results.slice(0, 24), semantic };
}
