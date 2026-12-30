import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Wheel from "./Wheel.jsx";
import { setStorage } from "./app-storage.js";
import { usePageTurn } from "./page-turn";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { Translated } from "./QuranTranslation.jsx";
import ReportReading from "./ReportReading.jsx";
import { languages, noTranslation, openSelected, selectedCredit, selectedLink } from "./selected-hadith.js";
import { mainTranslation, searchWords } from "./translations.js";

const key = "nur.selectedHadith";
/** Sound and good hadith with a short explanation, in the reader's language. */
export default function SelectedHadith({ start = "", language, children }) {
  const [lang, setLang] = useState(() => language || readProfilePreference(scoped, key, "") || mainTranslation().lang);
  const [book, setBook] = useState(null), [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState(""), [query, setQuery] = useState(start), [at, setAt] = useState(0);
  const page = useRef(null), gestures = usePageTurn();
  useEffect(() => {
    let active = true;
    setFailed(false);
    openSelected(lang).then((found) => active && setBook(found), () => active && setFailed(true));
    return () => { active = false; };
  }, [lang]);
  const list = useMemo(() => {
    if (!book) return [];
    const reports = topic ? book.reports.filter(({ id }) => book.topics.find((each) => each.id === topic).reports.has(id)) : book.reports;
    if (!query.trim()) return reports;
    if (/^\d+$/.test(query.trim())) return book.reports.filter(({ id }) => id === Number(query));
    return searchWords(reports.map((report) => ({ report, text: [report.title, report.text, report.arabic].join(" ") })), query, Infinity).map(({ report }) => report);
  }, [book, topic, query]);
  useEffect(() => setAt(0), [topic, query]);
  const report = list[Math.min(at, list.length - 1)], edition = book && { lang: book.lang, rtl: book.rtl };
  function changeLanguage(next) {
    // The same report stays open when the other language has it.
    openSelected(next).then(({ reports }) => {
      const all = topic || query ? -1 : reports.findIndex(({ id }) => id === report?.id);
      setAt(Math.max(0, all));
    }).catch(() => {});
    setLang(next);
    setStorage(scoped(key), JSON.stringify(next)).catch(() => window.dispatchEvent(new Event("ilmshelfStorageError")));
  }
  function move(step) {
    if (!list[at + step]) return;
    setAt(at + step);
    page.current.scrollTop = 0;
  }
  return (
    <main className="library hadith selectedHadith" ref={page}>
      <div className="hadithHead"><h1>Hadith library</h1></div>
      {children}
      <div className="translationSelects">
        <Wheel aria-label="Hadith language" value={lang} onChange={(e) => changeLanguage(e.target.value)}>
          {languages.map((each) => <option key={each.lang} value={each.lang} data-note={each.name === each.language ? undefined : each.language}>{each.name}</option>)}
        </Wheel>
        <Wheel aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {book?.topics.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Wheel>
      </div>
      <label className="search">
        <Search size={18} />
        <input dir="auto" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Number or words" aria-label="Search selected hadith" />
      </label>
      {failed ? <p role="alert">The selected hadith couldn’t be opened. Check that the library is included in this build.</p>
        : !book ? <p>Opening…</p>
        : !report ? <p>No matching hadith in this language.</p> : <>
          <div className="paging">
            <button aria-label="Previous hadith" disabled={at === 0} onClick={() => move(-1)}><ChevronLeft /></button>
            <div><b>Hadith {report.id}</b><small>{at + 1} of {list.length.toLocaleString("en")}</small></div>
            <button aria-label="Next hadith" disabled={at >= list.length - 1} onClick={() => move(1)}><ChevronRight /></button>
          </div>
          <div className="pageSurface hadithPageSurface" {...gestures(move, true)}>
            {report.title && <Translated edition={edition} as="h2">{report.title}</Translated>}
            <p lang="ar" dir="rtl">{report.arabic}</p>
            {book.lang !== "ar" && (report.text ? <Translated edition={edition} className="selectedText">{report.text}</Translated> : <p>{noTranslation}</p>)}
            <Translated edition={edition} className="selectedGrade">{report.grade + " " + report.reference}</Translated>
            {report.explanation && <details className="panel"><summary>Explanation</summary><Translated edition={edition} className="selectedText">{report.explanation}</Translated></details>}
            {report.lessons && <details className="panel"><summary>What it teaches</summary><Translated edition={edition} className="selectedText">{report.lessons}</Translated></details>}
            <ReportReading reference={"Selected hadith " + report.id + " · " + book.lang} source={selectedLink(book.lang, report.id)} />
          </div>
          <div className="provenance">
            {selectedCredit(book)} · Texts, gradings and explanations as published. Some languages have fewer hadith.{" "}
            <a href={selectedLink(book.lang, report.id)} target="_blank" rel="noreferrer">Open the source ↗</a>
          </div>
        </>}
    </main>
  );
}
