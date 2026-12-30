// In this data the gradings under these names repeat those of al-Albani in 95 to 97 of 100 hadith, so they are not a second opinion.
const copies = new Set(["Muhammad Muhyi Al-Din Abdul Hamid", "Abu Ghuddah", "Muhammad Fouad Abd al-Baqi", "Ahmad Muhammad Shakir"]);

/** What each scholar graded the narration, by name, and how much it counts. */
export function authority(source, info = "") {
  if (/^Sahih (?:al-Bukhari|Muslim)/.test(source)) return { grade: "Sahih", weight: 1 };
  const graders = info.split(" · ").map((line) => line.split(" — ")).filter(([name, grade]) => grade && grade !== "-" && !copies.has(name));
  if (!graders.length) return { grade: "", weight: 0.35 };
  const grades = graders.map(([, grade]) => grade);
  const named = graders.map(([name, grade]) => name + ": " + grade.replace(/\bM(?:u|au)quf\b/, "Mawquf (a companion’s words)").replace(/\bMaqtu\b/, "Maqtu (a later Muslim’s words)")).join(" · ");
  const weak = grades.filter((g) => /da.?if|weak|munkar|mawdu|maudu|fabricat|shadh|ضعيف|موضوع|منكر|باطل|واه/i.test(g)).length;
  const sahih = grades.filter((g) => /sahih|صحيح|متفق/i.test(g)).length;
  if (weak * 2 >= grades.length) return { grade: "Graded weak · " + named, weight: -0.8, weak };
  if (sahih * 2 >= grades.length) return { grade: named, weight: weak ? 0.6 : 0.85, weak };
  return { grade: named, weight: weak ? 0.4 : 0.65, weak };
}

/** The line shown under a hadith. `info` holds the gradings of the Hadith API, packed by tools/grades.py. */
export const gradeLine = (title, info) => {
  if (/^Sahih (?:al-Bukhari|Muslim)/.test(title)) return "From " + title + ", a collection of sahih hadith";
  const { grade } = authority(title, info);
  return grade ? "Grading: " + grade : "This source gives no grading for this hadith.";
};
