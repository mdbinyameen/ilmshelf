import Unreviewed from "./Unreviewed.jsx";
import excludedEditions from "./excluded-editions.json";
import AppMenu, { pages as menuPages } from "./AppMenu.jsx";
import { useSpreadWidth } from "./page-turn.js";
import CalendarSheet from "./CalendarSheet.jsx";
import ReportReading from "./ReportReading.jsx";
import { Sky } from "./TodayIntro.jsx";
import { refreshPrayerReminders, supportsPrayerReminders } from "./prayer-reminders.js";
import { studyCards } from "./quran-study.js";
import { feed, anniversaries, verseCards, todayMix, fullAyah } from "./feed.js";
import { Heart, Moods, Pause } from "./Heart.jsx";
import { endless, moodFeed, factCards, hadithCards, storyCards } from "./endless-feed.js";
import { duaCards, HadithDuas, loadDuas, Answer } from "./Learning";
import { keepAutoBackup, watchAutoBackup } from "./auto-backup.js";
import { watchOpenRequests } from "./open-request.js";
import { paintSystemBars } from "./system-bars.js";
import { duaBooks, duaFeed } from "./duas.js";
import { unpack, quran } from "./library-data";
import { Meaning, readTranslations, SecondMeaning, Translated, useTranslationsKey } from "./QuranTranslation.jsx";
import { credit, mainTranslation, secondTranslation } from "./translations.js";
import { openSelected, selectedCards } from "./selected-hadith.js";
import "@fontsource/noto-nastaliq-urdu/arabic-400.css";
import { scene, deckScenes } from "./scenes.js";
import { scoped, profiles, active, initializeActiveProfile } from "./profiles.js";
import { readProfilePreference, readPrayers } from "./preferences.js";
import Profiles from "./Profiles.jsx";
import { Urdu, wordsToShare } from "./Urdu.jsx";
import AppRecovery, { Recovery } from "./AppRecovery.jsx";
import { CrashNotice } from "./ProblemReport.jsx";
import { UsageNotice } from "./UsageChoice.jsx";
import { countTab, finishSetup, keepUsageChoice } from "./usage.js";
import { watchProblems } from "./problem-log.js";
import { feel, watchTouch } from "./haptics.js";
import { DamagedStorage, initializeStorage, isNewInstall, profileRecords, resetDamagedStorage, setStorage, writeStorage } from "./app-storage.js";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { checkCorrections } from "./corrections.js";
import {
  Menu,
  House,
  CircleUserRound,
  Watch,
  Moon,
  HandHeart,
  Bookmark,
  CalendarDays,
  Share2,
  ChevronRight,
  ChevronsUp,
  BookOpen,
  BookMarked,
  LibraryBig,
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
import "@fontsource-variable/figtree";
import "@fontsource-variable/literata";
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
import "./home.css";
import "./glass.css";
import "./xr.css";
import Prayer, {
  WatchPage,
  openStore,
  publishWidget,
  Duas,
  supportsWatch,
  syncWatch,
} from "./Prayer.jsx";
import Research from "./Research.jsx";
import LibraryDownloads from "./LibraryDownloads.jsx";
import QuranLearning from "./QuranLearning.jsx";
import Stories, { startStories } from "./Stories.jsx";
import GlassBar from "./GlassBar.jsx";
import "./learn.css";

const Welcome = React.lazy(() => import("./Welcome.jsx"));
const QuranFinder = React.lazy(() => import("./features/quran-ai/Panel.jsx"));
import { headset, initializeXR } from "./xr.js";
import Tasbeeh from "./Tasbeeh.jsx";
import "./headset.css";

import surahNames from "./tools/surah-names.json";
const Books = React.lazy(() => import("./Books.jsx"));
const Hadith = React.lazy(() => import("./Hadith.jsx"));
const types = [...baseTypes, "Dua"],
  labels = [...baseLabels, "Dua"];
const icons = [BookOpen, Quote, Lightbulb, Landmark, Brain, HandHeart];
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
      setStorage(scoped(key), JSON.stringify(v)).catch(() => {
        if (initialValue.current === v) initialValue.current = undefined;
      });
      initialValue.current = v;
    } catch {
      window.dispatchEvent(new Event("ilmshelfStorageError"));
    }
  }, [key, v]);
  return [v, set];
}
import { hijriDate } from "./hijri.js";
const duaSources = [["quran", "Quran"], ["", "All hadith"], ...Object.entries(duaBooks).map(([book, [name]]) => [book, name])];
const tabs = [
  [8, "Quran", BookOpen],
  [3, "Hadith", BookMarked],
  [6, "Duas", HandHeart],
  [5, "Prayers", Moon],
];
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
  // Unfolded, every section fits in a rail on the left. Glasses keep their own bar.
  const rail = useSpreadWidth() && document.documentElement.dataset.xr !== "true";
  const sections = !rail ? tabs : [
    [0, "Today", House], ...tabs,
    ...menuPages(supportsWatch && !headset(), headset()).map(([name, destination, Icon, short]) => [destination, short, Icon, name]),
    ["profiles", "Profiles", CircleUserRound],
  ];
  const [mode, setMode] = useLocal("appearance", "System");
  const [savedGlass, setGlass] = useLocal("nur.glass", "Frosted");
  const glass = savedGlass === "Clear" ? "Clear" : "Frosted";
  useEffect(() => { document.documentElement.dataset.glass = glass; }, [glass]);
  const [welcome, setWelcome] = useState(isNewInstall);
  const [awayFromTop, setAwayFromTop] = useState(false);
  const feedPlace = useRef(null);
  const [limit, extend] = useState(10);
  const [studyPool, setStudyPool] = useState(null);
  const [verses, loadVerses] = useState([]);
  const [hadith, loadHadith] = useState([]);
  const [ownHadith, loadOwnHadith] = useState([]);
  const [hadithDuas, loadHadithDuas] = useState([]);
  const sheet = useRef();
  const [quranRows, setQuranRows] = useState(null);
  const translationsKey = useTranslationsKey(), ownTranslation = !translationsKey.startsWith("english_rwwad/");
  const [sharingImage, setSharingImage] = useState(false);
  const [storedTopics, choose] = useLocal("feedTopics", []);
  const [mood, setMood] = useState(null);
  const [read, setRead] = useState({ cards: [] }); // cards up to the one on screen when the topics changed
  const chosen = mood ? [] : storedTopics.filter((t) => t >= 0 && t < 6);
  const readerName = profiles()[active];
  const [profilePage, profilesOpen] = useState(
    () => {
      try { return sessionStorage.getItem("toProfiles") === "1"; } catch { return false; }
    },
  );
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const [hadithPlace, setHadithPlace] = useState();
  const drawer = useRef();
  useEffect(() => {
    try { sessionStorage.removeItem("toProfiles"); } catch {}
  }, []);
  function returnToProfiles() {
    try { sessionStorage.setItem("toProfiles", "1"); } catch {}
    location.reload();
  }
  async function switchProfile(id, name) {
    try {
      const changes = { activeProfile: id };
      if (name) changes.profiles = JSON.stringify({ ...profiles(), [id]: name });
      await writeStorage(changes);
      returnToProfiles();
    } catch {
      toast("Could not switch profiles. Check device storage.");
    }
  }
  /** Removes the current profile and opens the first one. The first profile always stays. */
  async function deleteProfile() {
    const id = active, { [id]: name, ...others } = profiles();
    if (id === "default" || !window.confirm(`Delete “${name}”? Its PDFs, bookmarks, reading position, prayer history, learning progress and settings will be erased from this device. This cannot be undone.`)) return;
    try {
      await keepAutoBackup();
      await (await import("./my-pdfs.js")).removeAllPdfs();
      const erased = Object.fromEntries(profileRecords(id).map((key) => [key, null]));
      await writeStorage({ ...erased, profiles: JSON.stringify(others), activeProfile: "default" });
      returnToProfiles();
    } catch {
      toast("Could not delete the profile. Check device storage.");
    }
  }
  const [extras, extra] = useState([[], []]);
  const [translations, translate] = useState({});
  // "quran", "" for every hadith collection, or one collection.
  const [duaSource, showDuas] = useState("quran");
  const [research, study] = useState(false);
  useEffect(() => {
    if (!supportsPrayerReminders) return;
    function refresh() {
      if (document.visibilityState !== "visible") return;
      refreshPrayerReminders(() => readPrayers(scoped)).catch(() => {
        toast("Could not refresh phone prayer reminders.");
      });
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  useEffect(watchAutoBackup, []);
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
    let current = true;
    setQuranRows(null); // the old words must not stand under the new translation's name
    quran()
      .then(async (rows) => {
        if (!current) return;
        setQuranRows(rows);
        loadVerses(verseCards(rows));
        setStudyPool(studyCards(rows));
        const [ur] = await unpack("/research/daily.bin");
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
        extra([duaCards(rows), []]);
        loadHadith(hadithCards(await unpack("/research/eng-bukhari.bin")));
        // Sahih al-Bukhari is in English here. Other languages have the selected hadith.
        const { lang } = mainTranslation();
        loadOwnHadith(lang === "en" && !saved.some((id) => id.startsWith("selected-")) ? [] : selectedCards(await openSelected(lang)));
        loadHadithDuas(duaFeed(await loadDuas(Object.keys(duaBooks))));
      })
      .catch(() =>
        toast("Extra verses unavailable. Showing saved library cards."),
      );
    return () => { current = false; };
  }, [translationsKey]);

  const [shelfKey, resetShelf] = useState(0);
  const [verse, setVerse] = useState(null);
  const [learning, setLearning] = useState("course");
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
    if (!supportsWatch || headset()) return;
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
  const feedHadith = mainTranslation().lang !== "en" && ownHadith.length ? ownHadith : hadith;
  const selected = date || now,
    readCards = read.date === iso(selected) ? read.cards : [],
    moodCards = mood ? moodFeed(mood, { verses, hadith, duas: extras[0], hadithDuas }) : [],
    cards = open
      ? [open]
      : mood
      ? [...moodCards, ...endless(selected, Math.max(0, limit - moodCards.length), { verses, hadith: feedHadith, study: studyPool, duas: extras[0], hadithDuas })]
      : [...readCards, ...[
          ...todayMix(feed(selected, 5, verses, studyPool), selected, extras[0])
            .filter((card) => !chosen.length || chosen.includes(card.type)),
          ...endless(selected, limit, { verses, hadith: feedHadith, study: studyPool, duas: extras[0], hadithDuas }, chosen),
        ].filter((card, i, all) => i < 5 || !all.slice(0, 5).some(({ id }) => id === card.id))
          .filter((card) => card.review || !readCards.some(({ id }) => id === card.id))];
  const feedKey = iso(selected) + open?.id + mood;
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
    // Back at the top, the feed starts with the chosen topics.
    if (onHome && el.scrollTop <= 0 && read.cards.length) setRead({ cards: [] });
    if (onHome) feedPlace.current = { key: feedKey, top: el.scrollTop };
    if (!open && el.scrollHeight - el.scrollTop < el.clientHeight * 4)
      extend((n) => n + 10);
  }
  function toast(s) {
    setNotice(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 1900);
  }
  function go(i, instant) {
    const scroller = deck.current;
    const start = scroller?.firstElementChild;
    const target =
      i === undefined ? start : scroller?.querySelectorAll(":scope > article")[i];
    if (!start || !target) return;
    scroller.scrollTo({
      top: i === undefined ? 0 : target.offsetTop - (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0),
      behavior: instant || matchMedia("(prefers-reduced-motion: reduce)").matches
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
  const list = saved
    .map(
      (id) =>
        [...all, ...extras.flat()].find((c) => c.id === id) ||
        verses.find((c) => c.id === id) ||
        studyPool?.quizzes.find((c) => c.id === id) ||
        studyPool?.facts.find((c) => c.id === id) ||
        [...hadith, ...ownHadith, ...hadithDuas, ...factCards, ...storyCards].find((c) => c.id === id),
    )
    .filter(Boolean)
    .filter(
    (c) =>
      (filter === -1 || filter === c.type) &&
      [summary(c), c.text, c.source, c.ar]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const [stories, storyView] = useState("prophets");
  const [storiesFrom, setStoriesFrom] = useState(0);
  const [learnFrom, setLearnFrom] = useState(0);
  function navigate(i) {
    feedPlace.current = null;
    study(false);
    setSubmittedSearch("");
    setBookQuery("");
    setHadithPlace();
    profilesOpen(false);
    if (i === 4 || i === 8) resetShelf((x) => x + 1);
    setVerse(null);
    setReadingPlace(null);
    setOpen(null);
    setPage(i === 7 ? 0 : i);
    setLearning("course");
    setQuery("");
    setFilter(-1);
    if (!i) setDate(null);
    if (!page && !i) go();
  }
  const openHadith = (place) => { navigate(3); setHadithPlace(place); };
  useEffect(() => {
    function back(event) {
      const dialog = document.querySelector("dialog[open]");
      if (dialog) { if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close(); }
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
      else if (page || profilePage) navigate(page === 13 ? storiesFrom : 0);
      else if (deck.current?.scrollTop > 0) go();
      else return;
      event.preventDefault();
    }
    window.addEventListener("nibrasBack", back);
    return () => window.removeEventListener("nibrasBack", back);
  }, [page, profilePage, research, verse, readingPlace, open, storiesFrom]);
  function openDrawerPage(destination) {
    drawer.current.close();
    if (destination === 13) { storyView("names"); setStoriesFrom(0); }
    setLearnFrom(0);
    navigate(destination === "profiles" ? 0 : destination);
    if (destination === "profiles") profilesOpen(true);
  }
  const [lens, openLens] = useState(null);
  const goTo = useRef();
  goTo.current = (place) => {
    drawer.current?.close();
    document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
    openLens({ place });
    navigate(12);
  };
  useEffect(() => watchOpenRequests((place) => goTo.current(place)), []);
  const onHome = !page && !open && !verse && !readingPlace && !research && !profilePage;
  // Replacing the cards would let the browser jump to the top before it finds the new first card.
  const keepTop = useRef(null);
  useLayoutEffect(() => {
    if (keepTop.current !== null && deck.current) deck.current.scrollTop = keepTop.current;
    keepTop.current = null;
  }, [chosen.join()]);
  // Closing a search or an ayah returns to the same card.
  useLayoutEffect(() => {
    const place = feedPlace.current;
    if (onHome && deck.current && place?.key === feedKey) deck.current.scrollTop = place.top;
  }, [onHome, feedKey]);
  const underSky = onHome && !wide && !awayFromTop;
  useEffect(() => {
    const paint = () => { if (!document.hidden) paintSystemBars({ sky: underSky, home: onHome }); };
    paint();
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    // Android puts its own colours back when the phone's theme changes.
    document.addEventListener("visibilitychange", paint);
    return () => { theme.disconnect(); document.removeEventListener("visibilitychange", paint); };
  }, [underSky, onHome]);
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
      ? null
      : verse
        ? verse.startsWith("quran/")
          ? 8
          : 4
        : readingPlace
          ? readingPlace.id === "quran" ? 8 : 4
          : page;
  const section = profilePage ? "profiles" : research ? "search" : currentTab;
  useEffect(() => { if (!welcome) countTab(section); }, [section, welcome]);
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
      toast("Queued for your watch · Open Readings");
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
  /** Sends a card as a picture, or its words when no picture can be made. */
  async function sendCard(card) {
    if (sharingImage) return;
    setSharingImage(true);
    try {
      const { shareCard } = await import("./share-card.js");
      if (await shareCard(card) === "downloaded") toast("Picture downloaded");
    } catch (error) {
      if (!/cancel|abort/i.test(error.message)) {
        console.warn("A card could not be shared as a picture", error);
        await shareText([card.label, ...card.parts.map(({ text }) => text), card.source, card.credit].filter(Boolean).join("\n\n"));
      }
    } finally {
      setSharingImage(false);
    }
  }
  async function share(c, art) {
    const label = c.story ? "Story of " + c.person : types[c.type];
    if (c.type === 0) {
      const id = c.source.split(" · ").at(-1), [surah, ayah] = id.split(":").map(Number);
      const rows = quranRows ?? await quran().catch(() => null);
      if (!rows) return toast("Could not open this ayah");
      const [arabic, english] = rows[surah - 1][ayah - 1];
      return sendCard({ id: "ayah-" + id, label, source: c.source, credit: credit(mainTranslation()),
        parts: [{ text: arabic, lang: "ar" }, wordsToShare(english, mainTranslation())] });
    }
    const quiz = c.type === 4;
    return sendCard({
      id: c.id, label,
      scene: (c.story || c.type === 3) && art,
      parts: [
        { text: c.ar, lang: "ar" },
        { text: c.year && eventDate(c), lang: "en" },
        { text: c.title, lang: "title" },
        ...(quiz ? c.choices.map((text) => ({ text, lang: "en" })) : [c.lang ? wordsToShare(c.text, { lang: c.lang }) : { text: c.text, lang: "en" }]),
      ].filter(({ text }) => text),
      // The source of a question can give the answer away.
      source: quiz ? "" : c.source,
      credit: [c.type === 1 && !c.exact && "Hadith summary", c.credit && "Wikipedia contributors · CC BY-SA 4.0"].filter(Boolean).join(" · "),
    });
  }
  function openCardReference(c) {
    if (c.place) {
      navigate(3);
      setHadithPlace(c.place);
    }
  }
  const showMood = (next) => { extend(10); setMood(next); };
  const sky = (
    <Sky
      readerName={readerName}
      search={(question) => { setSubmittedSearch(question); study("all"); }}
      openPrayers={() => navigate(5)}
      lastReading={lastReading && !excludedEditions.includes(lastReading.id) && readingLabel(lastReading)}
      continueReading={() => setReadingPlace(lastReading)}
    >
      <Moods mood={mood} choose={showMood} />
    </Sky>
  );
  const showTopics = (topics) => {
    // The card on screen stays where it is, and the chosen topics follow it.
    const scroller = deck.current, line = scroller.getBoundingClientRect().top + scroller.clientHeight / 2;
    const count = [...scroller.querySelectorAll(":scope > article")].filter((card) => card.getBoundingClientRect().top < line).length;
    setRead({ date: iso(selected), cards: mood ? cards.slice(Math.max(0, count - 1), count).map((card) => ({ ...card, plain: true })) : cards.slice(0, count) });
    extend(10);
    setMood(null);
    choose(topics);
    keepTop.current = scroller.scrollTop;
    // Leaving a feeling builds a new list, which starts with that card.
    if (mood) requestAnimationFrame(() => go(0, true));
  };
  const topicBar = (
    <GlassBar className={"feedTopics" + (chosen.length < 2 ? " oneTopic" : "")} role="group" aria-label="Feed topics"
      chosen={mood || chosen.length > 1 ? -1 : chosen.length ? chosen[0] + 1 : 0}>
      <button aria-pressed={!mood && !chosen.length} onClick={() => showTopics([])}>
        Mix
      </button>
      {types.slice(0, 6).map((label, i) => (
        <button
          key={i}
          aria-pressed={chosen.includes(i)}
          onClick={() => showTopics(chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i])}
        >
          {label}
        </button>
      ))}
    </GlassBar>
  );
  if (welcome) return (
    <React.Suspense fallback={null}>
      <Welcome mode={mode} setMode={setMode} onRestore={() => location.reload()} done={() => { setStorage("nur.setup", "1").catch(() => {}); finishSetup(); setWelcome(false); }} />
    </React.Suspense>
  );
  return (
    <>
      {onHome && (
        <div className={"feedBar" + (awayFromTop ? " solid" : "")}>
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
            {!wide && (
              <button className="todayShortcutsButton" aria-label="Search"
                onClick={() => { setSubmittedSearch(""); study("all"); }}>
                <Search size={20} />
              </button>
            )}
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
      {page === 4 && !verse && !readingPlace && <LibraryDownloads />}
      <AppRecovery key={JSON.stringify([page, profilePage, research, verse, readingPlace?.id, open?.id])} home={() => navigate(0)}>
      {profilePage ? (
        <Profiles {...{ mode, setMode, glass, setGlass }} useProfile={switchProfile} deleteProfile={deleteProfile} onRestore={returnToProfiles} />
      ) : research ? (
        <Research
          key={String(research)}
          initial="All"
          focusHeading={research === "all"}
          query={submittedSearch}
          quranRows={quranRows}
          studyPool={studyPool}
          cards={[...all, ...extras.flat()]}
          openReference={(ref) => { study(false); setVerse("quran/" + ref); }}
          exit={() => study(false)}
          openBooks={(question) => {
            navigate(4);
            setBookQuery(question);
          }}
        />
      ) : page === 12 && !verse ? (
        <React.Suspense fallback={<main className="library"><p>Loading…</p></main>}>
          <QuranFinder request={lens} back={() => { openLens(null); navigate(0); }} openVerse={setVerse} openStore={openStore} />
        </React.Suspense>
      ) : page === 11 && !verse ? (
        <QuranLearning key={learning} start={learning} rows={quranRows || []} openVerse={(s, a) => setVerse("quran/" + s + ":" + a)} back={() => { setLearning("course"); navigate(learnFrom); }} />
      ) : page === 13 && !verse ? (
        <Stories key={stories} initial={stories} rows={quranRows || []} openVerse={(s, a) => setVerse("quran/" + s + ":" + a)} openHadith={openHadith} back={() => navigate(storiesFrom)} />
      ) : page === 14 ? (
        <Tasbeeh saved={readProfilePreference(scoped, "nur.tasbeeh", {})} save={(value) => setStorage(scoped("nur.tasbeeh"), JSON.stringify(value)).catch(() => toast("Could not save the count. Check device storage."))} />
      ) : page === 9 ? (
        <WatchPage send={sendReading} />
      ) : page === 6 ? (
        <main className="prayers duasPage">
          <h1>Duas</h1>
          <GlassBar className="glassTabs" role="group" aria-label="Dua collections" chosen={duaSources.findIndex(([key]) => key === duaSource)}>
            {duaSources.map(([key, name]) => (
              <button key={key} aria-pressed={duaSource === key} onClick={() => showDuas(key)}>{name}</button>
            ))}
          </GlassBar>
          <div className="duaGrid">
            {duaSource === "quran" ? <Duas /> : <HadithDuas book={duaSource} openHadith={openHadith} />}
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
            openStories={(view) => { startStories(); storyView(view); setStoriesFrom(4); navigate(13); }}
            openLearning={(mode) => { setReadingPlace(null); setVerse(null); navigate(11); setLearning(mode); setLearnFrom(8); }}
            reference={verse}
            initialPlace={readingPlace}
            initialQuery={bookQuery}
            quranIndex={page === 8}
            key={verse || (readingPlace ? "resumedReading" : "shelf" + shelfKey)}
            last={lastReading}
            save={setLastReading}
            pins={readingBookmarks}
            pin={setReadingBookmarks}
            sendCard={sendCard}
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
          <Hadith place={hadithPlace} key={hadithPlace?.join()} />
        </React.Suspense>
      ) : page && !open ? (
        <main className="library">
          <h1>Saved</h1>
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
          <GlassBar className="glassTabs many" role="group" aria-label="Kind of card" chosen={filter + 1}>
            {["All", ...types].map((t, i) => (
              <button
                key={t}
                aria-pressed={filter === i - 1}
                onClick={() => setFilter(i - 1)}
              >
                {t}
              </button>
            ))}
          </GlassBar>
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
                {!saved.length && !savedAyahs.length
                  ? "Save a card for later"
                  : "No matching cards"}
              </h2>
              {!saved.length && !savedAyahs.length
                ? "Bookmark a card or an ayah to keep it here."
                : "Try another search or category."}
            </div>
          )}
        </main>
      ) : (
        <div className={onHome ? "todayLayout" : "singleReading"}>
          {onHome && wide && <aside className="todayCover">{sky}</aside>}
          <main
            className="deck"
            aria-label={onHome ? "Today’s readings" : undefined}
            tabIndex={onHome ? 0 : undefined}
            onScroll={grow}
            ref={deck}
            key={feedKey}
          >
            {onHome && (
              <div className="homeTop">
                {!wide && sky}
                {date && <h2 className="readingHeading">{short(selected)}</h2>}
              </div>
            )}
            {onHome && topicBar}
            {onHome && mood && (
              <Heart mood={mood} rows={quranRows} openAyah={(ref) => setVerse("quran/" + ref)} close={() => showMood(null)} />
            )}
            {cards.map((card, i) => {
              const c = card.type === 0 && (!card.excerpt || ownTranslation) ? fullAyah(card, quranRows) : card;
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
                <React.Fragment key={c.id + "-" + i}>
                {onHome && moodCards.length > 0 && i === moodCards.length && (
                  <div className="pause"><h2>That was everything chosen for this feeling.</h2><div>The usual mix carries on below.</div></div>
                )}
                {onHome && i > 0 && i % 12 === 0 && !(moodCards.length && Math.abs(i - moodCards.length) < 3) && (
                  <Pause index={i / 12 - 1} sendSalam={() => shareText("Assalamu alaikum. You came to mind today, and I made dua for you. How are you, really?")} />
                )}
                <article
                  className={"t" + c.type + (c.exact ? " exact" : "")}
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
                  {onHome && (c.story || c.type === 3) && (
                    <img className="cardArt" src={"/scenes/" + illustrations[i] + ".webp"} alt="" loading="lazy" />
                  )}
                  <section>
                    <div className="reading">
                      <div className="readingLabel">
                        <div className="category">
                          <Icon size={17} aria-hidden="true" />
                          {c.review
                            ? "Review · " + types[c.type]
                            : c.story
                              ? "Story of " + c.person
                            : open || mood || c.plain || (i >= 5 && c.type !== 3)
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
                          {c.translation ? <Meaning as="h2" className="meaning">{c.text}</Meaning> : <h2 className="meaning">{c.text}</h2>}
                          <small className="meaningCredit">{c.excerpt && !c.translation ? "Verse excerpt · English rendering" : c.translation || "English rendering"}</small>
                        </>
                      ) : (
                        <>
                          {c.type === 5 && c.ar && (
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
                                    { feel(x === c.answer ? "done" : "tap"); answer({ ...answers, [answerKey]: x }); }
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
                                      ? "Yes, that’s it."
                                      : "Not quite. It is " + c.answer + "."}
                                  </b>{" "}
                                  {c.text}
                                </p>
                              )}
                            </div>
                          ) : (
                            c.lang ? <Translated edition={{ lang: c.lang, rtl: c.rtl }}>{c.text}</Translated> : <p>{c.text}</p>
                          )}
                          {c.type === 1 && !c.exact && <small>Hadith summary</small>}
                          {(c.type === 2 || c.type === 4) && (!quiz || picked) && !c.credit && <Unreviewed />}
                        </>
                      )}
                      {(c.type === 0 || c.ur ? secondTranslation() && (c.ur || translations[c.id]) : translations[c.id]) && (
                        <details className="parallel" open={wide}>
                          <summary>
                            {c.type === 0 ? secondTranslation().language + " · Full ayah" : c.ur ? secondTranslation().language : "Urdu · اردو"}
                          </summary>
                          {c.type === 0 || c.ur ? <SecondMeaning>{c.ur || translations[c.id]}</SecondMeaning> : <Urdu>{translations[c.id]}</Urdu>}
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
                        (!quiz || picked) && (c.place ? (
                          <button className="source" onClick={() => openCardReference(c)}>
                            {c.source} <ChevronRight size={15} />
                          </button>
                        ) : (
                          <span className="source">{c.source}</span>
                        ))
                      )}
                      {c.type === 0 && (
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
                      {(!quiz || picked) && <ReportReading reference={c.source || c.title || c.id} source={c.url} />}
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
                      {supportsWatch && !headset() && [0, 1, 5].includes(c.type) && (
                        <button
                          aria-label="Send to watch"
                          onClick={() => sendReading(c)}
                        >
                          <Watch />
                        </button>
                      )}
                      <button aria-label="Share card" disabled={sharingImage} onClick={() => share(c, illustrations[i])}>
                        <Share2 />
                      </button>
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
                </React.Fragment>
              );
            })}
          </main>
        </div>
      )}
      </AppRecovery>
      <AppMenu
        drawer={drawer}
        readerName={readerName}
        hasWear={supportsWatch && !headset()}
        inHeadset={headset()}
        openDrawerPage={openDrawerPage}
      />
      <CalendarSheet
        sheet={sheet}
        selected={selected}
        selectedISO={iso(selected)}
        changeDate={changeDate}
        selectDate={(date) => { setDate(date); extend(10); }}
        logs={logs}
        events={events}
      />
      <GlassBar key={rail ? "rail" : "dock"} as="nav" className={rail ? "rail" : ""} aria-label="Main sections"
        chosen={sections.findIndex(([destination]) => destination === (profilePage ? "profiles" : onHome ? 0 : currentTab))}
        onSlide={rail ? undefined : (index) => navigate(tabs[index][0])}>
        {sections.map(([destination, label, Icon, name]) => (
          <button
            key={label}
            aria-label={name}
            title={name}
            className={rail && [4, "profiles"].includes(destination) ? "newGroup" : undefined}
            aria-current={(profilePage ? "profiles" : onHome ? 0 : currentTab) === destination ? "page" : undefined}
            onClick={() => rail ? openDrawerPage(destination) : navigate(destination)}
          >
            <Icon size={22} />
            {label}
          </button>
        ))}
        {rail && <button aria-haspopup="dialog" onClick={() => drawer.current.showModal()}><Menu size={22} />More</button>}
      </GlassBar>
      <CrashNotice open={() => openDrawerPage("profiles")} />
      <UsageNotice />
      <div className="appToast" role="status">{notice}</div>
    </>
  );
}
watchProblems();
watchTouch();
// A failed check is tried again later. The packed texts always work.
const keepCorrect = () => { if (document.visibilityState === "visible") checkCorrections().catch(() => {}); };
document.addEventListener("visibilitychange", keepCorrect);
const root = createRoot(document.getElementById("root"));
// A device that does not answer must not hold the app back.
const xrKnown = Promise.race([initializeXR().catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
Promise.all([initializeStorage(), xrKnown]).then(() => {
  initializeActiveProfile();
  readTranslations();
  keepUsageChoice();
  root.render(<AppRecovery><App /></AppRecovery>);
  keepCorrect();
}).catch((error) => root.render(<Recovery reset={error instanceof DamagedStorage ? resetDamagedStorage : undefined} />));
