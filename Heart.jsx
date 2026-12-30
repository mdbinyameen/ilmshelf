import Unreviewed from "./Unreviewed.jsx";
import { Meaning, SecondMeaning } from "./QuranTranslation.jsx";
import React, { useEffect, useRef, useState } from "react";
import { BookOpen, CloudFog, CloudLightning, CloudRain, Compass, MoonStar, RefreshCw, Send, Sun, Sunset, Wind, X } from "lucide-react";
import names from "./tools/surah-names.json";
import { feelings, notes, pauses } from "./heart.js";

// In the order of `feelings`.
const weather = [Sun, Wind, CloudRain, MoonStar, Sunset, CloudFog, CloudLightning, Compass];

/** Asks how the reader feels. The choice shapes the feed and is never stored. */
export function Moods({ mood, choose }) {
  return (
    <div className="heartLine" role="group" aria-label="How is your heart today?">
      <span>Your heart today?</span>
      {feelings.map(({ name }, i) => {
        const Icon = weather[i];
        return (
          <button key={name} aria-pressed={mood === name} onClick={() => choose(mood === name ? null : name)}>
            <Icon size={21} strokeWidth={1.7} />{name}
          </button>
        );
      })}
    </div>
  );
}

/** Answers a feeling with kind words and an ayah, above the cards chosen for it. */
export function Heart({ mood, rows, openAyah, close }) {
  const [turn, setTurn] = useState(0);
  const answer = useRef(null);
  const ready = Boolean(rows?.length);
  useEffect(() => {
    if (!ready) return;
    answer.current.scrollIntoView({ block: "start" });
    answer.current.querySelector("h2").focus({ preventScroll: true });
  }, [ready]);
  if (!ready) return null;
  const { name, art, refs, words, step, care } = feelings.find((feeling) => feeling.name === mood);
  const ref = refs[turn % refs.length];
  const [surah, ayah] = ref.split(":").map(Number);
  const [arabic, english, urdu] = rows[surah - 1][ayah - 1];
  return (
    <div ref={answer} className="heart answered" style={{ "--scene": `url(/scenes/${art}.webp)` }}>
      <button className="heartBack" aria-label="Back to the usual feed" onClick={close}><X size={18} /> {name}</button>
      <h2 tabIndex={-1}>{words}</h2>
      <div className="heartArabic" lang="ar" dir="rtl">{arabic}</div>
      <Meaning as="div" className="heartMeaning">{english}</Meaning>
      <SecondMeaning as="div" className="heartUrdu">{urdu}</SecondMeaning>
      <div className="heartSource">Surah {names[surah - 1]} · {ref}{notes[ref] && <> · {notes[ref]}</>}</div>
      <div className="heartStep">{step}</div>
      <div className="heartPrivate">Only you see this. It is not saved. <Unreviewed what="Chosen for IlmShelf." /></div>
      {care && <div className="heartCare">If it is too heavy to carry alone, please tell someone you trust today. If you might hurt yourself, call your local emergency number now.</div>}
      <div className="heartActions">
        <button onClick={() => openAyah(ref)}><BookOpen size={19} /> Read it in the Quran</button>
        <button onClick={() => setTurn(turn + 1)}><RefreshCw size={19} /> Another ayah</button>
      </div>
    </div>
  );
}

export function Pause({ index, sendSalam }) {
  const { title, text, salam } = pauses[index % pauses.length];
  return (
    <div className="pause">
      <h2>{title}</h2>
      <div>{text}</div>
      {salam && <button onClick={sendSalam}><Send size={18} /> Send salam</button>}
    </div>
  );
}
