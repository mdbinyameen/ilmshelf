import { useUrdu } from "./Urdu.jsx";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import names from "./tools/surah-names.json";
import { AyahBar, SurahText, useTajweed } from "./QuranText.jsx";

/**
 * A surah set as facing pages. The text flows through CSS columns, so a page
 * fills whatever screen or text size is in use. Pages turn right to left.
 */
export default function QuranBook({ rows, basmala, at, ayah, options, size, gestures, goTo, turnSurah, ...actions }) {
  const { script, words } = useUrdu();
  const frame = useRef(null);
  const flow = useRef(null);
  const [layout, setLayout] = useState({ page: 0, pages: 1, height: 0 });
  const [picked, pick] = useState(null);
  // The ayah that a link, search result or bookmark opened, until the page turns.
  const [opened, setOpened] = useState(ayah > 1 ? ayah : null);
  const colours = useTajweed(at, options.includes("tajweed"));
  const shown = useRef(ayah);

  const pageOf = (element, step) => {
    const right = flow.current.getBoundingClientRect().right;
    return Math.max(0, Math.floor((right - element.getClientRects()[0].right + 2) / step));
  };
  const measure = () => {
    const box = frame.current;
    if (!box) return;
    const { width } = box.getBoundingClientRect(); // clientWidth is rounded, which drifts over many pages
    const height = Math.max(240, Math.floor(window.innerHeight - box.getBoundingClientRect().top - 62));
    flow.current.style.height = height + "px";
    const gap = parseFloat(getComputedStyle(flow.current).columnGap) || 0;
    const step = width + gap;
    // A last page on its own counts as half a spread.
    const pages = Math.max(1, Math.ceil((flow.current.scrollWidth + gap) / step - 0.1));
    const target = flow.current.querySelector(`[data-ayah="${shown.current}"]`);
    setLayout({ pages, step, height, page: target ? Math.min(pages - 1, pageOf(target, step)) : 0 });
  };
  useLayoutEffect(() => {
    shown.current = ayah;
    measure();
  }, [ayah, at, size, options.join(), colours, script, words]);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(frame.current);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  const turning = useRef(false);
  useLayoutEffect(() => {
    frame.current.scrollTo({ left: -layout.page * (layout.step || 0), behavior: turning.current ? "smooth" : "instant" });
    turning.current = false;
  }, [layout.page, layout.pages, layout.step]);

  const turn = (delta) => {
    pick(null);
    setOpened(null);
    const page = layout.page + delta;
    if (page < 0 || page >= layout.pages) return turnSurah(delta);
    // The first ayah that starts here, or the long one that fills the page.
    const starts = [...flow.current.querySelectorAll("[data-ayah]")].map((element) => [Number(element.dataset.ayah), pageOf(element, layout.step)]);
    const first = starts.find(([, on]) => on === page) || starts.findLast(([, on]) => on < page);
    shown.current = first[0];
    turning.current = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLayout((old) => ({ ...old, page }));
    if (first[1] === page) goTo(first[0]);
  };
  useEffect(() => {
    const key = (event) => {
      if (event.target.closest?.("input,select,dialog")) return;
      if (event.key === "ArrowLeft") turn(1);
      else if (event.key === "ArrowRight") turn(-1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="quranBook verseStudy">
      <div className="bookFrame" dir="rtl" ref={frame} {...gestures(turn, true, { edgeTaps: false })}>
        <div className="bookFlow" ref={flow} style={{ "--scale": size, height: layout.height || undefined }}>
          <SurahText {...{ rows, basmala, at, options, colours, picked, opened, pick }} />
        </div>
        {/* Keeps a full spread to scroll to when the last page is a right-hand one. */}
        <i className="bookEnd" style={{ width: layout.pages * (layout.step || 0) }} />
      </div>
      {picked ? (
        <AyahBar {...{ at, picked, ...actions }} close={() => pick(null)} />
      ) : (
        <div className="paging bookPaging" dir="rtl">
          <button aria-label="Previous" disabled={at === 1 && !layout.page} onClick={() => turn(-1)}><ChevronRight /></button>
          <b dir="ltr">{names[at - 1]} · {layout.page + 1} of {layout.pages}</b>
          <button aria-label="Next" disabled={at === 114 && layout.page === layout.pages - 1} onClick={() => turn(1)}><ChevronLeft /></button>
        </div>
      )}
    </div>
  );
}
