import React, { useState, useEffect, useRef } from "react";
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { canAddPdf, pdfPage, usePdfs } from "./my-pdfs.js";
import { AddPdf, FindLink, PdfReader } from "./MyPdfs.jsx";

/** One printed page. It comes from the reader's own PDF, or from `preview`, a page packed with the app. */
export default function ScanPage({ volume, title, page, preview, books, goTo, second = false }) {
  const { id } = volume;
  const { files } = usePdfs();
  const [src, image] = useState(preview),
    [zoom, change] = useState(1),
    [failed, fail] = useState(false),
    [open, read] = useState(null);
  const area = useRef();
  const here = Boolean(files?.[id]);
  useEffect(() => {
    if (!here) return;
    let active = true;
    pdfPage(id, Number(page)).then((picture) => active && (picture ? image(picture) : fail(true)), () => active && fail(true));
    return () => { active = false; };
  }, [here, id, page]);
  useEffect(() => {
    if (area.current) area.current.scrollLeft = area.current.scrollWidth;
  }, [zoom, src]);
  const shelf = books || [{ title, vols: [volume] }];
  return (
    <div className="scanPage">
      {failed && <small>This page could not be opened. Delete the PDF in Books, then add it again.</small>}
      {here && !src && !failed && <small aria-live="polite">Opening printed page…</small>}
      {!here && !src && !second && (!canAddPdf() || files) && (
        <div className="scanMissing">
          <p>{canAddPdf() ? "Add your own PDF of this volume to read its printed pages here." : "The printed pages are not part of IlmShelf. Add your own PDF in the Android or iPhone app."}</p>
          <div className="pdfActions">
            {canAddPdf() && <AddPdf books={shelf} wanted={id} title={title} read={read} />}
            <FindLink title={title} />
          </div>
        </div>
      )}
      {src && (
        <>
          <div className="scanTools">
            <button
              aria-label="Zoom out"
              disabled={zoom === 1}
              onClick={() => change(zoom - 1)}
            >
              <ZoomOut />
            </button>
            <button onClick={() => change(1)}>
              {zoom === 1 ? "Fit page" : zoom + "× · Reset"}
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom === 4}
              onClick={() => change(zoom + 1)}
            >
              <ZoomIn />
            </button>
            {here && !second && <button aria-label="Read as a book" onClick={() => read(id)}><Maximize size={20} /></button>}
          </div>
          <div
            ref={area}
            className={zoom > 1 ? "scanViewport enlarged" : "scanViewport"}
          >
            <img
              alt={"Original PDF page " + page}
              style={{ width: zoom * 100 + "%" }}
              src={src}
            />
          </div>
        </>
      )}
      {open && <PdfReader id={open} books={shelf} start={open === id ? Number(page) : undefined} close={(last) => { read(null); if (open === id && last !== Number(page)) goTo?.(last); }} />}
    </div>
  );
}
