import React, { useEffect, useState, useMemo } from "react";
import { CapacitorHttp, Capacitor } from "@capacitor/core";
import { ArrowLeft, Search } from "lucide-react";
import { unpack } from "./library-data";
import { fold } from "./database";
const home = "https://islamqa.org/";
const name = (s) =>
  s
    .split("-")
    .map((x) => x[0]?.toUpperCase() + x.slice(1))
    .join(" ");
const schools = {
  hanafi: "Hanafi",
  shafii: "Shafi‘i",
  hanbali: "Hanbali",
  maliki: "Maliki",
};
function cache(key, value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("nibras-public-answers", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("texts");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("texts", value ? "readwrite" : "readonly");
      const store = tx.objectStore("texts");
      const result = value ? store.put(value, key) : store.get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(result.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
async function documentAt(url) {
  if (!url.startsWith(home)) throw Error();
  const native = Capacitor.isNativePlatform();
  const response = native
    ? await CapacitorHttp.get({ url, responseType: "text", readTimeout: 20000 })
    : await fetch(url, { credentials: "omit" });
  if (response.status < 200 || response.status >= 300 ||
      (response.url && !response.url.startsWith(home))) throw Error();
  const html = native ? response.data : await response.text();
  if (typeof html !== "string") throw Error();
  // Extract only text and validated links from this detached, inert fragment.
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content;
}
function Answer({ url, label, title }) {
  const [body, set] = useState(""),
    [status, notice] = useState("");
  async function load() {
    notice("Opening…");
    try {
      const saved = await cache(url).catch(() => null);
      if (typeof saved === "string" && saved) {
        set(saved);
        notice("Saved offline");
        return;
      }
      const doc = await documentAt(url);
      const article =
        doc.querySelector("#qna_only") ||
        doc.querySelector(".brxe-post-content");
      if (!article) throw Error();
      article
        .querySelectorAll("style,script,img,iframe,noscript,.original_source")
        .forEach((n) => n.remove());
      article
        .querySelectorAll("br,p,div,li,h2,h3")
        .forEach((n) => n.after("\n"));
      const text = article.textContent
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n/g, "\n\n")
        .trim();
      if (text.length < 40) throw Error();
      set(text);
      try {
        await cache(url, text);
        notice("Saved offline");
      } catch {
        notice("Could not save offline");
      }
    } catch {
      notice("Unable to load. Check your connection or open the original.");
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !body) load();
      }}
    >
      <summary>
        <small>{label}</small>
        <span>{title}</span>
      </summary>
      <small>{status}</small>
      {body && <p dir="auto">{body}</p>}
      <a href={url} target="_blank" rel="noreferrer">
        Original on IslamQA.org ↗
      </a>
    </details>
  );
}
function Scholar({ row: [slug, title, count] }) {
  const [state, set] = useState(null);
  const url = home + "scholar/" + slug + "/";
  async function load() {
    set("Opening…");
    try {
      const saved = await cache(url).catch(() => null);
      if (Array.isArray(saved) && saved.every(([link, label]) => link?.startsWith(home) && typeof label === "string")) {
        set(saved);
        return;
      }
      const doc = await documentAt(url);
      const links = [...doc.querySelectorAll(".hf-post-card__title a")]
        .map((a) => [a.getAttribute("href"), a.textContent.trim()])
        .filter(([url]) => url?.startsWith(home));
      if (!links.length) throw Error();
      await cache(url, links).catch(() => {});
      set(links);
    } catch {
      set("No cached list. Open the original profile or retry online.");
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (
          e.target === e.currentTarget &&
          e.target.open &&
          !Array.isArray(state)
        )
          load();
      }}
    >
      <summary>
        {title} · {count}
      </summary>
      {Array.isArray(state)
        ? state.map(([href, t]) => (
            <Answer key={href} url={href} title={t} label={title} />
          ))
        : state}
      <a href={url} target="_blank" rel="noreferrer">
        All answers on this profile ↗
      </a>
    </details>
  );
}
export default function Directory({ back, initial }) {
  const [data, set] = useState(),
    [scholars, mode] = useState(false),
    [query, change] = useState(initial),
    [source, choose] = useState(""),
    [limit, more] = useState(20);
  useEffect(() => {
    unpack("/research/directory.bin")
      .then(set)
      .catch(() => set(false));
  }, []);
  const sources = useMemo(
    () => (data ? [...new Set(data[1].map((a) => a[1]))].sort() : []),
    [data],
  );
  const list = useMemo(() => {
    if (!data) return [];
    const terms = fold(query).split(/\s+/);
    return data[scholars ? 0 : 1].filter((row) => {
      if (!scholars && source && row[1] !== source) return false;
      if (!query.trim()) return true;
      const text = scholars ? fold(row[1]) : row.join(" ").replaceAll("-", " ");
      return terms.every((w) => text.includes(w));
    });
  }, [data, query, source, scholars]);
  return (
    <main className="library research directory">
      <button onClick={back}>
        <ArrowLeft size={16} />
        Library search
      </button>
      <h1>IslamQA.org</h1>
      <div className="modes">
        {["Questions", "Scholars"].map((s, i) => (
          <button
            key={s}
            aria-pressed={scholars === !!i}
            onClick={() => {
              mode(!!i);
              change("");
              more(20);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          aria-label="Directory search"
          value={query}
          onChange={(e) => {
            change(e.target.value);
            more(20);
          }}
          placeholder={scholars ? "Find a scholar" : "Search indexed titles"}
        />
      </label>
      {!scholars && (
        <select
          aria-label="Directory source"
          value={source}
          onChange={(e) => {
            choose(e.target.value);
            more(20);
          }}
        >
          <option value="">All institutions</option>
          {sources.map((s) => (
            <option key={s} value={s}>
              {name(s)}
            </option>
          ))}
        </select>
      )}
      <p>
        {!data
          ? data === false
            ? "Directory unavailable"
            : "Opening directory…"
          : list.length.toLocaleString("en") +
            (scholars ? " scholars" : " listings")}
      </p>
      <small>
        Offline directory · Titles are derived from web addresses. Opening a
        listing or scholar loads the public page from IslamQA.org and saves its
        text on this device. Check the original for formatting and context.
      </small>
      <div className="sources">
        {list
          .slice(0, limit)
          .map((row) =>
            scholars ? (
              <Scholar key={row[0]} row={row} />
            ) : (
              <Answer
                key={row.join("/")}
                url={home + row.join("/") + "/"}
                label={schools[row[0]] + " · " + name(row[1]) + " · " + row[2]}
                title={decodeURIComponentSafe(row[3]).replaceAll("-", " ")}
              />
            ),
          )}
      </div>
      {limit < list.length && (
        <button onClick={() => more(limit + 20)}>Show more</button>
      )}
    </main>
  );
}
function decodeURIComponentSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
