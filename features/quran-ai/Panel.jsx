import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bluetooth, Camera, Glasses as GlassesIcon, Headphones, ImageIcon, Mic, ScanSearch, Search, Square, Volume2 } from "lucide-react";
import Wheel from "../../Wheel.jsx";
import { Translated } from "../../QuranTranslation.jsx";
import { buttonName, credit, secondTranslation, translationFor } from "../../translations.js";
import { quran } from "../../library-data.js";
import names from "../../tools/surah-names.json";
import { createFollower, createMatcher, matchReading, normalizeArabic, speakNext } from "./core.js";
import { createPageMatcher } from "./page.js";
import { closeOcr, readArabic, warmOcr } from "./ocr.js";
import { coverSystemBars } from "../../system-bars.js";
import { canSeeDevices, openDeviceSettings, useAwake, useDevices } from "./devices.js";
import { GlassesSettings, GlassesView, MicChoice } from "./Glasses.jsx";
import DeviceCard, { AudioArt } from "../../DeviceArt.jsx";
import GlassBar from "../../GlassBar.jsx";
import LiveCamera from "./LiveCamera.jsx";
import { headset } from "../../xr.js";
import { feel } from "../../haptics.js";
import { readLensSettings, saveLensSettings } from "./settings.js";
import { looks } from "./picture.js";
import { expectWords, canAddVoices, listen, openVoiceSettings, silence, speak, voiceChoices, voiceSupport } from "./voice.js";
import "./panel.css";

/** The settings call the first translation "English" and the second "Urdu", whatever the reader chose for them. */
const languageName = (language) => buttonName(translationFor(language));

/** The voices on this device for the chosen language. The list is read again after a visit to the settings. */
function VoiceChoice({ settings, change, fail }) {
  const { language } = settings, key = "voice" + language;
  const [list, setList] = useState([]);
  useEffect(() => {
    let active = true;
    const read = () => !document.hidden && voiceChoices(language).then((found) => active && setList(found)).catch(() => {});
    read();
    document.addEventListener("visibilitychange", read);
    globalThis.speechSynthesis?.addEventListener?.("voiceschanged", read);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", read);
      globalThis.speechSynthesis?.removeEventListener?.("voiceschanged", read);
    };
  }, [language]);
  return (
    <>
      <label>{languageName(language)} voice
        <Wheel value={list.some(({ id }) => id === settings[key]) ? settings[key] : ""} onChange={(e) => change({ [key]: e.target.value })}>
          <option value="">Automatic</option>
          {list.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </Wheel>
      </label>
      {canAddVoices() && <button className="lensButton" onClick={() => openVoiceSettings().catch(fail)}><Volume2 size={20} /> Add voices for your region</button>}
      <small>These voices work offline once installed. Choose one, then tap Play a test.</small>
    </>
  );
}

