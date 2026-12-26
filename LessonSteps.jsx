import { quranMarks } from "./quran-marks.js";
import GlassBar from "./GlassBar.jsx";
import React, { useState } from "react";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { setStorage } from "./app-storage.js";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { useRomanWords, UrduWords } from "./Urdu.jsx";
import { lessonUrdu, lessonWords } from "./lesson-urdu.js";
import { useBack } from "./back.js";
import "./qaida.css";

const Language = React.createContext("English");
const languages = [["English", "English"], ["Urdu", "اردو"], ["Roman", "Roman Urdu"]];

/** A lesson sentence in the chosen language. %1 and %2 take the values. English stands in for a missing sentence. */
export function T({ as: Tag = "span", children, values = [], ...rest }) {
  const language = React.useContext(Language);
  const list = useRomanWords(language === "Roman");
  const fill = (text) => text.replace(/%(\d)/g, (_, n) => values[n - 1]);
  const urdu = language !== "English" && lessonUrdu[children];
  if (!urdu || (language === "Roman" && !list)) return <Tag {...rest}>{fill(children)}</Tag>;
  const roman = language === "Roman", words = roman && { ...list, ...lessonWords };
  const inserted = values.map((value) => (lessonUrdu[value] || String(value)));
  const parts = urdu.replace(/%(\d)/g, (_, n) => inserted[n - 1]).split(/\{([^}]*)\}/);
  return (
    <Tag {...rest} lang={roman ? "ur-Latn" : "ur"} dir={roman ? "ltr" : "rtl"}>
      {parts.map((part, i) => (i % 2 ? <bdi key={i} lang="ar" className="lessonLetters">{quranMarks(part)}</bdi> : roman ? <UrduWords key={i} text={part} words={words} joined={i > 0} /> : part))}
    </Tag>
  );
}

/** Boxes to read aloud. Without the sounds shown, a tap reveals one. */
export function Cells({ cells, wide, signs, forms, sounds }) {
  const [open, reveal] = useState(null);
  return (
    <div className={"qaidaCells" + (wide ? " wide" : "") + (signs ? " signs" : "") + (forms ? " forms" : "")} dir="rtl">
      {cells.map(({ ar, say, note, more }, i) => {
        if (!say && !note) return <div key={i}><span lang="ar">{quranMarks(ar)}</span></div>;
        const shown = sounds || open === i;
        return (
          <button key={i} aria-expanded={shown} aria-label={shown ? undefined : "Show how to read " + ar} onClick={() => reveal(open === i ? null : i)}>
            <span lang="ar">{quranMarks(ar)}</span>
            <small dir="ltr" lang="en">{shown ? <>{say}{note && <T as="em">{note}</T>}{more && open === i && <T as="em">{more}</T>}</> : "·"}</small>
          </button>
        );
      })}
    </div>
  );
}

// The open step of each course, so closing an opened ayah returns to it.
const left = {};
export const forgetSteps = () => Object.keys(left).forEach((store) => delete left[store]);
/** A course of numbered steps that remembers which are done. `children` draws the open step. */
export default function LessonSteps({ steps, store, title, intro, advice, nextLabel, children }) {
  const [done, setDone] = useState(() => readProfilePreference(scoped, store, []));
  const [language, setLanguage] = useState(() => readProfilePreference(scoped, "nur.lessonLanguage", "English"));
  const [at, open] = useState(left[store] ?? null);
  left[store] = at;
  const [sounds, show] = useState(true);
  const next = steps.findIndex((_, i) => !done.includes(i));
  const go = (i) => { open(i); document.querySelector("main").scrollTop = 0; };
  useBack(at === null ? null : () => go(null));
  function choose(id) {
    setLanguage(id);
    setStorage(scoped("nur.lessonLanguage"), JSON.stringify(id)).catch(() => {});
  }
  function finish() {
    const list = [...new Set([...done, at])].sort((a, b) => a - b);
    setDone(list);
    setStorage(scoped(store), JSON.stringify(list)).catch(() => {});
    go(at + 1 < steps.length ? at + 1 : null);
  }
  const picker = (<>
    <GlassBar className="glassTabs" role="group" aria-label="Lesson language" chosen={languages.findIndex(([id]) => id === language)}>
      {languages.map(([id, label]) => <button key={id} lang={id === "Urdu" ? "ur" : undefined} aria-label={id === "Urdu" ? "Urdu" : undefined} aria-pressed={language === id} onClick={() => choose(id)}>{label}</button>)}
    </GlassBar>
    {language === "Roman" && <p className="urduNote">The app writes Roman Urdu from the Urdu itself, so some names and rare words may be spelled wrongly.</p>}
  </>);
  const step = steps[at];
  return (
    <Language.Provider value={language}>
      {picker}
      {!step ? (
        <div className="course">
          <div className="coursePlan">
            <T as="h2">{title}</T>
            <T as="p" values={[steps.length]}>{intro}</T>
            <div className="courseBar"><i style={{ width: (done.length / steps.length) * 100 + "%" }} /></div>
            <T as="p" className="coursePace" values={[done.length, steps.length]}>%1 of %2 done</T>
            <button className="qaidaStart" onClick={() => go(Math.max(0, next))}>{next < 0 ? <T>Read again</T> : <T values={[steps[next].title]}>{done.length ? "Continue: %1" : "Start: %1"}</T>}</button>
          </div>
          <ol className="courseList">
            {steps.map(({ title, goal }, i) => (
              <li key={title}><button onClick={() => go(i)}>
                <span className={"courseNumber" + (done.includes(i) ? " done" : "")}>{done.includes(i) ? <Check size={17} aria-label="Done" /> : i + 1}</span>
                <span><T as="b">{title}</T><T as="small">{goal}</T></span><ChevronRight size={17} />
              </button></li>
            ))}
          </ol>
          <T as="p" className="courseNote">{advice}</T>
        </div>
      ) : (
        <div className="courseLesson" key={at}>
          <button onClick={() => go(null)}><ArrowLeft size={17} /> <T>All steps</T></button>
          <T as="small" values={[at + 1, steps.length]}>Step %1 of %2</T>
          <T as="h2">{step.title}</T>
          <T as="p" className="courseGoal">{step.goal}</T>
          {step.counts && <T as="p" className="lessonCounts">{step.counts}</T>}
          {step.notes.map((note) => <T as="p" key={note}>{note}</T>)}
          {(step.words || step.groups?.some(({ cells }) => cells.some(({ say }) => say))) && <button className="qaidaSounds" role="switch" aria-checked={sounds} onClick={() => show(!sounds)}><T>Show how it is read</T><i aria-hidden="true" /></button>}
          {step.groups?.map((group, i) => <div key={i}>{group.title && <T as="h3">{group.title}</T>}<Cells {...group} sounds={sounds} /></div>)}
          {step.words && <><T as="h3">From the Quran</T><Cells cells={step.words} wide sounds={sounds} /></>}
          {step.more && <details className="moreWords"><T as="summary" values={[step.more.length]}>More practice: %1 words</T><Cells cells={step.more} wide sounds={sounds} /></details>}
          {children(step)}
          <button className="qaidaStart" onClick={finish}><Check size={18} /> <T>{at + 1 < steps.length ? nextLabel : "Finish"}</T></button>
        </div>
      )}
    </Language.Provider>
  );
}
