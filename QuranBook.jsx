import { useUrdu } from "./Urdu.jsx";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import names from "./tools/surah-names.json";
import { foldLeaf } from "./page-turn";
import { AyahBar, SurahText, useTajweed } from "./QuranText.jsx";

/** A surah as facing pages, which turn right to left. CSS columns fit the text to the screen. */
export default function QuranBook({ rows, basmala, at, ayah, options, size, gestures, goTo, turnSurah, ...actions }) {
  const { script, words } = useUrdu();
  const frame = useRef(null);
  const flow = useRef(null);
  const [layout, setLayout] = useState({ page: 0, pages: 1, height: 0 });
  const [picked, pick] = useState(null);
  // The ayah that a link, search result or bookmark opened, until the page turns.
  const [opened, setOpened] = useState(ayah > 1 ? ayah : null);
  const colours = useTajweed(at, options.includes("tajweed"), rows);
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

  useLayoutEffect(() => {
    frame.current.scrollTo({ left: -layout.page * (layout.step || 0), behavior: "instant" });
  }, [layout.page, layout.pages, layout.step]);

  const stage = useRef(null), fold = useRef(null);
  // A copy of one spread. Only the text near it is copied, because a long surah is slow to lay out again.
  const copy = (page) => {
    const { step } = layout, box = flow.current.getBoundingClientRect();
    const twin = frame.current.cloneNode(false), text = flow.current.cloneNode(false);
    const passages = [...flow.current.querySelectorAll(".passage")], whole = passages.length > 1;
    const parts = whole ? passages : [...passages[0].querySelectorAll(".bookAyah")];
    const on = parts.map((part) => pageOf(part, step));
    const from = Math.max(0, on.findLastIndex((at) => at < page));
    // One part more than the page needs, so that its last line stays justified.
    const last = on.findLastIndex((at) => at <= page) + 2;
    const start = parts[from].getClientRects()[0], line = parts[0].parentElement;
    let into = text, column = 0;
    if (from) {
      column = Math.floor((box.right - start.right + 2) / (step / 2));
      const space = document.createElement("div");
      const above = whole ? 0 : parts[0].getClientRects()[0].top - line.getClientRects()[0].top;
      space.style.height = start.top - box.top - above + "px";
      text.append(space);
    } else text.append(flow.current.firstChild.cloneNode(true));
    if (!whole) {
      into = line.cloneNode(false);
      const passage = passages[0].cloneNode(false);
      passage.append(into);
      text.append(passage);
      if (from) {
        const indent = document.createElement("span");
        indent.style.cssText = `display:inline-block;width:${Math.max(0, box.right - column * (step / 2) - start.right - 0.1)}px`;
        into.append(indent);
      }
    }
    parts.slice(from, last).forEach((part) => into.append(part.cloneNode(true)));
    text.querySelectorAll("[data-ayah]").forEach((ayah) => ayah.removeAttribute("data-ayah"));
    text.style.transform = `translateX(${(page - column / 2) * step}px)`;
    twin.append(text);
    twin.inert = true;
    twin.className += " bookCopy";
    return twin;
  };
  const turn = (delta) => {
    fold.current?.clear();
    pick(null);
    setOpened(null);
    const page = layout.page + delta;
    if (page < 0 || page >= layout.pages) return turnSurah(delta);
    // The first ayah that starts here, or the long one that fills the page.
    const starts = [...flow.current.querySelectorAll("[data-ayah]")].map((element) => [Number(element.dataset.ayah), pageOf(element, layout.step)]);
    const first = starts.find(([, on]) => on === page) || starts.findLast(([, on]) => on < page);
    shown.current = first[0];
    const old = matchMedia("(prefers-reduced-motion: reduce)").matches ? null : copy(layout.page);
    flushSync(() => setLayout((now) => ({ ...now, page })));
    if (old) fold.current = foldLeaf(stage.current, -delta, frame.current.getBoundingClientRect().width, () => old.cloneNode(true), () => copy(page));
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
      <div className="bookStage" ref={stage}>
      <div className="bookFrame" dir="rtl" ref={frame} {...gestures(turn, true, { edgeTaps: false })}>
        <div className="bookFlow" ref={flow} style={{ "--scale": size, height: layout.height || undefined }}>
          <SurahText {...{ rows, basmala, at, options, colours, picked, opened, pick }} />
        </div>
        {/* Keeps a full spread to scroll to when the last page is a right-hand one. */}
        <i className="bookEnd" style={{ width: layout.pages * (layout.step || 0) }} />
      </div>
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
