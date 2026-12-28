import React, { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, LibraryBig } from "lucide-react";
import { Originals, Translation } from "./Learning.jsx";
import { Meaning, SecondMeaning } from "./QuranTranslation.jsx";
import { buttonName, mainTranslation, secondTranslation } from "./translations.js";
import { unpack } from "./library-data.js";
import { namesOfAllah } from "./names-of-allah.js";
import surahs from "./tools/surah-names.json" with { type: "json" };
import { Urdu } from "./Urdu.jsx";
import "./quran.css";

const plain = (text) => text.replace(/\[\d+\]/g, "");
const collections = { tirmidhi: "Jami at-Tirmidhi", bukhari: "Sahih al-Bukhari" };

function Report({ book, number, note, languages, openHadith }) {
  const [shown, show] = useState(false), [english, set] = useState(null);
  useEffect(() => {
    if (!shown || english !== null) return;
    unpack(`/research/eng-${book}.bin`).then((text) => set(text[number] || ""), () => set(""));
  }, [shown]);
  return (
    <details className="panel" onToggle={(e) => show(e.currentTarget.open)}>
      <summary><b>{collections[book]} {number}</b>{note}</summary>
      {shown && <>
        <Originals book={book} number={number} urdu={languages.includes("Urdu")} />
        {languages.includes("English") && <p lang="en">{english ?? "Opening the hadith…"}</p>}
      </>}
      <button className="citation" onClick={() => openHadith([book, number])}><LibraryBig size={16} /> Open in {collections[book]}</button>
    </details>
  );
}

// Kept from one name to the next.
let chosen = ["English", "Urdu"];
export function Name({ index, rows, openVerse, openHadith, close, go }) {
  const [languages, setLanguages] = useState(chosen);
  chosen = languages;
  const { arabic, name, english, urdu, ayah, related, hadith } = namesOfAllah[index];
  const place = ayah || related, verse = place && rows[place[0] - 1]?.[place[1] - 1];
  const has = (language) => languages.includes(language);
  // Tafsir and hadith are in English and Urdu only. Urdu is shown to those who read it, English to everyone else.
  const slots = [["English", mainTranslation()], ...(secondTranslation() ? [["Urdu", secondTranslation()]] : [])];
  const inUrdu = slots.some(([slot, { lang }]) => has(slot) && lang === "ur");
  const inEnglish = slots.some(([slot, { lang }]) => has(slot) && lang !== "ur");
  const books = [inEnglish && "English", inUrdu && "Urdu"].filter(Boolean);
  const toggle = (language) => setLanguages(has(language) ? languages.filter((each) => each !== language) : [...languages, language]);
  return (
    <div className="story nameOfAllah">
      <button onClick={close}><ArrowLeft size={16} /> All names</button>
      <div className="storyHead">
        <span className="storyName" lang="ar" dir="rtl">{arabic}</span>
        <h1>{name}</h1>
        <p>{english} · <span lang="ur" dir="rtl">{urdu}</span></p>
      </div>
      <div className="languageOptions" role="group" aria-label="Languages">
        {slots.map(([slot, edition]) => <button key={slot} aria-pressed={has(slot)} onClick={() => toggle(slot)}>{has(slot) && <Check size={18} strokeWidth={2.4} />}{buttonName(edition)}</button>)}
      </div>
      <section className="hadithDuas storySources">
      <h2>In the Quran</h2>
      {verse ? <>
        {!ayah && <p>The Quran does not use this word as a name. This ayah speaks of the same meaning.</p>}
        <div className="passageAyah">
          <p lang="ar" dir="rtl">{verse[0]}</p>
          {has("English") && <Meaning>{plain(verse[1])}</Meaning>}
          {has("Urdu") && <SecondMeaning>{plain(verse[2])}</SecondMeaning>}
          <button className="citation" onClick={() => openVerse(...place)}><BookOpen size={16} /> Read {surahs[place[0] - 1]} {place.join(":")}</button>
        </div>
        {books.length > 0 && <h2>Tafsir</h2>}
        {inEnglish && <Translation verse={place.join(":")} />}
        {inUrdu && <Translation verse={place.join(":")} urdu />}
      </> : <p>This name comes from the hadith list. The Quran does not use it as a name.</p>}
      <h2>In the hadith</h2>
      {hadith && <Report key={name} book={hadith[0]} number={hadith[1]} note="A hadith with this meaning" {...{ languages: books, openHadith }} />}
      <Report book="tirmidhi" number="3507" note="The list with this name, graded weak" {...{ languages: books, openHadith }} />
      <Report book="tirmidhi" number="3506" note="Allah has ninety-nine names, graded sahih" {...{ languages: books, openHadith }} />
      </section>
      <nav className="storyControls" aria-label="Names">
        <button aria-label="Previous name" disabled={!index} onClick={() => go(index - 1)}><ChevronLeft /></button>
        <b>{index + 1} of 99</b>
        <button aria-label="Next name" disabled={index === 98} onClick={() => go(index + 1)}><ChevronRight /></button>
      </nav>
    </div>
  );
}

export default function NamesOfAllah({ choose }) {
  return (
    <section className="namesOfAllah">
      <ol>
        {namesOfAllah.map(({ arabic, name, english, urdu, ayah }, i) => (
          <li key={name}>
            <button onClick={() => choose(i)}>
              <small>{i + 1}</small>
              <b lang="ar" dir="rtl">{arabic}</b>
              <strong>{name}</strong>
              <span>{english}</span>
              <Urdu as="span">{urdu}</Urdu>
              {ayah && <em>{surahs[ayah[0] - 1]} {ayah.join(":")}</em>}
            </button>
          </li>
        ))}
      </ol>
      <small>The short meanings were written for IlmShelf. No scholar has reviewed them.</small>
    </section>
  );
}
