import React, { useState, useEffect } from "react";
import { tajweedWords } from "./tajweed-words.js";
import { unpack } from "./library-data";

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

function Locations({ notes, root, form, surah, ayah, word, mode, onVerse }) {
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
              onClick={() => onVerse(s, a, position, mode, word)}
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
    <details className="morphology">
      <summary>Full morphology</summary>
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
    </details>
  );
}

function coloured(spans) {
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

function WordStudy({
  words,
  surah,
  ayah,
  segments,
  mode,
  initialWord,
  onVerse,
}) {
  const taj = mode === "Tajweed";
  const groups = React.useMemo(
    () => (taj && segments.length ? tajweedWords(segments, words) : null),
    [taj, segments, words],
  );
  const [notes, setNotes] = useState(null);
  const [selected, select] = useState(initialWord ? initialWord - 1 : null);
  const selectedRow = React.useRef(null);
  function visit(s, a, position, mode, from) {
    if (surah === s && ayah === a) select(position - 1);
    else onVerse(s, a, position, mode, from);
  }
  useEffect(() => {
    if (selected === null || notes === null) return;
    selectedRow.current?.scrollIntoView({ block: taj ? "center" : "start" });
  }, [selected, notes, taj]);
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
          <div className="ruleKey">
            {[...new Set(segments.map(([rule]) => rule).filter(Boolean))].map(
              (rule) => (
                <span key={rule} data-rule={tone(rule)}>
                  {rules[rule]}
                </span>
              ),
            )}
          </div>
        ) : (
          <small>Colour annotations unavailable for this ayah.</small>
        ))}
      <div className="wordStudy">
        <small>
          {notes === false
            ? "Urdu and word locations unavailable."
            : notes
              ? "Tap a word for grammar and other ayahs."
              : "Opening Urdu meanings…"}
        </small>
        {words.map(([word, meaning, tags, analysis], i) => {
          if (taj && i !== selected) return null;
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
                  {meaning}
                  <small>
                    {tags.map((tag) => parts[tag] || tag).join(" + ")}
                  </small>
                </span>
                <span>
                  <span dir="rtl" lang="ar">
                    {word}
                  </span>
                  {urdu ? (
                    <span dir="rtl" lang="ur">
                      {urdu}
                    </span>
                  ) : (
                    urdu === "" && <small>No separate Urdu gloss</small>
                  )}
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
                  {form && (
                    <Locations
                      word={i + 1}
                      onVerse={visit}
                      {...{ notes, root, form, surah, ayah, mode }}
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
  initialMode,
}) {
  const [mode, choose] = useState(initialMode || "Read");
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
  const [segments = [], words = []] =
    data?.surah === surah ? data.rows?.[ayah - 1] || [] : [];
  return (
    <div className="verseStudy">
      <div className="studyTabs">
        {["Read", "Tajweed", "Words & grammar"].map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => choose(m)}>
            {m}
          </button>
        ))}
      </div>
      {(mode === "Read" || !words.length) && (
        <p dir="rtl" lang="ar">
          {arabic}
        </p>
      )}
      {mode !== "Read" &&
        (!words.length ? (
          <small>
            {data?.error ? "Study data unavailable" : "Opening study notes…"}
          </small>
        ) : (
          <>
            <WordStudy
              {...{ words, surah, ayah, segments, mode, initialWord, onVerse }}
            />
            <small>
              Quran.com · Tajweed, English and Urdu meanings ·{" "}
              <a href="https://corpus.quran.com">Quranic Arabic Corpus</a> ·{" "}
              <a href="/study/copyright.txt">Credits</a>
            </small>
          </>
        ))}
    </div>
  );
}
