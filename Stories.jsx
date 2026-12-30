import Unreviewed from "./Unreviewed.jsx";
import GlassBar from "./GlassBar.jsx";
import { useBack } from "./back.js";
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import NamesOfAllah, { Name } from "./NamesOfAllah.jsx";
import { prophets, seerah } from "./prophets.js";
import { closeQuote } from "./duas.js";
import { unpack } from "./library-data.js";
import { Originals } from "./Learning.jsx";
import { Meaning, SecondMeaning } from "./QuranTranslation.jsx";
import { companions, passages, prophetReports, seerahReports } from "./story-sources.js";
import names from "./tools/surah-names.json" with { type: "json" };

const label = (ref) => names[ref.split(":")[0] - 1] + " " + ref;

function Quote({ reference, rows, openVerse }) {
  const [surah, ayah] = reference.split(":").map(Number);
  const verse = rows[surah - 1]?.[ayah - 1];
  return (
    <div className="storyVerse">
      {verse && <blockquote>
        <p lang="ar" dir="rtl">{verse[0]}</p>
        <Meaning>{verse[1].replace(/\[\d+\]/g, "")}</Meaning>
      </blockquote>}
      <button className="citation" onClick={() => openVerse(surah, ayah)}><BookOpen size={16} /> Read {label(reference)}</button>
    </div>
  );
}

/** One telling in the Quran, opened in place. */
function Passage({ range, rows, openVerse }) {
  const [shown, show] = useState(false);
  const [surah, first, last] = range.split(/[:-]/).map(Number);
  return (
    <details className="panel" onToggle={(e) => show(e.currentTarget.open)}>
      <summary><b>Surah {names[surah - 1]}</b>{first === last ? `Ayah ${first}` : `Ayahs ${first} to ${last}`}</summary>
      {shown && rows[surah - 1]?.slice(first - 1, last).map(([arabic, english, urdu], i) => (
        <div className="passageAyah" key={i}>
          <p lang="ar" dir="rtl">{arabic}</p>
          <Meaning><sup>{first + i}</sup> {english.replace(/\[\d+\]/g, "")}</Meaning>
          <SecondMeaning>{urdu.replace(/\[\d+\]/g, "")}</SecondMeaning>
        </div>
      ))}
      <button className="citation" onClick={() => openVerse(surah, first)}><BookOpen size={16} /> Read in the Quran</button>
    </details>
  );
}

let bukhari;
/** Exact reports from Sahih al-Bukhari. */
function Reports({ numbers }) {
  const [text, set] = useState(null);
  const [opened, open] = useState(null);
  useEffect(() => {
    let active = true;
    (bukhari ??= unpack("/research/eng-bukhari.bin").catch((error) => { bukhari = undefined; throw error; }))
      .then((value) => active && set(value)).catch(() => active && set(false));
    return () => { active = false; };
  }, []);
  if (text === false) return <p>The hadith could not be opened. Add the hadith library, then try again.</p>;
  if (!text) return <p>Opening the hadith…</p>;
  return numbers.filter((n) => text[n]).map((n) => {
    const report = closeQuote(text[n]);
    const start = report.replace(/^[^:]{0,90}:\s*/, "");
    return (
      <details key={n} className="panel" onToggle={(e) => e.currentTarget.open && open(n)}>
        <summary><b>Sahih al-Bukhari {n}</b>{start.length > 120 ? start.slice(0, start.lastIndexOf(" ", 120)) + "…" : start}</summary>
        <p>{report}</p>
        {opened === n && <Originals book="bukhari" number={n} />}
      </details>
    );
  });
}
function Event({ numbers }) {
  const [shown, show] = useState(false);
  return (
    <details className="hadithDuas storySources" onToggle={(e) => e.target === e.currentTarget && show(e.currentTarget.open)}>
      <summary>Read the hadith ({numbers.length})</summary>
      {shown && <Reports numbers={numbers} />}
    </details>
  );
}
function Companion({ person, close, go }) {
  const next = companions[person.number];
  return (
    <div className="story" style={{ "--turn": person.number * 12 }}>
      <button onClick={close}><ArrowLeft size={16} /> All companions</button>
      <div className="storyHead">
        <span className="storyName" lang="ar" dir="rtl">{person.arabic} <small>{person.honour}</small></span>
        <h1>{person.name}</h1>
        <p>{person.about}</p>
      </div>
      <section className="hadithDuas storySources"><Reports numbers={person.reports} /></section>
      {next && <button className="start" onClick={() => go(person.number)}>Next: {next.name}</button>}
    </div>
  );
}

