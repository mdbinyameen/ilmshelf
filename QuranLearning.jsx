import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, Brain, Check, ChevronRight, Clock3, GraduationCap, RotateCcw } from "lucide-react";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import { setStorage } from "./app-storage.js";
import names from "./tools/surah-names.json" with { type: "json" };

const modes = [
  ["daily", "Five-minute lesson", "One ayah to read, understand and recall."],
  ["beginner", "Start from zero", "Letters, vowel marks and joining with Quran words."],
  ["words", "Common words", "Frequent Quran words linked to their ayahs."],
  ["review", "Spaced review", "Bring back saved words and ayahs before they fade."],
  ["memorise", "Memorisation", "Hide words, lines and the full ayah progressively."],
];
const beginner = [
  ["ا", "Alif", "اَلْحَمْدُ"],
  ["ب", "Ba", "بِسْمِ"],
  ["ت", "Ta", "تَبَّتْ"],
  ["م", "Mim", "مَالِكِ"],
  ["ن", "Nun", "نَاسِ"],
];
const keyFor = (s, a) => `${s}:${a}`;
const todayIndex = () => Math.floor(Date.now() / 86400000);

function saveReview(value) {
  setStorage(scoped("quran.review"), JSON.stringify(value)).catch(() => {});
}

function DailyLesson({ rows, openVerse }) {
  const [done, setDone] = useState(false);
  const index = rows.length ? todayIndex() % rows.flat().length : 0;
  let cursor = 0;
  let selected = null;
  rows.some((chapter, s) => chapter.some((row, a) => {
    if (cursor++ === index) { selected = { row, s, a }; return true; }
    return false;
  }));
  if (!selected) return <p>Opening today’s lesson…</p>;
  const [arabic, english, urdu] = selected.row;
  return (
    <section className="lessonCard">
      <div className="lessonMeta"><Clock3 size={17} /> Five minutes · {names[selected.s]} {selected.s + 1}:{selected.a + 1}</div>
      <p className="lessonArabic" lang="ar" dir="rtl">{arabic}</p>
      <p>{english}</p>
      <p lang="ur" dir="rtl">{urdu}</p>
      <div className="lessonActions">
        <button onClick={() => openVerse(selected.s + 1, selected.a + 1)}><BookOpen size={17} /> Open ayah</button>
        <button onClick={() => setDone(true)} aria-pressed={done}>{done ? <Check size={17} /> : <Brain size={17} />} {done ? "Completed" : "Mark complete"}</button>
      </div>
    </section>
  );
}

function Beginner() {
  const [step, setStep] = useState(0);
  const [letter, name, example] = beginner[step];
  return <section className="lessonCard beginnerLesson">
    <small>Lesson {step + 1} of {beginner.length}</small>
    <div className="beginnerLetter" lang="ar" dir="rtl">{letter}</div>
    <h2>{name}</h2>
    <p>Find this letter in a Quran word.</p>
    <p className="lessonArabic" lang="ar" dir="rtl">{example}</p>
    <button onClick={() => setStep((step + 1) % beginner.length)}><ChevronRight size={17} /> Next letter</button>
  </section>;
}

function CommonWords({ rows, openVerse }) {
  const words = useMemo(() => {
    const counts = new Map();
    rows.forEach((chapter, s) => chapter.forEach((row, a) => {
      const arabic = row[0] || "";
      arabic.replace(/[ۖ-۩]/g, "").split(/\s+/).filter(Boolean).forEach((word) => {
        const item = counts.get(word) || { word, count: 0, s, a };
        item.count++;
        counts.set(word, item);
      });
    }));
    return [...counts.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, 30);
  }, [rows]);
  return <section className="lessonCard"><p>These counts come from the packaged Arabic Quran text. Tap a word to open its first local ayah.</p><div className="commonWords">{words.map((item) => <button key={item.word} onClick={() => openVerse(item.s + 1, item.a + 1)}><b lang="ar" dir="rtl">{item.word}</b><small>{item.count} occurrences · {item.s + 1}:{item.a + 1}</small></button>)}</div></section>;
}

function Review({ rows, openVerse }) {
  const [review, setReview] = useState(() => readProfilePreference(scoped, "quran.review", []));
  const due = review.filter((item) => item.due <= Date.now());
  function addCurrent() {
    if (!rows.length) return;
    const next = [{ id: keyFor(1, 1), due: Date.now(), interval: 1 }, ...review.filter((x) => x.id !== "1:1")];
    setReview(next); saveReview(next);
  }
  function grade(item, remembered) {
    const interval = remembered ? Math.min(item.interval * 2, 30) : 1;
    const next = review.map((x) => x.id === item.id ? { ...x, interval, due: Date.now() + interval * 86400000 } : x);
    setReview(next); saveReview(next);
  }
  return <section className="lessonCard"><p>Review is stored per profile on this device.</p>{!due.length ? <><p>No reviews are due right now.</p><button onClick={addCurrent}><RotateCcw size={17} /> Add Al-Fatihah 1:1</button></> : due.map((item) => <div className="reviewItem" key={item.id}><b>Quran {item.id}</b><button onClick={() => openVerse(...item.id.split(":").map(Number))}>Open</button><button onClick={() => grade(item, false)}>Again</button><button onClick={() => grade(item, true)}>Remembered</button></div>)}</section>;
}

function Memorise({ rows }) {
  const [level, setLevel] = useState(0);
  const text = rows[0]?.[0]?.[0] || "";
  const words = text.split(/\s+/).filter(Boolean);
  const visible = level === 0 ? words : level === 1 ? words.map((word, i) => i % 2 ? "…" : word) : level === 2 ? words.map(() => "…") : [];
  return <section className="lessonCard"><p>Reveal the ayah only after recalling it.</p><p className="lessonArabic" lang="ar" dir="rtl">{visible.join(" ")}</p><button onClick={() => setLevel((level + 1) % 4)}>{level === 0 ? "Hide every other word" : level === 1 ? "Hide the full ayah" : level === 2 ? "Reveal ayah" : "Start again"}</button></section>;
}

export default function QuranLearning({ rows = [], openVerse, back }) {
  const [mode, setMode] = useState("daily");
  return <main className="library quranLearning"><button onClick={back}>Back</button><h1>Quran learning</h1><p>Short, local lessons built from the Quran edition on this device.</p><div className="learningModes">{modes.map(([id, title, desc]) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}><GraduationCap size={18} /><span><b>{title}</b><small>{desc}</small></span></button>)}</div>{mode === "daily" && <DailyLesson rows={rows} openVerse={openVerse} />}{mode === "beginner" && <Beginner />}{mode === "words" && <CommonWords rows={rows} openVerse={openVerse} />}{mode === "review" && <Review rows={rows} openVerse={openVerse} />}{mode === "memorise" && <Memorise rows={rows} />}</main>;
}
