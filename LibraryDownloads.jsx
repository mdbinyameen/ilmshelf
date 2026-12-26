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

const STALL_MS = 60_000;

function packLabel(pack) {
  if (pack.installed) return "Available offline";
  if (pack.waitingForWifi) return "Waiting for Wi-Fi";
  if (pack.confirm) return "Confirmation needed";
  if (pack.failed) return "Download failed";
  if (pack.canceled) return "Download canceled";
  if (pack.stalled) return "No recent progress";
  if (pack.queued) return "Queued by Google Play";
  if (pack.transferring) return "Preparing files";
  if (pack.downloading) return "Downloading";
  return "Download needed";
}

export default function LibraryDownloads({ manage = false }) {
  const [state, setState] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const wasIncomplete = useRef(false);
  const progress = useRef(new Map());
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
        const now = Date.now();
        const details = (result.packs || []).map((pack) => {
          if (result.statusUnavailable || pack.installed || !pack.downloading) {
            progress.current.delete(pack.id);
            return pack;
          }
          const key = [pack.queued, pack.transferring, pack.downloaded, pack.transferPercent].join(":");
          const previous = progress.current.get(pack.id);
          const since = previous?.key === key ? previous.since : now;
          progress.current.set(pack.id, { key, since });
          return { ...pack, stalled: now - since >= STALL_MS };
        });
        setState({ ...result, packs: details });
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

  const showConfirmation = async () => {
    const result = await packs.confirm();
    if (result?.accepted === false) setMessage("Download not approved. You can continue later.");
  };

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
        await showConfirmation();
      } else {
        await packs.retry({ pack: pack.id });
      }
    } catch (error) {
      setMessage(error?.message || "Google Play could not change this download. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (manage) {
    if (!Capacitor.isPluginAvailable("LibraryPacks")) return null;
    return (
      <section className="downloadPage" aria-label="Library downloads">
        <h3>Library downloads</h3>
        <p>Quran text, core books and starter search are included with the app.</p>
        <p>Google Play can deliver additional packs after installation or an update.</p>
        {state?.packs?.map((pack) => {
          const name = packNames[pack.id] || pack.id;
          const working = !pack.installed && !pack.confirm && pack.downloading && !pack.stalled;
          const action = pack.installed ? "Remove" : pack.confirm ? "Continue"
            : working ? "Downloading" : pack.failed || pack.canceled || pack.stalled ? "Retry" : "Download";
          return (
            <div className="downloadPack" key={pack.id}>
              <div>
                <strong>{name}</strong>
                <small>
                  {packLabel(pack)}
                  {pack.bytes > 0 && " · about " + Math.ceil(pack.bytes / 1e6) + " MB of content"}
                  {!pack.installed && pack.downloaded > 0 && " · " + Math.floor(pack.downloaded / 1e6) + " MB received"}
                </small>
                {pack.errorHint && <small>{pack.errorHint}</small>}
              </div>
              <button disabled={busy || working} aria-label={action + " " + name} onClick={() => managePack(pack)}>
                {action}
              </button>
            </div>
          );
        })}
        {message && <p role="status">{message}</p>}
        {unavailable ? (
          <p role="status">Can’t update download status. {state?.statusError || "Retrying automatically."}</p>
        ) : !state && <p role="status">Checking downloads…</p>}
      </section>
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
      if (state.confirm) await showConfirmation(); else await packs.retry();
    } catch (error) {
      setMessage(error?.message || "Google Play couldn’t start the download. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const missing = state.packs.filter((pack) => !pack.installed);
  const failed = missing.find((pack) => pack.failed || pack.canceled);
  const stalled = missing.some((pack) => pack.stalled);
  const allQueued = missing.length > 0 && missing.every((pack) => pack.queued);
  const title = state.confirm ? state.waitingForWifi ? "Library download waiting for Wi-Fi"
    : "Library download needs confirmation" : unavailable ? "Library download status unavailable"
    : failed ? "Library download incomplete" : stalled ? "Library download hasn’t progressed"
    : allQueued ? "Library download queued" : state.active ? "Downloading the full library"
    : "Full library not downloaded";
  const hint = unavailable ? state.statusError || "Can’t update downloads. Retrying automatically."
    : state.waitingForWifi ? "Connect to Wi-Fi, or continue to review Google Play’s download options."
    : failed?.errorHint || (failed?.canceled ? "A download was canceled. You can restart it."
    : stalled ? "No progress reported for a minute. You can retry without removing downloaded packs."
    : `Core books are ready to search. Full library download: ${state.ready} of ${state.count} packs ready.`);
  return (
    <aside className="libraryDownloads" aria-label="Library download">
      <div aria-live="polite">
        <strong>{title}{details}</strong>
        <small>{message || hint}</small>
      </div>
      {(state.confirm || unavailable || !state.active || failed || stalled) &&
        <button disabled={busy} onClick={action}>
          {state.confirm ? "Continue" : "Retry"}
        </button>}
    </aside>
  );
}
