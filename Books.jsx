import ScanPage from "./ScanPage.jsx";
import { scoped } from "./profiles.js";
import React, { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  Bookmark,
  ArrowLeft,
  LibraryBig,
} from "lucide-react";
import { get, fold } from "./database";
import { digital, quran, volumeDb, versePlace } from "./library-data";
import { Translation } from "./Learning";
import links from "./tafsir-links.json";
import names from "./tools/surah-names.json";
import page6472 from "./tools/6472.txt?raw";
import "./books.css";
const counterparts = {
  archive1: "bukhari",
  archive3: "tirmidhi",
  archive6: "bukhari",
  archive7: "muslim",
  archive8: "muslim",
  archive9: "abudawud",
  archive10: "ibnmajah",
  archive11: "nasai",
  printed: "ibn",
  english: "quran",
  urdu: "quran",
};
const verseBook = (b) => ["digital", "quran"].includes(b.kind);
function Filter({ value, set, placeholder }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        dir="auto"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Results({ books, query, open }) {
  const [data, set] = useState([]);
  useEffect(() => {
    if (!fold(query)) return;
    let worker;
    const timer = setTimeout(() => {
      worker = new Worker(new URL("./search-worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => set((old) => [...old, data]);
      worker.onerror = () => set((old) => [...old, { error: true }]);
      worker.postMessage({ books, query });
    }, 350);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [query, books]);
  const last = data.at(-1);
  return (
    <div>
      {data
        .filter((x) => x.total)
        .map((r) => (
          <div key={r.title}>
            <h3>
              {r.title} · {r.total}
            </h3>
            {r.hits.map((hit, i) => (
              <button className="match" key={i} onClick={() => open(hit)}>
                <b>{hit.label}</b>
                <span dir="auto">{hit.preview}</span>
              </button>
            ))}
            {r.total > 25 && (
              <small>
                Showing the first 25 matches. Narrow your search for more
                detail.
              </small>
            )}
          </div>
        ))}
      <small role="status">
        {last?.error
          ? "Some volumes could not be searched."
          : last?.done
            ? data.some((x) => x.total)
              ? "Search complete"
              : "No text matches"
            : "Searching offline… " + data.length + " / " + books.length}
      </small>
    </div>
  );
}
function storage(key, fallback) {
  const [x, set] = useState(
    () => JSON.parse(localStorage.getItem(scoped(key))) ?? fallback,
  );
  return [
    x,
    (next) => {
      set(next);
      localStorage.setItem(scoped(key), JSON.stringify(next));
    },
  ];
}
function chapterAt(v, at) {
  return Math.max(
    0,
    v.chapters.reduce((index, c, i) => (c[1] <= at ? i : index), -1),
  );
}
function descr(book, loc) {
  const v = book.vols[loc.vi];
  return verseBook(book)
    ? names[loc.at - 1] + " · " + loc.at + ":" + loc.ayah
    : v.name + " · " + (book.kind === "numbered" ? "Entry " : "Page ") + loc.at;
}
const placeKey = (x) => [x.id, x.vi, x.at, x.ayah].join("/");
export default function Books({ reference, back, quranIndex = false }) {
  const [books, setBooks] = useState([]),
    [loc, setLoc] = useState(quranIndex ? { id: "quran", vi: 0 } : null),
    [query, setQuery] = useState(""),
    [last, save] = storage("nur.reading", null),
    [pins, pin] = storage("nur.pages", []),
    [err, error] = useState(false),
    [history, stack] = useState([]);
  const main = useRef();
  const [request, reload] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all(
      ["catalog", "editions"].map((name) =>
        get("/books/" + name + ".json", ctrl.signal).then((r) => r.json()),
      ),
    )
      .then((parts) => parts.flat())
      .then((list) => {
        setBooks(list);
        if (reference) {
          const [n, a] = reference.split("/").pop().split(":").map(Number);
          setLoc(
            versePlace(
              list.find(
                (x) =>
                  x.id === (reference.startsWith("quran/") ? "quran" : "ibn"),
              ),
              n,
              a,
            ),
          );
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) error(true);
      });
    return () => ctrl.abort();
  }, [reference, request]);
  const book = books.find((b) => b.id === loc?.id);
  const alternative =
    book &&
    books.find((x) => x.original === book.id || x.id === counterparts[book.id]);
  const move = (p) => {
    const { id, vi = 0, at, ayah } = p;
    setLoc({ id, vi, at, ayah });
    main.current.scrollTop = 0;
  };
  const open = (p) => {
    stack((old) => [...old, loc]);
    move(p);
  };
  const goBack = () => {
    if (history.length) {
      setLoc(history.at(-1));
      stack(history.slice(0, -1));
    } else if (reference || quranIndex) back();
    else setLoc(null);
    main.current.scrollTop = 0;
  };
  useEffect(() => {
    if (loc?.at) save(loc);
  }, [loc]);
  const marked = pins.some((p) => placeKey(p) === placeKey(loc || {}));
  const titles = books.filter((x) =>
    fold(x.title + " " + x.desc).includes(fold(query)),
  );
  function row(x, p, sub) {
    return (
      <button className="item" key={placeKey(p)} onClick={() => open(p)}>
        <BookOpen size={20} />
        <span>
          {x.title}
          <em>{sub}</em>
        </span>
        <ChevronRight size={17} />
      </button>
    );
  }
  return (
    <main
      ref={main}
      className={
        "library books " + (book ? (loc.at ? "inReader" : "inIndex") : "shelf")
      }
    >
      {err ? (
        <>
          <p>Couldn’t open the book catalog.</p>
          <button
            className="start"
            onClick={() => {
              error(false);
              reload((x) => x + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : !books.length ? (
        <p className="placeholder" aria-live="polite">
          Opening books…
        </p>
      ) : !book ? (
        <>
          <h1>Books</h1>
          <Filter
            value={query}
            set={setQuery}
            placeholder="Search titles or text across books"
          />
          {query.trim() && (
            <>
              {titles.map((b) => row(b, { id: b.id }, b.desc))}
              <Results key={query} books={books} query={query} open={open} />
            </>
          )}
          {!query.trim() && (
            <>
              {last && (
                <>
                  <h3>Continue reading</h3>
                  {books
                    .filter((b) => b.id === last.id)
                    .map((b) => row(b, last, descr(b, last)))}
                </>
              )}
              {pins.length > 0 && (
                <details>
                  <summary>Bookmarks · {pins.length}</summary>
                  {pins.map((p) => {
                    const b = books.find((x) => x.id === p.id);
                    return b && row(b, p, descr(b, p));
                  })}
                </details>
              )}
              <div className="shelfGrid">
                {[
                  ["Quran & tafsir", [books[0], books[3], books[24]]],
                  ["Hadith · Arabic, English and Urdu", books.slice(6, 12)],
                  ["Hadith · Arabic texts", books.slice(25)],
                  [
                    "Original print editions",
                    [
                      books[1],
                      books[2],
                      books[4],
                      books[5],
                      ...books.slice(12, 24),
                    ],
                  ],
                ].map(([title, items], idx) =>
                  idx === 3 ? (
                    <details key={title}>
                      <summary>
                        {title} · {items.length}
                      </summary>
                      {items.map((x) => row(x, { id: x.id }, x.desc))}
                    </details>
                  ) : (
                    <div key={title}>
                      <h3>{title}</h3>
                      {items.map((x) => row(x, { id: x.id }, x.desc))}
                    </div>
                  ),
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="bookbar">
            <button onClick={goBack}>
              <ArrowLeft size={18} />
              {history.length
                ? "Back"
                : reference
                  ? "Back to ayah " + reference.split("/").pop()
                  : "Books"}
            </button>
            {loc.at && (
              <>
                <button onClick={() => open({ id: book.id, vi: loc.vi })}>
                  <LibraryBig size={18} />
                  Index
                </button>
                <button
                  aria-label="Bookmark reading"
                  aria-pressed={marked}
                  onClick={() =>
                    pin(
                      marked
                        ? pins.filter((p) => placeKey(p) !== placeKey(loc))
                        : [loc, ...pins],
                    )
                  }
                >
                  <Bookmark size={20} fill={marked ? "currentColor" : "none"} />
                </button>
              </>
            )}
          </div>
          <h2>{book.title}</h2>
          {alternative && (
            <div className="editionNote">
              <small>
                Original print edition. Digital text has separate numbering and
                may use another translation.
              </small>
              <button
                className="start"
                onClick={() =>
                  open({
                    id: alternative.id,
                    vi: book.id === "tafheem" ? loc.vi : 0,
                  })
                }
              >
                Read digital edition · {alternative.desc}
              </button>
            </div>
          )}
          {book.original && (
            <small>
              {book.desc} ·{" "}
              <a href={book.credit} target="_blank" rel="noreferrer">
                {book.original === "tafheem"
                  ? "Digital edition · some footnotes are incomplete"
                  : "OpenITI source"}
              </a>
            </small>
          )}
          {loc.at && (
            <aside className="readerIndex">
              <Index
                book={book}
                loc={{ id: book.id, vi: loc.vi }}
                move={move}
                open={move}
              />
            </aside>
          )}
          {loc.at ? (
            <Reader key={placeKey(loc)} {...{ book, books, loc, open, move }} />
          ) : (
            <Index {...{ book, loc, move, open }} />
          )}
        </>
      )}
    </main>
  );
}
function Index({ book, loc, move, open }) {
  const [query, set] = useState("");
  const v = book.vols[loc.vi || 0];
  const list = React.useMemo(() => [book], [book]);
  const chapters = v.chapters.filter((c) => fold(c[0]).includes(fold(query)));
  return (
    <>
      <small>{book.desc}</small>
      {book.vols.length > 1 && (
        <select
          aria-label="Volume"
          value={loc.vi}
          onChange={(e) => {
            set("");
            move({ id: book.id, vi: +e.target.value });
          }}
        >
          {book.vols.map((b, i) => (
            <option key={i} value={i}>
              {b.name}
            </option>
          ))}
        </select>
      )}
      <Filter
        value={query}
        set={set}
        placeholder="Find a chapter or search this book"
      />
      {book.kind === "quran" && /^\d+:\d+$/.test(query) && (
        <JumpVerse query={query} open={open} />
      )}
      {!query && !verseBook(book) && (
        <button
          className="start"
          onClick={() => open({ ...loc, at: v.first || 1 })}
        >
          Read from the beginning <ChevronRight size={17} />
        </button>
      )}
      {v.juz?.length > 0 && (
        <details>
          <summary>Browse by juz</summary>
          {v.juz.map(([title, at]) => (
            <button key={title} onClick={() => open({ ...loc, at })}>
              {title} · {at}
            </button>
          ))}
        </details>
      )}
      {chapters.map(([title, at, a], i) => (
        <button
          className="chapter"
          key={title + i}
          onClick={() =>
            open({ ...loc, at, ayah: verseBook(book) ? a || 1 : undefined })
          }
        >
          <span dir="auto">{title}</span>
          {!verseBook(book) && book.kind !== "numbered" && <small>{at}</small>}
          <ChevronRight size={16} />
        </button>
      ))}
      {query.trim() && (
        <Results key={query} books={list} query={query} open={open} />
      )}
    </>
  );
}
function JumpVerse({ query, open }) {
  const [n, a] = query.split(":").map(Number);
  const [max, set] = useState([]);
  useEffect(() => {
    quran().then((q) => set(q.map((x) => x.length)));
  }, []);
  return a > 0 && a <= max[n - 1] ? (
    <button
      className="start"
      onClick={() => open({ id: "quran", at: n, ayah: a })}
    >
      Read {names[n - 1]} {query}
    </button>
  ) : null;
}
function Paragraphs({ text }) {
  return text.split(/\n+/).map((s, i) => {
    if (!s.trim()) return null;
    const ar = /^[^a-zA-Z\u0621-\u064a]*[\u0621-\u064a]/.test(s);
    if (ar)
      return (
        <p key={i} lang="ar" dir="rtl">
          {s}
        </p>
      );
    if (/^[A-Z]/.test(s) && s.length < 86 && !/[,.!?):;]$/.test(s))
      return <h4 key={i}>{s}</h4>;
    return (
      <p key={i} lang="en">
        {s}
      </p>
    );
  });
}
function Reader({ book, books, loc, open, move }) {
  const { vi, at, ayah } = loc,
    v = book.vols[vi],
    kind = book.kind;
  const [data, set] = useState(null),
    [error, fail] = useState(false),
    [size, resize] = storage("nur.size", 1),
    [lang, choose] = storage("nur.language", "Both");
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      if (kind === "quran") return (await quran(ctrl.signal))[at - 1];
      if (kind === "digital") return digital(at, ctrl.signal);
      if (kind === "facsimile") return [];
      const db = await volumeDb(book, v, ctrl.signal);
      if (!db) return;
      try {
        return db.exec(
          kind === "tafsir"
            ? "SELECT page,text,ocr FROM readings WHERE page=?"
            : "SELECT number,urdu,arabic FROM readings WHERE rowid=?",
          [at],
        )[0].values[0];
      } finally {
        db.close();
      }
    }
    load()
      .then((r) => {
        if (!ctrl.signal.aborted) set(r);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, []);
  if (error) return <p>Unable to open this entry.</p>;
  if (!data) return <p>Opening…</p>;
  const isQ = kind === "quran",
    isD = kind === "digital",
    verse = isQ || isD,
    numbered = kind === "numbered";
  const leaf =
    book.original && (book.original === "tafheem" ? "Ayah" : "Section");
  const group = isD && data.find((g) => g.first <= ayah && ayah <= g.last);
  const max = isQ ? data.length : isD ? data.at(-1).last : v.count;
  const min = verse ? 1 : v.first || 1;
  const number = verse ? ayah : at;
  const goto = (n) => {
    if (n >= min && n <= max)
      move(verse ? versePlace(book, at, n) : { ...loc, at: n });
  };
  const change = (delta) => {
    const next = group
      ? delta === 1
        ? group.last + 1
        : group.first - 1
      : number + delta;
    if (next >= min && next <= max) return goto(next);
    if (verse) {
      const n = at + delta;
      if (n >= 1 && n <= 114)
        quran().then((q) =>
          move(versePlace(book, n, delta === 1 ? 1 : q[n - 1].length)),
        );
    } else {
      const nv = book.vols[vi + delta];
      if (nv)
        move({
          id: book.id,
          vi: vi + delta,
          at: delta === 1 ? nv.first || 1 : nv.count,
        });
    }
  };
  const toc = v.chapters[chapterAt(v, at)];
  const digitalTitle = group
    ? group.first === group.last
      ? group.first
      : group.first + "–" + group.last
    : ayah;
  const scan = kind === "tafsir" || kind === "scan";
  const corrected = book.id === "printed" && at === 6472;
  const sourceURL =
    kind === "scan" || kind === "tafsir"
      ? v.url + "/page/n" + (at - 1) + "/mode/1up"
      : null;
  const photo =
    kind === "facsimile"
      ? "/quran/" +
        (book.id === "urdu" ? "ur/" + at + ".webp" : "en/" + at + ".png")
      : kind === "tafsir" &&
          (at === v.first ||
            data[2] === "Scan only" ||
            (v.lang === "en" && Object.values(links).includes(at)))
        ? "/tafsir/scans/" +
          (v.lang === "ur" ? v.id + (at === 1 ? "" : "-" + at) : at) +
          ".jpg"
        : null;
  const img = photo && (
    <div className="zoom">
      <button onClick={() => setZoom(!zoom)} aria-label="Zoom page">
        <img
          className={zoom ? "large" : ""}
          src={photo}
          alt={"Original PDF page " + at}
        />
      </button>
    </div>
  );
  const pager = (
    <div className="paging">
      <button
        aria-label="Previous"
        disabled={
          verse
            ? at === 1 && (group ? group.first : ayah) === 1
            : vi === 0 && at === min
        }
        onClick={() => change(-1)}
      >
        <ChevronLeft />
      </button>
      <b>
        {verse
          ? names[at - 1] + " · " + at + ":" + digitalTitle
          : numbered
            ? book.original === "tafheem"
              ? "Ayah " + data[1].split(/\s/)[0]
              : (leaf || "Hadith") + " " + data[0]
            : "PDF page " + at}
      </b>
      <button
        aria-label="Next"
        disabled={
          verse
            ? at === 114 && (group ? group.last : ayah) === max
            : vi === book.vols.length - 1 && at === max
        }
        onClick={() => change(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  const details = () => open({ id: "printed", vi: 9, at: 6472 });
  return (
    <>
      <small>
        {verse
          ? isD
            ? "Digital edition · " + v.name
            : "Uthmani Arabic · Quran.com"
          : numbered
            ? toc[0]
            : v.name + " · " + (at >= toc[1] ? toc[0] : "Front matter")}
      </small>
      {pager}
      <div className="bookTools">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const n = fold(e.currentTarget.elements.jump.value);
            if (book.original === "tafheem") {
              const [surah, a] = n.includes(":")
                ? n.split(":").map(Number)
                : [parseInt(toc[0]), Number(n)];
              const idx = v.chapters.findIndex((c) => parseInt(c[0]) === surah);
              if (idx >= 0 && Number.isInteger(a) && a > 0) {
                const target = v.chapters[idx][1] + a - 1;
                if (target < (v.chapters[idx + 1]?.[1] ?? max + 1))
                  return goto(target);
              }
            } else if (numbered) {
              const db = await volumeDb(book, v);
              try {
                const row = db.exec(
                  "SELECT rowid FROM readings WHERE number=?",
                  [n],
                )[0]?.values[0][0];
                if (row) return goto(row);
              } finally {
                db.close();
              }
            } else if (Number.isInteger(+n) && +n >= min && +n <= max)
              return goto(+n);
            alert(
              "No matching " +
                (verse ? "ayah" : numbered ? leaf || "hadith" : "page") +
                " in this selection.",
            );
          }}
        >
          <input
            name="jump"
            aria-label="Jump to"
            placeholder={verse ? "Ayah" : numbered ? leaf || "Hadith" : "Page"}
            inputMode={book.original === "tafheem" ? "text" : "decimal"}
            required
          />
          <button>Go</button>
        </form>
        {isQ ? (
          <select
            aria-label="Translations"
            value={lang}
            onChange={(e) => choose(e.target.value)}
          >
            {["Both", "English", "Urdu", "Arabic only"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : (
          kind !== "facsimile" && (
            <>
              <button onClick={() => resize(Math.max(0.85, size - 0.1))}>
                A−
              </button>
              <button onClick={() => resize(Math.min(1.6, size + 0.1))}>
                A+
              </button>
            </>
          )
        )}
      </div>
      <div
        className={"prose " + (numbered ? "typeset" : "")}
        style={{ "--scale": size }}
      >
        {isQ ? (
          <>
            <p dir="rtl" lang="ar">
              {data[ayah - 1][0]}
            </p>
            {["Both", "English"].includes(lang) && (
              <>
                <small>Saheeh International</small>
                <p lang="en">{data[ayah - 1][1]}</p>
              </>
            )}
            {["Both", "Urdu"].includes(lang) && (
              <>
                <small>Muhammad Junagarhi</small>
                <p lang="ur" dir="rtl">
                  {data[ayah - 1][2]}
                </p>
              </>
            )}
            <button
              className="start"
              onClick={() =>
                open(
                  versePlace(
                    books.find((x) => x.id === "ibn"),
                    at,
                    ayah,
                  ),
                )
              }
            >
              Read tafsir <ChevronRight size={16} />
            </button>
            <h3>Original editions · surah opening</h3>
            {books.slice(1, 3).map((b) => (
              <button
                key={b.id}
                className="chapter"
                onClick={() =>
                  open({ id: b.id, vi: 0, at: b.vols[0].chapters[at - 1][1] })
                }
              >
                {b.title}
                <ChevronRight size={16} />
              </button>
            ))}
          </>
        ) : isD ? (
          <>
            <small>
              Verse groups follow the digital edition. Printed notes and wording
              may differ.
            </small>
            {at === 94 && [5, 6].includes(ayah) && (
              <button className="start" onClick={details}>
                Printed page 526 · transcription
              </button>
            )}
            <Translation verse={at + ":" + ayah} urdu />
            <Paragraphs
              text={
                at === 94 && [5, 6].includes(ayah)
                  ? group.text.slice(
                      group.text.indexOf("Ease after Difficulty"),
                    )
                  : group.text
              }
            />
            {at === 94 && [5, 6].includes(ayah) && (
              <button className="start" onClick={() => goto(1)}>
                Read from the start of this surah
              </button>
            )}
          </>
        ) : kind === "facsimile" ? (
          <>
            <small>Tap to zoom. Numbering follows this edition.</small>
            {img}
          </>
        ) : numbered ? (
          <>
            {data[2] &&
              data[2].split(/\n\n+/).map((text, i) => (
                <p key={i} lang="ar" dir="rtl">
                  {text}
                </p>
              ))}
            {!book.original && <Translation book={v.id} number={data[0]} />}
            {book.original === "tafheem" && (
              <Translation verse={data[1].split(/\s/)[0]} />
            )}
            {data[1]
              ? (book.original === "tafheem"
                  ? data[1].replace(/^\d+:\d+\s*/, "")
                  : data[1]
                )
                  .split(/\n\n+/)
                  .map((text, i) => (
                    <p key={i} lang="ur" dir="rtl">
                      {text}
                    </p>
                  ))
              : !book.original && <small>Urdu unavailable</small>}
          </>
        ) : scan ? (
          <>
            {corrected ? (
              <>
                <Paragraphs text={page6472} />
                {img}
              </>
            ) : (
              <>
                {v.lang === "en" ? (
                  img
                ) : (
                  <ScanPage
                    key={v.id + ":" + at}
                    volume={v}
                    page={at}
                    preview={photo}
                  />
                )}
                {v.lang === "en" && data[1] && (
                  <details>
                    <summary>Unverified OCR · may contain errors</summary>
                    <p
                      lang={v.lang || "ur"}
                      dir={v.lang === "en" ? "ltr" : "rtl"}
                    >
                      {data[1]}
                    </p>
                  </details>
                )}
              </>
            )}
            <a
              className="source"
              href={sourceURL}
              target="_blank"
              rel="noreferrer"
            >
              Original archive scan ↗
            </a>
          </>
        ) : null}
      </div>
      {pager}
    </>
  );
}
