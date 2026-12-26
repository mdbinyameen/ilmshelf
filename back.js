import { useEffect, useRef } from "react";

// The phone's Back button closes the innermost open part of a page first.
const open = [];
window.addEventListener("nibrasReaderBack", (event) => {
  if (event.defaultPrevented || !open.length) return;
  event.preventDefault();
  open.reduce((top, item) => (item.depth >= top.depth ? item : top)).close();
});

/** Runs `close` when Back is pressed. Without a function, Back is left to the page around it. */
export function useBack(close, depth = 1) {
  const latest = useRef(close);
  latest.current = close;
  const on = Boolean(close);
  useEffect(() => {
    if (!on) return;
    const item = { depth, close: () => latest.current() };
    open.push(item);
    return () => { open.splice(open.indexOf(item), 1); };
  }, [on, depth]);
}
