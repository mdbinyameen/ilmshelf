// Small vibrations on an Android phone. The phone's own touch feedback setting also has to be on.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { readStorage, setStorage } from "./app-storage.js";

const key = "nur.touch";
const Native = registerPlugin("TouchFeedback");
export const canFeel = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("TouchFeedback");
export const feels = () => readStorage(key) !== "off";
export const chooseFeel = (on) => setStorage(key, on ? "on" : "off");

/** Why the phone itself keeps still: "setting", "battery" or "". */
export const touchBlocked = () => Native.blocked().then(({ why }) => why ?? "", () => "");
export const openTouchSettings = () => Native.openSettings();

let last = -Infinity;
/** "tick" for a step while moving, "tap" for a choice, "done" when something worked out. */
export function feel(kind) {
  if (!canFeel() || !feels()) return;
  const now = performance.now();
  if (kind === "tick" && now - last < 50) return; // a fast slide would buzz without a break
  last = now;
  Native.feel({ kind }).catch(() => {});
}

/** One place for every choice, tab, slider and card that snaps into place. */
export function watchTouch() {
  if (!canFeel()) return;
  let touched = -Infinity;
  const touch = () => { touched = performance.now(); };
  for (const name of ["pointerdown", "touchend"]) document.addEventListener(name, touch, { capture: true, passive: true });
  document.addEventListener("click", (event) => { if (event.target.closest?.("button[aria-pressed], nav button")) feel("tap"); }, true);
  document.addEventListener("input", (event) => { if (event.target.type === "range") feel("tick"); }, true);
  // Older web views do not send this event. A card can also snap when the page changes by itself, which should stay still.
  document.addEventListener("scrollsnapchange", (event) => { if (!event.target.closest?.(".wheel") && performance.now() - touched < 3000) feel("tick"); }, true);
}
