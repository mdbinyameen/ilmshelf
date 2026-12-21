import React, {useEffect, useRef, useState} from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import "./library-downloads.css";

const packs = registerPlugin("LibraryPacks");

// Play-only. The core can be used before the book volumes, printed scans and
// enhanced search index arrive. Capacitor debug builds still ship every file.
export default function LibraryDownloads() {
  const [state, setState] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const wasIncomplete = useRef(false);
  useEffect(() => {
    if (!Capacitor.isPluginAvailable("LibraryPacks")) return;
    let stopped = false;
    let pending = false;
    let timer;
    async function poll() {
      if (stopped || pending || document.hidden) return;
      clearTimeout(timer);
      pending = true;
      let needsPoll = true;
      try {
        const result = await packs.status();
        if (stopped) return;
        needsPoll = result.ready < result.count;
        if (needsPoll) {
          wasIncomplete.current = true;
          setDismissed(false);
        }
        setState(result);
      } catch {
        // Keep the core usable if Play cannot report a status.
      } finally {
        pending = false;
        if (!stopped && needsPoll && !document.hidden) timer = setTimeout(poll, 3000);
      }
    }
    function onVisibility() {
      if (document.hidden) clearTimeout(timer);
      else poll();
    }
    poll();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!state) return null;
  if (state.ready === state.count) {
    if (!wasIncomplete.current || dismissed) return null;
    return (
      <aside className="libraryDownloads" aria-label="Library is ready">
        <div aria-live="polite">
          <strong>Full library ready offline</strong>
          <small>Reopen a book or search to use the full library.</small>
        </div>
        <button onClick={() => setDismissed(true)}>Dismiss</button>
      </aside>
    );
  }
  const details = state.total > 0
    ? ` (${state.estimate ? "about " : ""}${Math.ceil(state.total / 1e6)} MB)` : "";
  const action = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (state.confirm) await packs.confirm(); else await packs.retry();
      setState(await packs.status());
    } catch (error) {
      setMessage(error.message || "Download unavailable. Try again from Google Play.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <aside className="libraryDownloads" aria-label="Library download">
      <div aria-live="polite">
        <strong>
          {state.confirm
            ? "Library download needs confirmation"
            : state.active
              ? "Downloading the full library"
              : "Full library not downloaded"}{details}
        </strong>
        <small>
          {message || `Core books are ready to search. Full library download: ${state.ready} of ${state.count} packs ready.`}
        </small>
      </div>
      {(state.confirm || !state.active) &&
        <button disabled={busy} onClick={action}>
          {state.confirm ? "Continue" : "Retry"}
        </button>}
    </aside>
  );
}
