import { isExternalOnlyResearchSource } from "./research-sources";
import { studyCards } from "./quran-study.js";
import { chooseFeed, feed, anniversaries, verseCards } from "./feed.js";
import { duaCards, Invocations, Answer } from "./Learning";
import { unpack, quran } from "./library-data";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import { scene, deckScenes } from "./scenes.js";
import { scoped, profiles, active } from "./profiles.js";
import { readProfilePreference, readPrayers } from "./preferences.js";
import ProfileData from "./ProfileData.jsx";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Menu,
  Layers,
  Watch,
  CircleUserRound,
  Scale,
  Moon,
  HandHeart,
  Bookmark,
  CalendarDays,
  Shield,
  Share2,
  ArrowUpRight,
  ChevronRight,
  ChevronsUp,
  ArrowDown,
  BookOpen,
  BookMarked,
  LibraryBig,
  Compass,
  Lightbulb,
  Landmark,
  Quote,
  Brain,
  Check,
  X,
  ArrowLeft,
  Search,
} from "lucide-react";
import { Share } from "@capacitor/share";
import { Capacitor } from "@capacitor/core";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/amiri/arabic-400.css";
import {
  groups,
  types as baseTypes,
  labels as baseLabels,
  dayNumber,
  daily,
} from "./content.js";
import "./style.css";
import "./wide.css";
import "./today.css";
import {
  WatchPage,
  publishWidget,
  Calendar,
  Duas,
  hasWear,
  syncWatch,
} from "./Prayer.jsx";
import Research from "./Research.jsx";
import LibraryDownloads from "./LibraryDownloads.jsx";

import links from "./tafsir-links.json";
import surahNames from "./tools/surah-names.json";
const Prayer = React.lazy(() => import("./Prayer.jsx"));
const Books = React.lazy(() => import("./Books.jsx"));
const Hadith = React.lazy(() => import("./Hadith.jsx"));
const types = [...baseTypes, "Dua", "Fatwa"],
  labels = [...baseLabels, "Dua", "Fatwa"];
const icons = [BookOpen, Quote, Lightbulb, Landmark, Brain, HandHeart, Scale];
const all = groups.flat();
const fmt = (d, opts) => d.toLocaleDateString("en-GB", opts);
const short = (d) =>
  fmt(d, { day: "numeric", month: "short", year: "numeric" });
