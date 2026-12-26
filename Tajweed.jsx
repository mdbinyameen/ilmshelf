import GlassBar from "./GlassBar.jsx";
import { quranMarks } from "./quran-marks.js";
import React, { useMemo, useState } from "react";
import LessonSteps, { T } from "./LessonSteps.jsx";
import { afterMim, afterNun, alphabet, questions, tajweed } from "./tajweed.js";

/** Quran words with the letters in [ ] coloured as in the reader. */
function Marked({ text, tone }) {
  return <span className="tajweedWord" lang="ar" dir="rtl">{quranMarks(text).split(/\[([^\]]*)\]/).map((part, i) => (i % 2 ? <span key={i} data-rule={tone || "said"}>{part}</span> : part))}</span>;
}

function Examples({ list, tone, openVerse }) {
  return (
    <div className="tajweedExamples">
      {list.map(({ surah, ayah, ar, say, note }) => (
        <button key={surah + ":" + ayah + ar} onClick={() => openVerse(surah, ayah)}>
          <Marked text={ar} tone={tone} />
          <small>{say && <span lang="ar-Latn">{say}</span>}{note && <T as="em">{note}</T>}<span className="exampleAyah">{surah}:{ayah}</span></small>
        </button>
      ))}
    </div>
  );
}

function Finder() {
  const [mim, setMim] = useState(false);
  const [letter, pick] = useState("ب");
  const [name, how, tone] = (mim ? afterMim : afterNun)(letter);
  return (
    <>
      <GlassBar className="glassTabs" role="group" aria-label="Letter with a sukun" chosen={mim ? 1 : 0}>
        <button aria-pressed={!mim} onClick={() => setMim(false)}><T>Nun or tanwin</T></button>
        <button aria-pressed={mim} onClick={() => setMim(true)}><T>Mim</T></button>
      </GlassBar>
      <div className="ruleFound" aria-live="polite">
        <span lang="ar" dir="rtl">{mim ? "مۡ" : "نۡ"} + {letter}</span>
        <b className="ruleName"><T data-rule={tone || "said"}>{name}</T></b>
        <T as="p">{how}</T>
      </div>
      <T as="h3">Next letter</T>
      <div className="qaidaCells finder" dir="rtl">
        {alphabet.map((item) => <button key={item} lang="ar" aria-pressed={item === letter} onClick={() => pick(item)}><span>{item}</span></button>)}
      </div>
    </>
  );
}

const names = [...new Set(questions.map(({ answer }) => answer))];
const shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
const paper = () => shuffle(questions).slice(0, 10).map((question) => ({ ...question, options: shuffle([question.answer, ...shuffle(names.filter((name) => name !== question.answer)).slice(0, 3)]) }));

function Practice() {
  const [round, setRound] = useState(0);
  const list = useMemo(paper, [round]);
  const [at, setAt] = useState(0);
  const [picked, pick] = useState(null);
  const [right, setRight] = useState(0);
  if (at === list.length) return (
    <div className="ruleFound" role="status">
      <T as="b" values={[right, list.length]}>You named %1 of %2.</T>
      <button onClick={() => { setRound(round + 1); setAt(0); setRight(0); }}><T>Practise again</T></button>
    </div>
  );
  const { ar, answer, options, surah, ayah } = list[at];
  function choose(option) {
    if (picked) return;
    pick(option);
    if (option === answer) setRight(right + 1);
  }
  return (
    <div className="rulePractice">
      <T as="small" values={[at + 1, list.length]}>Question %1 of %2</T>
      <div className="ruleFound"><Marked text={ar} /><small>{surah}:{ayah}</small></div>
      <div className="ruleOptions">
        {options.map((option) => <button key={option} aria-disabled={!!picked} className={!picked ? "" : option === answer ? "right" : option === picked ? "wrong" : ""} onClick={() => choose(option)}><T>{option}</T></button>)}
      </div>
      <div role="status">{picked && (picked === answer ? <T as="p">Correct</T> : <T as="p" values={[answer]}>This is %1.</T>)}</div>
      {picked && <button onClick={() => { setAt(at + 1); pick(null); }}><T>Next question</T></button>}
    </div>
  );
}

export default function Tajweed({ openVerse }) {
  return (
    <LessonSteps steps={tajweed} store="quran.tajweed" title="Learn tajweed" intro="%1 short lessons on reading the Quran correctly, in the reading of Hafs." nextLabel="Next lesson"
      advice="Tajweed is learned by ear. Use these lessons beside a teacher. No teacher has reviewed them yet.">
      {({ examples, parts, tone, finder, quiz }) => <>
        {examples && <><T as="h3">From the Quran</T><Examples list={examples} {...{ tone, openVerse }} /></>}
        {parts?.map((part) => <div key={part.title}><T as="h3">{part.title}</T><Examples list={part.examples} tone={part.tone || tone} openVerse={openVerse} /></div>)}
        {finder && <Finder />}
        {quiz && <Practice />}
      </>}
    </LessonSteps>
  );
}
