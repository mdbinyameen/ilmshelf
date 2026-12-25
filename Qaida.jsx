import React, { useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronRight } from "lucide-react";
import { setStorage } from "./app-storage.js";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { qaida } from "./qaida.js";
import "./qaida.css";

const KEY = "quran.qaida";

/** Boxes to read aloud. Without the sounds shown, a tap reveals one. */
function Cells({ cells, wide, signs, forms, sounds }) {
  const [open, reveal] = useState(null);
  return (
    <div className={"qaidaCells" + (wide ? " wide" : "") + (signs ? " signs" : "") + (forms ? " forms" : "")} dir="rtl">
      {cells.map(({ ar, say, more }, i) => {
        const shown = sounds || open === i;
        return (
          <button key={i} aria-expanded={shown} aria-label={shown ? undefined : "Show how to read " + ar} onClick={() => reveal(open === i ? null : i)}>
            <span lang="ar">{ar}</span>
            <small dir="ltr" lang="en">{shown ? <>{say}{more && open === i && <em>{more}</em>}</> : "·"}</small>
          </button>
        );
      })}
    </div>
  );
}

export default function Qaida({ rows, openVerse }) {
  const [done, setDone] = useState(() => readProfilePreference(scoped, KEY, []));
  const [at, open] = useState(null);
  const [sounds, show] = useState(true);
  const next = qaida.findIndex((_, i) => !done.includes(i));
  const go = (i) => { open(i); document.querySelector("main").scrollTop = 0; };
  if (at === null) return (
    <div className="course">
      <div className="coursePlan">
        <h2>Learn to read the Quran</h2>
        <p>{qaida.length} steps, from single letters to Al-Fatihah.</p>
        <div className="courseBar"><i style={{ width: (done.length / qaida.length) * 100 + "%" }} /></div>
        <p className="coursePace">{done.length} of {qaida.length} done</p>
        <button className="qaidaStart" onClick={() => go(Math.max(0, next))}>{next < 0 ? "Read again" : (done.length ? "Continue: " : "Start: ") + qaida[next].title}</button>
      </div>
      <ol className="courseList">
        {qaida.map(({ title, goal }, i) => (
          <li key={title}><button onClick={() => go(i)}>
            <span className={"courseNumber" + (done.includes(i) ? " done" : "")}>{done.includes(i) ? <Check size={17} aria-label="Done" /> : i + 1}</span>
            <span><b>{title}</b><small>{goal}</small></span><ChevronRight size={17} />
          </button></li>
        ))}
      </ol>
      <p className="courseNote">The letters need to be heard. Read along with a teacher or a reciter you trust, and let them correct you. No teacher has reviewed these steps yet.</p>
    </div>
  );
  const { title, goal, notes, groups = [], words, fatihah } = qaida[at];
  function finish() {
    const list = [...new Set([...done, at])].sort((a, b) => a - b);
    setDone(list);
    setStorage(scoped(KEY), JSON.stringify(list)).catch(() => {});
    go(at + 1 < qaida.length ? at + 1 : null);
  }
  return (
    <div className="courseLesson" key={at}>
      <button onClick={() => go(null)}><ArrowLeft size={17} /> All steps</button>
      <small>Step {at + 1} of {qaida.length}</small>
      <h2>{title}</h2>
      <p className="courseGoal">{goal}</p>
      {notes.map((note) => <p key={note}>{note}</p>)}
      <button className="qaidaSounds" role="switch" aria-checked={sounds} onClick={() => show(!sounds)}><span>Show how it is read</span><i aria-hidden="true" /></button>
      {groups.map((group, i) => <div key={i}>{group.title && <h3>{group.title}</h3>}<Cells {...group} sounds={sounds} /></div>)}
      {words && <><h3>From the Quran</h3><Cells cells={words} wide sounds={sounds} /></>}
      {fatihah && <><h3>Al-Fatihah</h3>
        {(rows[0] || []).map(([arabic], i) => <p className="lessonArabic" lang="ar" dir="rtl" key={i}>{arabic} ﴿{(i + 1).toLocaleString("ar-EG")}﴾</p>)}
        <button onClick={() => openVerse(1, 1)}><BookOpen size={17} /> Open in the Quran</button></>}
      <button className="qaidaStart" onClick={finish}><Check size={18} /> {at + 1 < qaida.length ? "I can read this. Next step" : "Finish"}</button>
    </div>
  );
}