const eventDate = (c) =>
  c.day
    ? fmt(new Date(c.year, c.day.split("/")[0] - 1, c.day.split("/")[1]), {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : c.year + " CE";
const summary = (c) => (c.type === 3 ? eventDate(c) : c.title || c.source);
const iso = (d) => new Date(dayNumber(d) * 86400000).toISOString().slice(0, 10);
function useLocal(key, initial) {
  const [v, set] = useState(
    () => readProfilePreference(scoped, key, initial),
  );
  const initialValue = useRef(v);
  useEffect(() => {
    if (v === initialValue.current) return;
    try {
      localStorage.setItem(scoped(key), JSON.stringify(v));
      initialValue.current = v;
    } catch {
      window.dispatchEvent(new Event("ilmshelfStorageError"));
    }
  }, [key, v]);
  return [v, set];
}
import { hijriDate } from "./hijri.js";
function App() {
  const [wide, setWide] = useState(
    () => matchMedia("(min-width: 660px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(min-width: 660px)");
    const resize = () => setWide(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [mode, setMode] = useLocal("appearance", "System");
  const [awayFromTop, setAwayFromTop] = useState(false);
  const [limit, extend] = useState(10);
  const [studyPool, setStudyPool] = useState(null);
  const [verses, loadVerses] = useState([]);
  const sheet = useRef();
  const [storedTopics, choose] = useLocal("feedTopics", []);
  // Older profiles could include Fatwa, which now lives in its own section.
  const chosen = storedTopics.filter((t) => t >= 0 && t < 6);
  const readerName = profiles()[active];
  const [profilePage, profilesOpen] = useState(
    () => sessionStorage.getItem("toProfiles") === "1",
  );
  const [profileName, setProfileName] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const drawer = useRef();
  useEffect(() => sessionStorage.removeItem("toProfiles"), []);
  function useProfile(id, name) {
    try {
      if (name) localStorage.setItem("profiles", JSON.stringify({ ...profiles(), [id]: name }));
      localStorage.setItem("activeProfile", id);
      sessionStorage.setItem("toProfiles", "1");
      location.reload();
    } catch {
      toast("Could not switch profiles. Check device storage.");
    }
  }
  const [extras, extra] = useState([[], []]);
  const [translations, translate] = useState({});
  const [invocations, showInvocations] = useState(false);
  const [research, study] = useState(false);
  const logs = readPrayers(scoped).logs;
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.dataset.theme =
        mode === "System" ? (media.matches ? "Dark" : "Light") : mode;
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [mode]);
  useEffect(() => {
    quran()
      .then(async (rows) => {
        loadVerses(verseCards(rows));
        setStudyPool(studyCards(rows));
        const [ur, fatwas] = await unpack("/research/daily.bin");
        const map = {};
        for (const c of groups[0]) {
          const [a, b] = c.source.split(" · ")[1].split(":");
          map[c.id] = rows[a - 1][b - 1][2];
        }
        for (const c of groups[1])
          map[c.id] = c.source.includes("Muslim")
            ? "نرمی جس چیز میں ہوتی ہے اسے خوب صورت بنا دیتی ہے اور جس چیز سے نکال دی جائے اسے عیب دار بنا دیتی ہے۔"
            : ur[c.source.split(" ").at(-1)];
        translate(map);
        extra([
          duaCards(rows),
          fatwas
            .filter(
              ([, source, , url]) => !isExternalOnlyResearchSource(source, url),
            )
            .map(([id, source, title, url]) => ({
              id: "fatwa-source:" + url,
              record: id,
              source,
              title,
              url,
              text: "Read the original question and answer in context. For personal guidance, ask a qualified scholar.",
              type: 6,
            })),
        ]);
      })
      .catch(() =>
        toast("Extra verses unavailable. Showing saved library cards."),
      );
  }, []);

  const [shelfKey, resetShelf] = useState(0);
  const [verse, setVerse] = useState(null);
  const [readingPlace, setReadingPlace] = useState(null);
  const [lastReading, setLastReading] = useLocal("nur.reading", null);
  const [readingBookmarks, setReadingBookmarks] = useLocal("nur.pages", []);
  const [now, setNow] = useState(new Date()),
    [date, setDate] = useState(null),
    [page, setPage] = useState(0),
    [filter, setFilter] = useState(-1),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(null);
  const [saved, save] = useLocal("nur.saved", []),
    [answers, answer] = useLocal("nur.quiz", {});
  const [notice, setNotice] = useState(""),
    timer = useRef(),
    deck = useRef();
  useEffect(() => {
    const notify = () => toast("Could not save changes. Check device storage.");
    window.addEventListener("ilmshelfStorageError", notify);
    return () => window.removeEventListener("ilmshelfStorageError", notify);
  }, []);
  useEffect(() => {
    publishWidget(readPrayers(scoped));
    if (!hasWear) return;
    const send = () => {
      if (document.hidden) return;
      const today = new Date();
      const plan = Array.from({ length: 30 }, (_, i) => {
        const date = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() + i,
          12,
        );
        return {
          date: iso(date),
          cards: feed(date, 5, [], studyPool)
            .slice(0, 3)
            .map((card, type) => ({
              label: ["Ayah", "Hadith summary", "Fact"][type],
              source: card.source,
              arabic: card.ar,
              text: card.text,
              body: [card.title, card.ar, card.text, translations[card.id]]
                .filter(Boolean)
                .join("\n"),
            })),
        };
      });
      syncWatch("daily", plan).catch(() => {});
    };
    send();
    document.addEventListener("visibilitychange", send);
    return () => document.removeEventListener("visibilitychange", send);
  }, [now, translations, studyPool]);
  const selected = date || now,
    cards = open
      ? [open]
      : chosen.length
        ? chooseFeed(selected, limit, verses, extras, chosen, studyPool)
        : feed(selected, limit, verses, studyPool);
  const feedKey = iso(selected) + open?.id + chosen.join(",");
  useEffect(
    () => setAwayFromTop(false),
    [feedKey, page, profilePage, research, verse, readingPlace],
  );
  const illustrations = deckScenes(cards);
  const events = anniversaries(selected);
  const hijri = hijriDate(selected);
  const openDate = () => sheet.current.showModal();
  function changeDate(value) {
    if (!value) return;
    extend(10);
    setDate(new Date(value + "T12:00:00"));
  }
  function grow(e) {
    const el = e.currentTarget;
    setAwayFromTop(el.scrollTop > 100);
    if (!open && el.scrollHeight - el.scrollTop < el.clientHeight * 3)
      extend((n) => n + 10);
  }
  function toast(s) {
    setNotice(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 1900);
  }
  function go(i) {
    const scroller = deck.current;
    const start = scroller?.firstElementChild;
    const target =
      i === undefined ? start : scroller?.querySelectorAll(":scope > article")[i];
    if (!start || !target) return;
    scroller.scrollTo({
      top: target.offsetTop - start.offsetTop,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    const update = () =>
      setNow((t) => (dayNumber(t) === dayNumber(new Date()) ? t : new Date()));
    const interval = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (
        drawer.current?.open ||
        sheet.current?.open ||
        e.target.tagName === "INPUT"
      )
        return;
      if (e.key === "Escape") setOpen(null);
      if (
        !e.defaultPrevented &&
        !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        ["ArrowUp", "ArrowDown"].includes(e.key) &&
        deck.current &&
        (e.target === document.body || e.target === deck.current)
      ) {
        e.preventDefault();
        const scroller = deck.current;
        const inset = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0;
        const top = scroller.getBoundingClientRect().top + inset;
        const cards = Array.from(scroller.querySelectorAll(":scope > article"));
        const index = cards.findIndex(
          (card) => card.getBoundingClientRect().bottom > top + 1,
        );
        if (index < 0) return;
        if (e.key === "ArrowUp") go(index === 0 ? undefined : index - 1);
        else go(cards[index].getBoundingClientRect().top > top + 1 ? index : index + 1);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const list = (
    page === 2
      ? saved
          .map(
            (id) =>
              [...all, ...extras.flat()].find((c) => c.id === id) ||
              verses.find((c) => c.id === id) ||
              studyPool?.quizzes.find((c) => c.id === id) ||
              studyPool?.facts.find((c) => c.id === id),
          )
          .filter(Boolean)
      : [...all, ...extras.flat()]
  ).filter(
    (c) =>
      (filter === -1 || filter === c.type) &&
      [summary(c), c.text, c.source, c.ar]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function navigate(i) {
    study(i === 7 ? "fatwas" : false);
    setSubmittedSearch("");
    setBookQuery("");
    profilesOpen(false);
    if (i === 4 || i === 8) resetShelf((x) => x + 1);
    setVerse(null);
    setReadingPlace(null);
    setOpen(null);
    setPage(i === 7 ? 0 : i);
    setQuery("");
    setFilter(-1);
    if (!i) setDate(null);
    if (!page && !i) go();
  }
  useEffect(() => {
    function back(event) {
      const dialog = document.querySelector("dialog[open]");
      if (dialog) dialog.close();
      else if (
        !window.dispatchEvent(
          new Event("nibrasReaderBack", { cancelable: true }),
        )
      ) {
        event.preventDefault();
        return;
      } else if (verse || readingPlace) {
        setVerse(null);
        setReadingPlace(null);
      } else if (open) setOpen(null);
      else if (research) study(false);
      else if (page || profilePage) navigate(0);
      else if (deck.current?.scrollTop > 0) go();
      else return;
      event.preventDefault();
    }
    window.addEventListener("nibrasBack", back);
    return () => window.removeEventListener("nibrasBack", back);
  }, [page, profilePage, research, verse, readingPlace, open]);
  function openDrawerPage(destination) {
    drawer.current.close();
    navigate(destination === "profiles" ? 0 : destination);
    if (destination === "profiles") profilesOpen(true);
  }
  const onHome = !page && !open && !verse && !readingPlace && !research && !profilePage;
  const readingLabel = (place) => place.id === "quran"
    ? surahNames[place.at - 1] + " · Ayah " + place.ayah
    : place.title || "Last opened page";
  const savedAyahs = readingBookmarks.filter((place) => place.id === "quran");
  const shownAyahs = (filter === -1 || filter === 0) && page === 2
    ? savedAyahs.filter((place) =>
        (readingLabel(place) + " " + place.at + ":" + place.ayah)
          .toLowerCase().includes(query.trim().toLowerCase()),
      )
    : [];
  const currentTab = profilePage
    ? null
    : research
      ? research === "fatwas"
        ? 7
        : null
      : verse
        ? verse.startsWith("quran/")
          ? 8
          : 4
        : readingPlace
          ? readingPlace.id === "quran" ? 8 : 4
          : page;
  async function sendReading(c) {
    try {
      await syncWatch("reading", {
        source: c.source,
        body: [
          c.type === 1 ? "Hadith summary" : "",
          c.ar,
          c.text,
          c.ur || translations[c.id],
        ]
          .filter(Boolean)
          .join("\n\n"),
      });
      toast("Queued for Wear OS · Open Ayah & Hadith");
    } catch {
      toast("Watch sync unavailable");
    }
  }
  async function shareText(text) {
    try {
      if ((await Share.canShare()).value) await Share.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast("Copied to clipboard");
      }
    } catch (error) {
      if (!/cancel|abort/i.test(error.message)) toast("Sharing unavailable");
    }
  }
  function share(c) {
    const text = [
      c.type === 4 ? c.title : c.ar || summary(c),
      c.excerpt ? "Verse excerpt" : "",
      c.type === 4 ? c.choices.join(" / ") : c.text,
      c.type === 1 ? "Hadith summary" : "",
      c.source,
      c.url,
      c.credit
        ? "Wikipedia contributors · CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/"
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    return shareText(text);
  }
  const homeIntro = (
    <div className="todayIntro">
      <div className="todayWelcome">
        <div className="welcomeArch" aria-hidden="true" />
        <div className="todayGreeting">
          <h1>
            Assalamu alaikum
            {readerName && readerName !== "Me" && (
              <>, <bdi>{readerName}</bdi></>
            )}
          </h1>
          <p>A quiet moment to read and reflect.</p>
        </div>
        <form
          className="homeSearch"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmittedSearch(
              String(new FormData(e.currentTarget).get("question")).trim(),
            );
            study("all");
          }}
        >
          <Search size={17} />
          <input
            type="search"
            dir="auto"
            aria-label="Smart search query"
            placeholder="Search the library"
            name="question"
          />
          <button type="submit" aria-label="Smart search">
            <ArrowUpRight size={18} />
          </button>
        </form>
      </div>
      {lastReading && (
        <button
          className="continueReading"
          onClick={() => setReadingPlace(lastReading)}
        >
          <BookMarked size={18} />
          <span>
            <strong>Continue reading</strong>
            <small>{readingLabel(lastReading)}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      <div className="coverLinks" role="group" aria-label="Library shortcuts">
        <button onClick={() => navigate(4)}>
          Books <BookOpen size={31} aria-hidden="true" />
        </button>
        <button onClick={() => navigate(2)}>
          Saved <Bookmark size={31} aria-hidden="true" />
        </button>
        <button onClick={() => navigate(1)}>
          Explore <Compass size={33} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
  return (
    <>
      {onHome && (
        <div className="feedBar">
          <header>
            <div className="brand">
              <button
                aria-label="Open menu"
                aria-haspopup="dialog"
                onClick={() => drawer.current.showModal()}
              >
                <Menu size={20} />
              </button>
              <button
                className="homeReturn"
                aria-label="Back to first card"
                onClick={() => go()}
              >
                {awayFromTop ? (
                  <ChevronsUp size={22} />
                ) : (
                  <img src="/lantern.png" alt="" />
                )}
                IlmShelf
              </button>
            </div>
            <button
              className="date"
              aria-haspopup="dialog"
              aria-label={
                "Hijri calendar and history · " +
                short(selected) +
                " · " +
                hijri
              }
              onClick={openDate}
            >
              <CalendarDays size={17} />
              <span>
                {short(selected)}
                <small>{hijri}</small>
              </span>
              {events.length > 0 && (
                <b aria-label={events.length + " historical events"}>
                  {events.length}
                </b>
              )}
            </button>
          </header>
          <div className="feedTopics" role="group" aria-label="Feed topics">
            <button
              aria-pressed={!chosen.length}
              onClick={() => {
                extend(10);
                choose([]);
                go();
              }}
            >
              <Layers size={17} /> Mix
            </button>
            {types.slice(0, 6).map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={i}
                  aria-pressed={chosen.includes(i)}
                  onClick={() => {
                    extend(10);
                    choose(
                      chosen.includes(i)
                        ? chosen.filter((x) => x !== i)
                        : [...chosen, i],
                    );
                  }}
                >
                  <Icon size={17} />
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {!onHome && (
        <div className="sectionBar">
          <button
            aria-label="Open menu"
            aria-haspopup="dialog"
            onClick={() => drawer.current.showModal()}
          >
            <Menu size={22} />
          </button>
          <button onClick={() => navigate(0)}>
            <img src="/lantern.png" alt="" />
            Today
          </button>
        </div>
      )}
      {page !== 10 && <LibraryDownloads />}
      {profilePage ? (
        <main className="library profilesPage">
          <h1>Profiles</h1>
          <section>
            <h2>Who’s reading?</h2>
            <div className="people">
              {Object.entries(profiles()).map(([id, name]) => (
                <button
                  key={id}
                  disabled={id === active}
                  onClick={() => useProfile(id)}
                >
                  <span className="initial">{Array.from(name)[0]}</span>
                  <span dir="auto">{name}</span>
                  {id === active && (
                    <small>
                      <Check size={15} /> Current
                    </small>
                  )}
                </button>
              ))}
            </div>
            <h2>Manage profiles</h2>
            <label className="search">
              <CircleUserRound size={20} />
              <input
                aria-label="Profile name"
                placeholder="Enter a name"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                maxLength={20}
              />
            </label>
            <div className="profileActions">
              {["Add profile", "Rename profile"].map((label, i) => (
                <button
                  key={label}
                  disabled={
                    !profileName.trim() ||
                    Object.values(profiles()).includes(profileName.trim())
                  }
                  onClick={() =>
                    useProfile(
                      i ? active : crypto.randomUUID(),
                      profileName.trim(),
                    )
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
          <ProfileData onRestore={() => useProfile(active)} />
          <section>
            <h2>Theme</h2>
            <div className="themes">
              {["System", "Light", "Dark"].map((m) => (
                <button
                  key={m}
                  aria-pressed={m === mode}
                  onClick={() => setMode(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </section>
        </main>
      ) : research ? (
        <Research
          key={String(research)}
          initial={research === "fatwas" ? "Fatwa" : "All"}
          focusHeading={research === "all"}
          query={submittedSearch}
          back={page === 1 ? "Explore" : null}
          exit={() => study(false)}
          openBooks={(question) => {
            navigate(4);
            setBookQuery(question);
          }}
        />
      ) : page === 10 ? (
        <LibraryDownloads manage />
      ) : page === 9 ? (
        <WatchPage send={sendReading} />
      ) : page === 6 ? (
        <main className="prayers duasPage">
          <h1>Duas</h1>
          <div className="filters">
            {["Quran · 71", "Bukhari · 105"].map((t, i) => (
              <button
                key={t}
                aria-pressed={invocations === !!i}
                className={invocations === !!i ? "active" : ""}
                onClick={() => showInvocations(!!i)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="duaGrid">
            {invocations ? <Invocations /> : <Duas />}
          </div>
        </main>
      ) : page === 5 && !verse ? (
        <React.Suspense
          fallback={
            <main className="library placeholder">Opening prayer…</main>
          }
        >
          <Prayer />
        </React.Suspense>
      ) : page === 4 || page === 8 || verse || readingPlace ? (
        <React.Suspense
          fallback={
            <main className="library placeholder">Opening tafsir…</main>
          }
        >
          <Books
            reference={verse}
            initialPlace={readingPlace}
            initialQuery={bookQuery}
            quranIndex={page === 8}
            key={verse || (readingPlace ? "resumedReading" : "shelf" + shelfKey)}
            last={lastReading}
            save={setLastReading}
            pins={readingBookmarks}
            pin={setReadingBookmarks}
            shareText={shareText}
            back={() => {
              if (readingPlace) setReadingPlace(null);
              else if (page === 8) navigate(4);
              else setVerse(null);
            }}
          />
        </React.Suspense>
      ) : page === 3 ? (
        <React.Suspense
          fallback={
            <main className="library placeholder">Opening library…</main>
          }
        >
          <Hadith />
        </React.Suspense>
      ) : page && !open ? (
        <main className="library">
          <h1>{page === 1 ? "Explore" : "Saved"}</h1>
          {page === 1 && (
            <button className="studyEntry" onClick={() => study(true)}>
              <Search />
              <span>
                Search the library
                <small>Quran, Hadith, Tafsir and fatwas</small>
              </span>
              <ChevronRight />
            </button>
          )}
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search cards"
              placeholder="Search cards"
            />
          </label>
          <div className="filters">
            {["All", ...types].map((t, i) => (
              <button
                key={t}
                aria-pressed={filter === i - 1}
                className={filter === i - 1 ? "active" : ""}
                onClick={() => setFilter(i - 1)}
              >
                {t}
              </button>
            ))}
          </div>
          {shownAyahs.length > 0 && (
            <div className="savedAyahs">
              <h2>Bookmarked ayahs</h2>
              {shownAyahs.map((place) => (
                <button
                  key={place.at + ":" + place.ayah}
                  className="item"
                  onClick={() => setReadingPlace(place)}
                >
                  <Bookmark size={19} />
                  <span>{readingLabel(place)}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
          {list.map((c) => {
            return (
              <button key={c.id} className="item" onClick={() => setOpen(c)}>
                <img
                  alt=""
                  className="thumb"
                  width="60"
                  height="70"
                  loading="lazy"
                  src={"/scenes/" + scene(c) + ".webp"}
                />
                <span>
                  <small>{types[c.type]}</small>
                  {summary(c)}
                  <em>{c.text}</em>
                </span>
                <ChevronRight />
              </button>
            );
          })}
          {!list.length && !shownAyahs.length && (
            <div className="empty">
              <Bookmark />
              <h2>
                {page === 2 && !saved.length && !savedAyahs.length
                  ? "Save a card for later"
                  : "No matching cards"}
              </h2>
              {page === 2 && !saved.length && !savedAyahs.length
                ? "Bookmark a card or an ayah to keep it here."
                : "Try another search or category."}
            </div>
          )}
        </main>
      ) : (
        <div className={onHome ? "todayLayout" : "singleReading"}>
          {onHome && wide && <aside className="todayCover">{homeIntro}</aside>}
          <main
            className="deck"
            aria-label={onHome ? "Today’s readings" : undefined}
            tabIndex={onHome ? 0 : undefined}
            onScroll={grow}
            ref={deck}
            key={feedKey}
          >
            {onHome && !wide && homeIntro}
            {cards.map((c, i) => {
              let Icon = icons[c.type],
                kept = saved.includes(c.id),
                answerKey = c.id + "-" + iso(selected),
                picked = answers[answerKey],
                quiz = c.type === 4;
              const verseSource = c.type === 0 && (
                <button
                  className="source"
                  onClick={() => setVerse("quran/" + c.source.split(" · ")[1])}
                >
                  {c.source} <ChevronRight size={15} />
                </button>
              );
              return (
                <article
                  key={c.id + "-" + i}
                  className={"t" + c.type}
                  aria-label={types[c.type]}
                >
                  {!onHome && (
                    <div
                      className="hero"
                      style={{
                        "--scene": "url(/scenes/" + illustrations[i] + ".webp)",
                      }}
                    >
                      {open && (
                        <header>
                          <button onClick={() => setOpen(null)}>
                            <ArrowLeft />
                            Back
                          </button>
                        </header>
                      )}
                    </div>
                  )}
                  <section>
                    <div className="reading">
                      <div className="readingLabel">
                        <div className="category">
                          <Icon size={17} />
                          {c.review
                            ? "Review · " + types[c.type]
                            : open || (i >= 5 && c.type !== 3)
                              ? types[c.type]
                              : c.fallback
                                ? "From Islamic history"
                                : labels[c.type]}
                        </div>
                        {onHome && !c.ref && verseSource}
                      </div>
                      {c.type === 0 ? (
                        <>
                          <div
                            className={
                              "arabic " + (c.ar.length > 55 ? "long" : "")
                            }
                            lang="ar"
                            dir="rtl"
                          >
                            {c.ar}
                          </div>
                          {onHome ? (
                            <span className="verseDivider" aria-hidden="true" />
                          ) : (
                            <div className="ornament" aria-hidden="true">✧</div>
                          )}
                          <h2 className="meaning">{c.text}</h2>
                          {c.excerpt && <small>Verse excerpt</small>}
                        </>
                      ) : (
                        <>
                          {c.type === 5 && (
                            <p className="arabic" dir="rtl" lang="ar">
                              {c.ar}
                            </p>
                          )}

                          {c.year && <div className="year">{eventDate(c)}</div>}
                          {c.title && <h2>{c.title}</h2>}
                          {c.type === 6 && <Answer id={c.record} />}
                          {quiz ? (
                            <div className="choices">
                              {c.choices.map((x, j) => (
                                <button
                                  key={x}
                                  disabled={!!picked}
                                  className={
                                    picked
                                      ? x === c.answer
                                        ? "correct"
                                        : x === picked
                                          ? "wrong"
                                          : ""
                                      : ""
                                  }
                                  onClick={() =>
                                    answer({ ...answers, [answerKey]: x })
                                  }
                                >
                                  {String.fromCharCode(j + 65)}
                                  <span>{x}</span>
                                  {picked &&
                                    (x === c.answer ? (
                                      <Check />
                                    ) : picked === x ? (
                                      <X />
                                    ) : null)}
                                </button>
                              ))}
                              {picked && (
                                <p>
                                  <b>
                                    {picked === c.answer
                                      ? "Correct!"
                                      : "Answer — " + c.answer + "."}
                                  </b>{" "}
                                  {c.text}
                                </p>
                              )}
                            </div>
                          ) : (
                            <p>{c.text}</p>
                          )}
                          {c.type === 1 && <small>Hadith summary</small>}
                        </>
                      )}
                      {(c.ur || translations[c.id]) && (
                        <details className="parallel" open={wide}>
                          <summary>
                            {c.type === 0 ? "Urdu · Full ayah" : "Urdu · اردو"}
                          </summary>
                          <p lang="ur" dir="rtl">
                            {c.ur || translations[c.id]}
                          </p>
                        </details>
                      )}
                      {c.ref && (!quiz || picked) ? (
                        <button
                          className="source"
                          onClick={() => setVerse("quran/" + c.ref)}
                        >
                          {c.source} <ChevronRight size={15} />
                        </button>
                      ) : c.type === 0 ? (
                        !onHome && verseSource
                      ) : (
                        (!quiz || picked) && (
                          <a
                            className="source"
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {c.source}
                            <ArrowUpRight size={15} />
                          </a>
                        )
                      )}
                      {c.type === 0 && links[c.source.split(" · ")[1]] && (
                        <button
                          className="read-tafsir"
                          onClick={() => setVerse(c.source.split(" · ")[1])}
                        >
                          <LibraryBig size={17} />
                          Read tafsir
                          <ChevronRight size={16} />
                        </button>
                      )}
                      {c.ref && (!quiz || picked) && (
                        <button
                          className="read-tafsir"
                          onClick={() => setVerse(c.ref)}
                        >
                          Read tafsir and context <ChevronRight size={16} />
                        </button>
                      )}
                      {c.credit && (
                        <small>
                          Wikipedia contributors ·{" "}
                          <a
                            href="https://creativecommons.org/licenses/by-sa/4.0/"
                            target="_blank"
                            rel="noreferrer"
                          >
                            CC BY-SA 4.0
                          </a>
                        </small>
                      )}
                    </div>
                    <footer>
                      {hasWear && [0, 1, 5].includes(c.type) && (
                        <button
                          aria-label="Send to watch"
                          onClick={() => sendReading(c)}
                        >
                          <Watch />
                        </button>
                      )}
                      <button aria-label="Share card" onClick={() => share(c)}>
                        <Share2 />
                      </button>
                      {!open && (
                        <button className="next" onClick={() => go(i + 1)}>
                          <ArrowDown size={18} />
                          Next{" "}
                          {types[cards[i + 1]?.type]?.toLowerCase() || "card"}
                        </button>
                      )}
                      <button
                        aria-label={kept ? "Remove bookmark" : "Save card"}
                        aria-pressed={kept}
                        onClick={() => {
                          save(
                            kept
                              ? saved.filter((id) => id !== c.id)
                              : [c.id, ...saved],
                          );
                          toast(kept ? "Removed from saved" : "Card saved");
                        }}
                      >
                        <Bookmark fill={kept ? "currentColor" : "none"} />
                      </button>
                    </footer>
                  </section>
                </article>
              );
            })}
          </main>
        </div>
      )}
      <dialog
        ref={drawer}
        className="homeDrawer"
        aria-label="IlmShelf menu"
        onClick={(e) => {
          if (
            e.target === drawer.current &&
            e.clientX >= drawer.current.getBoundingClientRect().right
          )
            drawer.current.close();
        }}
      >
        <div className="drawerHead">
          <img src="/lantern.png" alt="" />
          IlmShelf
          <button
            aria-label="Close menu"
            onClick={() => drawer.current.close()}
          >
            <X size={20} />
          </button>
        </div>
        <button
          aria-label="Profiles"
          className="drawerProfile"
          onClick={() => openDrawerPage("profiles")}
        >
          <CircleUserRound />
          <span>
            Profiles<small>{profiles()[active]}</small>
          </span>
          <ChevronRight size={17} />
        </button>
        <button onClick={() => openDrawerPage(1)}>
          <Compass /> Explore
        </button>
        {hasWear && (
          <button onClick={() => openDrawerPage(9)}>
            <Watch size={19} /> Watch
          </button>
        )}
        <button onClick={() => openDrawerPage(4)}>
          <LibraryBig /> Books
        </button>
        <button onClick={() => openDrawerPage(2)}>
          <Bookmark /> Saved
        </button>
        {Capacitor.isPluginAvailable("LibraryPacks") && (
          <button onClick={() => openDrawerPage(10)}>
            <LibraryBig /> Library downloads
          </button>
        )}
        <button onClick={() => window.location.assign("./privacy.html")}>
          <Shield /> Privacy policy
        </button>
      </dialog>
      <dialog
        ref={sheet}
        className="daySheet"
        aria-labelledby="dayTitle"
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current.close();
        }}
      >
        <div>
          <div className="sheetHead">
            <h2 id="dayTitle">Hijri calendar</h2>
            <button aria-label="Close" onClick={() => sheet.current.close()}>
              <X />
            </button>
          </div>
          <div className="chooseDate">
            <input
              aria-label="Choose deck date"
              type="date"
              value={iso(selected)}
              onChange={(e) => changeDate(e.target.value)}
            />
            <button
              onClick={() => {
                setDate(null);
                extend(10);
              }}
            >
              Today
            </button>
          </div>
          <div className="prayers hijriPanel">
            <Calendar
              date={selected}
              change={(d) => {
                setDate(d);
                extend(10);
              }}
              logs={logs}
            />
          </div>{" "}
          <h3>
            On this day · {fmt(selected, { day: "numeric", month: "long" })}
          </h3>
          {events.length ? (
            events.map((c) => (
              <div key={c.id} className="event">
                <b>
                  {c.year} {c.title}
                </b>
                <p>{c.text}</p>
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.source} ↗
                </a>
                {c.credit && (
                  <small>
                    Wikipedia contributors ·{" "}
                    <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                      CC BY-SA 4.0
                    </a>
                  </small>
                )}
              </div>
            ))
          ) : (
            <p>No recorded events for this date in the library.</p>
          )}
        </div>
      </dialog>
      <nav aria-label="Main sections">
        {[
          [8, "Quran", BookOpen],
          [3, "Hadith", BookMarked],
          [6, "Duas", HandHeart],
          [7, "Fatwas", Scale],
          [5, "Prayers", Moon],
        ].map(([destination, label, Icon]) => (
          <button
            key={label}
            aria-current={currentTab === destination ? "page" : undefined}
            onClick={() => navigate(destination)}
          >
            <Icon size={22} />
            {label}
          </button>
        ))}
      </nav>
      <div className="appToast" role="status">{notice}</div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
