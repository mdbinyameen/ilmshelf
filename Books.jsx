import excludedEditions from "./excluded-editions.json";
import ReportReading from "./ReportReading.jsx";
import { setStorage } from "./app-storage.js";
import VerseStudy, { coloured, ColourKey } from "./VerseStudy";
import { useSpreadWidth, usePageTurn } from "./page-turn";
import ScanPage from "./ScanPage.jsx";
import { scoped } from "./profiles.js";
import { readProfilePreference } from "./preferences.js";
import React, { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  BookOpen,
  BookOpenText,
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
  Check,
  List,
  Settings2,
} from "lucide-react";
import { get, fold } from "./database";
import { digital, quran, volumeDb, versePlace } from "./library-data";
import { Translation } from "./Learning";
import links from "./tafsir-links.json";
import names from "./tools/surah-names.json";
import page6472 from "./tools/6472.txt?raw";
import QuranHome from "./QuranHome.jsx";
import GlassBar from "./GlassBar.jsx";
import MyPdfs, { FindBooks, FindLink } from "./MyPdfs.jsx";
import { PaperBook } from "./PaperReader.jsx";
import { canReadOnPaper, paperSource } from "./paper-source.js";
import { Urdu, urduText } from "./Urdu.jsx";
import LibraryDownloads from "./LibraryDownloads.jsx";
import { useTajweed } from "./QuranText.jsx";
import QuranBook from "./QuranBook.jsx";
import QuranScroll from "./QuranScroll.jsx";
import "./books.css";
import "./quran.css";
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
            <Preview text={hit.preview} />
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
                <Preview text={hit.preview} />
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
  openStories,
  openLearning,
}) {
  const [finding, find] = useState(false);
  const [paper, setPaper] = useState(null); // the text book open in the paper reader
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
  const [fullPage, setFullPage] = useState(false);
  useEffect(() => setFullPage(false), [wide, desktop, loc?.id, !!loc?.at]);
  const bookColor = storage("nur.pageColor", "Paper");
  const quranColor = storage("nur.quranPageColor", "Follow app");
  const [quranOptions, setQuranOptions] = storage("nur.quranOptions", ["ayah", "english", "urdu"]);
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
  // Unfolded, books open as pages beside the rail. Full page hides everything around them.
  const full = Boolean(book && loc?.at && fullPage);
  const focused = full || Boolean(book && loc?.at && wide && !desktop);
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
  // Whole-surah reading: facing pages when unfolded, otherwise one running text.
  const whole = quranReading && wholeSurah(quranOptions, focused && wide);
  const bookPages = whole && focused && wide;
  const surahText = whole && !bookPages;
  const tafsirBooks = books.filter((candidate) => ["ibn", "text-tafheem"].includes(candidate.id));
  // "both", or the id of one of them.
  const selectedTafsirs = tafsirId === "both" ? tafsirBooks : tafsirBooks.filter(({ id }) => id === tafsirId).concat(tafsirBooks).slice(0, 1);
  const bookbar = book && (
    <div className="bookbar">
      <button onClick={goBack} aria-label={quranReading ? "Back" : undefined}>
        <ArrowLeft size={quranReading ? 22 : 18} />
        {!quranReading && (history.length || initialPlace
          ? "Back"
          : reference
            ? "Back to ayah " + reference.split("/").pop()
            : "Books")}
      </button>
      {quranReading && <strong>{names[loc.at - 1]}</strong>}
      {loc.at && (
        <>
          <button aria-label="Index" title="Index" onClick={() => open({ id: book.id, vi: loc.vi })}>
            {quranReading ? <List size={22} /> : <LibraryBig size={18} />}
            {!quranReading && "Index"}
          </button>
          <button
            aria-label={full ? "Exit full page" : "Full page"}
            title={full ? "Exit full page" : "Full page"}
            aria-pressed={full}
            onClick={() => setFullPage(!full)}
          >
            {full ? <Minimize size={18} /> : <Maximize size={18} />}
            {!quranReading && (full ? "Exit full page" : "Full page")}
          </button>
          {canReadOnPaper(book, book.vols[loc.vi]) && (
            <button aria-label={quranReading ? "Surah as a book" : "Read on paper"} title={quranReading ? "Surah as a book" : "Read on paper"}
              onClick={() => setPaper({ source: paperSource(book, loc.vi), start: loc, last: loc })}>
              <BookOpenText size={20} />
            </button>
          )}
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
        (focused ? " fullPageReader" : "") +
        (focused && !full ? " besideRail" : "")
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
          <LibraryDownloads manage />
        </>
      ) : !books.length ? (
        <p className="placeholder" aria-live="polite">
          Opening books…
        </p>
      ) : !book && finding ? (
        <FindBooks books={books} back={() => { find(false); main.current.scrollTop = 0; }} />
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
                    (b) =>
                      (["numbered", "scan"].includes(b.kind) && b.id !== "text-tafheem") ||
                      (b.kind === "imported" && !b.collection) ||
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
                <button className="storiesLink" onClick={() => openStories("seerah")}>Open the seerah timeline</button>
              )}
              {shelf === "Stories of the Sahaba" && (
                <button className="storiesLink" onClick={() => openStories("sahabah")}>Open the stories of 29 companions</button>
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
                  {showAll && books.some((b) => b.collection === "Prophetic history") && <h3>Prophetic history</h3>}
                  {books
                    .filter((b) => b.collection === "Prophetic history")
                    .map((b) => row(b, { id: b.id }, b.desc))}
                  {!showAll && (
                    <button className="storiesLink" onClick={() => openStories("prophets")}>Open the stories of the 25 prophets</button>
                  )}
                </div>
              )}
              {showAll && <LibraryDownloads manage />}
              {showAll && <MyPdfs books={books} find={() => { find(true); main.current.scrollTop = 0; }} />}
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
            <div className={"quranToolbar" + (quranTab(quranOptions) === "Read" ? "" : " withLanguages")}>
              {bookbar}
              <QuranView options={quranOptions} setOptions={setQuranOptions} wide={focused && wide} tafsirs={tafsirBooks} chosenTafsirs={selectedTafsirs} setTafsir={setTafsirId} />
            </div>
          ) : bookbar}
          {book.kind !== "quran" && <h2>{book.title}</h2>}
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
          {loc.at ? (
            <Reader
              key={bookPages || surahText ? (bookPages ? "pages/" : "text/") + loc.at : placeKey(loc)}
              {...{
                bookPages,
                surahText,
                keepPlace: (ayah) => setLoc((old) => ({ ...old, ayah })),
                book,
                books,
                loc,
                open,
                move,
                focused,
                pageColor,
                setPageColor,
                quranOptions,
                setQuranOptions,
                selectedTafsirs,
                readAsBook: (edition, start) => setPaper({ title: edition.title, source: paperSource(edition, start.vi), start }),
                isMarked,
                toggleBookmark,
                shareText,
              }}
            />
          ) : book.kind === "quran" ? (
            <QuranIndex {...{ book, last, pins, open, openLearning }} />
          ) : (
            <Index {...{ book, loc, move, open }} />
          )}
          {paper && (
            <PaperBook title={paper.title || book.title} source={paper.source} start={paper.start}
              onPlace={(place) => { if (paper.title) return; /* the tafsir beside an ayah */ paper.last = place; save({ ...place, title: book.title }); }}
              isMarked={isMarked} toggleMark={toggleBookmark}
              close={() => { setPaper(null); if (paper.last && placeKey(paper.last) !== placeKey(loc)) move(paper.last); }} />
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
function QuranIndex({ book, last, pins, open, openLearning }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState([]);
  const list = React.useMemo(() => [book], [book]);
  useEffect(() => {
    quran().then(setRows).catch(() => {});
  }, []);
  return (
    <QuranHome
      {...{ rows, last, pins, open, openLearning, query, setQuery }}
      search={<Filter value={query} set={setQuery} placeholder="Surah, 2:255 or a word" />}
      jump={/^\d+:\d+$/.test(query) && <JumpVerse query={query} open={open} />}
      results={query.trim() && <Results books={list} query={query} open={open} />}
    />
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
// The Arabic is always shown. Urdu letters or Roman Urdu is a setting in Profiles.
const quranTabs = { Read: "read", Translate: null, Words: "words", Tafsir: "tafsir" };
const languages = ["english", "urdu"];
const hasLanguage = (options) => languages.some((language) => options.includes(language));
/** Which tab the saved options stand for. With no language chosen there is nothing to translate. */
const quranTab = (options) =>
  Object.keys(quranTabs).find((tab) => quranTabs[tab] && options.includes(quranTabs[tab])) || (hasLanguage(options) ? "Translate" : "Read");
const showTab = (options, tab) => [
  ...options.filter((item) => !Object.values(quranTabs).includes(item)),
  ...(quranTabs[tab] ? [quranTabs[tab]] : hasLanguage(options) ? [] : languages),
];
// Words and tafsir need one ayah at a time. Unfolded, a surah opens as a book unless one ayah is chosen.
const wholeSurah = (options, wide) =>
  ["Read", "Translate"].includes(quranTab(options)) && (wide ? !options.includes("oneAyah") : options.includes("fullSurah"));
const Preview = ({ text }) => /[ٹڈڑںےہ]/.test(text)
  ? <Urdu as="span">{text.replace(/\[\d+\]/g, "")}</Urdu>
  : <span dir="auto">{text}</span>;
/** The only place that chooses how the Quran looks. */
function QuranView({ options, setOptions, wide, tafsirs, chosenTafsirs, setTafsir }) {
  const tab = quranTab(options), surah = wholeSurah(options, wide);
  const toggle = (option) => setOptions(options.includes(option) ? options.filter((item) => item !== option) : [...options, option]);
  // One tafsir always stays chosen.
  function toggleTafsir(id) {
    if (!chosenTafsirs.some((tafsir) => tafsir.id === id)) setTafsir("both");
    else if (chosenTafsirs.length > 1) setTafsir(tafsirs.find((tafsir) => tafsir.id !== id).id);
  }
  function show(whole) {
    const base = (["Read", "Translate"].includes(tab) ? options : showTab(options, "Read")).filter((item) => !["ayah", "fullSurah", "oneAyah"].includes(item));
    setOptions([...base, whole ? "fullSurah" : "ayah", ...(whole ? [] : ["oneAyah"])]);
  }
  return (
    <>
      <div className="quranView" role="group" aria-label="Quran study mode">
        <GlassBar className="ayahOrSurah" role="group" aria-label="Show" chosen={surah ? 1 : 0}>
          {["Ayah", "Surah"].map((label, i) => (
            <button key={label} aria-label={i ? "Full surah" : "Ayah mode"} aria-pressed={surah === Boolean(i)} onClick={() => show(Boolean(i))}>{label}</button>
          ))}
        </GlassBar>
        <button className="tajweedSwitch" role="switch" aria-checked={options.includes("tajweed")} onClick={() => toggle("tajweed")}>Tajweed <i aria-hidden="true" /></button>
      </div>
      <GlassBar className="glassTabs quranModes" role="group" aria-label="Reading, translation, words or tafsir" chosen={Object.keys(quranTabs).indexOf(tab)}>
        {Object.keys(quranTabs).map((name) => (
          <button key={name} aria-label={name === "Words" ? "Words & grammar" : name} aria-pressed={tab === name} onClick={() => setOptions(showTab(options, name))}>{name}</button>
        ))}
      </GlassBar>
      {tab !== "Read" && (
        <div className="languageOptions" role="group" aria-label={tab === "Tafsir" ? "Tafsir language" : "Languages"}>
          {(tab === "Tafsir" ? tafsirs.map(({ id }) => [id, id === "ibn" ? "English" : "Urdu", chosenTafsirs.some((tafsir) => tafsir.id === id), () => toggleTafsir(id)])
            : languages.map((language) => [language, language === "english" ? "English" : "Urdu", options.includes(language), () => toggle(language)]))
            .map(([key, label, on, choose]) => (
              <button key={key} aria-pressed={on} onClick={choose}>{on && <Check size={18} strokeWidth={2.4} />}{label}</button>
            ))}
        </div>
      )}
    </>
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
// Printed notes on 94:5-6 begin partway through the group.
const ibnText = (group, at, ayah) =>
  at === 94 && [5, 6].includes(ayah) ? group.text.slice(group.text.indexOf("Ease after Difficulty")) : group.text;
/** The commentary on one ayah, read inside the Quran. */
function AyahTafsir({ edition, at, ayah, open, readAsBook }) {
  const [found, set] = useState(null);
  useEffect(() => {
    if (!edition) return;
    const ctrl = new AbortController();
    async function load() {
      if (edition.id === "ibn") {
        const group = (await digital(at, ctrl.signal)).find(({ first, last }) => first <= ayah && ayah <= last);
        return { text: ibnText(group, at, ayah), first: group.first, last: group.last };
      }
      const place = versePlace(edition, at, ayah);
      const db = await volumeDb(edition, edition.vols[place.vi], ctrl.signal);
      if (!db) return null;
      try {
        return { urdu: db.exec("SELECT urdu FROM readings WHERE rowid=?", [place.at])[0].values[0][0].replace(/^\d+:\d+\s*/, "") };
      } finally {
        db.close();
      }
    }
    set(null);
    load().then((value) => !ctrl.signal.aborted && set(value)).catch(() => !ctrl.signal.aborted && set({ failed: true }));
    return () => ctrl.abort();
  }, [edition, at, ayah]);
  if (!edition) return null;
  return (
    <section className="ayahTafsir">
      <h3>{edition.title}</h3>
      {readAsBook && <button className="readOnPaper" onClick={() => readAsBook(edition, versePlace(edition, at, ayah))}><BookOpenText size={18} /> Read as a book</button>}
      {!found ? <p>Opening…</p> : found.failed ? <p>This tafsir could not be opened.</p> : (
        <>
          {found.last > found.first && <small>On ayahs {found.first}–{found.last}</small>}
          {found.urdu !== undefined
            ? found.urdu.split(/\n\n+/).filter((part) => part.trim()).map((part, i) => <Urdu key={i}>{part}</Urdu>)
            : <Paragraphs text={found.text} />}
          <button className="start" onClick={() => open(versePlace(edition, at, ayah))}>Open in {edition.title} <ChevronRight size={16} /></button>
        </>
      )}
    </section>
  );
}
function QuranContent({ data, at, ayah, book, loc, tab, tajweed, quranOptions, open }) {
  const [arabic, english, urdu] = data[ayah - 1];
  const words = tab === "Words";
  const colours = useTajweed(at, tajweed && !words)?.[ayah - 1]?.[0];
  return (
    <div className="surahAyah verseStudy">
      {words ? (
        <VerseStudy
          surah={at}
          ayah={ayah}
          arabic={arabic}
          initialWord={loc.study?.word}
          tajweed={tajweed}
          english={quranOptions.includes("english")}
          urdu={quranOptions.includes("urdu")}
          onVerse={(s, a, word, from) => open({ ...versePlace(book, s, a), study: { word } }, { ...loc, study: { word: from } })}
        />
      ) : <p className="surahArabic" lang="ar" dir="rtl">{colours?.length ? coloured(colours) : arabic}</p>}
      {colours?.length > 0 && <ColourKey segments={colours} />}
      {tab === "Translate" && quranOptions.includes("english") && <p lang="en">{english}</p>}
      {tab === "Translate" && quranOptions.includes("urdu") && <Urdu>{urdu}</Urdu>}
    </div>
  );
}

function Reader({
  bookPages = false,
  surahText = false,
  keepPlace,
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
  quranOptions,
  setQuranOptions,
  selectedTafsirs,
  readAsBook,
  isMarked,
  toggleBookmark,
  shareText,
}) {
  const { vi, at, ayah } = loc,
    v = book.vols[vi],
    kind = book.kind;
  const tab = quranTab(quranOptions), tajweed = quranOptions.includes("tajweed");
  // The languages on screen. Reading alone keeps the choice for later.
  const shownOptions = tab === "Read" ? quranOptions.filter((item) => !languages.includes(item)) : quranOptions;
  const [data, set] = useState(null),
    [error, fail] = useState(false),
    [size, resize] = storage("nur.size", 1),
    [lang, choose] = storage("nur.language", "Both");
  const [zoom, setZoom] = useState(false);
  const [basmala, setBasmala] = useState("");
  const [showTools, setShowTools] = useState(false);
  const wide = useSpreadWidth();
  const gestures = usePageTurn();
  const readingSize = displaySettings?.size ?? size;
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      if (kind === "quran") {
        const chapters = await quran(ctrl.signal);
        const chapter = chapters[at - 1];
        setBasmala(chapters[0][0][0]);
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
    focused && wide && !facing && !verse && book.original !== "tafheem" &&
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
  const settings = (
    <>
          {(focused || isQ) && (
            <button
              className="readerSettings"
              aria-expanded={showTools}
              onClick={() => setShowTools(!showTools)}
            >
              <Settings2 size={18} /> Reading settings
            </button>
          )}
          <div className="bookTools" hidden={(focused || isQ) && !showTools}>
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
  );
  const shareAyah = (ayah) => {
    const [arabic, english, urdu] = data[ayah - 1];
    const text = [
      "Quran · " + names[at - 1] + " " + at + ":" + ayah,
      arabic,
      shownOptions.includes("english") ? english + " — QuranEnc Rowwad, v1.0.22" : "",
      shownOptions.includes("urdu") ? urduText(urdu) + " — QuranEnc Muhammad Junagarhi, v1.1.3" : "",
      "https://quran.com/" + at + "/" + ayah,
    ].filter(Boolean).join("\n");
    shareText(text);
  };
  if (bookPages || surahText) {
    const View = bookPages ? QuranBook : QuranScroll;
    return (
      <>
        {settings}
        <View
          rows={data}
          options={shownOptions}
          size={size}
          turnSurah={(delta) => {
            const n = at + delta;
            if (n < 1 || n > 114) return;
            if (delta > 0 || surahText) return move(versePlace(book, n, 1));
            quran().then((all) => move(versePlace(book, n, all[n - 1].length)));
          }}
          bookmark={toggleBookmark}
          share={shareAyah}
          study={(n, name) => {
            setQuranOptions(showTab(quranOptions, name));
            move(versePlace(book, at, n));
          }}
          {...(bookPages ? { gestures, goTo: goto } : { keepPlace })}
          {...{ basmala, at, ayah, isMarked }}
        />
      </>
    );
  }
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
          {settings}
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
                    OCR transcription · Check against a printed copy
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
                    <Bookmark size={21} fill={isMarked(loc) ? "currentColor" : "none"} />
                  </button>
                  <button
                    aria-label={"Share ayah " + at + ":" + ayah}
                    title="Share ayah"
                    onClick={() => shareAyah(ayah)}
                  >
                    <Share2 size={21} />
                  </button>
                </div>
                <QuranContent data={data} at={at} ayah={ayah} book={book} loc={loc} {...{ tab, tajweed, quranOptions, open }} />
                {tab === "Tafsir" && selectedTafsirs.map((edition) => <AyahTafsir key={edition.id} edition={edition} at={at} ayah={ayah} open={open} readAsBook={readAsBook} />)}
                {["Read", "Translate"].includes(tab) && books.some((b) => b.kind === "facsimile") && (
                  <>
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
                )}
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
                  text={ibnText(group, at, ayah)}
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
                        <Urdu key={i}>{text}</Urdu>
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
                        title={book.title + ", " + v.name}
                        page={at}
                        preview={photo}
                        books={books}
                        goTo={goto}
                        second={facing}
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
                {v.lang === "en" && <FindLink title={book.title} />}
              </>
            ) : null}
            <ReportReading
              reference={isQ ? "Quran " + at + ":" + ayah : book.title + " · " + v.id + " · " + at}
              source={isQ ? "https://quran.com/" + at + "/" + ayah : scan ? undefined : v.url}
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
            {...{ quranOptions, setQuranOptions, selectedTafsirs, readAsBook, isMarked, toggleBookmark, shareText }}
          />
        )}
      </div>
      {!facing && pager}
    </>
  );
}
