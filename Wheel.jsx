import React, { Children, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { feel } from "./haptics.js";
import "./wheel.css";

const ROW = 48; // the same height as in wheel.css
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Rows({ options, start, done, floating, height = Math.min(5, Math.max(3, options.length)) | 1 }) {
  const list = useRef(null), at = useRef(start), finish = useRef(null);
  // Closing also removes the wheel, so the choice must be made only once.
  finish.current ??= (i) => { finish.current = () => {}; done(i); };
  const turn = () => {
    const box = list.current, place = box.scrollTop / ROW;
    const now = Math.min(options.length - 1, Math.max(0, Math.round(place)));
    if (now !== at.current) { at.current = now; feel("tick"); }
    [...box.children].forEach((row, i) => {
      const far = Math.max(-3, Math.min(3, i - place));
      row.style.opacity = 1 - Math.abs(far) * 0.27;
      row.style.transform = still() ? "" : `perspective(420px) rotateX(${far * -20}deg)`;
    });
  };
  useLayoutEffect(() => { list.current.scrollTop = start * ROW; turn(); }, []);
  useEffect(() => {
    if (!floating) list.current.parentElement.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
    // The choice is made when the wheel closes, so passing over a language changes nothing.
    const outside = (event) => { if (!list.current?.parentElement.contains(event.target)) finish.current(at.current); };
    document.addEventListener("pointerdown", outside, true);
    return () => { document.removeEventListener("pointerdown", outside, true); finish.current(at.current); };
  }, []);
  const tap = (i) => i === at.current ? finish.current(i) : list.current.scrollTo({ top: i * ROW, behavior: still() ? "auto" : "smooth" });
  return (
    <div className="wheel" aria-hidden="true" style={{ "--rows": height }}>
      <i className="wheelGlass" />
      <div ref={list} className="wheelRows" onScroll={turn}>
        {options.map((option, i) => <div key={option.id} onClick={() => tap(i)}><Row {...option} /></div>)}
      </div>
    </div>
  );
}
const Row = ({ name, note }) => <><b dir="auto">{name}</b>{note && <small>{note}</small>}</>;

/**
 * Takes the place of a <select>, with the same options. `data-note` on an option is a second line.
 * A glass bar shows the current choice, and a tap opens a wheel around it. Screen readers and keyboards use the select.
 * `floating` opens the wheel over the page, for a bar with no room.
 */
export default function Wheel({ value, onChange, children, floating, ...rest }) {
  const [open, setOpen] = useState(false);
  const options = Children.toArray(children).map(({ props }) => {
    const name = [].concat(props.children).join("");
    return { id: String(props.value ?? name), name, note: props["data-note"] };
  });
  const index = Math.max(0, options.findIndex(({ id }) => id === String(value)));
  const done = (i) => { setOpen(false); if (options[i].id !== String(value)) onChange({ target: { value: options[i].id } }); };
  return (
    <span className={"wheelBox" + (floating ? " floating" : "")} onClick={(event) => event.preventDefault() /* the label would move the focus */}>
      <select {...rest} className="wheelSelect" value={value} onChange={onChange}>
        {options.map(({ id, name, note }) => <option key={id} value={id}>{note ? `${name} · ${note}` : name}</option>)}
      </select>
      {open ? <Rows options={options} start={index} done={done} floating={floating} /> : (
        <button type="button" className="wheelBar" tabIndex={-1} aria-hidden="true" onClick={() => { feel("tap"); setOpen(true); }}>
          <span><Row {...options[index]} /></span><ChevronsUpDown size={18} />
        </button>
      )}
    </span>
  );
}
