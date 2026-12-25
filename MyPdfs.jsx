import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowUpRight, BookOpen, Check, ChevronRight, Ellipsis, FilePlus2, Search } from "lucide-react";
import { fold } from "./text-normalization.js";
import { addPdf, canAddPdf, cancelAdding, describePdf, findBook, megabytes, removePdf, usePdfs } from "./my-pdfs.js";
import { PaperPdf } from "./PaperReader.jsx";
import sizes from "./scan-sizes.json";
import "./my-pdfs.css";

/** The printed volume that a PDF is, if it is one the library knows. */
export function volumeOf(books, id) {
  for (const book of books) {
    const volume = book.vols?.find((each) => each.id === id);
    if (volume) return { book, volume, title: book.title + (book.vols.length > 1 ? ", " + volume.name : "") };
  }
}
// Under copyright and not in the library. A copy that the reader adds opens in My PDFs.
const wanted = ["Tadabbur-i-Quran, Amin Ahsan Islahi · Urdu", "Tadabbur-i-Quran, Amin Ahsan Islahi · English"];
const search = (title) => findBook(/urdu/i.test(title) ? title : title + " Urdu");
export const FindLink = ({ title, children = "Find this book", ...rest }) => (
  <a className="findBook" href={search(title)} target="_blank" rel="noreferrer" {...rest}>{children} <ArrowUpRight size={17} /></a>
);

function Sheet({ label, close, children }) {
  const dialog = useRef(null);
  useEffect(() => dialog.current.showModal(), []);
  return createPortal(
    <dialog ref={dialog} className="pdfSheet" aria-label={label} onClose={close} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      {children(() => dialog.current.close())}
    </dialog>, document.body);
}

