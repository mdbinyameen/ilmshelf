import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { BookOpenText, ArrowLeft, Bookmark, List, ZoomIn, ZoomOut } from "lucide-react";
import { setStorage } from "./app-storage.js";
import { feel } from "./haptics.js";
import { useAwake } from "./features/quran-ai/devices.js";
import { describePdf, pdfPage, usePdfs } from "./my-pdfs.js";
import { split } from "./paper-chunks.js";
import { mostlyRtl } from "./paper-source.js";
import { trimmed } from "./page-trim.js";
import { foldLeaf } from "./page-turn";
import { readProfilePreference } from "./preferences.js";
import { scoped } from "./profiles.js";
import { coverSystemBars } from "./system-bars.js";
import "./paper.css";

const looks = { "E-ink": "#dcdbd4", Paper: "#f5efe0", Night: "#1d1d1b" };
const spacing = { Tight: 1.42, Normal: 1.6, Loose: 1.85 }, margins = { Narrow: 0.6, Normal: 1, Wide: 1.6 };
const turns = ["Page", "E-ink", "None"];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function readSettings() {
  const saved = readProfilePreference(scoped, "nur.paper", {});
  const one = (value, list, fallback) => (list.includes(value) ? value : fallback);
  return {
    look: one(saved.look, Object.keys(looks), "E-ink"), size: saved.size >= 14 && saved.size <= 30 ? saved.size : 18,
    gap: one(saved.gap, Object.keys(spacing), "Normal"), edge: one(saved.edge, Object.keys(margins), "Normal"),
    turn: one(saved.turn, turns, null), language: one(saved.language, ["English", "Urdu"], "English"),
  };
}
/** The size of the page, and whether two pages fit side by side. */
function useRoom() {
  const [room, set] = useState(() => ({ width: innerWidth, height: innerHeight }));
  useEffect(() => {
    const update = () => set({ width: innerWidth, height: innerHeight });
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, []);
  return { ...room, two: room.width >= 640 && room.width > room.height * 0.75 };
}

const Choice = ({ label, value, options, choose }) => (
  <div className="paperLine" role="group" aria-label={label}><span>{label}</span>
    <div className="paperSet">{options.map((option) => <button key={option} aria-pressed={value === option} onClick={() => choose(option)}>{option}</button>)}</div>
  </div>
);

/** Leaves only the text near the open spread in `twin`, a copy of `page`, because a turning leaf needs many copies. */
function trim(page, twin, stage) {
  const flow = page.querySelector(".paperFlow"), text = twin.querySelector(".paperFlow");
  if (!flow) return;
  const box = flow.parentElement.getBoundingClientRect(), all = [...flow.children];
  const seen = all.map((each) => [...each.getClientRects()].some((part) => part.right > box.left && part.left < box.right));
  const from = seen.indexOf(true);
  // Two blocks more than the page needs, so that its last line stays justified. A heading also needs the text it leads.
  let last = seen.lastIndexOf(true) + 3;
  while (all[last - 1]?.tagName === "H2") last++;
  if (from < 0) return;
  const kept = [...text.children], first = kept[from], space = document.createElement("div");
  kept.forEach((each, i) => (i < from || i >= last) && each.remove());
  // The missing lines must not count as the start or end of a paragraph.
  if (last < kept.length) text.style.widows = 1;
  text.style.orphans = 1;
  const rtl = getComputedStyle(flow).direction === "rtl", outer = flow.getBoundingClientRect(), range = document.createRange();
  let start = all[from].getClientRects()[0];
  if (first.tagName === "SPAN") {
    // Running text begins again at the first line on the spread.
    const letters = all[from].firstChild, words = [...letters.data.matchAll(/\S+/g)].map((word) => word.index);
    const place = (at) => { range.setStart(letters, at); range.setEnd(letters, at + 1); return range.getBoundingClientRect(); };
    let low = 0, high = words.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1, at = place(words[middle]);
      if (rtl ? at.left < box.right : at.right > box.left) high = middle; else low = middle + 1;
    }
    start = place(words[low]);
    first.textContent = letters.data.slice(words[low]);
  } else if (!from) return;
  const column = parseFloat(flow.style.columnWidth) + parseFloat(flow.style.columnGap);
  const columns = Math.floor(((rtl ? outer.right - start.right : start.left - outer.left) + 2) / column);
  text.style.transform = `translateX(${new DOMMatrix(getComputedStyle(flow).transform).m41 + (rtl ? -1 : 1) * columns * column}px)`;
  const height = Math.max(0, start.top - outer.top);
  space.style.height = height + "px";
  first.before(space);
  if (first.tagName !== "SPAN") first.style.marginBlockStart = 0;
  // Measured once in place, so the copy lies exactly on the page.
  stage.append(twin);
  if (first.tagName === "SPAN") range.setStart(first.firstChild, 0), range.setEnd(first.firstChild, 1);
  const put = first.tagName === "SPAN" ? range.getBoundingClientRect() : first.getClientRects()[0];
  space.style.height = Math.max(0, height + start.top - put.top) + "px";
  twin.remove();
}

