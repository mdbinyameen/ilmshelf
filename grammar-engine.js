// Use attested token features, never infer a verb from a participle's pattern.
export function formCode(features) {
  return features.find((f) => /^\([IVX]+\)$/.test(f))?.slice(1, -1) || "I";
}
export function verbClass(root) {
  if (!root) return "Unspecified";
  if (root.length !== 3) return root.length === 4 ? "Quadriliteral" : "Other";
  const weak = [...root]
    .map((x, i) => ("وي".includes(x) ? i : -1))
    .filter((i) => i >= 0);
  const result = [];
  if (/[ءأإؤئا]/.test(root)) result.push("Hamzated");
  if (weak.length > 1)
    result.push(
      weak[1] - weak[0] === 1
        ? "Adjacent doubly weak"
        : "Separated doubly weak",
    );
  else if (weak.length)
    result.push(["Assimilated", "Hollow", "Defective"][weak[0]]);
  if (root[1] === root[2] && !weak.length) result.push("Doubled");
  return (result.join(" · ") || "Sound") + " root";
}

// Explicit principal stems. Short stems precede consonant suffixes and zero endings.
const stems = {
  "قول:I": ["قَال", "قُل", "َقُول", "َقُل", "قُول", "قُل"],
  "كون:I": ["كَان", "كُن", "َكُون", "َكُن", "كُون", "كُن"],
  "قوم:I": ["قَام", "قُم", "َقُوم", "َقُم", "قُوم", "قُم"],
  "وعد:I": ["وَعَد", "وَعَد", "َعِد", "َعِد", "عِد", "عِد"],
  "عون:X": ["اِسْتَعَان", "اِسْتَعَن", "َسْتَعِين", "َسْتَعِن", "اِسْتَعِين", "اِسْتَعِن"],
  "قوم:X": ["اِسْتَقَام", "اِسْتَقَم", "َسْتَقِيم", "َسْتَقِم", "اِسْتَقِيم", "اِسْتَقِم"],
  "قوم:IV": ["أَقَام", "أَقَم", "ُقِيم", "ُقِم", "أَقِيم", "أَقِم"],
  "امن:IV": ["آمَن", "آمَن", "ُؤْمِن", "ُؤْمِن", "آمِن", "آمِن"],
  "عبد:I": ["عَبَد", "عَبَد", "َعْبُد", "َعْبُد", "اُعْبُد", "اُعْبُد"],
};
const patterns = {
  II: ["1َ2َّ3", "ُ1َ2ِّ3", "1َ2ِّ3"],
  III: ["1َا2َ3", "ُ1َا2ِ3", "1َا2ِ3"],
  IV: ["أَ1ْ2َ3", "ُ1ْ2ِ3", "أَ1ْ2ِ3"],
  V: ["تَ1َ2َّ3", "َتَ1َ2َّ3", "تَ1َ2َّ3"],
  VI: ["تَ1َا2َ3", "َتَ1َا2َ3", "تَ1َا2َ3"],
  VII: ["اِنْ1َ2َ3", "َنْ1َ2ِ3", "اِنْ1َ2ِ3"],
  VIII: ["اِ1ْتَ2َ3", "َ1ْتَ2ِ3", "اِ1ْتَ2ِ3"],
  X: ["اِسْتَ1ْ2َ3", "َسْتَ1ْ2ِ3", "اِسْتَ1ْ2ِ3"],
};
const pronouns = "هو هما هما هي هم هنّ أنتَ أنتِ أنتما أنتم أنتنّ أنا نحن".split(
  " ",
);
const past = "َ َا َتَا َتْ ُوا ْنَ ْتَ ْتِ ْتُمَا ْتُمْ ْتُنَّ ْتُ ْنَا".split(" ");
const indicative = "ُ َانِ َانِ ُ ُونَ ْنَ ُ ِينَ َانِ ُونَ ْنَ ُ ُ".split(" ");
const command = "ْ ِي َا ُوا ْنَ".split(" ");
export function conjugationTable(root, code) {
  let set = stems[root + ":" + code];
  const finalY = code === "I" && ["هدي", "رمي"].includes(root);
  if (finalY) {
    const [a, b] = root;
    set = [
      a + "َ" + b,
      a + "َ" + b,
      "َ" + a + "ْ" + b,
      "َ" + a + "ْ" + b,
      "اِ" + a + "ْ" + b,
      "اِ" + a + "ْ" + b,
    ];
  }
  if (
    !set &&
    patterns[code] &&
    verbClass(root) === "Sound root" &&
    !(code === "VIII" && /^[تثدذزصضطظ]/.test(root))
  ) {
    const [p, m, c] = patterns[code].map((t) =>
      t.replace(/[123]/g, (d) => root[+d - 1]),
    );
    set = [p, p, m, m, c, c];
  }
  if (!set) return [];
  const [p, ps, m, ms, c, cs] = set;
  return pronouns.map((name, i) => {
    const prefix = "ييتتييتتتتتأن"[i];
    const short = i === 5 || i === 10;
    const order = i >= 6 && i <= 10;
    const cells = [
      name + (i === 1 ? " (مذكر)" : i === 2 ? " (مؤنث)" : ""),
      finalY
        ? p + (["َى", "َيَا", "َتَا", "َتْ", "َوْا"][i] ?? "َي" + past[i])
        : (i < 5 ? p : ps) + past[i],
      prefix +
        (short ? ms : m) +
        (finalY
          ? [
              "ِي",
              "ِيَانِ",
              "ِيَانِ",
              "ِي",
              "ُونَ",
              "ِينَ",
              "ِي",
              "ِينَ",
              "ِيَانِ",
              "ُونَ",
              "ِينَ",
              "ِي",
              "ِي",
            ][i]
          : indicative[i]),
      order
        ? (i === 6 || short ? cs : c) +
          (finalY ? ["ِ", "ِي", "ِيَا", "ُوا", "ِينَ"][i - 6] : command[i - 6])
        : "—",
    ];
    // Identical radical and suffix consonants coalesce in connected spelling.
    return cells.map((value, column) =>
      column ? value.replace(/نْن/g, "نّ").replace(/تْت/g, "تّ") : value,
    );
  });
}
const indexes = new WeakMap();
export function observed(notes, root, code) {
  if (!notes || !root) return [];
  if (!indexes.has(notes)) {
    const index = new Map();
    notes.forEach((chapter, s) =>
      chapter.forEach((verse, a) =>
        verse.forEach(([, r, f, text], i) => {
          const tense = f.find((x) => ["IMPF", "PERF", "IMPV"].includes(x));
          if (!tense || !r) return;
          const key = r + ":" + formCode(f);
          if (!index.has(key)) index.set(key, new Map());
          const rows = index.get(key);
          const id = text + ":" + f.join(",");
          if (!rows.has(id)) rows.set(id, { text, features: f, locations: [] });
          rows.get(id).locations.push([s + 1, a + 1, i + 1]);
        }),
      ),
    );
    indexes.set(notes, index);
  }
  return [
    ...(indexes
      .get(notes)
      .get(root + ":" + code)
      ?.values() || []),
  ];
}

