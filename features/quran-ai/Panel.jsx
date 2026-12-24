import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ImageIcon, Mic, Search, Square, Volume2 } from "lucide-react";
import { quran } from "../../library-data.js";
import names from "../../tools/surah-names.json";
import { createMatcher } from "./core.js";
import { closeOcr, readArabic } from "./ocr.js";
import { listen, silence, speak, voiceSupport } from "./voice.js";
import "./panel.css";

export default function QuranAI({ back, openVerse }) {
  const [rows, setRows] = useState(null);
  const [support, setSupport] = useState({});
  const [language, setLanguage] = useState("English");
  const [automatic, setAutomatic] = useState(false);
  const [status, setStatus] = useState("Loading the Quran…");
  const [candidates, setCandidates] = useState([]);
  const [verse, setVerse] = useState(null);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true), stop = useRef(null), prefs = useRef({});
  prefs.current = { automatic, language };

  const stopListening = useCallback(() => {
    const end = stop.current;
    stop.current = null;
    if (alive.current) setListening(false);
    end?.().catch(() => {});
  }, []);

  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    quran(controller.signal).then((chapters) => {
      if (!alive.current) return;
      setRows(chapters.flatMap((chapter, i) => chapter.map(([arabic, english, urdu], j) =>
        ({ arabic, english, urdu, surah: i + 1, ayah: j + 1 }))));
      setStatus("Ready");
    }).catch(() => alive.current && setStatus("The Quran text could not be loaded."));
    voiceSupport().then((value) => alive.current && setSupport(value)).catch(() => {});
    const hidden = () => {
      if (!document.hidden) return;
      stopListening();
      silence();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      alive.current = false;
      controller.abort();
      document.removeEventListener("visibilitychange", hidden);
      stopListening();
      silence();
      closeOcr();
    };
  }, [stopListening]);

  const match = useMemo(() => rows && createMatcher(rows), [rows]);
  const play = async (item) => {
    try {
      const chosen = prefs.current.language;
      await speak(chosen === "Urdu" ? item.urdu : item.english, chosen);
    } catch (error) {
      if (alive.current) setStatus(error.message);
    }
  };
  const accept = (text) => {
    if (!alive.current) return;
    const found = match(text);
    // Keep the last verse on screen when a phrase is not recognised.
    if (found.status === "unknown") return setStatus("No verse recognised. Try a longer or clearer part.");
    setCandidates(found.status === "ambiguous" ? found.candidates : []);
    setVerse(found.verse);
    setStatus(found.verse ? "Verse found" : found.candidates.length === 1
      ? "This may be the verse. Tap it to confirm."
      : "More than one verse is possible. Choose the right one.");
    if (found.verse && prefs.current.automatic) play(found.verse);
  };
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  const scan = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setStatus("Reading the Arabic on this device…");
    try {
      const text = await readArabic(file);
      accept(text);
    } catch {
      if (alive.current) setStatus("This photo could not be read. Try again with better light.");
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const start = async () => {
    setListening(true);
    setStatus("Listening…");
    try {
      const end = await listen({
        onText: (text) => acceptRef.current(text),
        onState: (active, message) => {
          if (!alive.current) return;
          if (message) setStatus(message);
          if (!active) stopListening();
        },
      });
      if (alive.current) stop.current = end;
      else await end();
    } catch (error) {
      if (!alive.current) return;
      setListening(false);
      setStatus(error.message);
    }
  };

  return (
    <main className="library quranFinder">
      <button onClick={back}>Back</button>
      <h1>Quran Lens &amp; Live</h1>
      <p>Find a verse from a photo, a recitation or typed Arabic. This is a beta: always check the verse against your mushaf.</p>
      <div className="finderOptions">
        <label>Translation
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option>English</option><option>Urdu</option>
          </select>
        </label>
        {support.speak && (
          <label className="finderCheck">
            <input type="checkbox" checked={automatic} onChange={(e) => setAutomatic(e.target.checked)} />
            Speak the translation when a verse is found
          </label>
        )}
      </div>
      <div className="finderActions">
        <label className="action" aria-disabled={!match || busy}>
          <Camera size={18} aria-hidden="true" /> Take a photo
          <input type="file" accept="image/*" capture="environment" disabled={!match || busy} onChange={scan} />
        </label>
        <label className="action" aria-disabled={!match || busy}>
          <ImageIcon size={18} aria-hidden="true" /> Choose a photo
          <input type="file" accept="image/*" disabled={!match || busy} onChange={scan} />
        </label>
        {support.listen && (
          <button className="action" disabled={!match} aria-pressed={listening} onClick={listening ? stopListening : start}>
            {listening ? <Square size={18} /> : <Mic size={18} />} {listening ? "Stop listening" : "Listen to recitation"}
          </button>
        )}
      </div>
      <small>
        Photos are read on this device and are not uploaded.{" "}
        {support.listen
          ? "While you listen, your phone’s speech service may send audio to its provider."
          : "Listening is only available in the Android app on phones with speech recognition."}
      </small>
      <form className="finderSearch" onSubmit={(e) => {
        e.preventDefault();
        accept(new FormData(e.currentTarget).get("arabic"));
      }}>
        <input name="arabic" dir="rtl" lang="ar" aria-label="Arabic verse" placeholder="اكتب جزءا من الآية" required />
        <button disabled={!match} aria-label="Find verse"><Search size={18} /></button>
      </form>
      <p role="status">{status}</p>
      {candidates.map((item) => (
        <button className="finderCandidate" key={item.surah + ":" + item.ayah}
          onClick={() => { setVerse(item); setCandidates([]); setStatus("Verse chosen"); }}>
          <b>{names[item.surah - 1]} {item.surah}:{item.ayah}</b>
          <span dir="rtl" lang="ar">{item.arabic}</span>
        </button>
      ))}
      {verse && (
        <section className="finderVerse">
          <h2>{names[verse.surah - 1]} {verse.surah}:{verse.ayah}</h2>
          <p dir="rtl" lang="ar">{verse.arabic}</p>
          {language === "Urdu" ? <p dir="rtl" lang="ur">{verse.urdu}</p> : <p lang="en">{verse.english}</p>}
          <small>QuranEnc · {language === "Urdu" ? "Muhammad Junagarhi" : "Rowwad Translation Center"}</small>
          <div className="finderActions">
            {support.speak && <button className="action" onClick={() => play(verse)}><Volume2 size={18} /> Play translation</button>}
            {support.speak && <button onClick={() => silence()}>Stop audio</button>}
            <button onClick={() => openVerse(verse.surah + ":" + verse.ayah)}>Open with tafsir</button>
          </div>
        </section>
      )}
    </main>
  );
}