/** Everything around the page. `turn(delta)` resolves to false at either end of the book. */
function Shell({ title, rtl, room, settings, change, turn, busy, close, where, seek, contents, mark, extra, zoom, children }) {
  const dialog = useRef(null), page = useRef(null), stage = useRef(null), origin = useRef(null);
  const [bars, showBars] = useState(true), [sheet, open] = useState(null);
  const turning = useRef(false), last = useRef(0), waiting = useRef(null);
  const style = settings.turn || (room.two ? "Page" : "E-ink");
  useAwake(true);
  useEffect(() => { dialog.current.showModal(); page.current.focus({ preventScroll: true }); }, []);
  useEffect(() => { coverSystemBars({ colour: looks[settings.look], dark: settings.look === "Night" }); }, [settings.look]);
  useEffect(() => () => { coverSystemBars(false); clearTimeout(waiting.current); }, []);
  useEffect(() => { const timer = setTimeout(() => showBars(false), 2600); return () => clearTimeout(timer); }, []);

  async function go(delta) {
    if (turning.current || busy) return;
    turning.current = true;
    open(null);
    showBars(false);
    const copy = () => { const twin = page.current.cloneNode(true); twin.removeAttribute("tabindex"); twin.setAttribute("aria-hidden", "true"); if (room.two && style === "Page") trim(page.current, twin, stage.current); return twin; };
    const added = [];
    const put = (element, className, css) => { element.className += " " + className; Object.assign(element.style, css); stage.current.append(element); added.push(element); return element; };
    try {
      const mode = still() ? "None" : style, before = mode === "None" ? null : copy();
      if (before) put(before, "paperOver", {});
      if (await turn(delta) === false) return;
      feel("tick");
      if (!before) return;
      // In a book read from right to left the next leaf comes from the other side.
      const forward = rtl ? -delta : delta;
      if (mode === "E-ink") {
        const flash = put(document.createElement("div"), "paperFlash", {}).animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0.85, offset: 0.4 }, { opacity: 0 }], { duration: 260 });
        setTimeout(() => before.remove(), 85);
        await flash.finished;
      } else if (room.two) {
        const old = before.cloneNode(true);
        before.remove();
        old.classList.remove("paperOver");
        await foldLeaf(stage.current, forward, room.width, () => old.cloneNode(true), copy).finished;
      } else {
        before.classList.add("paperLifted");
        await before.animate([{ transform: "none" }, { transform: `translateX(${forward > 0 ? -106 : 106}%)` }], { duration: 280, easing: "ease-in-out" }).finished;
      }
    } finally {
      added.forEach((element) => element.remove());
      turning.current = false;
    }
  }
  const side = rtl ? -1 : 1;
  const down = (event) => {
    // A second finger is a pinch, not a swipe.
    if (!event.isPrimary) { if (zoom && !zoom.on) zoom.set(true); origin.current = null; return; }
    origin.current = { x: event.clientX, y: event.clientY };
  };
  const up = (event) => {
    const from = origin.current;
    origin.current = null;
    if (!from || !event.isPrimary) return;
    const dx = event.clientX - from.x, dy = event.clientY - from.y;
    const twice = event.timeStamp - last.current < 300;
    last.current = event.timeStamp;
    if (zoom?.on) { if (twice && Math.hypot(dx, dy) < 12) zoom.set(false); return; }
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? side : -side);
    if (Math.hypot(dx, dy) > 12) return;
    if (sheet) return open(null);
    const part = event.clientX / room.width;
    if (part < 0.25) return go(-side);
    if (part > 0.75) return go(side);
    clearTimeout(waiting.current);
    if (zoom && twice) return zoom.set(true);
    if (zoom) waiting.current = setTimeout(() => showBars((on) => !on), 300);
    else showBars(!bars);
  };
  const keys = (event) => {
    if (event.target.closest("input")) return;
    const delta = { ArrowRight: side, ArrowLeft: -side, PageDown: 1, PageUp: -1 }[event.key];
    if (delta && !zoom?.on) { event.preventDefault(); go(delta); }
    if (event.key === "Enter" && event.target === page.current) showBars(!bars);
  };
  const quiet = !bars && !sheet;
  return createPortal(
    <dialog ref={dialog} className="paperReader" data-look={settings.look} aria-label={title} onKeyDown={keys} onClose={close}
      onCancel={(event) => { if (sheet || zoom?.on) { event.preventDefault(); open(null); zoom?.set(false); } }}>
      <div ref={stage} className={"paperStage" + (room.two ? " two" : "")} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { origin.current = null; }}>
        <div ref={page} className="paperPage" tabIndex={-1}>{children}</div>
        {room.two && !zoom?.on && <i className="paperSpine" />}
      </div>
      <div className="paperBar top" inert={quiet}>
        <button aria-label="Close book" onClick={() => dialog.current.close()}><ArrowLeft size={22} /></button>
        <b>{title}</b>
        {zoom && <button aria-label={zoom.on ? "Fit page" : "Zoom in"} onClick={() => zoom.set(!zoom.on)}>{zoom.on ? <ZoomOut size={22} /> : <ZoomIn size={22} />}</button>}
        <button aria-label="Contents" aria-expanded={sheet === "contents"} onClick={() => open(sheet === "contents" ? null : "contents")}><List size={22} /></button>
        <button aria-label="Look and text" aria-expanded={sheet === "look"} onClick={() => open(sheet === "look" ? null : "look")}><i aria-hidden="true">Aa</i></button>
        {mark && <button aria-label="Bookmark this page" aria-pressed={mark.on} onClick={mark.toggle}><Bookmark size={22} fill={mark.on ? "currentColor" : "none"} /></button>}
      </div>
      <div className="paperBar end" inert={quiet}>
        <span>{where}</span>
        <input type="range" aria-label="Place in the book" dir={rtl ? "rtl" : "ltr"} {...seek.input} onChange={(event) => seek.to(Number(event.target.value))} />
        <span>{seek.label}</span>
      </div>
      {sheet === "look" && (
        <div className="paperSheet">
          <Choice label="Look" value={settings.look} options={Object.keys(looks)} choose={(look) => change({ look })} />
          {extra}
          <Choice label="Page turn" value={style} options={turns} choose={(turn) => change({ turn })} />
        </div>
      )}
      {sheet === "contents" && <div className="paperSheet paperContents">{contents(() => open(null))}</div>}
      <div className="paperGrain" />
    </dialog>,
    document.body,
  );
}
function useSettings() {
  const [settings, set] = useState(readSettings);
  return [settings, (part) => {
    const next = { ...settings, ...part };
    set(next);
    setStorage(scoped("nur.paper"), JSON.stringify(next)).catch(() => {});
  }];
}

