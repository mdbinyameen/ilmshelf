import React, { useEffect, useLayoutEffect, useRef } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const box = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
const place = ({ x, y }, sx = 1, sy = 1) => `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;

/**
 * A row of buttons with one glass lens that glides to the chosen button.
 * `chosen` is the index of that button, or -1 to hide the lens. With `onSlide`
 * the lens can also be dragged, and the button under it is chosen on release.
 */
export default function GlassBar({ as: Bar = "div", chosen, onSlide, children, className = "", ...rest }) {
  const bar = useRef(null), lens = useRef(null);
  const at = useRef(null); // where the lens rests, or null while hidden
  const drag = useRef(null), dragged = useRef(false);
  const items = () => [...bar.current.querySelectorAll(":scope > button")];

  const settle = (index, glide) => {
    const target = items()[index], from = at.current, el = lens.current;
    if (!target || !target.offsetWidth) {
      at.current = null;
      el.style.opacity = 0;
      return;
    }
    const to = box(target);
    at.current = to;
    Object.assign(el.style, { width: to.w + "px", height: to.h + "px", opacity: 1, transform: place(to) });
    if (!glide || still()) return;
    if (!from) {
      el.animate([{ opacity: 0, transform: place(to, 0.6, 0.6) }, { opacity: 1, transform: place(to) }], { duration: 260, easing: "ease-out" });
      return;
    }
    if (from.x === to.x && from.y === to.y && !from.held) return;
    // Like a drop of liquid: it stretches along the way, runs a little too far, and settles.
    const along = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
    const between = (part) => ({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
    const stretch = Math.min(0.3, Math.hypot(to.x - from.x, to.y - from.y) / 600) + 0.08;
    el.animate([
      { transform: place(from, from.held ? 1.12 : 1, from.held ? 1.12 : 1) },
      { transform: place(between(0.55), along ? 1 + stretch : 1.06, along ? 1.06 : 1 + stretch), offset: 0.35 },
      { transform: place(between(1.03), along ? 0.96 : 1.02, along ? 1.03 : 0.96), offset: 0.72 },
      { transform: place(to) },
    ], { duration: 430, easing: "ease-in-out" });
  };

  const before = useRef(false);
  useLayoutEffect(() => {
    settle(chosen, before.current);
    before.current = true;
  }, [chosen]);
  const latest = useRef(chosen);
  latest.current = chosen;
  useEffect(() => {
    // New sizes, turned phones and loaded fonts move the buttons.
    const watch = new ResizeObserver(() => { if (bar.current && !drag.current?.moving) settle(latest.current, false); });
    watch.observe(bar.current);
    items().forEach((item) => watch.observe(item));
    return () => watch.disconnect();
  }, []);

  const nearest = (x, y) => {
    let best = 0, least = Infinity;
    items().forEach((item, i) => {
      const { left, top, width, height } = item.getBoundingClientRect();
      const far = Math.hypot(x - left - width / 2, y - top - height / 2);
      if (far < least) { least = far; best = i; }
    });
    return best;
  };
  const mark = (index) => items().forEach((item, i) => item.toggleAttribute("data-under", i === index));
  const end = (event, cancelled) => {
    const { moving } = drag.current || {};
    drag.current = null;
    if (!moving) return;
    mark(-1);
    lens.current.classList.remove("held");
    const index = cancelled ? latest.current : nearest(event.clientX, event.clientY);
    // The browser may still send a click to the button where the finger came up.
    dragged.current = true;
    setTimeout(() => { dragged.current = false; }, 0);
    settle(index, true);
    if (!cancelled && index !== latest.current) onSlide(index);
  };
  const sliding = onSlide && {
    onPointerDown: (event) => { if (event.button === 0) drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId }; },
    onPointerMove: (event) => {
      const now = drag.current;
      if (!now || now.id !== event.pointerId) return;
      if (!now.moving) {
        if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < 8) return;
        now.moving = true;
        bar.current.setPointerCapture(event.pointerId);
        lens.current.classList.add("held");
      }
      const index = nearest(event.clientX, event.clientY), all = items().map(box);
      const { left, top } = bar.current.getBoundingClientRect();
      const { w, h } = all[index], first = all[0], last = all.at(-1);
      const within = (value, low, high) => Math.min(high, Math.max(low, value));
      at.current = {
        x: within(event.clientX - left - w / 2, first.x, last.x), y: within(event.clientY - top - h / 2, first.y, last.y), w, h, held: true,
      };
      Object.assign(lens.current.style, { width: w + "px", height: h + "px", opacity: 1, transform: place(at.current, 1.12, 1.12) });
      mark(index);
    },
    onPointerUp: (event) => end(event, false),
    onPointerCancel: (event) => end(event, true),
    onClickCapture: (event) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  return (
    <Bar ref={bar} className={("glassBar " + className).trim()} {...rest} {...sliding}>
      <span ref={lens} className="glassLens" aria-hidden="true" />
      {children}
    </Bar>
  );
}
