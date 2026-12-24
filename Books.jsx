import excludedEditions from "./excluded-editions.json";
import ReportReading from "./ReportReading.jsx";
import { setStorage } from "./app-storage.js";
import VerseStudy from "./VerseStudy";
import { useSpreadWidth, usePageTurn } from "./page-turn";
import { stories } from "./quran-study.js";
import Timeline from "./Timeline.jsx";
import ScanPage from "./ScanPage.jsx";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import React, { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  Bookmark,
  Share2,
  ArrowLeft,
  LibraryBig,
  UsersRound,
  ScrollText,
  Feather,
  Quote,
  Maximize,
  Minimize,
} from "lucide-react";
import { get, fold } from "./database";
import { digital, quran, volumeDb, versePlace } from "./library-data";
import { Translation } from "./Learning";
import links from "./tafsir-links.json";
import names from "./tools/surah-names.json";
import { romanUrdu } from "./roman-urdu.js";
import page6472 from "./tools/6472.txt?raw";
import "./books.css";
const collections = [
  ["All books", LibraryBig],
  ["Tafsir", BookOpen],
  ["Hadith", Quote],
  ["Stories of the Prophets", ScrollText],
  ["Stories of the Sahaba", UsersRound],
  ["Seerat un Nabi", Feather],
];
// The offline Bukhari edition has subentries. Store the entry position
// alongside the printed number for the reader and its citation.
const passages = {
  "Stories of the Sahaba": [
    ["Abu Bakr in the cave", 3653, 3667],
    ["Ali receives the banner at Khaybar", 3701, 3715],
    ["A new brother in Madinah", 3780, 3795],
    ["The family who shared their supper", 3798, 3813],
    ["Ka‘b ibn Malik tells the truth", 4418, 4434],
    ["Zayd gathers the Quran", 4986, 5004],
    ["Fatimah and Ali learn a remembrance before sleep", 5361, 5382],
  ],
  "Seerat un Nabi": [
    ["The first revelation and Khadijah’s comfort", 3, 3],
    ["Leaving Makkah for Madinah", 3905, 3920],
    ["Suraqah follows the travellers", 3906, 3921],
    ["The day of Badr", 3985, 4001],
    ["The Prophet’s final illness", 4449, 4465],
  ],
};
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
  const worker = useRef(null);
  const serial = useRef(0);
  useEffect(() => {
    const instance = new Worker(
      new URL("./search-worker.js", import.meta.url),
      { type: "module" },
    );
    worker.current = instance;
    instance.onmessage = ({ data }) => {
      if (data.request === serial.current)
        set((previous) => [...previous, data]);
    };
    instance.onerror = () => set([{ error: true }]);
    return () => instance.terminate();
  }, []);
  useEffect(() => {
    const request = ++serial.current;
    set([]);
    if (!fold(query)) return;
    const timer = setTimeout(
      () => worker.current?.postMessage({ books, query, request }),
      350,
    );
    return () => clearTimeout(timer);
  }, [query, books]);
  const last = data.at(-1);
  if (last?.hybrid)
    return (
      <div
        className="hybridResults"
        data-search-mode={last.semantic ? "hybrid" : "keyword"}
      >
        {last.results.map((hit) => (
          <button
            type="button"
            className="match"
            key={[hit.id, hit.vi, hit.at, hit.ayah].join("/")}
            onClick={() => open(hit)}
          >
            <b dir="auto">{hit.title}</b>
            <small dir="auto">
              {[hit.volume, hit.label, hit.match, hit.scanned && "Scan text"]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <span dir="auto">{hit.preview}</span>
          </button>
        ))}
        <small role="status">
          {last.results.length ? "Search complete" : "No text matches"}
          {last.starter && " · Core titles. More titles after the library download."}
          {!last.semantic && last.results.length === 0 && " · Keyword search"}
        </small>
      </div>
    );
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
    () => readProfilePreference(scoped, key, fallback),
  );
  return [
    x,
    (next) => {
      set(next);
      try {
        setStorage(scoped(key), JSON.stringify(next)).catch(() => {});
      } catch {
        window.dispatchEvent(new Event("ilmshelfStorageError"));
      }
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
function useDesktopWidth() {
  const query = "(min-width: 1080px)";
  const [desktop, setDesktop] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setDesktop(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return desktop;
}

export default function Books({
  reference,
  back,
  quranIndex = false,
  initialQuery = "",
  initialPlace,
  last,
  save,
  pins,
  pin,
  shareText,
}) {
  const [shelf, selectShelf] = useState("All books");
  const showAll = shelf === "All books";
  const [books, setBooks] = useState([]),
    [loc, setLoc] = useState(
      initialPlace && !excludedEditions.includes(initialPlace.id)
        ? initialPlace
        : quranIndex ? { id: "quran", vi: 0 } : null,
    ),
    [query, setQuery] = useState(initialQuery),
    [err, error] = useState(false),
    [history, stack] = useState([]);
  const main = useRef();
  const wide = useSpreadWidth();
  const desktop = useDesktopWidth();
  const [fullPage, setFullPage] = useState(null);
  useEffect(() => setFullPage(null), [wide, desktop, loc?.id, !!loc?.at]);
  const bookColor = storage("nur.pageColor", "Paper");
  const quranColor = storage("nur.quranPageColor", "Follow app");
  const [studyMode, setStudyMode] = storage("nur.quranStudyMode", "Read");
  const [quranOptions, setQuranOptions] = storage("nur.quranOptions", ["ayah", "arabic", "english", "urdu"]);
  const [tafsirId, setTafsirId] = storage("nur.tafsir", "ibn");
  const [request, reload] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      ...["catalog", "editions"].map((name) =>
        get("/books/" + name + ".json", ctrl.signal).then((r) => r.json()),
      ),
      get("/classics/catalog.json", ctrl.signal)
        .then((r) => r.json())
        .catch(() => []),
    ])
      .then((parts) => parts.flat().filter((book) => !excludedEditions.includes(book.id)))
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
  const book = books.find((b) => b.id === loc?.id && b.vols?.[loc.vi]);
  const alternative =
    book &&
    books.find((x) => x.original === book.id || x.id === counterparts[book.id]);
  const move = (p) => {
    const { id, vi = 0, at, ayah } = p;
    setLoc({ id, vi, at, ayah, study: p.study });
    main.current.scrollTop = 0;
  };
  const open = (p, source = loc) => {
    stack((old) => [...old, source]);
    move(p);
  };
  const goBack = () => {
    if (history.length) {
      setLoc(history.at(-1));
      stack(history.slice(0, -1));
    } else if (reference || initialPlace || quranIndex) back();
    else setLoc(null);
    main.current.scrollTop = 0;
  };
  useEffect(() => {
    if (loc?.at && book) save({ ...loc, title: book.title });
  }, [loc, book, save]);
  useEffect(() => {
    if (!book) return;
    function back(event) {
      event.preventDefault();
      goBack();
    }
    window.addEventListener("nibrasReaderBack", back);
    return () => window.removeEventListener("nibrasReaderBack", back);
  });
  const focused = Boolean(book && loc?.at && (fullPage ?? (wide && !desktop)));
  const [pageColor, setPageColor] =
    book?.kind === "quran" ? quranColor : bookColor;
  const isMarked = (place) => pins.some((p) => placeKey(p) === placeKey(place));
  const toggleBookmark = (place) => {
    pin((previous) => previous.some((p) => placeKey(p) === placeKey(place))
      ? previous.filter((p) => placeKey(p) !== placeKey(place))
      : [place, ...previous],
    );
  };
  const quranReading = book?.kind === "quran" && Boolean(loc.at);
  const bookbar = book && (
    <div className="bookbar">
      <button onClick={goBack}>
        <ArrowLeft size={18} />
        {history.length || initialPlace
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
            aria-pressed={focused}
            onClick={() => setFullPage(!focused)}
          >
            {focused ? <Minimize size={18} /> : <Maximize size={18} />}
            {focused ? "Exit full page" : "Full page"}
          </button>
          {!quranReading && (
            <button
              aria-label="Bookmark reading"
              aria-pressed={isMarked(loc)}
              onClick={() => toggleBookmark(loc)}
            >
              <Bookmark size={20} fill={isMarked(loc) ? "currentColor" : "none"} />
            </button>
          )}
        </>
      )}
    </div>
  );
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
      data-reader={book?.kind}
      data-page-color={
        focused && pageColor !== "Follow app" ? pageColor.toLowerCase() : undefined
      }
      className={
        "library books " +
        (book ? (loc.at ? "inReader" : "inIndex") : "shelf") +
        (focused ? " fullPageReader" : "")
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
          <h1>IlmShelf Library</h1>
          <Filter
            value={query}
            set={setQuery}
            placeholder="Search titles or text across books"
          />
          {query.trim() && (
            <>
              {titles.map((b) => row(b, { id: b.id }, b.desc))}
              <Results books={books} query={query} open={open} />
            </>
          )}
          {!query.trim() && (
            <>
              <div
                className="bookTopics"
                role="group"
                aria-label="Book collections"
              >
                {collections.map(([title, Icon]) => (
                  <button
                    key={title}
                    aria-pressed={title === shelf}
                    onClick={() => selectShelf(title)}
                  >
                    <Icon size={22} />
                    {title}
                  </button>
                ))}
              </div>
              {!showAll && <h2>{shelf}</h2>}
              {shelf === "Tafsir" &&
                books
                  .filter(
                    (b) =>
                      ["ibn", "text-tafheem", "tafheem", "printed"].includes(
                        b.id,
                      ) || /tafseer|tafsir/i.test(b.title),
                  )
                  .map((b) => row(b, { id: b.id }, b.desc))}
              {shelf === "Hadith" &&
                books
                  .filter(
                    (b, i) =>
                      (i >= 6 && i < 24) ||
                      (i >= 25 && !b.collection) ||
                      b.collection === "Hadith studies",
                  )
                  .map((b) => row(b, { id: b.id }, b.desc))}
              {shelf === "Seerat un Nabi" &&
                books
                  .filter(
                    (b) =>
                      b.collection === "Prophetic history" &&
                      /timeline/i.test(b.title),
                  )
                  .map((b) => row(b, { id: b.id }, b.desc))}
              {passages[shelf]?.map(([title, number, at]) =>
                row(
                  { title },
                  { id: "bukhari", vi: 0, at },
                  "Sahih al-Bukhari · " + number,
                ),
              )}
              {shelf === "Seerat un Nabi" && (
                <Timeline
                  title="Seerat un Nabi · interactive timeline"
                  description="Select an event to open its bundled Sahih al-Bukhari reading location."
                  events={passages["Seerat un Nabi"].map(([title, number, at]) => ({
                    id: title,
                    title,
                    reference: `Sahih al-Bukhari ${number}`,
                    text: "Open the local hadith passage and read it in context.",
                    place: { id: "bukhari", vi: 0, at },
                  }))}
                  open={open}
                />
              )}
              {showAll && last && (
                <>
                  <h3>Continue reading</h3>
                  {books
                    .filter((b) => b.id === last.id)
                    .map((b) => row(b, last, descr(b, last)))}
                </>
              )}
              {showAll && pins.length > 0 && (
                <details>
                  <summary>Bookmarks · {pins.length}</summary>
                  {pins.map((p) => {
                    const b = books.find((x) => x.id === p.id);
                    return b && row(b, p, descr(b, p));
                  })}
                </details>
              )}
              {(showAll || shelf === "Stories of the Prophets") && (
                <div className="prophetShelf">
                  {showAll && <h3>Prophetic history</h3>}
                  {books
                    .filter((b) => b.collection === "Prophetic history")
                    .map((b) => row(b, { id: b.id }, b.desc))}
                  {!showAll && (
                    <Timeline
                      title="Prophets · interactive timeline"
                      description="Select a prophet to open the corresponding Quran passage in the local reader."
                      events={stories.map(([name, ref, text]) => {
                        const [surah, ayah] = ref.split(":").map(Number);
                        return { id: ref, title: name, reference: `Quran ${ref}`, text, place: versePlace(books[0], surah, ayah) };
                      })}
                      open={open}
                    />
                  )}
                </div>
              )}
              {showAll && (
                <div className="shelfGrid">
                  {[
                    ["Quran & tafsir", books.filter((b) => ["quran", "ibn", "text-tafheem"].includes(b.id))],
                    ["Hadith · Arabic, English and Urdu", books.filter((b) => b.kind === "numbered" && !b.original)],
                    [
                      "Hadith · Arabic texts",
                      books.filter((b) => (b.original && b.id !== "text-tafheem") || (b.kind === "imported" && !b.collection)),
                    ],
                    [
                      "Original print editions",
                      books.filter((b) => ["facsimile", "tafsir", "scan"].includes(b.kind)),
                    ],
                    ...[
                      "Islamic history and thought",
                      "Arabic grammar",
                      "Quran studies",
                      "Aqeedah",
                      "Tajweed",
                      "Hadith studies",
                      "Fatwas",
                    ]
                      .map((category) => [
                        category,
                        books.filter((b) => b.collection === category),
                      ])
                      .filter(([, items]) => items.length),
                  ].map(([title, items], idx) =>
                    idx >= 3 ? (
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
              )}
            </>
          )}
        </>
      ) : (
        <>
          {quranReading ? (
            <div className="quranToolbar">
              {bookbar}
              <div className="studyTabs" role="group" aria-label="Quran study mode">
                {[["ayah", "Ayah mode"], ["fullSurah", "Full surah"], ["arabic", "Arabic"], ["english", "English"], ["urdu", "Urdu"], ["roman", "Roman Urdu"], ["tajweed", "Tajweed"], ["words", "Words & grammar"]].map(([option, label]) => (
                  <button
                    key={option}
                    aria-pressed={quranOptions.includes(option)}
                    onClick={() => {
                      if (option === "ayah" || option === "fullSurah") return setQuranOptions([...quranOptions.filter((item) => item !== "ayah" && item !== "fullSurah"), option]);
                      const exclusive = option === "tajweed" ? "words" : option === "words" ? "tajweed" : null;
                      setQuranOptions(quranOptions.includes(option) ? quranOptions.filter((item) => item !== option) : [...quranOptions.filter((item) => item !== exclusive), option]);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : bookbar}
          <h2>{book.title}</h2>
          {alternative && !focused && (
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
          {loc.at && !focused && (
            <aside className="readerIndex">
              <Index
                book={book}
                loc={{ id: book.id, vi: loc.vi }}
                move={move}
                open={move}
              />
            </aside>
          )}
          {!loc.at && book.kind === "quran" && (
            <QuranModes mode={studyMode} setMode={setStudyMode} open={open} />
          )}
          {loc.at ? (
            <Reader
              key={placeKey(loc)}
              {...{
                book,
                books,
                loc,
                open,
                move,
                focused,
                pageColor,
                setPageColor,
                studyMode,
                quranOptions,
                setQuranOptions,
                tafsirId,
                setTafsirId,
                isMarked,
                toggleBookmark,
                shareText,
              }}
            />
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
      {query.trim() && <Results books={list} query={query} open={open} />}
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
function QuranModes({ mode, setMode, open }) {
  const modes = [
    ["Read", "Arabic reading", "Read the Hafs Arabic text with page and ayah navigation."],
    ["Translations", "Arabic + translation", "Compare the English and Urdu translations."],
    ["Tajweed", "Tajweed colors", "See local Tajweed rules highlighted word by word."],
    ["Words & grammar", "Word by word + grammar", "Tap words for Urdu glosses, roots and morphology."],
  ];
  return (
    <section className="quranModes" aria-labelledby="quran-study-heading">
      <h2 id="quran-study-heading">Study the Quran</h2>
      <p>Choose a reading surface. All text and study notes are stored on this device.</p>
      <div className="quranModeGrid">
        {modes.map(([value, title, description]) => (
          <button
            key={value}
            className="quranModeCard"
            aria-pressed={mode === value}
            onClick={() => {
              setMode(value);
              open({ id: "quran", vi: 0, at: 1, ayah: 1 });
            }}
          >
            <strong>{title}</strong>
            <small>{description}</small>
          </button>
        ))}
      </div>
    </section>
  );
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
function QuranContent({ data, at, ayah, book, loc, activeStudyMode, quranOptions, open }) {
  const fullSurah = quranOptions.includes("fullSurah");
  const rows = fullSurah ? data : [data[ayah - 1]];
  const showArabic = quranOptions.includes("arabic") || activeStudyMode !== "Read";
  const showEnglish = quranOptions.includes("english");
  const showUrdu = quranOptions.includes("urdu");
  const showRoman = quranOptions.includes("roman") && showUrdu;
  return (
    <div className={fullSurah ? "surahFlow" : "ayahFlow"}>
      {rows.map((row, index) => {
        if (!row) return null;
        const number = fullSurah ? index + 1 : ayah;
        const selected = number === ayah;
        return (
          <article className={"surahAyah" + (!fullSurah ? " verseStudy" : "") + (selected ? " selected" : "")} id={`quran-${at}-${number}`} key={number}>
            {fullSurah && (
              <button className="surahAyahRef" onClick={() => document.getElementById(`quran-${at}-${number}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                Quran {at}:{number}
              </button>
            )}
            {showArabic && (selected && activeStudyMode !== "Read" ? (
              <VerseStudy
                surah={at}
                ayah={number}
                arabic={row[0]}
                initialWord={loc.study?.word}
                mode={activeStudyMode}
                onVerse={(s, a, word, from) => open({ ...versePlace(book, s, a), study: { word } }, { ...loc, study: { word: from } })}
              />
            ) : (
              <p className="surahArabic" lang="ar" dir="rtl">{row[0]}</p>
            ))}
            {showEnglish && <p lang="en">{row[1]}</p>}
            {showUrdu && <p lang="ur" dir="rtl">{row[2]}</p>}
            {showRoman && <p className="romanUrdu" lang="ur-Latn">{romanUrdu(row[2])}</p>}
          </article>
        );
      })}
    </div>
  );
}

function Reader({
  book,
  books,
  loc,
  open,
  move,
  focused,
  pageColor,
  setPageColor,
  facing = false,
  displaySettings,
  studyMode,
  quranOptions,
  setQuranOptions,
  tafsirId,
  setTafsirId,
  isMarked,
  toggleBookmark,
  shareText,
}) {
  const { vi, at, ayah } = loc,
    v = book.vols[vi],
    kind = book.kind;
  const tafsirBooks = books.filter((candidate) => ["ibn", "text-tafheem"].includes(candidate.id));
  const selectedTafsir = tafsirBooks.find((candidate) => candidate.id === tafsirId) || tafsirBooks[0];
  const [data, set] = useState(null),
    [error, fail] = useState(false),
    [size, resize] = storage("nur.size", 1),
    [lang, choose] = storage("nur.language", "Both");
  const [zoom, setZoom] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const wide = useSpreadWidth();
  const gestures = usePageTurn();
  const readingSize = displaySettings?.size ?? size;
  const readingLanguage = quranOptions.includes("english") && quranOptions.includes("urdu") ? "Both" : quranOptions.includes("english") ? "English" : quranOptions.includes("urdu") ? (quranOptions.includes("roman") ? "Urdu + Roman Urdu" : "Urdu") : "Arabic only";
  const activeStudyMode = quranOptions.includes("words") ? "Words & grammar" : quranOptions.includes("tajweed") ? "Tajweed" : "Read";
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      if (kind === "quran") {
        const chapter = (await quran(ctrl.signal))[at - 1];
        if (!chapter?.[ayah - 1]) throw new Error("Ayah unavailable");
        return chapter;
      }
      if (kind === "digital") return digital(at, ctrl.signal);
      if (kind === "facsimile") return [];
      const db = await volumeDb(book, v, ctrl.signal);
      if (!db) return;
      try {
        return db.exec(
          kind === "imported"
            ? "SELECT page,text,method FROM readings WHERE page=?"
            : kind === "tafsir"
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
  const rtl =
    isQ ||
    v.lang === "ur" ||
    v.lang === "ar" ||
    book.id === "urdu" ||
    (!v.lang && kind === "scan");
  const spread =
    focused && wide && !facing && !isD && book.original !== "tafheem" &&
    document.documentElement.dataset.xr !== "true";
  const index = isD ? data.indexOf(group) : number - min;
  const pageCount = isD ? data.length : max - min + 1;
  const location = (i) => {
    const n = isD ? data[i].first : min + i;
    return verse ? versePlace(book, at, n) : { ...loc, at: n };
  };
  const second = spread && index + 1 < pageCount ? location(index + 1) : null;
  const change = (delta) => {
    const next = index + delta * (spread ? 2 : 1);
    if (delta < 0 && index > 0) return move(location(Math.max(0, next)));
    if (next >= 0 && next < pageCount) return move(location(next));
    if (verse) {
      const n = at + delta;
      if (n < 1 || n > 114) return;
      if (delta > 0) return move(versePlace(book, n, 1));
      const dataForSurah = isD ? digital(n) : quran().then((q) => q[n - 1]);
      dataForSurah.then((prev) => {
        const last = prev.length - 1;
        const i = spread ? last - (last % 2) : last;
        move(versePlace(book, n, isD ? prev[i].first : i + 1));
      });
    } else {
      const nv = book.vols[vi + delta];
      if (nv) {
        const first = nv.first || 1;
        move({
          id: book.id,
          vi: vi + delta,
          at:
            delta > 0
              ? first
              : nv.count - (spread ? (nv.count - first) % 2 : 0),
        });
      }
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
      ? "/quran/ur/" + at + ".webp"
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
            ? at === 114 && index + (second ? 2 : 1) >= pageCount
            : vi === book.vols.length - 1 &&
              index + (second ? 2 : 1) >= pageCount
        }
        onClick={() => change(1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  const details = () => open({ id: "printed", vi: 9, at: 6472 });
  const shareAyah = () => {
    const [arabic, english, urdu] = data[ayah - 1];
    const text = [
      "Quran · " + names[at - 1] + " " + at + ":" + ayah,
      arabic,
      ["Both", "English"].includes(readingLanguage) ? english + " — QuranEnc Rowwad, v1.0.22" : "",
      ["Both", "Urdu"].includes(readingLanguage) ? urdu + " — QuranEnc Muhammad Junagarhi, v1.1.3" : "",
      "https://quran.com/" + at + "/" + ayah,
    ].filter(Boolean).join("\n");
    shareText(text);
  };
  return (
    <>
      {!facing && (
        <>
          <small>
            {verse
              ? isD
                ? "Digital edition · " + v.name
                : "Hafs Uthmani Arabic · QuranEnc"
              : numbered
                ? toc[0]
                : v.name + " · " + (at >= toc[1] ? toc[0] : "Front matter")}
          </small>
          {!spread && pager}
          {focused && (
            <button
              className="readerSettings"
              aria-expanded={showTools}
              onClick={() => setShowTools(!showTools)}
            >
              Reading settings
            </button>
          )}
          <div className="bookTools" hidden={focused && !showTools}>
            {focused && (
              <select
                aria-label="Page color"
                value={pageColor}
                onChange={(e) => setPageColor(e.target.value)}
              >
                {["Follow app", "Paper", "Sepia", "Night"].map((color) => (
                  <option key={color}>{color}</option>
                ))}
              </select>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const n = fold(e.currentTarget.elements.jump.value);
                if (book.original === "tafheem") {
                  const [surah, a] = n.includes(":")
                    ? n.split(":").map(Number)
                    : [parseInt(toc[0]), Number(n)];
                  const idx = v.chapters.findIndex(
                    (c) => parseInt(c[0]) === surah,
                  );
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
                placeholder={
                  verse ? "Ayah" : numbered ? leaf || "Hadith" : "Page"
                }
                inputMode={book.original === "tafheem" ? "text" : "decimal"}
                required
              />
              <button>Go</button>
            </form>
            {isQ ? (
              <select
                aria-label="Translations"
                value={readingLanguage}
                onChange={(e) => {
                  const value = e.target.value;
                  setQuranOptions(value === "Both" ? ["arabic", "english", "urdu"] : value === "English" ? ["arabic", "english"] : value === "Urdu + Roman Urdu" ? ["arabic", "urdu", "roman"] : value === "Urdu" ? ["arabic", "urdu"] : ["arabic"]);
                }}
              >
                {["Both", "English", "Urdu", "Urdu + Roman Urdu", "Arabic only"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            ) : null}
            {kind !== "facsimile" && !scan && (focused || !isQ) && (
              <>
                <button
                  aria-label="Smaller text"
                  onClick={() => resize(Math.max(0.85, size - 0.1))}
                >
                  A−
                </button>
                <button
                  aria-label="Larger text"
                  onClick={() => resize(Math.min(1.6, size + 0.1))}
                >
                  A+
                </button>
              </>
            )}
          </div>
        </>
      )}
      <div
        {...(!facing ? gestures(change, rtl, { edgeTaps: !isQ }) : {})}
        className={
          spread ? "readingSpread" : facing ? "facingPage" : "pageSurface"
        }
        dir={spread ? (rtl ? "rtl" : "ltr") : undefined}
      >
        <div className={spread || facing ? "readingLeaf" : undefined} dir="ltr">
          {(spread || facing) && (
            <small className="leafNumber">
              {verse
                ? names[at - 1] + " · " + at + ":" + digitalTitle
                : numbered
                  ? book.original === "tafheem"
                    ? data[1].split(/\s/)[0]
                    : data[0]
                  : "Page " + at}
            </small>
          )}
          <div
            className={"prose " + (numbered ? "typeset" : "")}
            style={{ "--scale": readingSize }}
          >
            {kind === "imported" ? (
              <>
                {v.onlinePages && (
                  <p>
                    Offline chapter index. Open the online edition to read the
                    page.
                  </p>
                )}
                {(v.poster || v.scanPath) && (
                  <div className="zoom">
                    <button
                      aria-label="Zoom scanned page"
                      onClick={() => setZoom(!zoom)}
                    >
                      <img
                        src={v.poster || v.scanPath + "/" + at + ".jpg"}
                        alt={book.title}
                        className={zoom ? "large" : ""}
                      />
                    </button>
                  </div>
                )}
                {data[2] === "ocr" && (
                  <small>
                    OCR transcription · Check against the original scan
                  </small>
                )}
                {data[1] ? (
                  data[1].split(/\n\s*\n/).map((part, i) => (
                    <p
                      dir="auto"
                      key={i}
                      lang={
                        /[\u0600-\u06ff]/.test(part) && !/[a-zA-Z]/.test(part)
                          ? "ar"
                          : undefined
                      }
                    >
                      {part}
                    </p>
                  ))
                ) : v.poster || v.scanPath || v.onlinePages ? null : (
                  <p>
                    This page has no searchable text. Open the source PDF to
                    view it.
                  </p>
                )}
                <a
                  className="source"
                  href={v.onlinePages ? v.onlinePages + at + "/" : v.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {v.classic
                    ? "Source edition"
                    : v.onlinePages
                      ? "Online edition"
                      : "Source PDF"}{" "}
                  · page {at} ↗
                </a>
              </>
            ) : isQ ? (
              <>
                <div className="ayahActions" role="group" aria-label={"Ayah " + at + ":" + ayah + " actions"}>
                  <button
                    aria-label={"Bookmark ayah " + at + ":" + ayah}
                    aria-pressed={isMarked(loc)}
                    title="Bookmark ayah"
                    onClick={() => toggleBookmark(loc)}
                  >
                    <Bookmark size={19} fill={isMarked(loc) ? "currentColor" : "none"} />
                    <span>{isMarked(loc) ? "Bookmarked" : "Bookmark"}</span>
                  </button>
                  <button
                    aria-label={"Share ayah " + at + ":" + ayah}
                    title="Share ayah"
                    onClick={shareAyah}
                  >
                    <Share2 size={19} />
                    <span>Share</span>
                  </button>
                </div>
                <QuranContent data={data} at={at} ayah={ayah} book={book} loc={loc} activeStudyMode={activeStudyMode} quranOptions={quranOptions} open={open} />
                {tafsirBooks.length > 1 && (
                  <label className="tafsirPicker">
                    Tafsir edition
                    <select
                      aria-label="Tafsir edition"
                      value={selectedTafsir?.id || ""}
                      onChange={(event) => setTafsirId(event.target.value)}
                    >
                      {tafsirBooks.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  className="start"
                  onClick={() =>
                    open(
                      versePlace(
                        selectedTafsir,
                        at,
                        ayah,
                      ),
                    )
                  }
                >
                  Read tafsir <ChevronRight size={16} />
                </button>
                <h3>Original editions · surah opening</h3>
                {books.filter((b) => b.kind === "facsimile").map((b) => (
                  <button
                    key={b.id}
                    className="chapter"
                    onClick={() =>
                      open({
                        id: b.id,
                        vi: 0,
                        at: b.vols[0].chapters[at - 1][1],
                      })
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
                  Verse groups follow the digital edition. Printed notes and
                  wording may differ.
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
                {!spread && !facing && (
                  <small>
                    Tap the middle to zoom. Swipe or tap the outer edges to turn
                    pages.
                  </small>
                )}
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
            <ReportReading
              reference={isQ ? "Quran " + at + ":" + ayah : book.title + " · " + v.id + " · " + at}
              source={isQ ? "https://quran.com/" + at + "/" + ayah : v.url || sourceURL}
            />
          </div>
        </div>
        {second && (
          <Reader
            key={placeKey(second)}
            book={book}
            books={books}
            loc={second}
            open={open}
            move={move}
            facing
            displaySettings={{ size, lang }}
            {...{ studyMode, quranOptions, setQuranOptions, tafsirId, setTafsirId, isMarked, toggleBookmark, shareText }}
          />
        )}
      </div>
      {!facing && pager}
    </>
  );
}
