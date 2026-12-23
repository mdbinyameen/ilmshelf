import { unpack } from "./library-data";
import { fold } from "./database";
import { expandRomanUrdu } from "./hybrid-ranking.js";
import { isExternalOnlyResearchSource } from "./research-sources";

const synonyms = [
  "pray praying prayer prayers salah salat salaah namaz الصلاة صلاة نماز",
  "charity zakat zakah alms الزكاة زكاة زکوٰۃ",
  "fasting fast fasts fasted sawm الصيام صيام روزہ",
  "ramadan ramazan رمضان",
  "ablution wudu wudoo الوضوء وضوء وضو",
  "pilgrimage hajj حج الحج",
  "marriage marry married nikah الزواج زواج نکاح",
  "divorce talaq طلاق الطلاق",
  "interest usury riba الربا سود",
  "patience patient sabr صبر الصبر",
  "travel traveling travels travellers travelers travelling traveler traveller journey سفر السفر",
  "shorten short shortened shortening qasr قصر",
  "combine combining joined join جمع",
  "sick illness ill sickness مرض مریض بیمار",
  "miss missed missing qada qadha قضا",
  "water پانی ماء",
  "break breaks breaking invalidates invalidate nullifies nullify",
  "eat eating food کھانا طعام",
  "drink drinking drinks",
  "wife wives spouse بیوی زوجة",
  "husband شوہر زوج",
  "children child kids اولاد بچے",
  "inheritance inherit estate میراث وراثت",
  "debt debts loan loans قرض",
  "money wealth مال",
  "gold سونا ذهب",
  "business trade trading commerce تجارت",
  "backbiting gossip غیبت غيبة",
  "forgive forgiveness forgiven مغفرت",
  "repent repentance tawbah tawba توبہ توبة",
  "dua duas supplication supplications invocation invocations دعا دعاء",
  "mosque masjid mosques مسجد",
  "friday jumuah jummah جمعہ الجمعة",
  "women woman female عورت خواتین نساء",
  "menstruation menses menstrual periods حیض",
  "parents والدين الوالدين",
  "knowledge علم العلم",
].map((s) => s.split(" ").map(fold));
const ignore = new Set(
  "a an the of on in as or for by to can is am are do does did i me my we you and with that it be this during from when if have has how about what where why while should there at must in for please tell explain regarding islam islamic fatwas fatwa issue issues ruling rulings allowed allowable permissible permitted would could may need want know says say give according evidence sources hadith ayah tafseer tafsir quran answer question correct way any all someone person one who his her he she they their our your been being was were will then after before into get got also کیسے پڑھیں کیا ہے ہیں میں کے کو کی کا پر سے اور اگر تو مجھے بارے لئے لیے"
    .split(" ")
    .map(fold),
);
let headings;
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
  return fold(expandRomanUrdu(text)).match(/[a-z0-9\u0621-\u06ff]+/g) || [];
}
function summarize(body, groups, terms) {
  let best = "",
    score = -1;
  for (const s of body.replace(/([.!?۔؟])\s+/gu, "$1\n").split(/\n+/u)) {
    const tokens = new Set(words(s));
    const value =
      terms.filter((t) => tokens.has(t)).length * 5 +
      (/^[a-z]/i.test(terms[0] || "") && /[a-z]/i.test(s) ? 4 : 0) +
      (terms.some((t) => /[\u0600-\u06ff]/u.test(t)) && /[ٹڈڑںےہ]/u.test(s)
        ? 6
        : 0) +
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
  data: { query, request, offset = 0, institution, browseFatwas },
}) => {
  latest = request;
  try {
    const terms = [
      ...new Set(
        words(
          query.replace(/\b(?:pay|paying|paid)\s+(?=zak(?:at|ah)\b)/gi, ""),
        ).filter((w) => !ignore.has(w)),
      ),
    ].slice(0, 10);
    const groups = terms.map(
      (t) => synonyms.find((list) => list.includes(t)) || [t],
    );
    const policy = await read("source-policy");
    if (policy.version !== 2 || policy.islamqaInfo !== "external-link-only")
      throw Error("Stale research corpus");
    const bounds = { ...(await read("bounds")) };
    const scores = new Map();
    if (browseFatwas || institution) {
      if (institution) bounds.Fatwa = (await read("institutions"))[institution];
      if (!query.trim() && bounds.Fatwa)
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
    if (terms.length && !headings) headings = new Map(await read("headings"));
    if (terms.length)
      for (const item of scores.values()) {
        if (!headings.has(item.id)) continue;
        const title = new Set(words(headings.get(item.id)));
        const hits = groups.filter((g) => g.some((w) => title.has(w))).length;
        item.rank += hits * 5 + (hits === groups.length ? 6 : 0);
      }
    const results = [];
    for (const key of ["Quran", "Hadith", "Tafsir", "Fatwa"]) {
      if ((browseFatwas || institution) && key !== "Fatwa") continue;
      if (!bounds[key]) continue;
      const [start, end] = bounds[key];
      const candidates = [...scores.values()]
        .filter(
          (x) =>
            x.id >= start &&
            x.id <= end &&
            x.hits >= Math.ceil(terms.length * 0.5),
        )
        .sort((a, b) => b.hits - a.hits || b.rank - a.rank);
      const list = candidates.filter((x) => x.hits === candidates[0].hits);
      if (!list.length) continue;
      const rows = [];
      for (const item of list.slice(offset, offset + 12)) {
        const row = (await read(Math.floor(item.id / 64)))[item.id % 64];
        if (request !== latest) return;
        if (row[0] !== key) throw Error("Index mismatch");
        const [, source, title, body, info, url] = row;
        if (isExternalOnlyResearchSource(source, url)) continue;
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
        related: list[0].hits < terms.length,
        total: list.length,
        rows: rows.sort((a, b) => b.score - a.score),
      });
    }
    if (latest === request) postMessage({ request, results, terms });
  } catch {
    if (latest === request) postMessage({ request, error: true });
  }
};
