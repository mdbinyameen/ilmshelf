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
    let timer;
    async function poll() {
      try {
        const result = await packs.status();
        if (!stopped) {
          if (result.ready < result.count) wasIncomplete.current = true;
          setState(result);
        }
        if (result.ready === result.count) return;
      } catch { /* Retry on the next poll; the core is usable regardless. */ }
      if (!stopped) timer = setTimeout(poll, 3000);
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  if (!state) return null;
  if (state.ready === state.count) {
    if (!wasIncomplete.current || dismissed) return null;
    return (
      <aside className="libraryDownloads" aria-label="Library is ready">
        <div aria-live="polite">
          <strong>Full library ready offline</strong>
          <small>Reopen any book or search that was waiting for the download.</small>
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
          {state.active ? "Downloading the full library" : "Full library not downloaded"}{details}
        </strong>
        <small>
          {message || `Books, printed Quran pages and enhanced search work offline after the download. ${state.ready}/${state.count} packs ready.`}
        </small>
      </div>
      {(state.confirm || !state.active) &&
        <button disabled={busy} onClick={action}>
          {state.confirm ? "Continue" : "Retry"}
        </button>}
    </aside>
  );
}