export default function QuranAI({ request, back, openVerse, openStore }) {
  const [rows, setRows] = useState(null);
  const [support, setSupport] = useState({});
  const [tab, showTab] = useState("find");
  const [view, setView] = useState(null); // "camera", "glasses" or neither
  const [settings, setSettings] = useState(readLensSettings);
  const { language, automatic } = settings;
  const change = (part) => {
    const next = { ...settings, ...part };
    setSettings(next);
    saveLensSettings(next);
  };
  const devices = useDevices();
  const [status, setStatus] = useState("Loading the Quran…");
  const [candidates, setCandidates] = useState([]);
  const [verse, setVerse] = useState(null);
  const [page, setPage] = useState([]); // every ayah seen in the picture, in order
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false); // the camera inside the glasses view
  const [live, setLive] = useState(false); // listening and speaking together
  const alive = useRef(true), stop = useRef(null), starting = useRef(0), prefs = useRef({});
  const shown = useRef(null), lastRead = useRef([]); // the verses in each of the last three camera readings
  const glances = useRef([]); // the places that the last few quick looks pointed at
  const onPage = useRef([]); // the same ayahs as `page`, for readings that arrive before the next render
  const aims = useRef({}); // the ayah last chosen with the mark, and the ones it was on in the last readings
  const unread = useRef(0); // camera readings in a row that did not show the verse
  const lastSeen = useRef([]); // what the previous camera reading suggested
  const talking = useRef(false), upNext = useRef([]); // the ayahs waiting to be spoken
  useAwake(listening);
  // Live translation started without earbuds speaks through the phone. Earbuds that disconnect later never lead to that.
  const [aloud, setAloud] = useState(false);
  useEffect(() => { if (devices?.earbuds) setAloud(false); }, [devices]);
  // Otherwise the translation stays silent without earbuds, so it never surprises a mosque or a room.
  const inXR = document.documentElement.dataset.xr === "true" || Boolean(headset()); // A headset's own speakers are at the ears.
  const mayPlay = (view === "glasses" ? settings.glassesVoice : automatic || live) &&
    (!settings.earbudsOnly || !devices || inXR || Boolean(devices.earbuds) || (live && aloud && view !== "glasses"));
  prefs.current = { ...settings, mayPlay };

  const stopListening = useCallback(() => {
    starting.current++;
    const end = stop.current;
    stop.current = null;
    upNext.current = [];
    if (alive.current) { setListening(false); setLive(false); }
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
      warmOcr();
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
  const matchPage = useMemo(() => rows && createPageMatcher(rows), [rows]);
  const matchSound = useMemo(() => rows && listening && createMatcher(rows, true), [rows, listening]);
  const follow = useRef(null);
  const wording = (item) => prefs.current.language === "Urdu" ? item.urdu : item.english;
  // A reciter does not wait. Each translation is finished, then the next one waiting is spoken.
  const speakWaiting = async () => {
    if (talking.current) return;
    talking.current = true;
    while (upNext.current.length) {
      const item = upNext.current.shift();
      try {
        const { language: chosen, rate } = prefs.current;
        await speak(wording(item), chosen, rate, prefs.current["voice" + chosen]);
      } catch (error) {
        if (alive.current) setStatus(error.message);
      }
    }
    talking.current = false;
  };
  const quiet = () => { upNext.current = []; silence(); };
  const playNow = (item) => {
    upNext.current = [item];
    if (talking.current) silence(); else speakWaiting();
  };
  const hear = (texts, finished) => {
    if (!alive.current || !matchSound) return;
    follow.current ??= createFollower(match, matchSound);
    const found = follow.current(texts, finished);
    if (!found) {
      // The words show that listening works, even before they are enough to find a verse.
      const words = normalizeArabic(texts[0]).split(" ").slice(-6).join(" ");
      if (words) setStatus(`Heard: ${words}. Keep reciting…`);
      if (finished && !shown.current) accept(texts[0], "speech");
      return;
    }
    if (found === shown.current) return;
    const before = rows.indexOf(shown.current), at = rows.indexOf(found);
    shown.current = found;
    expectWords(rows.slice(at + 1, at + 4).map(({ arabic }) => normalizeArabic(arabic).split(" ").slice(0, 10).join(" ")));
    setCandidates([]);
    setVerse(found);
    setStatus("Listening…");
    if (!prefs.current.mayPlay) return;
    upNext.current = speakNext(upNext.current, rows, before, at, wording);
    speakWaiting();
  };
  // The camera sees a page in parts. Ayahs next to those already found belong to the same page.
  const samePage = (verses) => {
    const old = onPage.current;
    if (!old.length || !verses.length) return false;
    const [a, b] = [old[0], old.at(-1)].map((item) => rows.indexOf(item));
    // Only the ayahs that touch the page count, not another place found in the same picture.
    const near = verses.map((item) => rows.indexOf(item)).filter((at) => at >= a - 25 && at <= b + 25);
    const [c, d] = [near[0], near.at(-1)];
    if (!near.length || c > b + 4 || d < a - 4) return false;
    setPage(onPage.current = rows.slice(Math.min(a, c), Math.max(b, d) + 1));
    return true;
  };
  // The reader moves the mark to another ayah of the page. Two of the last three readings must agree.
  const point = (page) => {
    if (!page.aimed) return;
    const last = aims.current.last = [page.verse, ...aims.current.last ?? []].slice(0, 3);
    const twice = last.filter((item) => item === page.verse).length > 1;
    // An ayah that was tapped stays until the mark itself moves.
    if (page.verse === aims.current.now || (aims.current.now && !twice)) return;
    aims.current.now = page.verse;
    if (page.verse === shown.current) return;
    shown.current = page.verse;
    setVerse(page.verse);
    if (prefs.current.mayPlay) playNow(page.verse);
  };
  const accept = (texts, source = "typed", spots) => {
    if (!alive.current || !match) return;
    const text = [].concat(texts).join("\n");
    // The first lines of a page can already prove the place. The rest of the page follows.
    if (source === "glance") {
      const page = matchPage(texts, spots);
      if (!page.likely) return;
      // A few lines alone can mislead. Two pictures that point at the same place do not.
      const at = rows.indexOf(page.verse), before = glances.current;
      glances.current = [...before, at].slice(-6);
      if (!(page.sure && page.score >= 40) && !before.some((other) => Math.abs(other - at) <= 12)) return;
      if (samePage(page.verses)) return;
      setVerse(page.verse);
      shown.current = page.verse;
      aims.current = { now: page.aimed ? page.verse : null, last: [] };
      unread.current = 0;
      setPage(onPage.current = page.verses);
      setCandidates([]);
      setStatus("Verse found. Reading the rest of the page…");
      feel("done");
      if (prefs.current.mayPlay && page.aimed) playNow(page.verse);
      return;
    }
    // Several lines together say where a page is from. One short line is compared with single ayahs.
    const page = source === "photo" || source === "camera" ? matchPage(texts, spots) : null;
    const located = page && (page.sure || (source === "camera" && page.likely));
    const found = located ? { status: "matched", verse: page.verse, candidates: page.verses }
      : source === "typed" ? match(text) : matchReading(match, text);
    if (source === "photo" && located) {
      const [first] = page.verses;
      setVerse(first);
      shown.current = first;
      setPage(page.verses);
      setStatus(page.verses.length > 1 ? `Found ${page.verses.length} ayahs in this photo. Tap one to read it.` : "Verse found");
      feel("done");
      if (prefs.current.mayPlay) playNow(first);
      return;
    }
    if (source === "camera") {
      // Two of four readings must agree before the verse on screen changes. Each reading cleans the picture differently.
      const again = found.verse && lastRead.current.some((verses) => verses.includes(found.verse));
      lastRead.current = [located ? page.verses : [found.verse], ...lastRead.current].slice(0, 3);
      unread.current = found.verse && found.verse === shown.current ? 0 : unread.current + 1;
      // The same page again. Each reading can add ayahs that the last one missed.
      // After three readings without the ayah on screen, the reader has moved on.
      if (located && shown.current && (page.verses.includes(shown.current) || unread.current < 3) && samePage(page.verses)) {
        if (page.verses.includes(shown.current)) unread.current = 0;
        point(page);
        return setStatus("Verse found");
      }
      if (!unread.current) return setStatus("Verse found");
      if (found.verse && !again && !(located && page.sure && page.score >= 45)) return setStatus("Checking… hold still");
      if (!found.verse) {
        // One way of cleaning the picture can miss a page that the others read.
        if (shown.current) return unread.current > looks.length && setStatus("Showing the last verse. Move to the next line.");
        // Noise suggests something else each time. A real line suggests the same verses again.
        const same = found.candidates.filter((item) => lastSeen.current.includes(item)).slice(0, 3);
        lastSeen.current = found.candidates;
        setCandidates(same);
        return setStatus(same.length ? "It may be one of these. Tap the right one, or hold closer." : "Point at the page. Many ayahs at once are fine.");
      }
    }
    // Keep the last verse on screen when a phrase is not recognised.
    if (found.status === "unknown") return setStatus(source === "photo"
      ? "No verse was recognised in this photo. Hold the phone level above the page, keep it still, and fill the picture with the page."
      : source === "speech" ? `Heard: ${normalizeArabic(text)}. No verse found yet. Keep reciting…` : "No verse recognised. Try a longer part.");
    setCandidates(found.status === "ambiguous" ? found.candidates : []);
    setVerse(found.verse);
    setPage(onPage.current = located ? page.verses : []);
    shown.current = found.verse;
    aims.current = { now: page?.aimed ? found.verse : null, last: page?.aimed ? [found.verse] : [] };
    setStatus(found.verse ? "Verse found" : found.candidates.length === 1
      ? "This may be the verse. Tap it to confirm."
      : "More than one verse is possible. Choose the right one.");
    if (found.verse && source === "speech") follow.current?.from(found.verse);
    // Not for speech: the microphone would hear it.
    if (found.verse && (source === "photo" || source === "camera")) feel("done");
    if (found.verse && prefs.current.mayPlay) playNow(found.verse);
  };
  const acceptRef = useRef(accept), hearRef = useRef(hear);
  acceptRef.current = accept;
  hearRef.current = hear;

  /** Text from the camera. True once an ayah is on screen. */
  const seen = (texts, spots, partly) => {
    acceptRef.current(texts, partly ? "glance" : "camera", spots);
    return Boolean(shown.current);
  };

  const scan = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    forget();
    setStatus("Reading the Arabic on this device. This can take up to a minute…");
    try {
      // Two readings together find more of the ayahs than one. More are made only when nothing is found.
      let read = [];
      const enough = () => matchPage(read).sure || matchReading(match, read.at(-1)).verse;
      for (let turn = 0; turn < looks.length && !(turn > 1 && enough()); turn++) {
        if (turn) setStatus(`Reading the photo again, ${turn + 1} of ${turn > 1 ? looks.length : 2}…`);
        const { texts } = await readArabic(file, turn);
        if (!alive.current) return;
        read = [...read, ...texts];
      }
      accept(matchPage(read).sure ? read : read.find((text) => matchReading(match, text).verse) ?? read, "photo");
    } catch {
      if (alive.current) setStatus("This photo could not be read. Try again with better light.");
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const closeView = () => { setView(null); setReading(false); stopListening(); quiet(); };
  useEffect(() => {
    if (!view) return;
    coverSystemBars(true);
    return () => coverSystemBars(false);
  }, [view]);
  // Back closes the camera or glasses view before leaving the page.
  useEffect(() => {
    if (!view) return;
    const close = (event) => { event.preventDefault(); closeView(); };
    window.addEventListener("nibrasReaderBack", close);
    return () => window.removeEventListener("nibrasReaderBack", close);
  }, [view, stopListening]);
  const forget = () => { glances.current = []; setVerse(null); setPage(onPage.current = []); setCandidates([]); shown.current = null; lastRead.current = []; lastSeen.current = []; };
  const start = async (together = false) => {
    const attempt = ++starting.current;
    forget();
    setReading(false);
    follow.current = null; // made for the first words heard
    setLive(together);
    setAloud(together && !devices?.earbuds);
    setListening(true);
    setStatus("Listening…");
    try {
      const end = await listen({
        mic: prefs.current.mic,
        onText: (texts, finished) => hearRef.current(texts, finished),
        onState: (active, message) => {
          if (!alive.current) return;
          if (message) setStatus(message);
          if (!active) stopListening();
        },
      });
      if (alive.current && attempt === starting.current) stop.current = end;
      else await end();
    } catch (error) {
      if (!alive.current || attempt !== starting.current) return;
      setListening(false);
      setLive(false);
      setStatus(error.message);
    }
  };

  const openCamera = () => { stopListening(); forget(); setStatus("Point at the page. Many ayahs at once are fine."); setView("camera"); };
  // Opened by voice or from the app icon: go straight there once the Quran text is ready.
  const handled = useRef(null);
  useEffect(() => {
    if (!request || !match || handled.current === request || support.speak === undefined) return;
    handled.current = request;
    quiet();
    setView(null);
    if (request.place === "camera") { showTab("find"); openCamera(); return; }
    showTab(request.place === "glasses" ? "glasses" : "earbuds");
    if (request.place === "glasses") setView("glasses");
    if (support.listen) start(true);
  }, [request, match, support]);

  const translated = (item) => <Translated edition={translationFor(language)}>{language === "Urdu" ? item.urdu : item.english}</Translated>;
  const translation = verse && translated(verse);
  const row = (item) => (
    <>
      <b>{names[item.surah - 1]} {item.surah}:{item.ayah}</b>
      <span dir="rtl" lang="ar">{item.arabic}</span>
      {translated(item)}
    </>
  );
  const top = useRef(null);
  const choose = (item) => {
    setVerse(item);
    shown.current = item;
    top.current?.scrollIntoView({ block: "nearest" });
    if (prefs.current.mayPlay) playNow(item);
  };
  const languages = secondTranslation() && (
    <GlassBar className="glassTabs short" role="group" aria-label="Translation language" chosen={language === "Urdu" ? 1 : 0}>
      {["English", "Urdu"].map((name) => (
        <button key={name} aria-pressed={language === name} onClick={() => change({ language: name })}>{languageName(name)}</button>
      ))}
    </GlassBar>
  );
  const silentNote = !mayPlay && <small>No earbuds are connected, so the translation is only shown. To hear it, connect them, or stop and start live translation to use the phone’s speaker.</small>;
  const choices = candidates.map((item) => (
        <button className="finderCandidate" key={item.surah + ":" + item.ayah}
          onClick={() => {
            choose(item);
            setCandidates([]);
            setStatus(listening ? "Listening…" : "Verse chosen");
            follow.current?.from(item);
          }}>
          {row(item)}
        </button>
      ));
  const pageList = page.length > 1 && (
        <section className="finderPage" aria-label="Ayahs on this page">
          <h2>On this page</h2>
          {page.map((item) => (
            <button className="finderCandidate" key={item.surah + ":" + item.ayah} aria-pressed={item === verse}
              onClick={() => choose(item)}>
              {row(item)}
            </button>
          ))}
        </section>
      );
  const verseCard = verse && (
        <section className="finderVerse" ref={top}>
          <h2>{names[verse.surah - 1]} {verse.surah}:{verse.ayah}</h2>
          <p dir="rtl" lang="ar">{verse.arabic}</p>
          {translation}
          <small>{credit(translationFor(language))}</small>
          <div className="finderActions">
            {support.speak && <button className="action" onClick={() => playNow(verse)}><Volume2 size={18} /> Play translation</button>}
            {support.speak && <button onClick={quiet}>Stop audio</button>}
            <button onClick={() => openVerse(verse.surah + ":" + verse.ayah)}>Open with tafsir</button>
          </div>
        </section>
      );
  return (
    <main className="library quranFinder">
      <button onClick={back}>Back</button>
      <h1>Quran Lens</h1>
      <GlassBar className="glassTabs withIcons" role="group" aria-label="Quran Lens sections" chosen={["find", "earbuds", "glasses"].indexOf(tab)}>
        {[["find", "Find a verse", ScanSearch], ["earbuds", "Earbuds", Headphones], ["glasses", "Glasses", GlassesIcon]].map(([key, label, Icon]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => showTab(key)}><Icon size={22} />{label}</button>
        ))}
      </GlassBar>
      {tab === "earbuds" && (
        <div className="lensSettings">
          {languages}
          {support.listen ? (
            <button className="lensButton main" disabled={!match} aria-pressed={live} onClick={() => { if (live) { stopListening(); quiet(); } else start(true); }}>
              {live ? <Square size={20} /> : <Mic size={20} />} {live ? "Stop live translation" : "Start live translation"}
            </button>
          ) : <p>Live translation of a recitation works in the Android app, on phones with speech recognition.</p>}
          {live && (
            <div className="lensLive">
              <p role="status">{status}</p>
              {silentNote}
              {choices}
              {verseCard}
            </div>
          )}
          <DeviceCard on={devices?.earbuds} art={<AudioArt name={devices?.earbuds} />}
            title={devices?.earbuds || (devices ? "No earbuds connected" : "Connect your earbuds")}>
            {devices?.earbuds ? "Connected" : "Pair them in your phone’s Bluetooth settings. Sound then plays through them."}
          </DeviceCard>
          {canSeeDevices() && (
            <button className="lensButton" onClick={() => openDeviceSettings("bluetooth").catch((error) => setStatus(error.message))}>
              <Bluetooth size={20} /> {devices?.earbuds ? "Change earbuds" : "Connect earbuds"}
            </button>
          )}
          {support.listen && canSeeDevices() && <MicChoice {...{ settings, change }} />}
          <label>Voice speed
            <Wheel value={settings.rate} onChange={(e) => change({ rate: Number(e.target.value) })}>
              <option value={0.8}>Slow</option><option value={1}>Normal</option><option value={1.2}>Fast</option>
            </Wheel>
          </label>
          {support.speak && <VoiceChoice {...{ settings, change }} fail={(error) => setStatus(error.message)} />}
          <label className="lensSwitch">Speak the translation when a verse is found
            <input type="checkbox" checked={automatic} onChange={(e) => change({ automatic: e.target.checked })} />
          </label>
          <label className="lensSwitch">Only when earbuds are connected
            <input type="checkbox" checked={settings.earbudsOnly} disabled={!automatic} onChange={(e) => change({ earbudsOnly: e.target.checked })} />
          </label>
          {support.speak && rows && (
            <button className="lensButton main" onClick={() => playNow(rows[1])}><Volume2 size={20} /> Play a test</button>
          )}
          <small>Keep the chosen microphone near the reciter. Your phone’s speech service may send that audio to its provider.</small>
          {!live && <p role="status">{status === "Ready" ? "" : status}</p>}
        </div>
      )}
      {tab === "glasses" && (
        <div className="lensSettings">
          <GlassesSettings {...{ settings, change, devices, openStore }} verse={rows?.find(({ surah, ayah }) => surah === 112 && ayah === 1)} canListen={support.listen} canSpeak={support.speak} openView={() => setView("glasses")} />
        </div>
      )}
      {tab === "find" && (
        <>
          {/* Apple does not let apps see through the cameras of Vision Pro. */}
          {headset() !== "vision" && <button className="lensCamera" disabled={!match || busy} onClick={openCamera}>
            <Camera size={34} strokeWidth={1.6} /><b>Point your camera</b>Hold it over a page of the Quran and read the translation
          </button>}
          <div className="finderActions">
            <label className="action" aria-disabled={!match || busy}>
              <ImageIcon size={18} aria-hidden="true" /> Choose a photo
              <input type="file" accept="image/*" disabled={!match || busy} onChange={scan} />
            </label>
            {support.listen && (
              <button className="action" disabled={!match} aria-pressed={listening} onClick={listening ? () => { stopListening(); quiet(); } : () => start(true)}>
                {listening ? <Square size={18} /> : <Mic size={18} />} {listening ? "Stop listening" : "Listen to recitation"}
              </button>
            )}
          </div>
      <form className="finderSearch" onSubmit={(e) => {
        e.preventDefault();
        accept(new FormData(e.currentTarget).get("arabic"));
      }}>
        <input name="arabic" dir="rtl" lang="ar" aria-label="Arabic verse" placeholder="اكتب جزءا من الآية" required />
        <button disabled={!match} aria-label="Find verse"><Search size={18} /></button>
      </form>
      <p role="status">{status}</p>
          {listening && silentNote}
          {languages}
      {verseCard}
      {pageList}
      {choices}
          <small>
            Check the verse against your mushaf. The camera and photos are read on this device and are not uploaded or kept.{" "}
            {support.listen
              ? "While you listen, your phone’s speech service may send audio to its provider."
              : "Listening works in the Android app on phones with speech recognition."}
          </small>
        </>
      )}
      {view === "camera" && (
        <LiveCamera status={status} close={() => { setView(null); setStatus(shown.current ? "Verse found" : "Ready"); quiet(); }} onText={seen}>
          <div className="cameraHead">
            <b ref={top}>{verse ? `${names[verse.surah - 1]} ${verse.surah}:${verse.ayah}` : "Translation"}</b>
            {languages}
          </div>
          {!verse && (candidates.length > 0 ? choices : <p>It shows here as soon as an ayah is found.</p>)}
          {verse && (
            <>
              <div className="cameraWords">{translation}</div>
              <p dir="rtl" lang="ar">{verse.arabic}</p>
              <div className="finderActions">
                {support.speak && <button onClick={() => playNow(verse)}><Volume2 size={20} /> Listen</button>}
                <button onClick={() => openVerse(verse.surah + ":" + verse.ayah)}>Open with tafsir</button>
              </div>
              {pageList}
            </>
          )}
        </LiveCamera>
      )}
      {view === "glasses" && (
        <GlassesView {...{ verse, settings, status, listening }} canListen={support.listen && Boolean(match)}
          toggleListening={listening ? () => { stopListening(); quiet(); } : () => start(true)}
          canSpeak={support.speak} toggleVoice={() => { if (settings.glassesVoice) quiet(); change({ glassesVoice: !settings.glassesVoice }); }}
          canRead={Boolean(match)} reading={reading} close={closeView}
          toggleCamera={() => { if (!reading) { stopListening(); forget(); setStatus("Point the phone at a page of the Quran."); } setReading(!reading); }}>
          {reading && <LiveCamera strip close={() => setReading(false)} onText={seen} />}
        </GlassesView>
      )}
    </main>
  );
}
