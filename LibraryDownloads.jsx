import React, {useEffect, useRef, useState} from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import "./library-downloads.css";

const packs = registerPlugin("LibraryPacks");

// Play-only. The core can be used before the book volumes, printed scans and
// enhanced search index arrive. Capacitor debug builds still ship every file.
const packNames = {
  quran_pages: "Printed Quran pages",
  book_library: "Book volumes",
  hybrid_search: "Full enhanced search",
};

export default function LibraryDownloads({ manage = false }) {
  const [state, setState] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const wasIncomplete = useRef(false);
  useEffect(() => {
    if (busy || !Capacitor.isPluginAvailable("LibraryPacks")) return;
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
        const incomplete = result.ready < result.count;
        needsPoll = manage || incomplete;
        if (incomplete) {
          wasIncomplete.current = true;
          setDismissed(false);
        }
        setUnavailable(incomplete && Boolean(result.statusUnavailable));
        setState(result);
      } catch {
        if (!stopped) setUnavailable(true);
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
  }, [manage, busy]);

  const managePack = async (pack) => {
    const name = packNames[pack.id];
    if (pack.installed && !window.confirm("Remove " + name + " from this device?")) return;
    setBusy(true);
    setMessage("");
    try {
      if (pack.installed) {
        await packs.remove({ pack: pack.id });
        setMessage("Google Play accepted the removal request.");
      } else if (pack.confirm) {
        await packs.confirm();
      } else {
        await packs.retry({ pack: pack.id });
      }
    } catch {
      setMessage("Google Play could not change this download. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (manage) {
    return (
      <main className="library downloadPage">
        <h1>Library downloads</h1>
        <p>Quran text, core books and starter search are included with the app.</p>
        <p>Google Play can deliver additional packs after installation or an update.</p>
        {state?.packs?.map((pack) => (
          <div className="downloadPack" key={pack.id}>
            <div>
              <strong>{packNames[pack.id] || pack.id}</strong>
              <small>
                {pack.installed ? "Available offline" : pack.confirm ? "Confirmation needed" : pack.downloading ? "Downloading" : "Download needed"}
                {pack.bytes > 0 && " · about " + Math.ceil(pack.bytes / 1e6) + " MB of content"}
              </small>
            </div>
            <button disabled={busy || pack.downloading && !pack.confirm}
              aria-label={(pack.installed ? "Remove " : pack.confirm ? "Continue " : pack.downloading ? "Downloading " : "Download ") + packNames[pack.id]}
              onClick={() => managePack(pack)}>
              {pack.installed ? "Remove" : pack.confirm ? "Continue" : pack.downloading ? "Downloading" : "Download"}
            </button>
          </div>
        ))}
        {message && <p role="status">{message}</p>}
        {unavailable ? (
          <p role="status">Can’t update download status. Retrying automatically.</p>
        ) : !state && <p role="status">Checking downloads…</p>}
      </main>
    );
  }
  if (unavailable && !state) return (
    <aside className="libraryDownloads" aria-label="Library download">
      <small role="status">Can’t check downloads. Retrying automatically. Core books are available offline.</small>
    </aside>
  );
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
    } catch {
      setMessage("Download unavailable. Try again from Google Play.");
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
          {message || (unavailable ? "Can’t update downloads. Retrying automatically." : `Core books are ready to search. Full library download: ${state.ready} of ${state.count} packs ready.`)}
        </small>
      </div>
      {(state.confirm || !state.active) &&
        <button disabled={busy} onClick={action}>
          {state.confirm ? "Continue" : "Retry"}
        </button>}
    </aside>
  );
}
