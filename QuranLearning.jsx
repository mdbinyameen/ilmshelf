import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, Brain, Check, ChevronRight, Clock3, RotateCcw } from "lucide-react";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import { setStorage } from "./app-storage.js";
import Course, { CourseReview, useCourse } from "./Course.jsx";
import names from "./tools/surah-names.json" with { type: "json" };

const modes = [
  ["course", "Arabic course", "24 short lessons, with a plan and practice."],
  ["practice", "Practise my words", "Course words come back before you forget them."],
  ["beginner", "Letters and vowels", "Cannot read Arabic yet? Start here."],
  ["daily", "Ayah of the day", "One ayah to read, understand and recall."],
  ["words", "Common words", "Frequent Quran words linked to their ayahs."],
  ["review", "Ayah review", "Bring back saved ayahs before they fade."],
  ["memorise", "Memorisation", "Hide words, lines and the full ayah progressively."],
];
// Letter, name, sound, then a Quran word that contains it.
const beginner = `ا|Alif|a long “aa”, or a seat for a vowel|أَحَد
ب|Ba|b|بِسْم
ت|Ta|t, soft|تَبَّتْ
ث|Tha|th as in “think”|ثُمَّ
ج|Jim|j|جَنَّة
ح|Ha|a strong breathy h from the throat|حَمْد
خ|Kha|kh as in Scottish “loch”|خَلَقَ
د|Dal|d, soft|دِين
ذ|Dhal|th as in “this”|ذَلِكَ
ر|Ra|r, lightly rolled|رَبّ
ز|Zay|z|زَكَاة
س|Sin|s|سَلَام
ش|Shin|sh|شَمْس
ص|Sad|a heavy s|صِرَاط
ض|Dad|a heavy d from the side of the tongue|أَرْض
ط|Ta (heavy)|a heavy t|طَعَام
ظ|Zha|a heavy th as in “this”|عَظِيم
ع|Ayn|a squeeze in the throat, no English match|عَبْد
غ|Ghayn|gh, like a gargled r|غَفُور
ف|Fa|f|فِي
ق|Qaf|a deep k from the back of the throat|قُلْ
ك|Kaf|k|كِتَاب
ل|Lam|l|لَيْل
م|Mim|m|مَلِك
ن|Nun|n|نَاس
ه|Ha (light)|h as in “hat”|هُدًى
و|Waw|w, or a long “oo”|وَجْه
ي|Ya|y, or a long “ee”|يَوْم
ـَ|Fathah|a short “a” above the letter|كَتَبَ
ـِ|Kasrah|a short “i” below the letter|بِ
ـُ|Dammah|a short “u” above the letter|هُوَ
ـْ|Sukun|no vowel: stop on the letter|قُلْ
ـّ|Shaddah|say the letter twice|رَبِّ
ـً ـٍ ـٌ|Tanwin|an “n” sound after the vowel|أَحَدٌ`.split("\n").map((row) => row.split("|"));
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
  const [letter, name, sound, example] = beginner[step];
  return <section className="lessonCard beginnerLesson">
    <small>{step + 1} of {beginner.length}</small>
    <div className="beginnerLetter" lang="ar" dir="rtl">{letter}</div>
    <h2>{name}</h2>
    <p>Sounds like: {sound}</p>
    <p>Find it in this Quran word. Listen to a teacher or reciter for the exact sound.</p>
    <p className="lessonArabic" lang="ar" dir="rtl">{example}</p>
    <div className="lessonActions"><button disabled={!step} onClick={() => setStep(step - 1)}>Previous</button><button onClick={() => setStep((step + 1) % beginner.length)}><ChevronRight size={17} /> Next</button></div>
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
  const [mode, setMode] = useState("course");
  const [course, update] = useCourse();
  return <main className="library quranLearning"><button onClick={back}>Back</button><h1>Learn Quran Arabic</h1><div className="learningModes">{modes.map(([id, title, desc]) => <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{title}</button>)}</div>{mode !== "course" && <p className="courseNote">{modes.find(([id]) => id === mode)[2]}</p>}{mode === "course" && <Course course={course} update={update} openVerse={openVerse} />}{mode === "practice" && <CourseReview course={course} update={update} />}{mode === "daily" && <DailyLesson rows={rows} openVerse={openVerse} />}{mode === "beginner" && <Beginner />}{mode === "words" && <CommonWords rows={rows} openVerse={openVerse} />}{mode === "review" && <Review rows={rows} openVerse={openVerse} />}{mode === "memorise" && <Memorise rows={rows} />}</main>;
}
