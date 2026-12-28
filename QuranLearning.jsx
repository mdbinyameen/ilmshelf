import GlassBar from "./GlassBar.jsx";
import { modes } from "./learning-modes.js";
import { Meaning, SecondMeaning } from "./QuranTranslation.jsx";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Mic, RotateCcw, Search, Square, X } from "lucide-react";
import { fold } from "./text-normalization.js";
import "./memorise.css";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import { setStorage } from "./app-storage.js";
import Qaida from "./Qaida.jsx";
import { useTajweed } from "./QuranText.jsx";
import VerseStudy, { ColourKey, coloured } from "./VerseStudy.jsx";
import Tajweed from "./Tajweed.jsx";
import { useBack } from "./back.js";
import { forgetSteps } from "./LessonSteps.jsx";
import Course, { CourseReview, useCourse } from "./Course.jsx";
import { normalizeArabic } from "./features/quran-ai/core.js";
import { reciteStep } from "./features/quran-ai/recite.js";
import { expectWords, listen, voiceSupport } from "./features/quran-ai/voice.js";
import { useAwake } from "./features/quran-ai/devices.js";
import names from "./tools/surah-names.json" with { type: "json" };

const keyFor = (s, a) => `${s}:${a}`;

function saveReview(value) {
  setStorage(scoped("quran.review"), JSON.stringify(value)).catch(() => {});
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

/** The ayahs from one place on, hidden until they are recited. */
function Recite({ chapter, ayah }) {
  const words = useMemo(() => chapter.slice(ayah).flatMap(([arabic], i) =>
    arabic.split(/\s+/).filter(Boolean).map((word) => ({ word, ayah: ayah + i }))), [chapter, ayah]);
  const list = useMemo(() => words.map(({ word }) => word), [words]);
  const [said, setSaid] = useState({ at: 0, missed: [] });
  const [on, setOn] = useState(false);
  const [status, setStatus] = useState("");
  const now = useRef(said), base = useRef(said), stop = useRef(null), attempt = useRef(0);
  const misses = useRef(0); // phrases in a row that did not fit
  useAwake(on);
  const show = (next) => {
    now.current = next;
    setSaid(next);
    expectWords([list.slice(next.at, next.at + 10).join(" ")]);
  };
  const end = () => {
    attempt.current++;
    const close = stop.current;
    stop.current = null;
    setOn(false);
    close?.().catch(() => {});
  };
  useEffect(() => {
    const hidden = () => document.hidden && end();
    document.addEventListener("visibilitychange", hidden);
    return () => { document.removeEventListener("visibilitychange", hidden); end(); };
  }, []);
  const start = async () => {
    const mine = ++attempt.current;
    base.current = now.current;
    setOn(true);
    setStatus("Listening. Recite from memory…");
    try {
      const close = await listen({
        onText: (texts, finished) => {
          if (mine !== attempt.current) return;
          // Each result repeats the whole phrase, so it is compared from where the phrase began.
          const { at, missed, rest } = reciteStep(list, base.current.at, texts);
          if (at > now.current.at || (finished && at === now.current.at)) show({ at, missed: [...base.current.missed, ...missed] });
          if (finished || rest >= 3) tell(texts[0], at > base.current.at, rest, finished);
          if (finished) base.current = now.current;
          if (now.current.at >= list.length) { setStatus("You reached the end of the surah."); end(); }
        },
        onState: (active, message) => {
          if (mine !== attempt.current) return;
          if (message) setStatus(message);
          if (!active) end();
        },
      });
      if (mine === attempt.current) stop.current = close; else await close();
    } catch (error) {
      if (mine === attempt.current) { setOn(false); setStatus(error.message); }
    }
  };
  const hint = () => {
    show({ at: Math.min(list.length, now.current.at + 1), missed: [...now.current.missed, now.current.at] });
    base.current = now.current;
  };
  // The phone can mishear, so the first miss only asks again. The second one shows a word.
  const tell = (heard, moved, rest, finished) => {
    if (!rest) { misses.current = 0; setStatus(moved ? "Listening…" : ""); return; }
    if (finished && !moved && ++misses.current >= 2) {
      misses.current = 0;
      hint();
      setStatus("That did not match, so here is the next word. Carry on after it.");
      return;
    }
    if (moved) misses.current = 0;
    setStatus(`Heard: ${normalizeArabic(heard).split(" ").slice(-rest).join(" ")}. ${moved ? "The first words were right, but this part does not match." : "This does not match the next words."} Try again.`);
  };
  const last = words[Math.min(said.at, words.length - 1)].ayah;
  return (
    <>
      <p className="lessonArabic reciting" lang="ar" dir="rtl">
        {words.map(({ word, ayah: of }, i) => of <= last && (
          <React.Fragment key={i}>
            {i < said.at ? <span className={said.missed.includes(i) ? "missedWord" : undefined}>{word}</span> : <span className="hiddenWord" aria-label="hidden word">{word}</span>}{" "}
            {words[i + 1]?.ayah !== of && i < said.at && <small>﴿{(of + 1).toLocaleString("ar-EG", { useGrouping: false })}﴾ </small>}
          </React.Fragment>
        ))}
      </p>
      <p role="status">{status}</p>
      <div className="lessonActions">
        <button onClick={on ? end : start} aria-pressed={on} disabled={said.at >= list.length}>{on ? <Square size={17} /> : <Mic size={17} />} {on ? "Stop" : said.at ? "Continue" : "Recite"}</button>
        <button onClick={hint} disabled={said.at >= list.length}>Show next word</button>
        <button onClick={() => { base.current = { at: 0, missed: [] }; show(base.current); setStatus(""); }}><RotateCcw size={17} /> Start again</button>
      </div>
      {said.missed.length > 0 && <p>Underlined words were passed over or shown to you.</p>}
      <small>The phone can mishear, and it does not check Tajweed. Recite to a teacher too. Its speech service may send audio to its provider.</small>
    </>
  );
}

/** A sheet with the surahs, then the ayah numbers of the chosen one. */
function AyahPicker({ rows, surah, ayah, choose, close }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [chapter, setChapter] = useState(surah);
  useEffect(() => {
    dialog.current.showModal();
    dialog.current.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  }, []);
  useBack(() => dialog.current.close(), 2);
  const found = names.map((name, i) => [name, i]).filter(([name, i]) => fold(name).includes(fold(query)) || String(i + 1) === query.trim());
  return (
    <dialog ref={dialog} className="ayahPicker" aria-label="Choose surah and ayah" onClose={close} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      <div className="ayahPickerTop">
        <label><Search size={19} aria-hidden="true" /><input type="search" aria-label="Search surah" placeholder="Search surah" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <button aria-label="Close" onClick={() => dialog.current.close()}><X size={22} /></button>
      </div>
      <div className="ayahPickerSurahs">
        {found.map(([name, i]) => (
          <button key={name} aria-current={chapter === i ? "true" : undefined} onClick={() => setChapter(i)}><i>{i + 1}</i><b>{name}</b><small>{rows[i].length} ayahs</small></button>
        ))}
        {!found.length && <p>No surah has this name.</p>}
      </div>
      <h2>{names[chapter]}</h2>
      <div className="ayahPickerNumbers">
        {rows[chapter].map((_, i) => (
          <button key={i} aria-label={"Ayah " + (i + 1)} aria-pressed={chapter === surah && i === ayah} onClick={() => { choose(chapter, i); dialog.current.close(); }}>{i + 1}</button>
        ))}
      </div>
    </dialog>
  );
}

// The chosen helps stay on until the app closes.
let helps = [];
function Memorise({ rows }) {
  const [shown, setShown] = useState(helps);
  const toggle = (name) => setShown(helps = shown.includes(name) ? shown.filter((each) => each !== name) : [...shown, name]);

  const [canListen, setCanListen] = useState(false);
  const [reciting, recite] = useState(false);
  const [picking, setPicking] = useState(false);
  useEffect(() => { voiceSupport().then(({ listen: can }) => setCanListen(can)).catch(() => {}); }, []);
  const [level, setLevel] = useState(0);
  const [[surah, ayah], choose] = useState([0, 0]);
  const colours = useTajweed(surah + 1, shown.includes("Tajweed colours"), rows[surah])?.[ayah]?.[0];
  if (!rows.length) return <section className="lessonCard"><p>Opening the Quran…</p></section>;
  const words = rows[surah][ayah][0].split(/\s+/).filter(Boolean);
  const visible = level === 1 ? words.map((word, i) => i % 2 ? "…" : word) : level === 2 ? words.map(() => "…") : words;
  const pick = (s, a) => { choose([s, a]); setLevel(0); };
  return (
    <section className="lessonCard">
      <div className="ayahPill">
        <button aria-label="Previous ayah" disabled={!surah && !ayah} onClick={() => ayah ? pick(surah, ayah - 1) : pick(surah - 1, rows[surah - 1].length - 1)}><ChevronLeft size={22} /></button>
        <button aria-label="Choose surah and ayah" onClick={() => setPicking(true)}><b>{names[surah]}</b><small>Ayah {ayah + 1} of {rows[surah].length}</small></button>
        <button aria-label="Next ayah" disabled={surah === rows.length - 1 && ayah === rows[surah].length - 1} onClick={() => ayah + 1 < rows[surah].length ? pick(surah, ayah + 1) : pick(surah + 1, 0)}><ChevronRight size={22} /></button>
      </div>
      {picking && <AyahPicker {...{ rows, surah, ayah }} choose={pick} close={() => setPicking(false)} />}
      <div className="memoriseHelps" role="group" aria-label="Show with the ayah">
        {["Tajweed colours", "Translation", "Words & grammar"].map((name) => <button key={name} aria-pressed={shown.includes(name)} onClick={() => toggle(name)}>{name}</button>)}
      </div>
      {reciting ? (
        <>
          <Recite key={surah + ":" + ayah} chapter={rows[surah]} ayah={ayah} />
          <button onClick={() => recite(false)}>Hide words by hand</button>
        </>
      ) : (
        <>
          <p>Reveal the ayah only after recalling it.</p>
          {shown.includes("Words & grammar") && !level ? (
            <VerseStudy key={surah + ":" + ayah} surah={surah + 1} ayah={ayah + 1} arabic={words.join(" ")} tajweed={shown.includes("Tajweed colours")} english urdu
              onVerse={(s, a) => pick(s - 1, a - 1)} />
          ) : (
            <>
              <p className="lessonArabic" lang="ar" dir="rtl">{!level && colours?.length ? coloured(colours) : visible.join(" ")}</p>
              {!level && colours?.length > 0 && <ColourKey segments={colours} />}
            </>
          )}
          <div className="lessonActions">
            <button onClick={() => setLevel((level + 1) % 3)}>{["Hide every other word", "Hide the full ayah", "Reveal ayah"][level]}</button>
            {canListen && <button onClick={() => recite(true)}><Mic size={17} /> Reveal by reciting</button>}
          </div>
          {level > 0 && shown.some((name) => name !== "Translation") && <small>Tajweed colours, words and grammar come back when the ayah is revealed.</small>}
          {!canListen && <small>Reciting to reveal the ayah works in the Android app, on phones with speech recognition.</small>}
        </>
      )}
      {shown.includes("Translation") && (
        <div className="memoriseMeaning">
          <Meaning>{rows[surah][ayah][1]}</Meaning>
          <SecondMeaning>{rows[surah][ayah][2]}</SecondMeaning>
        </div>
      )}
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
  return <main className="library quranLearning"><button onClick={leave}>Back</button><h1>Learn Quran Arabic</h1><GlassBar className="glassTabs learningModes" role="group" aria-label="Ways to learn" chosen={modes.findIndex(([id]) => id === mode)}>{modes.map(([id, title, desc]) => <button key={id} aria-pressed={mode === id} onClick={() => { forgetSteps(); setMode(id); }}>{title}</button>)}</GlassBar>{mode !== "course" && <p className="courseNote">{modes.find(([id]) => id === mode)[2]}</p>}{mode === "course" && <Course course={course} update={update} openVerse={openVerse} />}{mode === "practice" && <CourseReview course={course} update={update} />}{mode === "beginner" && <Qaida rows={rows} openVerse={openVerse} />}{mode === "tajweed" && <Tajweed openVerse={openVerse} />}{mode === "words" && <CommonWords rows={rows} openVerse={openVerse} />}{mode === "review" && <Review openVerse={openVerse} />}{mode === "memorise" && <Memorise rows={rows} />}</main>;
}