function Story({ prophet, rows, openVerse, close, go }) {
  const track = useRef(null);
  const [at, move] = useState(0);
  const show = (index) => {
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.current.children[index]?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", inline: "center", block: "nearest" });
  };
  const last = prophet.chapters.length - 1;
  return (
    <div className="story" style={{ "--turn": prophet.number * 14 }}>
      <button onClick={close}><ArrowLeft size={16} /> All prophets</button>
      <div className="storyHead">
        <span className="storyName" lang="ar" dir="rtl">{prophet.arabic} <small>{prophet.name === "Muhammad" ? "ﷺ" : "عليه السلام"}</small></span>
        <h1>{prophet.name}</h1>
        <p>{prophet.english !== prophet.name && prophet.english + " · "}{prophet.about}</p>
      </div>
      <div
        className="storyTrack" ref={track} tabIndex={0} aria-label="Story chapters"
        onScroll={(e) => {
          const box = e.currentTarget;
          move(Math.min(last, Math.round(Math.abs(box.scrollLeft) / (box.children[0].offsetWidth + 12))));
        }}
      >
        {prophet.chapters.map((chapter, i) => (
          <div role="group" key={chapter.title} className="storyChapter" aria-label={`Chapter ${i + 1} of ${last + 1}`}>
            <small>{i + 1} of {last + 1}</small>
            <h2>{chapter.title}</h2>
            <p>{chapter.text}</p>
            <Quote reference={chapter.ref} rows={rows} openVerse={openVerse} />
          </div>
        ))}
      </div>
      <nav className="storyControls" aria-label="Chapters">
        <button aria-label="Previous chapter" disabled={!at} onClick={() => show(at - 1)}><ChevronLeft /></button>
        <span aria-hidden="true">{prophet.chapters.map((chapter, i) => <i key={chapter.title} className={i === at ? "on" : ""} />)}</span>
        {at < last
          ? <button aria-label="Next chapter" onClick={() => show(at + 1)}><ChevronRight /></button>
          : <button aria-label="Next prophet" disabled={prophet.number === prophets.length} onClick={() => go(prophet.number)}><ChevronRight /></button>}
      </nav>
      <section className="hadithDuas storySources">
        <h2>The full story in the Quran</h2>
        {passages[prophet.id].map((range) => <Passage key={range} {...{ range, rows, openVerse }} />)}
        {prophetReports[prophet.id] && <><h2>In the hadith</h2><Reports numbers={prophetReports[prophet.id]} /></>}
      </section>
      {prophet.number < prophets.length && <button className="start" onClick={() => go(prophet.number)}>Next: {prophets[prophet.number].name}</button>}
    </div>
  );
}

// Where the reader was, so closing an opened verse returns to it.
let left = {};
/** Opens the list again instead of the last story. */
export const startStories = () => { left = {}; };