/** Asks for a PDF, shows the copy being made, then says where it went. */
export function AddPdf({ books = [], wanted, title, read, className = "action" }) {
  const [state, set] = useState(null);
  async function add() {
    set({ saving: true });
    try {
      const id = await addPdf(({ done, total }) => set({ saving: true, done, total }));
      set(id ? { id } : null);
    } catch (error) {
      set({ error: error.message });
    }
  }
  const known = state?.id && volumeOf(books, state.id)?.title;
  return (
    <>
      <button className={className} disabled={state?.saving} onClick={add}><FilePlus2 size={19} /> Add my PDF</button>
      {state && (!state.saving || state.done > 0) && (
        <Sheet key={state.saving ? "saving" : "done"} label="Add my PDF" close={() => { if (state.saving) cancelAdding().catch(() => {}); set(null); }}>
          {(close) => state.saving ? (
            <div role="status">
              <h2>Saving your copy</h2>
              <p>{megabytes(state.done)}{state.total > 0 && " of " + megabytes(state.total)}</p>
              <progress value={state.total > 0 ? state.done : undefined} max={state.total || undefined} />
              <p>Keep IlmShelf open.</p>
              <button className="plain" onClick={close}>Cancel</button>
            </div>
          ) : state.error ? (
            <div role="alert"><h2>The PDF was not added</h2><p>{state.error}.</p><button className="action" onClick={() => { close(); add(); }}>Choose another</button><button className="plain" onClick={close}>Close</button></div>
          ) : (
            <div role="status">
              <span className="pdfDone"><Check size={24} /></span>
              <h2>{known ? "This is " + known : state.id === wanted ? "This is " + title : "Added to My PDFs"}</h2>
              <p>{wanted && state.id !== wanted ? "It is another printing than the volume on this page, so its page numbers may differ. " : ""}It opens without internet, and it is only on this device. Its words are being added to Smart search.</p>
              <button className="action" onClick={() => { close(); read(state.id); }}><BookOpen size={19} /> Read now</button>
              <button className="plain" onClick={close}>Later</button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

/** Opens a PDF by id in the paper reader. */
export function PdfReader({ id, books, close, start }) {
  const { details } = usePdfs();
  const known = volumeOf(books, id), about = details[id] || {};
  return <PaperPdf id={id} title={known?.title || about.name || "My PDF"} count={about.pages || known?.volume.count || 1}
    rtl={known ? known.volume.lang !== "en" : Boolean(about.rtl)} start={start || about.page || 1} close={close} />;
}

function Options({ id, title, own, size, about, close }) {
  const [error, setError] = useState("");
  return (
    <Sheet label={title} close={close}>
      {(shut) => (
        <form onSubmit={(event) => { event.preventDefault(); const name = event.currentTarget.elements.name?.value.trim(); if (name) describePdf(id, { name }); shut(); }}>
          <h2>{title}</h2>
          <p>{[about.pages && about.pages + " pages", megabytes(size)].filter(Boolean).join(", ")}</p>
          {own && <><label>Name<input name="name" defaultValue={title} maxLength={120} required /></label><button className="action">Save name</button></>}
          <button type="button" className="plain danger" onClick={async () => {
            if (!window.confirm(`Delete “${title}” from this device? Its bookmarks go too. Your original file is not touched.`)) return;
            try { await removePdf(id); shut(); } catch (failure) { setError(failure.message); }
          }}>Delete from this device</button>
          <p role="alert">{error}</p>
        </form>
      )}
    </Sheet>
  );
}

/** The reader's own PDFs on the bookshelf, and the way to more. */
const searchable = (about) => !about ? "" : about.failed ? "Words could not be read"
  : about.read < about.pages ? `Reading for Smart search, ${Math.floor(100 * about.read / about.pages)}%`
  : about.withText ? "In Smart search" : "Pictures of pages, not in Smart search";
export default function MyPdfs({ books, find }) {
  const { files, details, texts } = usePdfs();
  const [open, read] = useState(null), [options, choose] = useState(null);
  const list = Object.entries(files || {}).map(([id, size]) => {
    const known = volumeOf(books, id), about = details[id] || {};
    return { id, size, about, own: !known, title: known?.title || about.name || "My PDF", pages: about.pages || known?.volume.count };
  }).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  return (
    <section className="myPdfs">
      <h3>My PDFs</h3>
      {list.map((each) => (
        <div className="pdfRow" key={each.id}>
          <button className="item" onClick={() => read(each.id)}><BookOpen size={20} /><span>{each.title}<em>Page {each.about.page || 1}{each.pages && " of " + each.pages}{texts[each.id] && ". " + searchable(texts[each.id])}</em></span></button>
          <button aria-label={"Options for " + each.title} onClick={() => choose(each)}><Ellipsis size={22} /></button>
        </div>
      ))}
      <div className="pdfActions">
        {canAddPdf() && <AddPdf books={books} read={read} />}
        <button className="plain" onClick={find}><Search size={19} /> Find books</button>
      </div>
      {!canAddPdf() && <small>Add your own PDFs in the Android or iPhone app.</small>}
      {open && <PdfReader key={open} id={open} books={books} close={() => read(null)} />}
      {options && <Options {...options} close={() => choose(null)} />}
    </section>
  );
}

/** Printed editions the library has a place for. Each one is found with an ordinary web search. */
export function FindBooks({ books, back }) {
  const { files, details } = usePdfs();
  const [query, setQuery] = useState(""), [chosen, choose] = useState(null), [open, read] = useState(null);
  const printed = books.filter(({ vols }) => vols?.some(({ id }) => sizes[id]));
  const book = printed.find(({ id }) => id === chosen);
  const added = ({ vols }) => vols.filter(({ id }) => files?.[id]).length;
  const count = ({ vols }) => vols.length + (vols.length === 1 ? " volume" : " volumes");
  const matches = printed.filter(({ title }) => fold(title).includes(fold(query)));
  const goBack = () => (book ? choose(null) : back());
  useEffect(() => {
    const close = (event) => { event.preventDefault(); goBack(); };
    window.addEventListener("nibrasReaderBack", close);
    return () => window.removeEventListener("nibrasReaderBack", close);
  });
  return (
    <div className="findBooks">
      <button className="pdfBack" onClick={goBack}><ArrowLeft size={18} /> {book ? "Find books" : "Books"}</button>
      <h1>{book ? book.title : "Find books"}</h1>
      {book ? (
        <>
          <p>Urdu, printed edition, {count(book)}. When you have your own copy as a PDF, add it to read it here.</p>
          <div className="pdfActions">{canAddPdf() && <AddPdf books={books} read={read} />}<FindLink title={book.title} /></div>
          {book.vols.map(({ id, name, count: pages }) => (
            <div className="pdfRow" key={id}>
              <span>{name}<em>{files?.[id] ? "On this device, " + megabytes(files[id]) : (details[id]?.pages || pages) + " pages, not added"}</em></span>
              {files?.[id] && <button className="read" onClick={() => read(id)}>Read</button>}
            </div>
          ))}
        </>
      ) : (
        <>
          <p>Find opens a Google search in your browser. When you have your own copy as a PDF, add it to read it here.</p>
          <label className="pdfSearch"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Book name" aria-label="Book name" /></label>
          {matches.map((each) => (
            <div className="pdfRow" key={each.id}>
              <button className="item" onClick={() => choose(each.id)}><span>{each.title}<em>Urdu, {count(each)}{added(each) > 0 && ". " + added(each) + " added"}</em></span><ChevronRight size={17} /></button>
              <FindLink title={each.title} aria-label={"Find " + each.title}>Find</FindLink>
            </div>
          ))}
          {wanted.filter((title) => fold(title).includes(fold(query))).map((title) => (
            <div className="pdfRow" key={title}>
              <span>{title}<em>Your own copy only</em></span>
              <a className="findBook" href={findBook(title)} target="_blank" rel="noreferrer" aria-label={"Find " + title}>Find <ArrowUpRight size={17} /></a>
            </div>
          ))}
          {query.trim() && <a className="findBook wide" href={findBook(query.trim())} target="_blank" rel="noreferrer">Search Google for “{query.trim()}” <ArrowUpRight size={17} /></a>}
        </>
      )}
      {open && <PdfReader key={open} id={open} books={books} close={() => read(null)} />}
    </div>
  );
}
