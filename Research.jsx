import { Urdu } from "./Urdu.jsx";
import { publicForm, support } from "./ProblemReport.jsx";
import { Parallel } from "./Learning";
import React, { lazy, Suspense, useState, useEffect, useMemo, useRef } from "react";
import { ArrowLeft, BookOpen, Search } from "lucide-react";
import { Meaning, SecondMeaning, Translated, useTranslationsKey } from "./QuranTranslation.jsx";
import { isUsual, mainTranslation, searchTranslation, searchWords, secondTranslation } from "./translations.js";
import { noTranslation, openSelected, selectedCredit } from "./selected-hadith.js";
import { quran } from "./library-data";
import { quranMarks } from "./quran-marks.js";
import { usePdfs } from "./my-pdfs.js";
import PrayerTimesNow from "./PrayerTimesNow.jsx";
import { askedPrayers } from "./prayer-question.js";
const lang = (t) =>
  /[\u0600-\u06ff]/.test(t) ? (/[ٹڈڑںےہ]/.test(t) ? "ur" : "ar") : "en";
// Quotations come in several languages. Urdu follows the reader's choice of script.
const Quote = ({ as: Tag = "p", text, ...rest }) => lang(text) === "ur"
  ? <Urdu as={Tag} {...rest}>{text}</Urdu>
  : <Tag dir="auto" lang={lang(text)} {...rest}>{lang(text) === "ar" ? quranMarks(text) : text}</Tag>;
/** One piece of a search result, or the same ayah in the reader's own translation when `verse` is given. */
function Passage({ verse, text, as = "p" }) {
  const language = lang(text);
  return !verse || language === "ar" ? <Quote as={as} text={text} /> : language === "ur" && secondTranslation() ? <SecondMeaning as={as}>{verse[2]}</SecondMeaning> : <Meaning as={as}>{verse[1]}</Meaning>;
}
const PdfReader = lazy(() => import("./MyPdfs.jsx").then((module) => ({ default: module.PdfReader })));
// Kept between visits. Starting it again would load the language model again.
let engine;
const start = () => (engine ??= new Worker(new URL("./research-worker.js", import.meta.url), { type: "module" }));
const stop = () => { engine?.terminate(); engine = undefined; };
/** A question that found no good answer helps to improve the search. Nothing is sent by itself. */
function SendQuestion({ question }) {
  return (
    <details className="sendQuestion">
      <summary>Not the answer you need? Send this question</summary>
      <p>It helps us improve the search. You see the message before it is sent. We do not give rulings.</p>
      <a href={"mailto:" + support + "?" + new URLSearchParams({ subject: "IlmShelf question", body: question }).toString().replace(/\+/g, "%20")}>Send privately by email</a>
      <a href={publicForm("question", question)} target="_blank" rel="noreferrer">Post on GitHub, where anyone can read it</a>
    </details>
  );
}

