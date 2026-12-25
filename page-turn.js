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
      "dialog,a,input,select,summary,.scanTools,.download,.scanViewport.enlarged,.zoom:has(.large),button:not(.zoom button,.wordRow,.studyWord)",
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