/** A text book. One chapter part is laid out in columns, and each page shows one or two of them. */
/** Opens the book reader. It looks and reads the same in the Quran, hadith, tafsir and books. */
export const BookButton = ({ onClick }) => <button className="bookView" aria-label="Book view" title="Book view" onClick={onClick}><BookOpenText size={20} /> Book<span> view</span></button>;

export function PaperBook({ title, source, start, onPlace, isMarked, toggleMark, close }) {
  const room = useRoom(), [settings, change] = useSettings();
  const first = Math.max(0, source.chapters.findIndex(({ holds }) => holds(start)));
  const [open, setOpen] = useState(null); // the loaded chapter: { index, language, parts, before, length, rtl }
  const [at, setAt] = useState({ part: 0, page: 0, pages: 1 });
  const [failed, fail] = useState(false), [busy, wait] = useState(true);
  const flow = useRef(null), anchor = useRef({ block: 0 }), settled = useRef(null);
  const language = source.languages && settings.language;

  const load = useCallback(async (index, target) => {
    wait(true);
    try {
      const list = await source.chapters[index].load(language);
      if (!list.length) list.push({ text: "No text in this part.", lang: "en", at: 0 });
      const parts = split(list), sizes = parts.map((part) => part.reduce((sum, { text }) => sum + text.length, 0));
      const from = parts.map((_, i) => parts.slice(0, i).reduce((sum, part) => sum + part.length, 0));
      let block = target === "end" ? list.length - 1 : target?.at !== undefined ? Math.max(0, list.findLastIndex((each) => each.at <= target.at && (each.at === target.at || target.at > list[0].at))) : 0;
      if (target?.at !== undefined) block = Math.max(0, list.findIndex((each) => each.at === list[block].at));
      const part = Math.max(0, from.findLastIndex((begin) => begin <= block));
      await new Promise((done) => {
        settled.current = done;
        anchor.current = { block: block - from[part], end: target === "end" };
        flushSync(() => {
          setOpen({ index, language, parts, sizes, length: sizes.reduce((a, b) => a + b, 0), rtl: source.rtl ?? (language ? language === "Urdu" : mostlyRtl(list)) });
          setAt((old) => ({ ...old, part, stamp: {} }));
        });
      });
      fail(false);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }, [source, language]);
  // A change of language loads the same place again.
  const place = useRef(source.start(start)), chapter = useRef(first);
  useEffect(() => { load(chapter.current, { at: place.current }); }, [load]);

  const side = Math.round((room.two ? 46 : 26) * margins[settings.edge]), gap = side * 2;
  const column = Math.floor(room.two ? (room.width - 2 * side - gap) / 2 : room.width - 2 * side);
  const step = (column + gap) * (room.two ? 2 : 1);
  const rtl = Boolean(open?.rtl);
  /** The page on which a block starts. */
  const pageOf = (element) => {
    const box = flow.current.getBoundingClientRect(), { left, right } = element.getClientRects()[0] || element.getBoundingClientRect();
    return Math.max(0, Math.floor(((rtl ? box.right - right : left - box.left) + 2) / step));
  };
  useLayoutEffect(() => {
    if (!open) return;
    let active = true;
    const measure = () => {
      if (!active || !flow.current) return;
      const pages = Math.max(1, Math.ceil((flow.current.scrollWidth + gap - 2) / step));
      const { block, end } = anchor.current;
      setAt((old) => ({ ...old, pages, page: end ? pages - 1 : Math.min(pages - 1, pageOf(flow.current.children[Math.min(block, flow.current.children.length - 1)])) }));
      settled.current?.();
      settled.current = null;
    };
    measure();
    if (document.fonts?.status !== "loaded") document.fonts.ready.then(measure);
    return () => { active = false; };
  }, [open, at.part, at.stamp, step, room.height, settings.size, settings.gap]);

  const block = () => {
    const all = [...flow.current.children], starts = all.map(pageOf);
    const here = starts.findIndex((page) => page === at.page);
    return here >= 0 ? here : Math.max(0, starts.findLastIndex((page) => page < at.page));
  };
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!open || busy || !flow.current) return;
    const index = block(), current = open.parts[at.part][index];
    anchor.current = { block: index };
    place.current = current.at;
    chapter.current = open.index;
    const next = source.chapters[open.index].place(current.at);
    setShown(next);
    onPlace(next);
  }, [open, at.part, at.page, at.pages, busy]);

  async function turn(delta) {
    const page = at.page + delta;
    if (page >= 0 && page < at.pages) { flushSync(() => setAt((old) => ({ ...old, page }))); return; }
    const part = at.part + delta;
    if (open.parts[part]) {
      await new Promise((done) => {
        settled.current = done;
        anchor.current = { block: 0, end: delta < 0 };
        flushSync(() => setAt((old) => ({ ...old, part })));
      });
      return;
    }
    if (!source.chapters[open.index + delta]) return false;
    await load(open.index + delta, delta < 0 ? "end" : undefined);
  }
  const before = open ? open.sizes.slice(0, at.part).reduce((a, b) => a + b, 0) : 0;
  const done = open ? (before + (open.sizes[at.part] * (at.page + 1)) / at.pages) / open.length : 0;
  const percent = Math.min(100, Math.round(done * 100));
  const minutes = open ? Math.max(1, Math.round((open.length * (1 - done)) / 1100)) : 0;
  function seek(value) {
    let rest = (value / 100) * open.length, part = 0;
    while (part < open.parts.length - 1 && rest > open.sizes[part]) rest -= open.sizes[part++];
    let index = 0;
    while (index < open.parts[part].length - 1 && rest > open.parts[part][index].text.length) rest -= open.parts[part][index++].text.length;
    anchor.current = { block: index };
    setAt((old) => ({ ...old, part, stamp: {} }));
  }
  const name = open ? source.chapters[open.index].title : "";
  return (
    <Shell {...{ title, rtl, room, settings, change, turn, close }} busy={busy || failed} where={name}
      seek={{ input: { min: 0, max: 100, value: percent, disabled: !open }, label: percent + "%", to: seek }}
      mark={shown && isMarked && { on: isMarked(shown), toggle: () => toggleMark(shown) }}
      contents={(done) => source.chapters.map((each, i) => !each.more && (
        <button key={i} aria-current={open?.index === i ? "true" : undefined} onClick={() => { done(); load(i); }}>{each.title}</button>
      ))}
      extra={<>
        {source.languages && <Choice label="Language" value={settings.language} options={source.languages} choose={(language) => change({ language })} />}
        <div className="paperLine" role="group" aria-label="Text size"><span>Text size</span>
          <div className="paperSet">
            <button aria-label="Smaller text" disabled={settings.size <= 14} onClick={() => change({ size: settings.size - 2 })}><i style={{ fontSize: 15 }}>A</i></button>
            <button aria-label="Larger text" disabled={settings.size >= 30} onClick={() => change({ size: settings.size + 2 })}><i style={{ fontSize: 23 }}>A</i></button>
          </div>
        </div>
        <Choice label="Line spacing" value={settings.gap} options={Object.keys(spacing)} choose={(gap) => change({ gap })} />
        <Choice label="Margins" value={settings.edge} options={Object.keys(margins)} choose={(edge) => change({ edge })} />
      </>}>
      <div className="paperHead" style={{ insetInline: side }}><span>{title}</span><span>{name}</span></div>
      {failed ? (
        <div className="paperNote"><p>This part could not be opened.</p><button onClick={() => load(chapter.current, { at: place.current })}>Try again</button></div>
      ) : open && (
        <div className="paperWindow" style={{ insetInline: side }} dir={rtl ? "rtl" : "ltr"}>
          <div ref={flow} className="paperFlow" style={{ columnWidth: column, columnGap: gap, fontSize: settings.size, lineHeight: spacing[settings.gap], transform: `translateX(${(rtl ? 1 : -1) * at.page * step}px)` }}>
            {open.parts[at.part].map(({ text, lang, head, runs }, i) =>
              runs ? <span key={i} lang={lang} dir="rtl">{text}</span> : head ? <h2 key={i} lang={lang}>{text}</h2> : <p key={i} lang={lang} dir={["ar", "ur", "fa"].includes(lang) ? "rtl" : "ltr"}>{text}</p>)}
          </div>
        </div>
      )}
      <div className="paperFoot" style={{ insetInline: side }}><span>{open ? (minutes < 90 ? minutes + " min" : Math.round(minutes / 60) + " hours") + " left in this chapter" : "Opening…"}</span><span>{percent}%</span></div>
    </Shell>
  );
}

