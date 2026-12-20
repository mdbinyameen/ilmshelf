import { unpack } from "./library-data";
import { fold } from "./database";

const synonyms = [
  "prayer prayers salah salat salaah namaz الصلاة صلاة نماز",
  "charity zakat zakah alms الزكاة زكاة زکوٰۃ",
  "fasting fast fasts sawm الصيام صيام روزہ",
  "ramadan ramazan رمضان",
  "ablution wudu wudoo الوضوء وضوء وضو",
  "pilgrimage hajj حج الحج",
  "marriage marry married nikah الزواج زواج نکاح",
  "divorce talaq طلاق الطلاق",
  "interest usury riba الربا سود",
  "patience patient sabr صبر الصبر",
  "travel travelling traveler traveller journey سفر السفر",
  "parents والدين الوالدين",
  "knowledge علم العلم",
].map((s) => s.split(" ").map(fold));
const ignore = new Set(
  "a an the of on in as or for by to can is am are do does did i me my we you and with that it be this during from when if have has how about what where why while should there at must in for please tell explain regarding islam islamic".split(
    " ",
  ),
);
const cache = new Map();
async function read(key) {
  if (!cache.has(key)) {
    if (cache.size > 15) cache.delete(cache.keys().next().value);
    cache.set(
      key,
      unpack("/research/" + key + ".bin").catch((e) => {
        cache.delete(key);
        throw e;
      }),
    );
  }
  return cache.get(key);
}
async function postings(word) {
  const bucket = [...word].reduce(
    (n, ch) => (n * 31 + ch.charCodeAt(0)) % 128,
    0,
  );
  const entries = await read("i" + bucket);
  let id = 0;
  return Object.prototype.hasOwnProperty.call(entries, word)
    ? entries[word].map((n) => (id += n))
    : [];
}
function words(text) {
  return fold(text).match(/[a-z0-9\u0621-\u06ff]+/g) || [];
}
function summarize(body, groups, terms) {
  let best = "",
    score = -1;
  for (const s of body.replace(/([.!?۔؟])\s+/gu, "$1\n").split(/\n+/u)) {
    const tokens = new Set(words(s));
    const value =
      terms.filter((t) => tokens.has(t)).length * 5 +
      (/^[a-z]/i.test(terms[0]) && /[a-z]/i.test(s) ? 4 : 0) +
      groups.filter((group) => group.some((w) => tokens.has(w))).length * 10 +
      Math.min(s.length / 90, 1);
    if (value > score) {
      best = s;
      score = value;
    }
  }
  return best.length > 490 ? best.slice(0, 490) + "…" : best;
}
let latest;
self.onmessage = async ({
  data: { query, request, offset = 0, institution },
}) => {
  latest = request;
  try {
    const terms = [
      ...new Set(words(query).filter((w) => !ignore.has(w))),
    ].slice(0, 10);
    const groups = terms.map(
      (t) => synonyms.find((list) => list.includes(t)) || [t],
    );
    const bounds = { ...(await read("bounds")) };
    const scores = new Map();
    if (institution) {
      bounds.Fatwa = (await read("institutions"))[institution];
      if (!query.trim())
        for (let id = bounds.Fatwa[0]; id <= bounds.Fatwa[1]; id++)
          scores.set(id, { id, hits: 0, rank: 0 });
    }
    for (const [i, group] of groups.entries()) {
      const ids = new Map();
      for (const w of group) {
        const matches = await postings(w);
        if (request !== latest) return;
        for (const id of matches)
          ids.set(id, Math.max(ids.get(id) || 0, w === terms[i] ? 1 : 0.72));
      }
      const weight = Math.log(82000 / (1 + ids.size)) + 1;
      for (const [id, v] of ids) {
        const item = scores.get(id) || { id, hits: 0, rank: 0 };
        item.hits++;
        item.rank += v * weight;
        scores.set(id, item);
      }
    }
    const results = [];
    for (const key of ["Quran", "Hadith", "Tafsir", "Fatwa"]) {
      if (institution && key !== "Fatwa") continue;
      const [start, end] = bounds[key];
      const list = [...scores.values()]
        .filter((x) => x.id >= start && x.id <= end && x.hits === terms.length)
        .sort((a, b) => b.rank - a.rank);
      if (!list.length) continue;
      const rows = [];
      for (const item of list.slice(offset, offset + 12)) {
        const row = (await read(Math.floor(item.id / 64)))[item.id % 64];
        if (request !== latest) return;
        if (row[0] !== key) throw Error("Index mismatch");
        const [, source, title, body, info, url] = row;
        const heading = new Set(words(title));
        rows.push({
          id: item.id,
          source,
          title,
          body,
          info,
          url,
          preview: summarize(body, groups, terms),
          score: groups.filter((g) => g.some((w) => heading.has(w))).length,
        });
      }
      results.push({
        key,
        total: list.length,
        rows: rows.sort((a, b) => b.score - a.score),
      });
    }
    if (latest === request) postMessage({ request, results, terms });
  } catch {
    if (latest === request) postMessage({ request, error: true });
  }
};
