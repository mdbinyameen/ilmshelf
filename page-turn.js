import { useEffect, useRef, useState } from "react";

export function useSpreadWidth() {
  const query = "(min-width: 580px), (horizontal-viewport-segments: 2)";
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setWide(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return wide;
}

export function usePageTurn() {
  const origin = useRef(null);
  const ignoreClick = useRef(0);
  function blocked(target) {
    return target.closest(
      "dialog,a,input,select,summary,.download,button:not(.wordRow,.studyWord)",
    );
  }
  return (turn, rtl, { edgeTaps = true } = {}) => ({
    onTouchStart(event) {
      origin.current =
        event.touches.length === 1 && !blocked(event.target)
          ? event.touches[0]
          : null;
    },
    onTouchCancel() {
      origin.current = null;
    },
    onTouchEnd(event) {
      const start = origin.current;
      origin.current = null;
      if (!start || event.touches.length || !window.getSelection()?.isCollapsed)
        return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      const dy = end.clientY - start.clientY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      ignoreClick.current = performance.now() + 300;
      turn((rtl ? 1 : -1) * Math.sign(dx));
    },
    onClickCapture(event) {
      if (
        !event.detail ||
        blocked(event.target) ||
        !window.getSelection()?.isCollapsed
      )
        return;
      if (performance.now() < ignoreClick.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!edgeTaps) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      const fraction = (event.clientX - bounds.left) / bounds.width;
      const edge = fraction < 0.19 ? -1 : fraction > 0.81 ? 1 : 0;
      if (!edge) return;
      event.preventDefault();
      event.stopPropagation();
      turn(rtl ? -edge : edge);
    },
  });
}

const strips = 10, moments = 24;
/** How far a part of the sheet has turned, in degrees: `at` is 0 at the spine and 1 at the loose edge. */
export function sheetAngle(at, time) {
  const done = time * time * (3 - 2 * time);
  // The loose edge is lifted first and the spine follows. Past the middle the edge trails and settles last.
  return 180 * done + (at - 0.35) * (80 * Math.sin(2 * Math.PI * done) + 30 * Math.sin(Math.PI * done) ** 2);
}

/** Turns one leaf of an open book on its spine, over `stage`. `old` and `fresh` make copies of the spread. */
export function foldLeaf(stage, forward, width, old, fresh) {

  const make = (className) => Object.assign(document.createElement("div"), { className });
  const before = old(), after = fresh(), part = width / 2 / strips, ahead = forward > 0;
  const window = (page, from) => {
    const face = make("paperFace"), twin = page.cloneNode(true);
    Object.assign(twin.style, { width: width + "px", left: -from + "px" });
    face.append(twin);
    return face;
  };
  // The old page waits on the side where the leaf lands.
  const under = window(before, ahead ? 0 : width / 2), cast = make("paperCast"), leaf = make(ahead ? "paperLeaf" : "paperLeaf back");
  under.className += " paperUnder";
  under.style.left = ahead ? 0 : "50%";
  const timing = { duration: 950 }, side = ahead ? -1 : 1;
  const film = (element, frame) => element.animate(Array.from({ length: moments + 1 }, (_, i) => frame(i / moments)), timing);
  const angle = (strip, time) => sheetAngle(strip / (strips - 1), time);
  // A chain of narrow strips, each hinged on the one before, so the sheet bends like paper.
  let hinge = leaf;
  const bends = [];
  for (let i = 0; i < strips; i++) {
    const strip = make("paperStrip"), near = width / 2 + i * part, far = width / 2 - (i + 1) * part - 1;
    strip.style.width = part + 1 + "px";
    strip.style[ahead ? "left" : "right"] = i ? part + "px" : 0;
    const faces = [window(before, ahead ? near : far), window(after, ahead ? far : near)];
    strip.append(...faces);
    hinge.append(strip);
    hinge = strip;
    bends.push(() => {
      film(strip, (time) => ({ transform: `rotateY(${side * (angle(i, time) - (i ? angle(i - 1, time) : 0))}deg)` }));
      // Paper is darker the more it turns from the light. Each end of a strip meets its neighbour's shade.
      faces.forEach((face, back) => [i - 0.5, i + 0.5].forEach((edge, outer) => {
        const shade = make("paperShade");
        shade.style.transform = ahead === !!(outer ^ back) ? "scaleX(-1)" : "none";
        face.append(shade);
        film(shade, (time) => ({ opacity: (back ? 0.26 : 0.4) * (1 - Math.abs(Math.cos(angle(edge, time) * Math.PI / 180))) }));
      }));
    });
  }
  stage.append(under, cast, leaf);
  bends.forEach((start) => start());
  // The shadow is as wide as the sheet above it.
  const shadow = (time) => {
    let reach = 0;
    for (let i = 0; i < strips; i++) reach += Math.cos(angle(i, time) * Math.PI / 180) / strips;
    return { opacity: Math.sin(Math.PI * time), transform: `scaleX(${-side * reach * 1.12})` };
  };
  film(under, (time) => ({ opacity: Math.min(1, (1 - time) * 12) }));
  const clear = () => [under, cast, leaf].forEach((element) => element.remove());
  const finished = film(cast, shadow).finished.catch(() => {}).then(clear);
  return { finished, clear };
}