/** A PDF on this device. Empty margins are cut off, and an open fold shows two pages. */
export function PaperPdf({ id, title, count, rtl: printed = true, start = 1, close }) {
  const room = useRoom(), [settings, change] = useSettings();
  const { details } = usePdfs(), about = details[id] || {};
  const rtl = about.rtl ?? printed, marks = about.marks || [];
  const by = room.two ? 2 : 1;
  const [page, setPage] = useState(Math.min(count, Math.max(1, start)));
  const [images, setImages] = useState({}), [failed, fail] = useState(false), [zoomed, zoom] = useState(false);
  const cache = useRef(new Map());
  const fetchPage = useCallback((n) => {
    if (n < 1 || n > count) return Promise.resolve(null);
    if (!cache.current.has(n)) {
      const task = pdfPage(id, n).then((src) => { if (!src) throw new Error("missing"); return trimmed(src); });
      cache.current.set(n, task);
      task.catch(() => cache.current.delete(n));
      // Each page is a large picture, so only the nearest few are kept.
      for (const old of cache.current.keys()) if (Math.abs(old - n) > 5) cache.current.delete(old);
    }
    return cache.current.get(n);
  }, [id, count]);
  const show = useCallback(async (n) => {
    const wanted = by === 2 ? [n, n + 1] : [n];
    const found = await Promise.all(wanted.map(fetchPage));
    flushSync(() => { fail(false); setPage(n); setImages(Object.fromEntries(wanted.map((each, i) => [each, found[i]]))); });
    [n + by, n + by + 1, n - 1, n - by].forEach((each) => fetchPage(each).catch(() => {}));
  }, [by, fetchPage]);
  const latest = useRef(page);
  latest.current = page;
  useEffect(() => { show(latest.current).catch(() => fail(true)); }, [show]);
  const wanted = useRef(null);
  useEffect(() => () => clearTimeout(wanted.current), []);
  useEffect(() => { describePdf(id, { page }); }, [id, page]);
  async function turn(delta) {
    const next = page + delta * by;
    if (next > count || (delta < 0 && page === 1)) return false;
    try { await show(Math.max(1, next)); } catch { fail(true); }
  }
  // While the slider moves only the number follows. The page opens when it rests.
  const jump = (n) => { setPage(n); clearTimeout(wanted.current); wanted.current = setTimeout(() => show(n).catch(() => fail(true)), 220); };
  const pair = by === 2 ? (rtl ? [page + 1, page] : [page, page + 1]) : [page];
  const on = marks.includes(page);
  return (
    <Shell {...{ title, rtl, room, settings, change, turn }} close={() => close(latest.current)}
      where={by === 2 && page < count ? `Pages ${page}–${page + 1}` : "Page " + page}
      seek={{ input: { min: 1, max: count, value: page }, label: "of " + count, to: jump }}
      zoom={{ on: zoomed, set: zoom }}
      mark={{ on, toggle: () => describePdf(id, { marks: on ? marks.filter((n) => n !== page) : [...marks, page].sort((a, b) => a - b) }) }}
      contents={(done) => (
        <>
          <form onSubmit={(event) => { event.preventDefault(); const n = Number(event.currentTarget.elements.page.value); if (n >= 1 && n <= count) { done(); jump(n); } }}>
            <label>Go to page<input name="page" type="number" min="1" max={count} required /></label><button>Go</button>
          </form>
          {marks.map((n) => <button key={n} onClick={() => { done(); jump(n); }}><Bookmark size={18} fill="currentColor" /> Page {n}</button>)}
          {!marks.length && <p>Pages you bookmark appear here.</p>}
        </>
      )}
      extra={<Choice label="Next page is on the" value={rtl ? "Left" : "Right"} options={["Left", "Right"]} choose={(side) => describePdf(id, { rtl: side === "Left" })} />}>
      {failed ? (
        <div className="paperNote"><p>This page could not be opened.</p><button onClick={() => show(page).catch(() => fail(true))}>Try again</button></div>
      ) : (
        <div className={"paperSheets" + (zoomed ? " zoomed" : "")}>
          {pair.map((n) => <div key={n}>{images[n] ? <img src={images[n]} alt={"Page " + n} draggable={false} /> : n <= count && <span>Opening…</span>}</div>)}
        </div>
      )}
    </Shell>
  );
}
