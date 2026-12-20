import { scene } from "./scenes.js";
import { scoped } from "./profiles.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Moon,
  Bookmark,
  CalendarDays,
  Share2,
  ArrowUpRight,
  ChevronRight,
  ChevronsUp,
  BookOpen,
  Layers,
  LibraryBig,
  Compass,
  Lightbulb,
  Landmark,
  Quote,
  Brain,
  Check,
  X,
  ArrowLeft,
  RotateCcw,
  Search,
} from "lucide-react";
import { Share } from "@capacitor/share";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/source-serif-4/latin-400.css";
import "@fontsource/amiri/arabic-400.css";
import { daily, groups, types, labels, dayNumber } from "./content.js";
import "./style.css";

import links from "./tafsir-links.json";
const Prayer = React.lazy(() => import("./Prayer.jsx"));
const Books = React.lazy(() => import("./Books.jsx"));
const Hadith = React.lazy(() => import("./Hadith.jsx"));
const icons = [BookOpen, Quote, Lightbulb, Landmark, Brain];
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
    () => JSON.parse(localStorage.getItem(scoped(key))) ?? initial,
  );
  useEffect(
    () => localStorage.setItem(scoped(key), JSON.stringify(v)),
    [key, v],
  );
  return [v, set];
}
function App() {
  const [shelfKey, resetShelf] = useState(0);
  const [verse, setVerse] = useState(null);
  const [now, setNow] = useState(new Date()),
    [date, setDate] = useState(null),
    [page, setPage] = useState(sessionStorage.getItem("toPrayer") ? 5 : 0),
    [filter, setFilter] = useState(-1),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(null);
  const [saved, save] = useLocal("nur.saved", []),
    [answers, answer] = useLocal("nur.quiz", {});
  const [notice, setNotice] = useState(""),
    timer = useRef(),
    deck = useRef();
  const selected = date || now,
    cards = open ? [open] : daily(selected);
  function toast(s) {
    setNotice(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 1900);
  }
  function go(i) {
    deck.current?.children[i]?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    sessionStorage.removeItem("toPrayer");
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
      if (e.target.tagName === "INPUT") return;
      if (e.key === "Escape") setOpen(null);
      if (["ArrowUp", "ArrowDown"].includes(e.key) && deck.current) {
        e.preventDefault();
        const top = deck.current.getBoundingClientRect().top;
        const index = Array.from(deck.current.children).findIndex(
          (el) => el.getBoundingClientRect().bottom > top + 1,
        );
        go(index + (e.key === "ArrowUp" ? -1 : 1));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const list = (
    page === 2
      ? saved.map((id) => all.find((c) => c.id === id)).filter(Boolean)
      : all
  ).filter(
    (c) =>
      (filter === -1 || filter === c.type) &&
      [summary(c), c.text, c.source, c.ar]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function navigate(i) {
    if (i === 4) resetShelf((x) => x + 1);
    setVerse(null);
    setOpen(null);
    setPage(i);
    setQuery("");
    setFilter(-1);
    if (!i) setDate(null);
    if (!page && !i) go(0);
  }
  async function share(c) {
    let text = [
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
    try {
      if ((await Share.canShare()).value) await Share.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast("Copied to clipboard");
      }
    } catch (e) {
      if (!/cancel|abort/i.test(e.message)) toast("Sharing unavailable");
    }
  }
  return (
    <>
      {page === 5 && !verse ? (
        <React.Suspense
          fallback={<main className="library">Opening prayer…</main>}
        >
          <Prayer />
        </React.Suspense>
      ) : page === 4 || verse ? (
        <React.Suspense
          fallback={<main className="library">Opening tafsir…</main>}
        >
          <Books
            reference={verse}
            key={verse || "shelf" + shelfKey}
            back={() => setVerse(null)}
          />
        </React.Suspense>
      ) : page === 3 ? (
        <React.Suspense
          fallback={<main className="library">Opening library…</main>}
        >
          <Hadith />
        </React.Suspense>
      ) : page && !open ? (
        <main className="library">
          <h1>{page === 1 ? "Explore" : "Saved"}</h1>
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search cards"
            />
          </label>
          <div className="filters">
            {["All", ...types].map((t, i) => (
              <button
                key={t}
                className={filter === i - 1 ? "active" : ""}
                onClick={() => setFilter(i - 1)}
              >
                {t}
              </button>
            ))}
          </div>
          {list.map((c) => {
            const Icon = icons[c.type];
            return (
              <button key={c.id} className="item" onClick={() => setOpen(c)}>
                <Icon />
                <span>
                  <small>{types[c.type]}</small>
                  {summary(c)}
                  <em>{c.text}</em>
                </span>
                <ChevronRight />
              </button>
            );
          })}
          {!list.length && (
            <div className="empty">
              <Bookmark />
              <h2>
                {page === 2 && !saved.length
                  ? "Save a card for later"
                  : "No matching cards"}
              </h2>
              {page === 2 && !saved.length
                ? "Tap the bookmark on any card to keep it here."
                : "Try another search or category."}
            </div>
          )}
        </main>
      ) : (
        <main className="deck" ref={deck} key={iso(selected) + open?.id}>
          {cards.map((c, i) => {
            let Icon = icons[c.type],
              kept = saved.includes(c.id),
              answerKey = c.id + "-" + iso(selected),
              picked = answers[answerKey],
              quiz = c.type === 4;
            return (
              <article
                key={c.id}
                className={"t" + c.type}
                aria-label={types[c.type]}
              >
                <div
                  className="hero"
                  style={{ "--scene": "url(/scenes/" + scene(c) + ".webp)" }}
                >
                  <header>
                    {open ? (
                      <button onClick={() => setOpen(null)}>
                        <ArrowLeft />
                        Back
                      </button>
                    ) : (
                      <div className="brand">
                        <img src="/mark.svg" alt="" />
                        Nibras
                      </div>
                    )}
                    {!open && (
                      <label className="date">
                        <CalendarDays size={16} />
                        {short(selected)}
                        <input
                          aria-label="Choose deck date"
                          type="date"
                          value={iso(selected)}
                          onChange={(e) => {
                            if (e.target.value)
                              setDate(new Date(e.target.value + "T12:00:00"));
                          }}
                        />
                      </label>
                    )}
                  </header>
                </div>
                <section>
                  <div className="reading">
                    <div className="category">
                      <Icon size={18} />
                      {open
                        ? types[c.type]
                        : c.fallback
                          ? "From Islamic history"
                          : labels[c.type]}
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
                        <div className="ornament">✧</div>
                        <h2 className="meaning">{c.text}</h2>
                        {c.excerpt && <small>Verse excerpt</small>}
                      </>
                    ) : (
                      <>
                        {c.year && <div className="year">{eventDate(c)}</div>}
                        {c.title && <h2>{c.title}</h2>}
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
                    {c.type === 0 ? (
                      <button
                        className="source"
                        onClick={() =>
                          setVerse("quran/" + c.source.split(" · ")[1])
                        }
                      >
                        {c.source}
                        <ChevronRight size={15} />
                      </button>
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
                    <button aria-label="Share card" onClick={() => share(c)}>
                      <Share2 />
                    </button>
                    {!open && (
                      <button className="next" onClick={() => go((i + 1) % 5)}>
                        {i === 4 ? (
                          <RotateCcw size={15} />
                        ) : (
                          <ChevronsUp size={18} />
                        )}{" "}
                        {i === 4 ? "Start again" : "Swipe up"}
                        <span>·</span>
                        {i + 1} / 5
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
      )}
      <nav>
        {[Layers, Compass, Bookmark, BookOpen, LibraryBig, Moon].map(
          (Icon, i) => (
            <button
              key={i}
              aria-current={(verse ? 4 : page) === i ? "page" : undefined}
              onClick={() => navigate(i)}
            >
              <Icon size={22} />
              {["Today", "Explore", "Saved", "Hadith", "Books", "Prayer"][i]}
            </button>
          ),
        )}
      </nav>
      {notice && <div role="status">{notice}</div>}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
