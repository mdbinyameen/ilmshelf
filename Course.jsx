import Wheel from "./Wheel.jsx";
import Unreviewed from "./Unreviewed.jsx";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronRight, RotateCcw } from "lucide-react";
import { setStorage } from "./app-storage.js";
import { feel } from "./haptics.js";
import { lessons, planEnd, schedule, shows } from "./course.js";
import { quran, unpack } from "./library-data.js";
import { studyLikeVerse } from "./quran-marks.js";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { useBack } from "./back.js";
import names from "./tools/surah-names.json" with { type: "json" };

const KEY = "quran.course";
const empty = { done: [], cards: {}, pace: 3 };
function readCourse() {
  const saved = readProfilePreference(scoped, KEY, empty);
  return { ...empty, ...saved, done: Array.isArray(saved.done) ? saved.done : [], cards: saved.cards || {} };
}
export function useCourse() {
  const [course, set] = useState(readCourse);
  return [course, (change) => set((old) => {
    const next = { ...old, ...change(old) };
    setStorage(scoped(KEY), JSON.stringify(next)).catch(() => {});
    return next;
  })];
}
const wordBook = new Map(lessons.flatMap((lesson) => lesson.words));
const mix = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const Arabic = ({ children, className = "" }) => <span lang="ar" dir="rtl" className={"courseArabic " + className}>{children}</span>;

function Question({ prompt, answer, options, onAnswer }) {
  const [picked, pick] = useState(null);
  const arabic = (text) => /[\u0600-\u06ff]/.test(text) && !/[a-z]/i.test(text);
  return (
    <div className="courseQuestion">
      <p className="coursePrompt" dir="auto">{prompt}</p>
      <div className="courseOptions">
        {options.map((option) => (
          <button
            key={option}
            disabled={picked !== null}
            className={picked === null ? "" : option === answer ? "right" : option === picked ? "wrong" : ""}
            onClick={() => { feel(option === answer ? "done" : "tap"); pick(option); }}
          >
            {arabic(option) ? <Arabic>{option}</Arabic> : option}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="courseResult" role="status">
          <span>{picked === answer ? "Correct" : <>The answer is <bdi>{answer}</bdi></>}</span>
          <button className="start" onClick={() => onAnswer(picked === answer)}>Next</button>
        </div>
      )}
    </div>
  );
}

function Quiz({ items, done }) {
  const [at, move] = useState(0);
  const [score, add] = useState(0);
  if (at >= items.length) return done(score);
  const item = items[at];
  return (
    <>
      <div className="courseBar" role="progressbar" aria-valuemin="0" aria-valuemax={items.length} aria-valuenow={at}><i style={{ width: (100 * at) / items.length + "%" }} /></div>
      <Question key={at} {...item} onAnswer={(right) => {
        item.record?.(right);
        add(score + right);
        move(at + 1);
      }} />
    </>
  );
}

// Two meanings with a word in common would make both answers look right.
const terms = (text) => text.toLowerCase().match(/[a-z-]+/g).filter((x) => !["he", "the", "a", "is", "of", "all"].includes(x));
const shared = (a, b) => a === b || terms(a).some((x) => terms(b).includes(x));

function wordQuestion([arabic, meaning], record) {
  const others = mix([...new Set([...wordBook.values()])].filter((x) => !shared(x, meaning))).slice(0, 3);
  return { prompt: arabic, answer: meaning, options: mix([meaning, ...others]), record };
}

let verseText;
const quranText = () => verseText ??= quran().catch((error) => { verseText = undefined; throw error; });

function Verse({ reference, note, rule, openVerse }) {
  const [surah, ayah] = reference.split(":").map(Number);
  const [data, set] = useState(null);
  const [chosen, choose] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.all([unpack("/study/" + surah + ".bin"), quranText(), rule.startsWith("root") ? unpack("/study/word-notes.bin") : null])
      .then(([rows, verses, roots]) => live && set((rows[ayah - 1] ? studyLikeVerse(rows[ayah - 1], verses[surah - 1][ayah - 1][0])[1] : []).map((word, i) => ({
        text: word[0], gloss: word[1], marked: shows(rule, [...word, roots?.[surah - 1]?.[ayah - 1]?.[i]?.[1] || ""]),
      }))))
      .catch(() => live && set([]));
    return () => { live = false; };
  }, [surah, ayah, rule]);
  return (
    <div className="courseVerse">
      <p className="courseWords" dir="rtl">
        {(data || []).map((word, i) => (
          <button key={i} lang="ar" aria-pressed={chosen === i} className={word.marked ? "marked" : ""} onClick={() => choose(chosen === i ? null : i)}>{word.text}</button>
        ))}
      </p>
      <p role="status" className="courseGloss">{chosen === null ? "Tap a word for its meaning." : data[chosen].gloss}</p>
      <p>{note}</p>
      <button className="citation" onClick={() => openVerse(surah, ayah)}><BookOpen size={16} /> {names[surah - 1]} {reference}</button>
    </div>
  );
}

