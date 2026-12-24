import names from "./tools/surah-names.json" with { type: "json" };

const stop = new Set("a an the of on in as or for to can is am are do does did i me my we you and with that it be this how many what who where why tell give explain about islam islamic quran hadith ayah ayahs verse verses surah surahs".split(" "));
const words = (text) => text.toLocaleLowerCase().replace(/[’']/g, "").match(/[a-z0-9\u0600-\u06ff]+/g) || [];
const meaningful = (text) => words(text).filter((word) => !stop.has(word));
function factScore(query, fact) {
  const queryWords = meaningful(query);
  const haystack = words([fact.title, fact.text, fact.source].filter(Boolean).join(" "));
  return queryWords.reduce((score, word) => score + (haystack.includes(word) ? 1 : 0), 0);
}
function referenceFromFact(fact) {
  const match = String(fact.text || "").match(/(?:Quran|Qur'an)\s+(\d+:\d+)/i);
  const ref = fact.ref || match?.[1];
  return ref ? { label: "Quran " + ref, ref, href: "quran/" + ref } : { label: fact.source, href: fact.url };
}
function localEditionAnswer(quranRows, query) {
  if (!quranRows?.length) return null;
  const lower = query.toLocaleLowerCase();
  if (/\b(how many|number|count)\b/.test(lower) && /\b(surah|surahs|chapter|chapters)\b/.test(lower)) return { answer: `${quranRows.length} surahs are included in this local Quran edition.`, citations: [{ label: "Local Quran edition · chapter index", href: "quran/1:1" }] };
  if (/\b(how many|number|count)\b/.test(lower) && /\b(ayah|ayahs|verse|verses)\b/.test(lower) && !/\b(in|of)\b/.test(lower)) {
    const total = quranRows.reduce((sum, chapter) => sum + chapter.length, 0);
    return { answer: `${total.toLocaleString()} numbered ayahs are included in this local Quran edition. Verse divisions can differ between counting traditions.`, citations: [{ label: "Local Quran edition · chapter index", href: "quran/1:1" }] };
  }
  if (/\b(how many|number|count)\b/.test(lower) && /\b(ayah|ayahs|verse|verses)\b/.test(lower)) {
    const match = names.findIndex((name) => lower.includes(name.toLocaleLowerCase()));
    if (match >= 0) return { answer: `Surah ${names[match]} has ${quranRows[match].length} numbered ayahs in this local edition.`, citations: [{ label: `Quran · ${names[match]}`, href: `quran/${match + 1}:1` }] };
  }
  const reference = query.match(/\b(\d{1,3}:\d{1,3})\b/);
  if (reference) {
    const [surah, ayah] = reference[1].split(":").map(Number);
    const row = quranRows[surah - 1]?.[ayah - 1];
    if (row) return { answer: row[1], arabic: row[0], citations: [{ label: `Quran ${reference[1]}`, ref: reference[1], href: `quran/${reference[1]}` }] };
  }
  return null;
}
export function answerQuestion(query, { quranRows, studyPool, cards = [], matches = [] } = {}) {
  const text = query.trim();
  if (!text) return null;
  const computed = localEditionAnswer(quranRows, text);
  if (computed) return { ...computed, verified: true };
  const candidates = [...(studyPool?.facts || []), ...cards].map((fact) => ({ fact, score: factScore(text, fact) })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (best && best.score >= Math.max(1, meaningful(text).length * 0.35)) return { answer: best.fact.text, citations: [referenceFromFact(best.fact)], verified: true };
  const passage = matches.flatMap((group) => group.rows || [])[0];
  if (!passage?.preview) return null;
  return { answer: passage.preview, citations: [{ label: passage.source + (passage.title ? " · " + passage.title : ""), resultId: passage.id }], extractive: true };
}
