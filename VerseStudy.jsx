import React, { useState, useEffect } from "react";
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
export default function VerseStudy({ surah, ayah, arabic }) {
  const [mode, choose] = useState("Read");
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
  const taj = mode === "Tajweed";
  return (
    <div className="verseStudy">
      <div className="studyTabs">
        {["Read", "Tajweed", "Words & grammar"].map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => choose(m)}>
            {m}
          </button>
        ))}
      </div>
      <p dir="rtl" lang="ar">
        {taj && segments.length
          ? segments.map(([rule, text], i) =>
              rule ? (
                <span key={i} data-rule={tone(rule)} title={rules[rule]}>
                  {text}
                </span>
              ) : (
                text
              ),
            )
          : arabic}
      </p>
      {mode !== "Read" &&
        (!words.length ? (
          <small>
            {data?.error ? "Study data unavailable" : "Opening study notes…"}
          </small>
        ) : (
          <>
            {taj ? (
              segments.length ? (
                <div className="ruleKey">
                  {[
                    ...new Set(segments.map(([rule]) => rule).filter(Boolean)),
                  ].map((rule) => (
                    <span key={rule} data-rule={tone(rule)}>
                      {rules[rule]}
                    </span>
                  ))}
                </div>
              ) : (
                <small>Colour annotations unavailable for this ayah.</small>
              )
            ) : (
              <div>
                {words.map(([word, meaning, tags], i) => (
                  <div className="wordRow" key={i}>
                    <div>
                      {meaning}
                      <small>
                        {tags.map((tag) => parts[tag] || tag).join(" + ")}
                      </small>
                    </div>
                    <span dir="rtl" lang="ar">
                      {word}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <small>
              Quran.com ·{" "}
              {taj ? (
                "Tajweed"
              ) : (
                <>
                  English meanings ·{" "}
                  <a href="https://corpus.quran.com">Quranic Arabic Corpus</a> ·{" "}
                  <a href="/study/copyright.txt">Credits</a>
                </>
              )}
            </small>
          </>
        ))}
    </div>
  );
}