function Lesson({ lesson, course, update, openVerse, close, next }) {
  const [step, go] = useState("learn");
  useBack(step === "quiz" ? () => go("learn") : close);
  const record = (word) => (right) => update((old) => ({ cards: { ...old.cards, [word]: schedule(old.cards[word], right) } }));
  const items = useMemo(() => step === "quiz" ? [
    ...lesson.words.map((word) => wordQuestion(word, record(word[0]))),
    ...lesson.questions.map(([prompt, answer, ...rest]) => ({ prompt, answer, options: mix([answer, ...rest]) })),
  ] : [], [step, lesson]);
  return (
    <div className="courseLesson">
      <button onClick={close}><ArrowLeft size={16} /> All lessons</button>
      <small>Lesson {lesson.number} of {lessons.length}</small>
      <h2>{lesson.title}</h2>
      <Arabic className="courseTerm">{lesson.arabic}</Arabic>
      {step === "learn" ? (
        <>
          <p className="courseGoal">{lesson.goal}</p>
          {lesson.text.map((text) => <p key={text} dir="auto">{text}</p>)}
          <table className="courseTable">
            <tbody>
              {lesson.table.map(([label, arabic, note]) => (
                <tr key={label}><th scope="row" dir="auto">{label}</th><td><Arabic>{arabic}</Arabic></td><td dir="auto">{note}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>See it in the Quran</h3>
          {lesson.verses.map(([reference, note]) => <Verse key={reference} reference={reference} note={note} rule={lesson.rule} openVerse={openVerse} />)}
          <h3>Words to remember</h3>
          <dl className="courseVocabulary">
            {lesson.words.map(([arabic, meaning]) => <div key={arabic}><dt><Arabic>{arabic}</Arabic></dt><dd>{meaning}</dd></div>)}
          </dl>
          <button className="start" onClick={() => go("quiz")}>Practise</button>
        </>
      ) : (
        <Quiz items={items} done={(score) => {
          const passed = score >= Math.ceil(items.length * 0.7);
          return (
            <div className="courseDone">
              <strong>{score} of {items.length}</strong>
              <p>{passed ? "Well done. These words will come back in your review." : "Read the lesson once more, then try again. You need 70% to finish it."}</p>
              {passed ? (
                <button className="start" onClick={() => {
                  update((old) => ({ done: [...new Set([...old.done, lesson.number])] }));
                  next ? next() : close();
                }}>{next ? "Next lesson" : "Finish course"}</button>
              ) : <button className="start" onClick={() => go("learn")}>Back to the lesson</button>}
            </div>
          );
        }} />
      )}
    </div>
  );
}

export function CourseReview({ course, update }) {
  const [round, again] = useState(0);
  const items = useMemo(() => Object.entries(course.cards)
    .filter(([word, card]) => wordBook.has(word) && card.due <= Date.now())
    .sort((a, b) => a[1].due - b[1].due).slice(0, 12)
    .map(([word]) => wordQuestion([word, wordBook.get(word)], (right) => update((old) => ({ cards: { ...old.cards, [word]: schedule(old.cards[word], right) } })))), [round]);
  const learned = Object.keys(course.cards).length;
  if (!items.length) return <section className="lessonCard"><p>{learned ? `Nothing is due now. You are learning ${learned} words.` : "Finish a lesson and its words will appear here."}</p></section>;
  return <section className="lessonCard"><Quiz key={round} items={items} done={(score) => <div className="courseDone"><strong>{score} of {items.length}</strong><p>Words you missed come back in about ten minutes.</p><button onClick={() => again(round + 1)}><RotateCcw size={16} /> Review more</button></div>} /></section>;
}

let lastLesson = null;
export default function Course({ course, update, openVerse }) {
  const [open, choose] = useState(lastLesson);
  useEffect(() => { lastLesson = open; document.querySelector("#root main")?.scrollTo?.(0, 0); }, [open]);
  const upNext = lessons.find((lesson) => !course.done.includes(lesson.number));
  if (open) {
    const following = lessons[open.number];
    return <Lesson key={open.number} lesson={open} course={course} update={update} openVerse={openVerse} close={() => choose(null)} next={following && (() => choose(following))} />;
  }
  const end = planEnd(course.done.length, course.pace);
  return (
    <div className="course">
      <div className="coursePlan">
        <h2>Understand the Quran in Arabic</h2>
        <p>For complete beginners. A small number of words come again and again in the Quran, so progress comes quickly.</p>
        <Unreviewed what="These lessons were written for IlmShelf." />
        <div className="courseBar" role="progressbar" aria-label="Course progress" aria-valuemin="0" aria-valuemax={lessons.length} aria-valuenow={course.done.length}><i style={{ width: (100 * course.done.length) / lessons.length + "%" }} /></div>
        <label>Lessons each week{" "}
          <Wheel value={course.pace} onChange={(e) => update(() => ({ pace: Number(e.target.value) }))}>
            {[1, 2, 3, 5, 7].map((n) => <option key={n}>{n}</option>)}
          </Wheel>
        </label>
        <p className="coursePace">{upNext ? `${course.done.length} of ${lessons.length} done. At this pace you finish around ${end.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.` : "You have finished every lesson. Keep reviewing."}</p>
        {upNext && <button className="start" onClick={() => choose(upNext)}>{course.done.length ? "Continue" : "Start"}: {upNext.title}</button>}
      </div>
      <ol className="courseList">
        {lessons.map((lesson) => (
          <li key={lesson.number}>
            <button onClick={() => choose(lesson)} aria-label={`Lesson ${lesson.number}: ${lesson.title}${course.done.includes(lesson.number) ? ", finished" : ""}`}>
              <span className={"courseNumber" + (course.done.includes(lesson.number) ? " done" : "")}>{course.done.includes(lesson.number) ? <Check size={16} /> : lesson.number}</span>
              <span><b>{lesson.title}</b><small>{lesson.goal}</small></span>
              <ChevronRight size={17} />
            </button>
          </li>
        ))}
      </ol>
      <p className="courseNote">Original lessons in the usual teaching order. Word meanings and grammar in the verses come from the packaged Quran word data. A teacher can help with pronunciation and finer points.</p>
    </div>
  );
}
