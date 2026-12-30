import "./books.css";
import { Urdu } from "./Urdu.jsx";
import React, { useMemo, useState, useEffect } from "react";
import { studyLikeVerse } from "./quran-marks.js";
import { tajweedWords } from "./tajweed-words.js";
import { unpack } from "./library-data";
import {
  conjugationTable,
  formCode,
  verbClass,
  observed,
  trees,
} from "./grammar-engine.js";

const parts = {
  P: "Preposition",
  N: "Noun",
  PN: "Proper noun",
  V: "Verb",
  ADJ: "Adjective",
  DET: "Article",
  PRON: "Pronoun",
  REL: "Relative pronoun",
  DEM: "Demonstrative",
  T: "Time adverb",
  LOC: "Place adverb",
  CONJ: "Conjunction",
  NEG: "Negation",
  INTG: "Question",
  VOC: "Vocative",
  COND: "Condition",
  EMPH: "Emphasis",
  FUT: "Future",
  SUB: "Subordinator",
  ACC: "Accusative particle",
  REM: "Resumption",
  CIRC: "Circumstantial",
  PRP: "Purpose",
  PRO: "Prohibition",
  EXL: "Exception",
  RES: "Restriction",
  RSLT: "Result",
  IMPV: "Imperative",
  INL: "Initial letters",
  CERT: "Certainty",
  SUP: "Supplemental",
  INT: "Interpretation",
  INC: "Inceptive",
  ANS: "Answer",
  AMD: "Amendment",
  CAUS: "Cause",
  AVR: "Aversion",
  EQ: "Equalization",
  EXH: "Exhortation",
  EXP: "Explanation",
  IMPN: "Imperative noun",
  PREV: "Preventive",
  RET: "Retraction",
  SUR: "Surprise",
  COM: "Accompaniment",
};
const rules = {
  ham_wasl: "Hamzat al-wasl",
  slnt: "Silent",
  laam_shamsiyah: "Sun letter",
  qalaqah: "Qalqalah",
  ikhafa: "Ikhfa",
  ikhafa_shafawi: "Ikhfa shafawi",
  iqlab: "Iqlab",
  ghunnah: "Ghunnah",
  idgham_ghunnah: "Idgham with ghunnah",
  idgham_wo_ghunnah: "Idgham without ghunnah",
  idgham_shafawi: "Idgham shafawi",
  idgham_mutajanisayn: "Idgham mutajanisayn",
  idgham_mutaqaribayn: "Idgham mutaqaribayn",
  madda_normal: "Natural madd",
  madda_permissible: "Permissible madd",
  madda_necessary: "Necessary madd",
  madda_obligatory: "Obligatory madd",
};
function tone(rule) {
  if (rule.startsWith("madda")) return "length";
  if (rule.startsWith("idgham")) return "merge";
  if (["slnt", "ham_wasl", "laam_shamsiyah"].includes(rule)) return "silent";
  return rule === "qalaqah" ? "echo" : "nasal";
}
const traits = {
  JUS: "Jussive",
  SUBJ: "Subjunctive",
  GEN: "Genitive",
  NOM: "Nominative",
  ACC: "Accusative",
  INDEF: "Indefinite",
  PERF: "Perfect",
  IMPF: "Imperfect",
  IMPV: "Imperative",
  ACT: "Active",
  PASS: "Passive",
  PCPL: "Participle",
  VN: "Verbal noun",
};
function describe(code) {
  if (/[ء-ي]/.test(code)) return "Special class · " + code;
  if (traits[code]) return traits[code];
  if (code.startsWith("(")) return "Form " + code.slice(1, -1);
  const labels = {
    1: "First person",
    2: "Second person",
    3: "Third person",
    M: "Masculine",
    F: "Feminine",
    S: "Singular",
    D: "Dual",
    P: "Plural",
  };
  return [...code].map((c) => labels[c] || c).join(" ");
}

let notesRequest;
function loadNotes() {
  notesRequest ??= unpack("/study/word-notes.bin").catch((error) => {
    notesRequest = null;
    throw error;
  });
  return notesRequest;
}

function findLocations(notes, field, value) {
  const locations = [];
  let count = 0;
  notes.forEach((chapter, s) =>
    chapter.forEach((verse, a) => {
      const hits = [];
      verse.forEach((note, index) => {
        if (note[field] === value) hits.push(index + 1);
      });
      if (hits.length) {
        locations.push([s + 1, a + 1, hits]);
        count += hits.length;
      }
    }),
  );
  return { count, locations };
}