// Original word-level study analyses. Heads are 1-based. Zero starts a clause
// or a phrase carried over from the preceding ayah.
export const trees = {
  "1:1": [
    [0, "Prepositional phrase · جار ومجرور"],
    [1, "Possessor · مضاف إليه"],
    [2, "Adjective · نعت"],
    [2, "Adjective · نعت"],
  ],
  "1:2": [
    [0, "Topic · مبتدأ"],
    [1, "Predicate phrase · خبر"],
    [2, "Attribute · نعت"],
    [3, "Possessor · مضاف إليه"],
  ],
  "1:3": [
    [0, "Attribute continuing 1:2 · نعت"],
    [0, "Attribute continuing 1:2 · نعت"],
  ],
  "1:4": [
    [0, "Attribute continuing 1:2 · نعت"],
    [1, "Genitive complement · مضاف إليه"],
    [2, "Genitive complement · مضاف إليه"],
  ],
  "1:5": [
    [2, "Fronted object · مفعول به مقدّم"],
    [0, "Verb with implicit subject · فعل وفاعل مستتر"],
    [4, "Fronted object with conjunction · مفعول به مقدّم"],
    [2, "Coordinated verb · فعل معطوف"],
  ],
  "1:6": [
    [0, "Command with object نا · أمر ومفعول به"],
    [1, "Second object · مفعول به ثانٍ"],
    [2, "Adjective · نعت"],
  ],
  "1:7": [
    [0, "Apposition to the path in 1:6 · بدل"],
    [1, "Relative in genitive position · مضاف إليه"],
    [2, "Relative clause · صلة الموصول"],
    [3, "Prepositional phrase · جار ومجرور"],
    [2, "Apposition · بدل"],
    [5, "Genitive complement · مضاف إليه"],
    [6, "Prepositional phrase · جار ومجرور"],
    [9, "Conjunction and negation · عطف ونفي"],
    [6, "Coordinated noun · معطوف"],
  ],
  "108:1": [
    [0, "Particle and its pronoun · إنّ واسمها"],
    [1, "Predicate clause with first object · خبر إنّ"],
    [2, "Second object · مفعول به ثانٍ"],
  ],
  "108:2": [
    [0, "Command · فعل أمر"],
    [1, "Prepositional phrase · جار ومجرور"],
    [1, "Coordinated command · معطوف"],
  ],
  "108:3": [
    [0, "Accusative particle · إنّ"],
    [1, "Noun of inna · اسم إنّ"],
    [4, "Separating pronoun · ضمير فصل"],
    [1, "Predicate · خبر إنّ"],
  ],
  "112:1": [
    [0, "Command · فعل أمر"],
    [1, "Quoted clause topic · مبتدأ"],
    [2, "Inner topic · مبتدأ ثانٍ"],
    [3, "Predicate · خبر"],
  ],
  "112:2": [
    [0, "Topic · مبتدأ"],
    [1, "Predicate · خبر"],
  ],
  "112:3": [
    [2, "Negative jussive particle · حرف جزم"],
    [0, "Jussive verb · مضارع مجزوم"],
    [4, "Conjunction and jussive particle · عطف وجزم"],
    [2, "Coordinated passive · معطوف مبني للمجهول"],
  ],
  "112:4": [
    [2, "Conjunction and jussive particle · عطف وجزم"],
    [0, "Incomplete verb · فعل ناقص"],
    [4, "Prepositional phrase · جار ومجرور"],
    [2, "Fronted predicate · خبر يكن مقدّم"],
    [2, "Delayed noun · اسم يكن مؤخّر"],
  ],
};
