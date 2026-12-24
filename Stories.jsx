import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { prophets, seerah } from "./prophets.js";
import names from "./tools/surah-names.json" with { type: "json" };

const label = (ref) => names[ref.split(":")[0] - 1] + " " + ref;

function Quote({ reference, rows, openVerse }) {
  const [surah, ayah] = reference.split(":").map(Number);
  const verse = rows[surah - 1]?.[ayah - 1];
  return (
    <div className="storyVerse">
      {verse && <blockquote>
        <p lang="ar" dir="rtl">{verse[0]}</p>
        <p>{verse[1].replace(/\[\d+\]/g, "")}</p>
      </blockquote>}
      <button className="citation" onClick={() => openVerse(surah, ayah)}><BookOpen size={16} /> Read {label(reference)}</button>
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
        <span className="storyName" lang="ar" dir="rtl">{prophet.arabic}</span>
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
      {prophet.number < prophets.length && <button className="start" onClick={() => go(prophet.number)}>Next: {prophets[prophet.number].name}</button>}
    </div>
  );
}

// Where the reader was, so closing an opened verse returns to it.
let left = {};
export default function Stories({ rows = [], openVerse, back, initial = "prophets" }) {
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
  if (open !== null) return (
    <main className="library stories" ref={main}>
      <Story key={open} prophet={prophets[open]} rows={rows} openVerse={openVerse} close={() => choose(null)} go={select} />
    </main>
  );
  return (
    <main className="library stories" ref={main}>
      <button onClick={back}><ArrowLeft size={16} /> Back</button>
      <h1>{view === "prophets" ? "Stories of the prophets" : "Life of the Prophet ﷺ"}</h1>
      <div className="filters">
        <button aria-pressed={view === "prophets"} className={view === "prophets" ? "active" : ""} onClick={() => show("prophets")}>25 prophets</button>
        <button aria-pressed={view === "seerah"} className={view === "seerah" ? "active" : ""} onClick={() => show("seerah")}>Seerah timeline</button>
      </div>
      <p>{view === "prophets"
        ? "The prophets named in the Quran, in their traditional order. The Quran gives no dates for them."
        : "Early years are estimates and differ between sources. Each event links to a related verse."}</p>
      {view === "prophets" ? (
        <ol className="storyPath">
          {prophets.map((prophet, i) => (
            <li key={prophet.id} style={{ "--turn": prophet.number * 14 }}>
              <button onClick={() => select(i)}>
                <span className="storyNumber">{prophet.number}</span>
                <span className="storyName" lang="ar" dir="rtl">{prophet.arabic}</span>
                <b>{prophet.name}{prophet.english !== prophet.name && !/link/i.test(prophet.english) && <small> {prophet.english}</small>}</b>
                <span>{prophet.about}</span>
                <small><MapPin size={13} /> {prophet.people}</small>
                <small>Named {prophet.mentions} times in the Quran · {prophet.chapters.length} chapters</small>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <ol className="seerahPath">
          {seerah.map((event) => (
            <li key={event.id}>
              <time>{event.year}</time>
              <div>
                <h2>{event.title}</h2>
                <small><MapPin size={13} /> {event.place}</small>
                <p>{event.text}</p>
                <details><summary>Related verse</summary><Quote reference={event.ref} rows={rows} openVerse={keep} /></details>
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