export default function Stories({ rows = [], openVerse, openHadith, back, initial = "prophets" }) {
  const [view, show] = useState(left.initial === initial ? left.view : initial);
  const [open, choose] = useState(left.initial === initial ? left.open : null);
  const place = useRef(left.initial === initial ? left.place : 0);
  const main = useRef(null);
  useEffect(() => { if (main.current) main.current.scrollTop = open === null ? place.current : 0; }, [open]);
  left = { initial, view, open, place: place.current };
  const select = (index) => {
    if (open === null) place.current = main.current.scrollTop;
    choose(index);
  };
  const keep = (...verse) => {
    left.place = main.current.scrollTop;
    openVerse(...verse);
  };
  useBack(open === null ? null : () => choose(null));
  if (open !== null) return (
    <main className="library stories" ref={main}>
      {view === "names"
        ? <Name key={open} index={open} {...{ rows, openVerse, openHadith }} close={() => choose(null)} go={select} />
        : view === "sahabah"
        ? <Companion key={open} person={companions[open]} close={() => choose(null)} go={select} />
        : <Story key={open} prophet={prophets[open]} rows={rows} openVerse={openVerse} close={() => choose(null)} go={select} />}
    </main>
  );
  return (
    <main className="library stories" ref={main}>
      <button onClick={back}><ArrowLeft size={16} /> Back</button>
      <h1>{{ names: "Names of Allah", prophets: "Stories of the prophets", seerah: "Life of the Prophet ﷺ", sahabah: "Stories of the Sahabah" }[view]}</h1>
      <GlassBar className="glassTabs" role="group" aria-label="Stories" chosen={["names", "prophets", "seerah", "sahabah"].indexOf(view)}>
        {[["names", "Names"], ["prophets", "Prophets"], ["seerah", "Seerah"], ["sahabah", "Sahabah"]].map(([id, label]) => (
          <button key={id} aria-pressed={view === id} onClick={() => show(id)}>{label}</button>
        ))}
      </GlassBar>
      <p>{{
        names: "The Prophet ﷺ said that Allah has ninety-nine names, and whoever counts them will enter Paradise (Tirmidhi 3506, sahih). This list is from Tirmidhi 3507, which scholars grade weak, so other lists differ. Tap a name for its ayah, tafsir and hadith.",
        prophets: "The 25 prophets named in the Quran, in their traditional order. Each has a short telling, then every main Quran passage and related hadith in full.",
        seerah: "Early years are estimates and differ between sources. Each event links to a related verse and to hadith from Sahih al-Bukhari.",
        sahabah: "The companions in the exact words of Sahih al-Bukhari, mostly from its chapters on their merits.",
      }[view]}</p>
      {view !== "names" && <Unreviewed what={view === "sahabah" ? "The introductions and the choice of hadith were made for IlmShelf." : "The tellings, dates and choice of passages were made for IlmShelf."} />}
      {view === "names" ? <NamesOfAllah choose={select} /> : view === "sahabah" ? (
        <ol className="storyPath">
          {companions.map((person, i) => (
            <li key={person.id} style={{ "--turn": person.number * 12 }}>
              <button onClick={() => select(i)}>
                <span className="storyNumber">{person.number}</span>
                <span className="storyName" lang="ar" dir="rtl">{person.arabic} <small>{person.honour}</small></span>
                <b>{person.name}</b>
                <span>{person.about}</span>
                <small>{person.reports.length} hadith</small>
              </button>
            </li>
          ))}
        </ol>
      ) : view === "prophets" ? (
        <ol className="storyPath">
          {prophets.map((prophet, i) => (
            <li key={prophet.id} style={{ "--turn": prophet.number * 14 }}>
              <button onClick={() => select(i)}>
                <span className="storyNumber">{prophet.number}</span>
                <span className="storyName" lang="ar" dir="rtl">{prophet.arabic} <small>{prophet.name === "Muhammad" ? "ﷺ" : "عليه السلام"}</small></span>
                <b>{prophet.name}{prophet.english !== prophet.name && !/link/i.test(prophet.english) && <small> {prophet.english}</small>}</b>
                <span>{prophet.about}</span>
                <small><MapPin size={13} /> {prophet.people}</small>
                <small>Named {prophet.mentions} times in the Quran · {prophet.chapters.length} short chapters · {passages[prophet.id].length} Quran passages{prophetReports[prophet.id] ? ` · ${prophetReports[prophet.id].length} hadith` : ""}</small>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="seerahPath">
          {seerah.map((event, i) => (
            <li key={event.id}>
              <time>{event.year}</time>
              <div>
                <h2>{event.title}</h2>
                <small><MapPin size={13} /> {event.place}</small>
                <p>{event.text}</p>
                <details><summary>Related verse</summary><Quote reference={event.ref} rows={rows} openVerse={keep} /></details>
                {seerahReports[i].length > 0 && <Event numbers={seerahReports[i]} />}
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
