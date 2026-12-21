import React, { useState, useEffect, useRef } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { ZoomIn, ZoomOut, Download } from "lucide-react";
import sizes from "./scan-sizes.json";

const reader = registerPlugin("ScanReader");
const tasks = new Map();
export default function ScanPage({ volume, page, preview }) {
  const { id, url } = volume;
  const size = sizes[id];
  const [status, set] = useState("loading"),
    [src, image] = useState(preview),
    [zoom, change] = useState(1),
    [attempt, retry] = useState(0);
  const area = useRef();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!Capacitor.isNativePlatform()) {
          set("browser");
          return;
        }
        if (tasks.has(id)) {
          set("downloading");
          await tasks.get(id);
        }
        if (!active) return;
        const { jpeg } = await reader.page({ id, size, page: Number(page) });
        if (!active) return;
        if (jpeg) {
          image("data:image/jpeg;base64," + jpeg);
          set("ready");
        } else set("missing");
      } catch {
        if (active) set("error");
      }
    }
    load();
    const reload = (e) => {
      if (e.detail === id) retry((n) => n + 1);
    };
    window.addEventListener("volume-ready", reload);
    return () => {
      window.removeEventListener("volume-ready", reload);
      active = false;
    };
  }, [attempt, id, page, size]);
  function download() {
    if (!tasks.has(id)) {
      const link = url.replace("/details/", "/download/") + ".pdf";
      const task = reader
        .download({ id, size, url: link })
        .finally(() => tasks.delete(id));
      tasks.set(id, task);
      task.then(
        () =>
          window.dispatchEvent(new CustomEvent("volume-ready", { detail: id })),
        () => {},
      );
    }
    retry((n) => n + 1);
  }
  useEffect(() => {
    if (area.current) area.current.scrollLeft = area.current.scrollWidth;
  }, [zoom, src]);
  return (
    <div className="scanPage">
      {status === "loading" && (
        <small aria-live="polite">Opening original page…</small>
      )}
      {status === "downloading" && (
        <p aria-live="polite">
          Downloading the original volume… Keep IlmShelf open.
        </p>
      )}
      {status === "browser" && !src && (
        <p>Open the original scan below to read the printed Urdu.</p>
      )}
      {(status === "missing" || status === "error") && (
        <>
          <small>
            {status === "error"
              ? "Couldn’t open the volume. Check your connection and available space."
              : "Save the original PDF once to read its printed Urdu offline."}
          </small>
          <button className="download" onClick={download}>
            <Download size={18} />
            {status === "error" ? "Retry" : "Download volume"} ·{" "}
            {Math.ceil(size / 1048576)} MB
          </button>
        </>
      )}
      {src && (
        <>
          <div className="scanTools">
            <button
              aria-label="Zoom out"
              disabled={zoom === 1}
              onClick={() => change(zoom - 1)}
            >
              <ZoomOut />
            </button>
            <button onClick={() => change(1)}>
              {zoom === 1 ? "Fit page" : zoom + "× · Reset"}
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom === 4}
              onClick={() => change(zoom + 1)}
            >
              <ZoomIn />
            </button>
          </div>
          <div
            ref={area}
            className={zoom > 1 ? "scanViewport enlarged" : "scanViewport"}
          >
            <img
              alt={"Original PDF page " + page}
              style={{ width: zoom * 100 + "%" }}
              src={src}
            />
          </div>
        </>
      )}
    </div>
  );
}
