import { useUrdu } from "./Urdu.jsx";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import names from "./tools/surah-names.json";
import { AyahBar, SurahText, useTajweed } from "./QuranText.jsx";

/** A whole surah as one running text that scrolls. Remembers the ayah at the top. */
// Where reading starts: below the top bar, which lies over the page.
const readingTop = (main) => main.getBoundingClientRect().top + (parseFloat(getComputedStyle(main).scrollPaddingTop) || 0);

export default function QuranScroll({ rows, basmala, at, ayah, options, size, keepPlace, turnSurah, ...actions }) {
  const { script, words } = useUrdu();
  const text = useRef(null);
  const place = useRef(null);
  const quietUntil = useRef(0);
  const [picked, pick] = useState(null);
  const [opened, setOpened] = useState(null);
  const colours = useTajweed(at, options.includes("tajweed"), rows);
  const layout = [size, options.join(), Boolean(colours), script, Boolean(words)].join();

  const show = (n) => {
    const main = text.current.closest("main");
    quietUntil.current = performance.now() + 400;
    if (n === 1) main.scrollTop = 0;
    else main.scrollTop += text.current.querySelector(`[data-ayah="${n}"]`).getClientRects()[0].top - readingTop(main) - 110;
  };
  // A new ayah from a link or the jump box, not one this view reported itself.
  useLayoutEffect(() => {
    if (place.current === ayah) return;
    place.current = ayah;
    setOpened(ayah > 1 ? ayah : null);
    show(ayah);
    document.fonts?.ready.then(() => text.current && performance.now() < quietUntil.current && show(ayah));
  }, [ayah]);
  // Keep the same ayah in view when the text size or languages change.
  useLayoutEffect(() => { show(place.current); }, [layout]);
  useEffect(() => {
    const main = text.current.closest("main");
    let timer;
    const scrolled = () => {
      if (performance.now() < quietUntil.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        const top = readingTop(main) + 100;
        const first = [...text.current.querySelectorAll("[data-ayah]")].find((element) => element.getBoundingClientRect().bottom > top);
        const n = Number(first?.dataset.ayah);
        if (!n || n === place.current) return;
        place.current = n;
        keepPlace(n);
      }, 250);
    };
    main.addEventListener("scroll", scrolled, { passive: true });
    return () => { clearTimeout(timer); main.removeEventListener("scroll", scrolled); };
  }, []);
  return (
    <div className="quranScroll" style={{ "--scale": size }}>
      <div ref={text}><SurahText {...{ rows, basmala, at, options, colours, picked, opened, pick }} /></div>
      <div className="surahEnd">
        {at > 1 && <button onClick={() => turnSurah(-1)}><ChevronLeft size={20} /> {names[at - 2]}</button>}
        {at < 114 && <button className="nextSurah" onClick={() => turnSurah(1)}>{names[at]} <ChevronRight size={20} /></button>}
      </div>
      {picked && <AyahBar {...{ at, picked, ...actions }} close={() => pick(null)} />}
    </div>
  );
}
