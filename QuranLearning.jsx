import { Urdu } from "./Urdu.jsx";
import { modes } from "./learning-modes.js";
import React, { useMemo, useState } from "react";
import { BookOpen, Brain, Check, ChevronRight, Clock3, RotateCcw } from "lucide-react";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import { setStorage } from "./app-storage.js";
import { dayNumber } from "./content.js";
import Qaida from "./Qaida.jsx";
import Tajweed from "./Tajweed.jsx";
import { useBack } from "./back.js";
import { forgetSteps } from "./LessonSteps.jsx";
import Course, { CourseReview, useCourse } from "./Course.jsx";
import names from "./tools/surah-names.json" with { type: "json" };

const keyFor = (s, a) => `${s}:${a}`;
const todayIndex = () => dayNumber(new Date());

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
      <Urdu>{urdu}</Urdu>
      <div className="lessonActions">
        <button onClick={() => openVerse(selected.s + 1, selected.a + 1)}><BookOpen size={17} /> Open ayah</button>
        <button onClick={() => setDone(true)} aria-pressed={done}>{done ? <Check size={17} /> : <Brain size={17} />} {done ? "Completed" : "Mark complete"}</button>
      </div>
    </section>
  );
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

function Review({ openVerse }) {
  const [review, setReview] = useState(() => readProfilePreference(scoped, "quran.review", []));
  const due = review.filter((item) => item.due <= Date.now());
  const waiting = readProfilePreference(scoped, "nur.pages", [])
    .filter((place) => place.id === "quran" && place.ayah)
    .map((place) => keyFor(place.at, place.ayah))
    .filter((id) => !review.some((item) => item.id === id));
  function addBookmarks() {
    const next = [...waiting.map((id) => ({ id, due: Date.now(), interval: 1 })), ...review];
    setReview(next); saveReview(next);
  }
  function grade(item, remembered) {
    const interval = remembered ? Math.min(item.interval * 2, 30) : 1;
    const next = review.map((x) => x.id === item.id ? { ...x, interval, due: Date.now() + interval * 86400000 } : x);
    setReview(next); saveReview(next);
  }
  return <section className="lessonCard"><p>Review is stored per profile on this device.</p>{waiting.length > 0 && <button onClick={addBookmarks}><RotateCcw size={17} /> Add {waiting.length} bookmarked {waiting.length === 1 ? "ayah" : "ayahs"}</button>}{!due.length ? <p>{review.length || waiting.length ? "No reviews are due right now." : "Bookmark an ayah in the Quran reader, then add it here."}</p> : due.map((item) => <div className="reviewItem" key={item.id}><b>Quran {item.id}</b><button onClick={() => openVerse(...item.id.split(":").map(Number))}>Open</button><button onClick={() => grade(item, false)}>Again</button><button onClick={() => grade(item, true)}>Remembered</button></div>)}</section>;
}

function Memorise({ rows }) {
  const [level, setLevel] = useState(0);
  const [[surah, ayah], choose] = useState([0, 0]);
  if (!rows.length) return <section className="lessonCard"><p>Opening the Quran…</p></section>;
  const words = rows[surah][ayah][0].split(/\s+/).filter(Boolean);
  const visible = level === 1 ? words.map((word, i) => i % 2 ? "…" : word) : level === 2 ? words.map(() => "…") : words;
  const pick = (s, a) => { choose([s, a]); setLevel(0); };
  return (
    <section className="lessonCard">
      <div className="lessonActions">
        <label>Surah{" "}
          <select value={surah} onChange={(e) => pick(Number(e.target.value), 0)}>
            {names.map((name, i) => <option key={name} value={i}>{i + 1}. {name}</option>)}
          </select>
        </label>
        <label>Ayah{" "}
          <select value={ayah} onChange={(e) => pick(surah, Number(e.target.value))}>
            {rows[surah].map((_, i) => <option key={i} value={i}>{i + 1}</option>)}
          </select>
        </label>
      </div>
      <p>Reveal the ayah only after recalling it.</p>
      <p className="lessonArabic" lang="ar" dir="rtl">{visible.join(" ")}</p>
      <button onClick={() => setLevel((level + 1) % 3)}>{["Hide every other word", "Hide the full ayah", "Reveal ayah"][level]}</button>
    </section>
  );
}

// The section that was open, so closing an opened ayah returns to it.
let left = {};
export default function QuranLearning({ rows = [], openVerse, back, start = "course" }) {
  const [mode, setMode] = useState(left.start === start ? left.mode : start);
  left = { start, mode };
  // Leaving Learn forgets the section, so the next choice opens what was tapped.
  const leave = back && (() => { left = {}; back(); });
  useBack(leave, 0);
  const [course, update] = useCourse();
  return <main className="library quranLearning"><button onClick={leave}>Back</button><h1>Learn Quran Arabic</h1><div className="learningModes">{modes.map(([id, title, desc]) => <button key={id} aria-pressed={mode === id} onClick={() => { forgetSteps(); setMode(id); }}>{title}</button>)}</div>{mode !== "course" && <p className="courseNote">{modes.find(([id]) => id === mode)[2]}</p>}{mode === "course" && <Course course={course} update={update} openVerse={openVerse} />}{mode === "practice" && <CourseReview course={course} update={update} />}{mode === "daily" && <DailyLesson rows={rows} openVerse={openVerse} />}{mode === "beginner" && <Qaida rows={rows} openVerse={openVerse} />}{mode === "tajweed" && <Tajweed openVerse={openVerse} />}{mode === "words" && <CommonWords rows={rows} openVerse={openVerse} />}{mode === "review" && <Review openVerse={openVerse} />}{mode === "memorise" && <Memorise rows={rows} />}</main>;
}