function Locations({ notes, root, form, surah, ayah, word, onVerse }) {
  const [related, setRelated] = useState(false);
  const [limit, setLimit] = useState(8);
  const { count, locations } = React.useMemo(
    () => findLocations(notes, related ? 1 : 3, related ? root : form),
    [notes, related, root, form],
  );
  return (
    <>
      {root && (
        <div className="studyTabs">
          {["Same form", "Same root"].map((label, i) => (
            <button
              key={label}
              aria-pressed={related === Boolean(i)}
              onClick={() => {
                setRelated(Boolean(i));
                setLimit(8);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <strong>
        {count} {count === 1 ? "occurrence" : "occurrences"} in{" "}
        {locations.length} {locations.length === 1 ? "ayah" : "ayahs"}
      </strong>
      <small>
        {related
          ? "Includes other words from this root."
          : "Matches the same vowel marks and attached particles."}
      </small>
      <small>Surah · ayah · word</small>
      <div className="verseLinks">
        {locations.slice(0, limit).map(([s, a, hits]) =>
          hits.map((position) => (
            <button
              key={[s, a, position].join(":")}
              disabled={s === surah && a === ayah && word === position}
              onClick={() => onVerse(s, a, position, word)}
            >
              {s}:{a}:{position}
            </button>
          )),
        )}
        {limit < locations.length && (
          <button onClick={() => setLimit(limit + 20)}>Show more</button>
        )}
      </div>
    </>
  );
}

function Morphology({ tags, analysis }) {
  const kinds = { PREFIX: "Prefix", STEM: "Stem", SUFFIX: "Suffix" };
  return (
    <div className="morphology">
      <h4>Full morphology</h4>
      {analysis.map(([text, kind, lemma, features], i) => (
        <div key={i}>
          <b lang="ar" dir="rtl">
            {text}
          </b>
          <strong>
            {kinds[kind]} · {parts[tags[i]] || tags[i]}
          </strong>
          {lemma && (
            <span>
              Lemma{" "}
              <b lang="ar" dir="rtl">
                {lemma}
              </b>
            </span>
          )}
          {features.length > 0 && (
            <span>{features.map(describe).join(" · ")}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function DependencyTree({ words, surah, ayah, selected, select }) {
  const links = trees[surah + ":" + ayah];
  const complete = links?.length === words.length;
  function branch(head) {
    return (
      <ul>
        {links.map(([parent, role], i) =>
          parent !== head ? null : (
            <li key={i}>
              <button
                type="button"
                aria-pressed={selected === i}
                onClick={() => select(i)}
              >
                <b lang="ar" dir="rtl">
                  {words[i][0]}
                </b>
                <span>
                  {i + 1} · {role}
                </span>
              </button>
              {links.some(([h]) => h === i + 1) && branch(i + 1)}
            </li>
          ),
        )}
      </ul>
    );
  }
  return (
    <details className="irab">
      <summary>
        Iʿrāb · {surah}:{ayah}
      </summary>
      {complete ? (
        <>
          <small>
            One word-level reading. Indented words depend on the word above. Tap
            to study.
          </small>
          {branch(0)}
        </>
      ) : (
        <small>
          No local tree for this ayah. Word morphology is available below.
        </small>
      )}
      <a
        href={
          "https://corpus.quran.com/treebank.jsp?chapter=" +
          surah +
          "&verse=" +
          ayah
        }
        target="_blank"
        rel="noreferrer"
      >
        Check the Corpus online ↗
      </a>
    </details>
  );
}

function AdvancedGrammar({
  tags,
  analysis,
  root,
  form,
  notes,
  visit,
  wordIndex,
}) {
  const stem = analysis.findIndex(([, kind]) => kind === "STEM");
  const tag = tags[stem] || tags[0];
  const features = analysis[stem]?.[3] || [];
  const verb = tag === "V";
  const nominal = ["N", "PN", "ADJ", "PRON"].includes(tag);
  const mood = features.find((x) =>
    ["JUS", "SUBJ", "NOM", "ACC", "GEN"].includes(x),
  );
  const detectedForm = formCode(features);
  const table = verb && root ? conjugationTable(root, detectedForm) : [];
  const examples = verb ? observed(notes, root, detectedForm) : [];
  return (
    <section className="advancedGrammar">
      <h4>Advanced grammar</h4>
      <p>
        {verb
          ? "This word is analysed as a verb. Review its tense, voice, person, number and mood in the features below."
          : nominal
            ? "This word is analysed as a nominal expression. Review its part of speech, case and definiteness in the features below."
            : "This word is analysed as a particle or other grammatical element."}
      </p>
      <dl>
        <div>
          <dt>Stem type</dt>
          <dd>{parts[tag] || tag || "Unspecified"}</dd>
        </div>
        <div>
          <dt>Inflection cue</dt>
          <dd>{mood ? describe(mood) : "Not encoded in this token"}</dd>
        </div>
        {verb && root && (
          <div>
            <dt>Verb class</dt>
            <dd>{verbClass(root)}</dd>
          </div>
        )}
        {verb && root?.length === 3 && (
          <div>
            <dt>Verb form</dt>
            <dd>
              Form {detectedForm}
              {detectedForm !== "I" && " · Mazeed Feeh"}
            </dd>
          </div>
        )}
        {root && (
          <div>
            <dt>Root</dt>
            <dd dir="rtl" lang="ar">
              {[...root].join(" · ")}
            </dd>
          </div>
        )}
        {form && (
          <div>
            <dt>Surface form</dt>
            <dd dir="rtl" lang="ar">
              {form}
            </dd>
          </div>
        )}
      </dl>
      {table.length > 0 && (
        <div className="conjugationTable" tabIndex={0}>
          <table>
            <caption>Active conjugation · Form {detectedForm}</caption>
            <thead>
              <tr>
                {["Pronoun", "Past", "Present", "Command"].map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map(([label, ...cells]) => (
                <tr key={label}>
                  <th scope="row" lang="ar">
                    {label}
                  </th>
                  {cells.map((x, i) => (
                    <td key={i} lang="ar" dir="rtl">
                      {x}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {verb && !table.length && (
        <small>Only attested forms are shown for this verb.</small>
      )}
      {examples.length > 0 && (
        <details className="observed">
          <summary>Quranic forms · {examples.length}</summary>
          <small>
            Same root and pattern, including attached particles and pronouns.
          </small>
          {examples.map(({ text, features, locations }, i) => (
            <details key={i}>
              <summary>
                <b lang="ar" dir="rtl">
                  {text}
                </b>{" "}
                · {features.map(describe).join(" · ")}
              </summary>
              <div className="verseLinks">
                {locations.map(([s, a, w]) => (
                  <button
                    key={[s, a, w].join(":")}
                    onClick={() => visit(s, a, w, wordIndex + 1)}
                  >
                    {s}:{a}:{w}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </details>
      )}
      <small>
        The panel combines Quranic Arabic Corpus tags with standard ṣarf pattern
        names. Weak, hamzated and doubled classes are calculated from the
        annotated root. It is a study aid, not a substitute for a qualified
        Arabic teacher.
      </small>
    </section>
  );
}

export function coloured(spans) {
  return spans.map(([rule, text], i) =>
    rule ? (
      <span key={i} data-rule={tone(rule)} title={rules[rule]}>
        {text}
      </span>
    ) : (
      text
    ),
  );
}

/** The names of the Tajweed rules used in an ayah, in their colours. */
export function ColourKey({ segments }) {
  return (
    <div className="ruleKey">
      {[...new Set(segments.map(([rule]) => rule).filter(Boolean))].map((rule) => (
        <span key={rule} data-rule={tone(rule)}>{rules[rule]}</span>
      ))}
    </div>
  );
}

function WordStudy({
  words,
  surah,
  ayah,
  segments,
  tajweed: taj,
  english,
  urdu: showUrdu,
  initialWord,
  onVerse,
}) {
  const groups = React.useMemo(
    () => (taj && segments.length ? tajweedWords(segments, words) : null),
    [taj, segments, words],
  );
  const [notes, setNotes] = useState(null);
  const [selected, select] = useState(initialWord ? initialWord - 1 : null);
  const [advanced, setAdvanced] = useState(false);
  const selectedRow = React.useRef(null);
  function visit(s, a, position, from) {
    if (surah === s && ayah === a) select(position - 1);
    else onVerse(s, a, position, from);
  }
  useEffect(() => {
    if (selected === null || notes === null) return;
    selectedRow.current?.scrollIntoView({ block: "start" });
  }, [selected, notes]);
  useEffect(() => {
    let active = true;
    loadNotes().then(
      (data) => {
        if (active) setNotes(data);
      },
      () => {
        if (active) setNotes(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <p dir="rtl" lang="ar">
        {words.map(([word], i) => (
          <React.Fragment key={i}>
            {!groups && i > 0 && " "}
            <button
              className="studyWord"
              aria-pressed={selected === i}
              onClick={() => select(i)}
            >
              {groups ? coloured(groups[i][0]) : word}
            </button>
            {groups && coloured(groups[i][1])}
          </React.Fragment>
        ))}
      </p>
      {taj &&
        (groups ? (
          <ColourKey segments={segments} />
        ) : (
          <small>Colour annotations unavailable for this ayah.</small>
        ))}
      <DependencyTree {...{ words, surah, ayah, selected, select }} />
      <div className="wordStudy">
        <small>
          {notes === false
            ? "Urdu and word locations unavailable."
            : notes
              ? "Tap a word for grammar and other ayahs."
              : "Opening Urdu meanings…"}
        </small>
        {words.map(([word, meaning, tags, analysis], i) => {
          const [urdu, root, features, form] =
            notes?.[surah - 1]?.[ayah - 1]?.[i] || [];
          const expanded = selected === i;
          return (
            <div key={i} ref={expanded ? selectedRow : null}>
              <button
                className="wordRow"
                aria-expanded={expanded}
                onClick={() => select(expanded ? null : i)}
              >
                <span>
                  {english && meaning}
                  <small>
                    {tags.map((tag) => parts[tag] || tag).join(" + ")}
                  </small>
                </span>
                <span>
                  <span dir="rtl" lang="ar">
                    {word}
                  </span>
                  {showUrdu && (urdu ? (
                    <Urdu as="span">{urdu}</Urdu>
                  ) : (
                    urdu === "" && <small>No separate Urdu gloss</small>
                  ))}
                </span>
              </button>
              {expanded && (
                <div className="wordDetails">
                  <strong>
                    Grammar · {surah}:{ayah}:{i + 1}
                  </strong>
                  <span>
                    {tags.map((tag) => parts[tag] || tag).join(" + ")}
                  </span>
                  {features?.length > 0 && (
                    <span>{features.map(describe).join(" · ")}</span>
                  )}
                  {root && (
                    <span>
                      Root{" "}
                      <b dir="rtl" lang="ar">
                        {[...root].join(" ")}
                      </b>
                    </span>
                  )}
                  <Morphology tags={tags} analysis={analysis} />
                  <button
                    className="advancedToggle"
                    onClick={() => setAdvanced((value) => !value)}
                  >
                    {advanced
                      ? "Hide advanced grammar"
                      : "Show advanced grammar"}
                  </button>
                  {advanced && (
                    <AdvancedGrammar
                      wordIndex={i}
                      {...{ tags, analysis, root, form, notes, visit }}
                    />
                  )}
                  {form && (
                    <Locations
                      word={i + 1}
                      onVerse={visit}
                      {...{ notes, root, form, surah, ayah }}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function VerseStudy({
  surah,
  ayah,
  arabic,
  onVerse,
  initialWord,
  tajweed,
  english,
  urdu,
}) {
  const [data, set] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    unpack("/study/" + surah + ".bin", controller.signal)
      .then((rows) => set({ surah, rows }))
      .catch(() => {
        if (!controller.signal.aborted) set({ surah, error: true });
      });
    return () => controller.abort();
  }, [surah]);
  const row = data?.surah === surah ? data.rows?.[ayah - 1] : undefined;
  const [segments, words] = useMemo(() => row ? studyLikeVerse(row, arabic) : [[], []], [row, arabic]);
  return (
    <div className="verseStudy">
      {!words.length && (
        <p dir="rtl" lang="ar">
          {arabic}
        </p>
      )}
      {!words.length ? (
          <small>
            {data?.error ? "Study data unavailable" : "Opening study notes…"}
          </small>
        ) : (
          <>
            <WordStudy
              {...{ words, surah, ayah, segments, tajweed, english, urdu, initialWord, onVerse }}
            />
            <small>
              Word meanings and Tajweed: Quran data provided by Quran Foundation. Grammar:{" "}
              <a href="https://corpus.quran.com">Quranic Arabic Corpus</a> ·{" "}
              <a href="/study/copyright.txt">Credits</a>
            </small>
          </>
        )}
    </div>
  );
}