export default function Research({
  exit,
  initial = "All",
  back = "Back",
  query = "",
  focusHeading = false,
  openBooks,
}) {
  const [q, set] = useState(query),
    [data, show] = useState(null),
    [choice, filter] = useState(initial),
    [offset, page] = useState(0),
    [retry, again] = useState(0);
  const heading = useRef(null), box = useRef(null);
  useEffect(() => {
    if (focusHeading) (query ? heading : box).current?.focus();
  }, [focusHeading]);
  const worker = useRef(),
    serial = useRef(0);
  const { files, details, texts } = usePdfs();
  const [reading, open] = useState(null);
  const pdfs = Object.fromEntries(Object.keys(files || {}).filter((id) => texts[id]?.withText).map((id) => [id, details[id]?.name || "My book"]));
  const pdfVersion = JSON.stringify(Object.entries(pdfs).map(([id, name]) => [id, name, texts[id].read]));
  useEffect(() => {
    const w = worker.current = start();
    w.onmessage = (e) => {
      if (e.data.request === serial.current) show(e.data);
    };
    w.onerror = () => { stop(); show({ error: true }); };
    return () => { w.onmessage = w.onerror = null; };
  }, [retry]);
  useEffect(() => {
    const request = ++serial.current;
    show(null);
    if (!q.trim()) return;
    const t = setTimeout(
      () =>
        worker.current.postMessage({
          query: q,
          request,
          offset,
          pdfs,
          pdfVersion,
        }),
      300,
    );
    return () => clearTimeout(t);
  }, [q, offset, retry, pdfVersion]);
  // The search reads the English and Urdu that it was made for. Verses are shown in the reader's own translations.
  const translation = useTranslationsKey(), own = !isUsual();
  const [verses, setVerses] = useState(null), [selected, setSelected] = useState(null);
  useEffect(() => {
    if (own) quran().then(setVerses).catch(() => {});
    if (mainTranslation().lang !== "en") openSelected(mainTranslation().lang).then(setSelected).catch(() => {});
  }, [translation]);
  const ownVerse = (source) => {
    const [, surah, ayah] = own && /^Quran · (\d+):(\d+)$/.exec(source) || [];
    return surah && verses?.[surah - 1]?.[ayah - 1];
  };
  // The search index holds only the first English and Urdu translations. The reader's others are searched word by word.
  const inTranslation = useMemo(() => !verses ? [] : [[mainTranslation(), 1], [secondTranslation(), 2]]
    .filter(([edition]) => edition && !["english_rwwad", "urdu_junagarhi"].includes(edition.key))
    .map(([edition, column]) => ({ edition, found: searchTranslation(verses, q, column) })).filter(({ found }) => found.length), [verses, q]);
  const inSelected = useMemo(() => selected ? searchWords(selected.reports, q) : [], [selected, q]);
  const rows =
    data?.results?.filter((x) => choice === "All" || x.key === choice) || [];
  const mine = choice === "All" || choice === "My books" ? data?.mine || [] : [];
  const reveal = (id) => {
    const element = document.getElementById("source-" + id);
    if (!element) return;
    element.open = true;
    element.scrollIntoView({ block: "start" });
    element.querySelector("summary").focus({ preventScroll: true });
  };
  const search = (text) => {
    page(0);
    set(text);
  };
  return (
    <main className="library research">
      {back && (
        <button onClick={exit}>
          <ArrowLeft size={16} />
          {back}
        </button>
      )}
      <h1 ref={heading} tabIndex={-1}>
        Smart search
      </h1>
      <label className="search">
        <Search size={18} />
        <input
          ref={box}
          dir="auto"
          type="search"
          aria-label="Search the library"
          placeholder="Search the library"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {openBooks && q.trim() && (
        <button className="start" onClick={() => openBooks(q.trim())}>
          Search book pages offline
        </button>
      )}
      <div className="filters">
          {["All", "Quran", "Hadith", "Tafsir", ...(Object.keys(pdfs).length ? ["My books"] : [])].map((x) => (
            <button
              key={x}
              aria-pressed={choice === x}
              className={choice === x ? "active" : ""}
              onClick={() => {
                filter(x);
                page(0);
              }}
            >
              {x}
            </button>
          ))}
      </div>
      {!q.trim() ? (
        <>
          <p>
            Ask a question in English, Urdu, Roman Urdu or Arabic. Answers are quoted from the Quran, Hadith and Tafsir on this device.
          </p>
          {[
            "Can I shorten my prayers while travelling?",
            "How should I treat my parents?",
            "What should I do when I feel sad?",
            "سفر میں نماز قصر",
          ].map((s) => (
            <button key={s} className="item" onClick={() => search(s)}>
              <Search size={17} />
              <span>{s}</span>
            </button>
          ))}
        </>
      ) : !data ? (
        <>{choice === "All" && <PrayerTimesNow query={q} />}<p aria-live="polite">Searching offline…</p></>
      ) : data.error ? (
        <button onClick={() => again(retry + 1)}>
          Unable to search · Retry
        </button>
      ) : !rows.length && !mine.length && !inTranslation.length && !data.answer?.fact && !data.answer?.events?.length ? (
        <><p role="status">No matches. Try fewer keywords or a different language.</p><SendQuestion question={q} /></>
      ) : (
        <>
          {data.searched && <p role="status">Searched for <b>{data.searched}</b></p>}
          {choice === "All" && <PrayerTimesNow query={askedPrayers(q) ? q : data.searched || q} />}
          {data.answer && choice === "All" && (data.answer.fact || data.answer.points.length > 0 || data.answer.events?.length > 0 || mine.length > 0 || !(askedPrayers(q) || askedPrayers(data.searched || q))) && (
            <section className="digest answer" aria-live="polite" aria-busy={Boolean(data.refining)}>
              <h2>{data.answer.fact || data.answer.points.length ? data.topic || "What the sources say" : mine.length ? "Found in your books" : data.refining ? "Reading the sources…" : "No direct answer found"}</h2>
              {data.answer.fact && <p className="answerFact">{data.answer.fact}</p>}
              {!data.answer.fact && !data.answer.points.length && (
                <p className="answerNote">{mine.length ? "The library has no direct answer. The pages from your own files are below." : "No passage here answers this directly. The closest matches are below."}</p>
              )}
              <ol>
                {data.answer.points.map((point) => (
                  <li key={point.id} className={"answerPoint " + point.kind.toLowerCase()}>
                    <Passage as="blockquote" verse={ownVerse(point.source)} text={point.quote.replace(/\[\d+\]/g, "").replace(/([:;])(?=[A-Z"])/g, "$1 ")} />
                    <button className="citation" onClick={() => reveal(point.id)}>
                      {point.source}
                      {point.grade && <span className="grade">{point.grade}</span>}
                    </button>
                  </li>
                ))}
              </ol>
              {data.answer.events?.length > 0 && (
                <div className="answerEvents">
                  <h3>In history</h3>
                  <ul>
                    {data.answer.events.map((event) => (
                      <li key={event.when + event.text}>
                        <b>{event.when}</b> {event.title && event.title + ": "}{event.text}
                        <small>{event.url ? <a href={event.url} target="_blank" rel="noreferrer">{event.source}</a> : event.source}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(data.answer.fact || data.answer.points.length > 0) && <small>
                {data.answer.fact ? "This summary was written for IlmShelf. No scholar has reviewed it, and it is not a fatwa. Any quotations are exact." : "These are exact quotations, not a fatwa."} Open a source to read it in full, and ask a scholar about your own situation.
              </small>}
            </section>
          )}
          {!data.refining && !offset && choice === "All" && <SendQuestion question={q} />}
          <div className="sources">
            {["All", "Quran"].includes(choice) && !offset && inTranslation.map(({ edition, found }) => (
              <div key={edition.key}>
                <h3>Quran in {edition.name}</h3>
                {found.map(({ surah, ayah, arabic, text }) => (
                  <details key={surah + ":" + ayah}>
                    <summary><small>Quran · {surah}:{ayah}</small><Translated edition={edition} as="span">{text}</Translated></summary>
                    <Quote text={arabic} />
                    <Translated edition={edition}>{text}</Translated>
                  </details>
                ))}
              </div>
            ))}
            {inSelected.length > 0 && ["All", "Hadith"].includes(choice) && !offset && (
              <div>
                <h3>Hadith in {mainTranslation().name}</h3>
                {inSelected.map(({ id, title, arabic, text, grade, reference }) => (
                  <details key={id}>
                    <summary><small>Selected hadith · {id}</small><Meaning as="span">{title}</Meaning></summary>
                    <Quote text={arabic} />
                    {text ? <Meaning>{text}</Meaning> : <p>{noTranslation}</p>}
                    <Meaning as="small">{grade} {reference}</Meaning>
                    <p><small>{selectedCredit(selected)}</small></p>
                  </details>
                ))}
              </div>
            )}
            {mine.length > 0 && (
              <div>
                <h3>From your books</h3>
                <p className="answerNote">Your own files. IlmShelf has not checked them.</p>
                {mine.map((r) => (
                  <details key={r.id} id={"source-" + r.id}>
                    <summary>
                      <small>{r.source}</small>
                      <Quote as="span" text={r.preview} />
                    </summary>
                    <Quote text={r.body} />
                    <button className="start" onClick={() => open(r.pdf)}><BookOpen size={17} /> Open page {r.pdf.page}</button>
                  </details>
                ))}
              </div>
            )}
            {rows.map(
              ({ key, total, rows }) =>
                rows.length > 0 && (
                  <div key={key}>
                    <h3>
                      {key}
                    </h3>
                    {rows.map((r) => (
                      <details key={r.id} id={"source-" + r.id}>
                        <summary>
                          <small>{r.source}{r.grade && <span className={"grade" + (/weak/.test(r.grade) ? " weak" : "")}>{r.grade}</span>}</small>
                          <Passage as="span" verse={ownVerse(r.source)} text={r.preview.replace(/\[\d+\]/g, "")} />
                        </summary>
                        <p className="sourceTitle" dir="auto">{r.title}</p>
                        {r.info && <p dir="auto">{r.info}</p>}
                        {key === "Tafsir" && <Parallel source={r.source} />}
                        {r.body.split(/\n\s*\n/).map((text, i) => (
                          <Passage key={i} verse={ownVerse(r.source)} text={text} />
                        ))}
                        {r.url && (
                          <a href={r.url} target="_blank" rel="noreferrer">
                            Original source ↗
                          </a>
                        )}
                      </details>
                    ))}
                  </div>
                ),
            )}
            <div className="paging">
              <button disabled={!offset} onClick={() => page(offset - 12)}>
                Previous
              </button>
              <small>Page {offset / 12 + 1}</small>
              <button
                disabled={!rows.some((x) => x.total > offset + 12)}
                onClick={() => page(offset + 12)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
      {reading && <Suspense><PdfReader key={reading.id + reading.page} id={reading.id} start={reading.page} close={() => open(null)} /></Suspense>}
    </main>
  );
}
