import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowUpRight, BookOpen, Check, Ellipsis, FilePlus2, Search } from "lucide-react";
import { fold } from "./text-normalization.js";
import { addPdf, canAddPdf, cancelAdding, describePdf, findBook, megabytes, removePdf, usePdfs } from "./my-pdfs.js";
import { PaperPdf } from "./PaperReader.jsx";
import "./my-pdfs.css";

const wanted = ["Tadabbur-i-Quran, Amin Ahsan Islahi · Urdu", "Tadabbur-i-Quran, Amin Ahsan Islahi · English"];

function Sheet({ label, close, children }) {
  const dialog = useRef(null);
  useEffect(() => dialog.current.showModal(), []);
  return createPortal(
    <dialog ref={dialog} className="pdfSheet" aria-label={label} onClose={close} onClick={(event) => event.target === dialog.current && dialog.current.close()}>
      {children(() => dialog.current.close())}
    </dialog>, document.body);
}

/** Asks for a PDF, shows the copy being made, then says where it went. */
export function AddPdf({ read }) {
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
  return (
    <>
      <button className="action" disabled={state?.saving} onClick={add}><FilePlus2 size={19} /> Add a PDF book</button>
      {state && (!state.saving || state.done > 0) && (
        <Sheet key={state.saving ? "saving" : "done"} label="Add a PDF book" close={() => { if (state.saving) cancelAdding().catch(() => {}); set(null); }}>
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
              <h2>Added to your books</h2>
              <p>It opens without internet, and it is only in this profile on this device. Its words are being added to Smart search.</p>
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
export function PdfReader({ id, close, start }) {
  const { details } = usePdfs();
  const about = details[id] || {};
  // Older versions stored no direction for the Urdu volumes they recognised. Their ids do not start with "my-".
  return <PaperPdf id={id} title={about.name || "My book"} count={about.pages || 1}
    rtl={about.rtl ?? !id.startsWith("my-")} start={start || about.page || 1} close={close} />;
}

function Options({ id, title, size, about, close }) {
  const [error, setError] = useState("");
  return (
    <Sheet label={title} close={close}>
      {(shut) => (
        <form onSubmit={(event) => { event.preventDefault(); const name = event.currentTarget.elements.name?.value.trim(); if (name) describePdf(id, { name }); shut(); }}>
          <h2>{title}</h2>
          <p>{[about.pages && about.pages + " pages", megabytes(size)].filter(Boolean).join(", ")}</p>
          <label>Name<input name="name" defaultValue={title} maxLength={120} required /></label>
          <button className="action">Save name</button>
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
export default function MyPdfs({ find }) {
  const { files, details, texts } = usePdfs();
  const [open, read] = useState(null), [options, choose] = useState(null);
  const list = Object.entries(files || {}).map(([id, size]) => {
    const about = details[id] || {};
    return { id, size, about, title: about.name || "My book", pages: about.pages };
  }).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  return (
    <section className="myPdfs">
      <h3>Bring your own books</h3>
      <small>{canAddPdf() ? "Add PDFs you have. They stay on this device." : "You can add PDF books in the Android or iPhone app."}</small>
      {list.map((each) => (
        <div className="pdfRow" key={each.id}>
          <button className="item" onClick={() => read(each.id)}><BookOpen size={20} /><span>{each.title}<em>Page {each.about.page || 1}{each.pages && " of " + each.pages}{texts[each.id] && ". " + searchable(texts[each.id])}</em></span></button>
          <button aria-label={"Options for " + each.title} onClick={() => choose(each)}><Ellipsis size={22} /></button>
        </div>
      ))}
      <div className="pdfActions">
        {canAddPdf() && <AddPdf read={read} />}
        <button className="plain" onClick={find}><Search size={19} /> Find books</button>
      </div>
      {open && <PdfReader key={open} id={open} close={() => read(null)} />}
      {options && <Options {...options} close={() => choose(null)} />}
    </section>
  );
}

/** Looks for a book with an ordinary web search. */
export function FindBooks({ back }) {
  const [query, setQuery] = useState("");
  useEffect(() => {
    const close = (event) => { event.preventDefault(); back(); };
    window.addEventListener("nibrasReaderBack", close);
    return () => window.removeEventListener("nibrasReaderBack", close);
  });
  return (
    <div className="findBooks">
      <button className="pdfBack" onClick={back}><ArrowLeft size={18} /> Books</button>
      <h1>Find books</h1>
      <p>Find opens a Google search in your browser. When you have your own copy as a PDF, add it under Bring your own books to read it here.</p>
      <label className="pdfSearch"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Book name" aria-label="Book name" /></label>
      {wanted.filter((title) => fold(title).includes(fold(query))).map((title) => (
        <div className="pdfRow" key={title}>
          <span>{title}<em>Your own copy only</em></span>
          <a className="findBook" href={findBook(title)} target="_blank" rel="noreferrer" aria-label={"Find " + title}>Find <ArrowUpRight size={17} /></a>
        </div>
      ))}
      {query.trim() && <a className="findBook wide" href={findBook(query.trim())} target="_blank" rel="noreferrer">Search Google for “{query.trim()}” <ArrowUpRight size={17} /></a>}
    </div>
  );
}
