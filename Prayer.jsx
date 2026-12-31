import Wheel from "./Wheel.jsx";
import { Urdu } from "./Urdu.jsx";
import PrayerReminderSettings from "./PrayerReminderSettings.jsx";
import { refreshPrayerReminders, supportsPrayerReminders } from "./prayer-reminders.js";
import { setStorage } from "./app-storage.js";
import { hijriDate, hijriParts } from "./hijri.js";
import { daily } from "./content.js";
import WatchReports from "./WatchReports.jsx";
import { prayerPlan } from "./watch-sync.js";
import { prayers } from "./Learning";
import React, { useState, useEffect, useRef } from "react";
import { currentPlace, placeProblem } from "./location.js";
import { createNeedle, direction } from "./compass.js";
import { headset } from "./xr.js";
import { feel } from "./haptics.js";
import { registerPlugin, Capacitor, CapacitorHttp } from "@capacitor/core";
import {
  BookOpen,
  Quote,
  Watch,
  Download,
  CalendarClock,
  Send,
  Trash2,
  Navigation,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { quran } from "./library-data";
import { scoped } from "./profiles";
import { readPrayers } from "./preferences.js";
import {
  day,
  names,
  guide,
  types,
  summary,
  extraPrayers,
  schedule,
  calculationMethods,
  highLatitudeRules,
  validPrayerTime,
  nearest,
} from "./prayer";
import MyMosque, { mapLink } from "./MyMosque.jsx";
import DeviceCard, { WatchArt } from "./DeviceArt.jsx";
import "./prayer.css";
const Native = registerPlugin("PrayerBridge");
const native = Capacitor.isNativePlatform();
const hasWear = Capacitor.getPlatform() === "android";
const hasAppleWatch = Capacitor.getPlatform() === "ios";
export const supportsWatch = hasWear || hasAppleWatch;
export const openStore = () => Native.openWatchStore();
export const syncWatch = (kind, data) =>
  Native.sendWatch({ kind, payload: JSON.stringify(data) });
function WatchSettings({ config }) {
  const [delay, setDelay] = useState(0);
  const [message, setMessage] = useState("");
  async function send(clear) {
    const plan = clear ? [] : prayerPlan(config, new Date(), delay);
    if (!clear && !plan.length) {
      setMessage("Set your location in Prayers first.");
      return;
    }
    try {
      await syncWatch("plan", plan);
      setMessage(
        clear
          ? "Schedule removal queued. Check the watch."
          : hasAppleWatch
            ? "Prayer times queued for Apple Watch."
            : "Queued for Wear OS. Confirm the next time and enable Auto on the watch.",
      );
    } catch {
      setMessage(hasAppleWatch ? "Cannot sync. Check your Apple Watch pairing." : "Cannot sync. Check Google Play services and try again.");
    }
  }
  return (
    <div className="panel">
      <b>
        <CalendarClock size={18} /> {hasAppleWatch ? "Apple Watch" : "Galaxy Watch · Wear OS"}
      </b>
      <p>
        Send 30 days of prayer times to paired IlmShelf watches. Coordinates stay
        here. Send again after travelling or changing prayer settings.
      </p>
      {hasWear && <details>
        <summary>Auto-start setup</summary>
        <p>The rakat counter is a beta. It can miss a rakat or count one too many. Do not rely on it for your prayer.</p>
        <ol>
          <li>Install IlmShelf on your paired Wear OS watch and open the prayer counter.</li>
          <li>On the watch, select Calibrate and follow the five-position practice.</li>
          <li>Set your location in Prayers → Times, then choose a delay and send the schedule below.</li>
          <li>On the watch, turn on Auto and follow any permission prompts. Confirm the next prayer and time on the watch before relying on auto-start.</li>
        </ol>
      </details>}
      <label>
        {hasAppleWatch ? "Watch reminder delay" : "Start delay"}{" "}
        <Wheel value={delay} onChange={(e) => setDelay(+e.target.value)}>
          {[0, 5, 10, 15, 20, 30, 45, 60].map((m) => (
            <option key={m} value={m}>
              {m ? m + " minutes" : "At prayer time"}
            </option>
          ))}
        </Wheel>
      </label>
      <button onClick={() => send(false)}>
        <Send size={16} />
        Send times to watch
      </button>
      <button onClick={() => send(true)}>
        <Trash2 size={16} />
        Clear watch schedule
      </button>
      <small role="status">{message}</small>
    </div>
  );
}
const short = (d) =>
  d?.getTime()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";
const shift = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
export function publishWidget(config) {
  if (!native) return;
  const now = new Date();
  const today = day(now);
  const days = {};
  for (let i = 0; i < 30; i++) {
    const date = shift(now, i);
    const [ayah, hadith] = daily(date);
    const { times, sunrise } = schedule(config || {}, date);
    days[day(date)] = {
      // For the phone's assistant. Only the times are shared, never the location.
      times: times?.every(validPrayerTime)
        ? [["Fajr", times[0]], ["Sunrise", sunrise], ...names.slice(1).map((name, n) => [name, times[n + 1]])]
          .map(([name, time]) => name + " " + time.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })).join(", ")
        : "",
      hijri: hijriDate(date),
      ayah: ayah.source + " · " + ayah.text,
      hadith: hadith.source + " · " + hadith.text,
    };
  }
  Native.publish({
    title: "IlmShelf",
    day: today,
    text: config?.logs?.[today]?.length ? summary(config.logs[today]) : "",
    days: JSON.stringify(days),
  }).catch(() => {});
}

/** What the watch shows now: the next prayer, and the prayers logged today. */
function nextPrayer(config, now = new Date()) {
  const logged = names.map((name) => (config.logs[day(now)] || []).some((row) => row.name === name));
  for (const date of [now, shift(now, 1)]) {
    const { times } = schedule(config, date);
    const i = times?.every(validPrayerTime) ? times.findIndex((time) => time > now) : -1;
    if (i >= 0) return { prayer: names[i], time: short(times[i]), logged };
  }
  return { logged };
}

export function WatchPage({ send }) {
  const [config, setConfig] = useState(() => readPrayers(scoped));
  async function changeLogs(change) {
    const current = readPrayers(scoped), next = { ...current, logs: change(current.logs) };
    try {
      await setStorage(scoped("prayers"), JSON.stringify(next));
    } catch {
      return false;
    }
    setConfig(next);
    publishWidget(next);
    return true;
  }
  const [installMessage, setInstallMessage] = useState("");
  const [watch, setWatch] = useState(null); // null until the phone has answered
  useEffect(() => {
    let active = true;
    function refresh() {
      if (document.hidden) return;
      (hasAppleWatch ? Native.appleWatchStatus().then(({ paired, installed }) => ({ name: paired ? "Apple Watch" : "", installed })) : Native.watchStatus())
        .then((status) => active && setWatch(status), () => active && setWatch({ name: "" }));
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 2500);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  async function openWatchStore() {
    setInstallMessage("");
    try {
      await openStore();
    } catch {
      setInstallMessage("Couldn’t open Google Play from IlmShelf.");
    }
  }
  return (
    <main className="prayers watchPage">
      <h1>
        <Watch /> Watch
      </h1>
      <div className="watchMain">
        <DeviceCard on={watch?.name} title={watch?.name || (watch ? "No watch in reach" : "Looking for your watch…")}
          art={<WatchArt name={watch?.name} apple={hasAppleWatch} {...nextPrayer(config)} />}>
          {watch?.name ? (hasAppleWatch ? "Paired" : "Connected") : watch ? "Check that it is paired, nearby and switched on." : ""}
        </DeviceCard>
        <section className="panel">
          <h2>Send a reading</h2>
          {daily(new Date())
            .slice(0, 2)
            .map((card, i) => (
              <button key={card.id} onClick={() => send(card)}>
                {i ? <Quote size={18} /> : <BookOpen size={18} />} Send today’s{" "}
                {i ? "hadith" : "ayah"}
              </button>
            ))}
        </section>
        <WatchPrayer config={config} change={changeLogs} />
        <WatchSettings config={config} />
        {hasWear && (
          <section className="panel watchInstall" aria-labelledby="watch-install-title">
            <h2 id="watch-install-title">Install IlmShelf on your watch</h2>
            <p>Open Google Play and select your Wear OS watch from the device list next to Install.</p>
            <button onClick={openWatchStore}>
              <Download size={18} /> Open Google Play
            </button>
            {installMessage && (
              <p role="status">
                {installMessage} Search for IlmShelf in the Play Store.
              </p>
            )}
          </section>
        )}
        {hasAppleWatch && (
          <section className="panel watchInstall">
            <h2>Install IlmShelf on Apple Watch</h2>
            <p>{watch?.installed
              ? "IlmShelf is installed on your paired Apple Watch."
              : "On your iPhone, open the Watch app. Under My Watch → Available Apps, tap Install next to IlmShelf."}</p>
          </section>
        )}
      </div>
      <WatchReports bridge={Native} />
    </main>
  );
}

/** The prayer on the watch now, to save when it ends, and the ones saved today. */
function WatchPrayer({ config, change }) {
  const [watch, setWatch] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!supportsWatch) return;
    let cancelled = false;
    async function read() {
      try {
        const current = await Native.livePrayer();
        if (cancelled) return;
        setWatch((old) => current?.active ? current : old?.active ? (current?.start === old.start ? current : null) : old);
      } catch {
        if (!cancelled) setWatch(null);
      }
    }
    read();
    const timer = setInterval(read, 700);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);
  const today = day(new Date()), rows = config.logs[today] || [];
  async function save(logs) {
    setError("");
    if (!await change(logs)) setError("Could not save changes. Free up storage and try again.");
    else return true;
  }
  // A watch prayer belongs to the day it began, even when saved after midnight.
  const target = watch && day(new Date(watch.start)), saved = watch && (config.logs[target] || []);
  const type = types.includes(watch?.name) ? watch.name : types[0];
  function prayerName() {
    const known = [watch.prayer, watch.name].find((name) => names.includes(name));
    const { times } = schedule(config, new Date(watch.start));
    return known || names[times?.every(validPrayerTime) ? times.reduce((latest, time, i) => (time <= watch.start ? i : latest), names.length - 1) : 0];
  }
  return (
    <>
      {watch && (
        <div className="panel counter">
          <b>
            {watch.active ? "Live" : "Review"} · {hasAppleWatch ? "Apple Watch" : "Galaxy Watch"} · {watch.name}
          </b>
          <div className="line dial">
            <strong>{watch.rakats}</strong> rakats
          </div>
          <p aria-live="polite">
            {watch.bows} bows · {watch.sujood} sujood
          </p>
          {watch.extraSujood > 0 && <p>Extra sujood · {watch.extraSujood}</p>}
          {!watch.active && (
            <>
              <button
                disabled={saved.some((row) => row.watchStart === watch.start) || !watch.rakats}
                onClick={async () => {
                  const entry = { name: prayerName(), type, count: watch.rakats, watchStart: watch.start };
                  if (await save((logs) => ({ ...logs, [target]: [...(logs[target] || []), entry] }))) setWatch(null);
                }}
              >
                Save {watch.rakats} {type}
              </button>
              <button onClick={() => setWatch(null)}>Dismiss</button>
            </>
          )}
        </div>
      )}
      {rows.length > 0 && (
        <div className="panel">
          <b>Saved today · {summary(rows)}</b>
          {rows.map((row, i) => (
            <div key={i} className="line">
              {row.name} · {row.count} {row.type}
              <button onClick={() => save((logs) => ({ ...logs, [today]: (logs[today] || []).filter((_, j) => j !== i) }))}>Remove</button>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function Calendar({ date, change, logs }) {
  const delta = (n) => {
    const adjacent = shift(start, n > 0 ? 30 : -1);
    const first = shift(adjacent, 1 - num(adjacent));
    change(first);
  };
  const num = (d) => hijriParts(d).day;
  const start = shift(date, 1 - num(date));
  return (
    <div className="panel">
      <div className="line">
        <button aria-label="Previous month" onClick={() => delta(-1)}>
          <ChevronLeft />
        </button>
        {hijriDate(date)}
        <button aria-label="Next month" onClick={() => delta(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="dateKey">
        <b>Hijri</b>
        <span>Gregorian</span>
      </div>
      <div className="month">
        {"SMTWTFS".split("").map((x, i) => (
          <small key={i}>{x}</small>
        ))}
        {Array.from({ length: 30 }, (_, i) => shift(start, i)).map((d, i) =>
          i && num(d) === 1 ? null : (
            <button
              key={i}
              style={{ gridColumnStart: i ? undefined : start.getDay() + 1 }}
              aria-pressed={day(d) === day(date)}
              aria-label={hijriDate(d) + " · " + d.toLocaleDateString("en-GB")}
              onClick={() => change(d)}
            >
              {num(d)}
              <small>
                {d.getDate()}
                {logs[day(d)]?.length ? " •" : ""}
              </small>
            </button>
          ),
        )}
      </div>
      <p>
        Umm al-Qura · Civil day view. Local moon sightings may differ. Dots mark
        prayer records.
      </p>
    </div>
  );
}
export function Duas() {
  const [data, set] = useState();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    quran(controller.signal)
      .then((verses) => {
        if (controller.signal.aborted) return;
        const complete = prayers.every(([chapter, verse]) => {
          const row = verses?.[chapter - 1]?.[verse - 1];
          return Array.isArray(row) && row.length >= 3;
        });
        set(complete ? verses : false);
      })
      .catch(() => {
        if (!controller.signal.aborted) set(false);
      });
    return () => controller.abort();
  }, [attempt]);
  return !data ? (
    <div role="status">
      {data === false ? (
        <>
          <p>Unable to load verses.</p>
          <button className="action" onClick={() => {
            set(undefined);
            retry((n) => n + 1);
          }}>Retry loading verses</button>
        </>
      ) : "Opening duas…"}
    </div>
  ) : (
    <>
      {" "}
      {prayers.map(([n, k, title]) => {
        const [ar, en, ur] = data[n - 1][k - 1];
        return (
          <div className="panel" key={n + ":" + k}>
            <b>
              {title} · Quran {n}:{k}
            </b>
            <p dir="rtl" lang="ar">
              {ar}
            </p>
            <p>{en}</p>
            <Urdu>{ur}</Urdu>
          </div>
        );
      })}
    </>
  );
}
export const Kaaba = (props) => (
  <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true" {...props}>
    <path d="M16 3 29 8v16l-13 5L3 24V8Z" fill="#17171c" stroke="var(--gold)" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="m3 8 13 5 13-5M16 13v16" fill="none" stroke="#ffffff40" />
    <path d="m3 12.5 13 5 13-5" fill="none" stroke="#e3b55b" strokeWidth="2.6" />
    <path d="m20.5 27.2v-6.2l4-1.500v6.2Z" fill="#e3b55b" />
  </svg>
);
/** Where the phone points, or null without a compass. The sensor runs only while `on`. */
function useHeading(coords, on) {
  const [heading, setHeading] = useState(null);
  const [hint, setHint] = useState("");
  useEffect(() => {
    if (!on) return;
    let active = true,
      listener,
      timeout,
      needle = createNeedle(),
      doubt = 0;
    function update(angle, weak) {
      if (!active) return;
      // A missing reading keeps the arrow where it is. Only a silent compass removes it.
      if (!Number.isFinite(angle)) return;
      clearTimeout(timeout);
      setHeading(needle((angle + 360) % 360));
      doubt = Math.max(0, Math.min(40, doubt + (weak ? 1 : -1)));
      if (doubt === 0) setHint("");
      else if (doubt >= 25) setHint("The compass may be off. Move the phone in a figure of eight, away from metal and magnets.");
      timeout = setTimeout(() => {
        needle = createNeedle();
        setHeading(null);
      }, 3000);
    }
    function orient(event) {
      const offset = screen.orientation?.angle ?? window.orientation ?? 0;
      if (Number.isFinite(event.webkitCompassHeading)) {
        update(
          event.webkitCompassAccuracy < 0
            ? null
            : event.webkitCompassHeading + offset,
        );
      } else if (event.absolute && Number.isFinite(event.alpha))
        update(360 - event.alpha + offset);
    }
    function visibility() {
      if (document.hidden) {
        clearTimeout(timeout);
        needle = createNeedle();
        setHeading(null);
      }
      if (hasWear && listener) {
        Native.compass({
          on: !document.hidden,
          lat: coords[0],
          lon: coords[1],
        }).catch(() => {
          if (active) setHeading(null);
        });
      }
    }
    if (hasWear) {
      Native.addListener("heading", (data) => update(data.heading, data.weak))
        .then((handle) => {
          if (!active) return handle.remove();
          listener = handle;
          visibility();
        })
        .catch(() => {});
    } else {
      window.addEventListener("deviceorientationabsolute", orient);
      window.addEventListener("deviceorientation", orient);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("deviceorientationabsolute", orient);
      window.removeEventListener("deviceorientation", orient);
      if (listener) {
        listener.remove();
        Native.compass({ on: false }).catch(() => {});
      }
    };
  }, [on, coords[0], coords[1]]);
  return [heading, hint, setHint];
}
/** The arrow goes round the Kaaba to the side to turn to. It shows only when the phone knows its direction. */
export function QiblaButton({ config, bearing }) {
  const button = useRef(), side = useRef(null);
  const [open, setOpen] = useState(false), [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    watch.observe(button.current);
    return () => watch.disconnect();
  }, []);
  // The sheet has its own compass, so this one rests meanwhile.
  const [heading] = useHeading(config.coords, seen && !open);
  const turn = heading === null ? null : ((bearing - heading + 540) % 360) - 180;
  side.current = turn === null ? null : direction(turn, side.current);
  return (
    <>
      <button ref={button} className="skyQibla" aria-label="Qibla" data-facing={side.current === "facing" || undefined} onClick={() => setOpen(true)}>
        <span className="qiblaDot" aria-hidden="true">
          <Kaaba />
          {turn !== null && <i style={{ transform: `rotate(${turn}deg)` }} />}
        </span>
      </button>
      {open && <QiblaSheet close={() => setOpen(false)} />}
    </>
  );
}
function QiblaCompass({ coords, bearing }) {
  const [permission, setPermission] = useState(
    typeof window.DeviceOrientationEvent?.requestPermission === "function" &&
      !hasWear,
  );
  const [heading, hint, setHint] = useHeading(coords, !permission);
  async function enable() {
    try {
      if (
        (await window.DeviceOrientationEvent.requestPermission()) === "granted"
      ) {
        setPermission(false);
        setHint("");
        return;
      }
    } catch {}
    setHint("Allow motion access in Settings to use the compass.");
  }
  const turn = ((bearing - (heading ?? 0) + 540) % 360) - 180;
  const side = useRef(null);
  side.current = heading === null ? null : direction(turn, side.current);
  const facing = side.current === "facing";
  useEffect(() => { if (facing) feel("done"); }, [facing]);
  return (
    <div className="panel counter qiblaCompass">
      <div className="qiblaDial">
        <span style={{ transform: "rotate(" + -(heading ?? 0) + "deg)" }}>
          N
        </span>
        <Navigation
          size={76}
          style={{ transform: "rotate(" + (turn - 45) + "deg)" }}
        />
        <div className="qiblaMark" style={{ transform: "rotate(" + turn + "deg)" }}>
          <Kaaba style={{ transform: "rotate(" + -turn + "deg)" }} />
        </div>
      </div>
      <h2>{bearing.toFixed(1)}° from true north</h2>
      {permission && (
        <button className="action" onClick={enable}>
          Enable compass
        </button>
      )}
      <p>
        {heading === null
          ? headset() ? "A headset has no compass. Face north, then turn to the arrow. A phone can show you north." : "Align the top of your phone with true north to use the fixed arrow."
          : side.current === "facing"
            ? "Facing Qibla"
            : "Turn " +
              Math.round(Math.abs(turn)) +
              "° " +
              side.current}
      </p>
      {hint && <small>{hint}</small>}
      {!hasWear && heading !== null && (
        <small>Approximate device compass heading</small>
      )}
    </div>
  );
}

/** The compass over the page. Its sensor runs only while the sheet is open. */
function QiblaSheet({ close }) {
  const sheet = useRef();
  const config = readPrayers(scoped);
  useEffect(() => { sheet.current.showModal(); }, []);
  return (
    <dialog
      ref={sheet}
      className="daySheet qiblaSheet"
      aria-labelledby="qiblaTitle"
      onClose={close}
      onClick={(e) => { if (e.target === sheet.current) sheet.current.close(); }}
    >
      <div>
        <div className="sheetHead">
          <h2 id="qiblaTitle">Qibla</h2>
          <button aria-label="Close" onClick={() => sheet.current.close()}><X /></button>
        </div>
        <QiblaCompass coords={config.coords} bearing={schedule(config, new Date()).bearing} />
      </div>
    </dialog>
  );
}

function Nearby({ coords, mosque, save }) {
  const [results, set] = useState(null);
  async function find() {
    set("Searching…");
    try {
      const query =
        "[out:json][timeout:16];nwr(around:10000," +
        coords.map((v) => v.toFixed(2)).join(",") +
        ')["amenity"="place_of_worship"]["religion"="muslim"];out center tags;';
      // Sent as a form, because web addresses are often kept in logs.
      const url = "https://overpass-api.de/api/interpreter", body = "data=" + encodeURIComponent(query);
      const form = { "Content-Type": "application/x-www-form-urlencoded" };
      const data = native
        ? (
            await CapacitorHttp.post({
              url,
              data: body,
              headers: { ...form, "User-Agent": "IlmShelf/1.0 (app.nur.daily)" },
              responseType: "json",
              readTimeout: 30000,
            })
          ).data
        : await (
            await fetch(url, { method: "POST", headers: form, body, signal: AbortSignal.timeout(25000) })
          ).json();
      const rows = nearest(
        coords,
        (typeof data === "string" ? JSON.parse(data) : data).elements,
      ).filter((x) => x.km <= 10);
      set(rows.length ? rows : "No mapped mosques found nearby.");
    } catch {
      set("Search unavailable. Check your connection and try again.");
    }
  }
  return (
      <div className="panel">
        <b>Nearest mosques</b>
        <p>
          Search sends your location rounded to two decimal places to
          overpass-api.de. Results use © OpenStreetMap contributors, ODbL.
          Distances are straight-line estimates.
        </p>
        <button
          className="action"
          disabled={results === "Searching…"}
          onClick={() => find()}
        >
          Search within 10 km
        </button>
        {Array.isArray(results)
          ? results.map((x, i) => (
              <p key={i}>
                <b>
                  {x.title} · {x.km.toFixed(2)} km
                </b>
                <br />
                {x.address && <>{x.address}<br /></>}
                <a href={mapLink(x)} target="_blank" rel="noreferrer">Open in Maps ↗</a>
                <br />
                {mosque?.name === x.title && mosque.lat === x.lat && mosque.lon === x.lon
                  ? "Saved as my mosque"
                  : <button onClick={() => save(x)}>Save as my mosque</button>}
              </p>
            ))
          : results}
      </div>
  );
}
const extraGuide = {
  Tahajjud: "Prayed after Isha and some sleep, two rakats at a time. It can be prayed at any part of the night. The time here is the last third, which Bukhari 1145 describes. See also Quran 17:79.",
  Ishraq: "Two or four rakats once the sun has risen fully, about 20 minutes after sunrise. Tirmidhi 586 mentions two rakats after sitting in remembrance from Fajr until sunrise.",
  Chasht: "Also called Duha. Two rakats or more, often four, when a quarter of the day has passed and before the sun reaches its highest point. See Bukhari 1178. Many scholars count Ishraq and Chasht as one prayer.",
};
export default function Prayer() {
  const [qibla, showQibla] = useState(false),
    [now, clock] = useState(new Date()),
    [picked, pick] = useState(null),
    [error, E] = useState(""),
    [config, set] = useState(
      () => readPrayers(scoped),
    );
  const latest = useRef(config);
  const locationRequest = useRef(0);
  const reminderSettings = JSON.stringify([config.coords, config.method, config.hanafi, config.highLatitudeRule]);
  useEffect(() => {
    if (!supportsPrayerReminders || !latest.current.reminders) return;
    refreshPrayerReminders(() => readPrayers(scoped)).catch(() => {
      E("Could not refresh prayer reminders. Try again in Phone reminders.");
    });
  }, [reminderSettings]);
  useEffect(() => () => { locationRequest.current++; }, []);
  const date = picked || now,
    key = day(date),
    today = day(now),
    { coords } = config;
  const update = (change, wait = false) => {
    const current = latest.current;
    const next = { ...current, ...(typeof change === "function" ? change(current) : change) };
    let saved;
    try {
      saved = setStorage(scoped("prayers"), JSON.stringify(next));
      saved.catch(() => {
        latest.current = readPrayers(scoped);
        set(latest.current);
        E("Could not save changes. Free up storage and try again.");
      });
    } catch {
      E("Could not save changes. Free up storage and try again.");
      return false;
    }
    latest.current = next;
    set(next);
    return wait ? saved.then(() => true, () => false) : true;
  };
  const { times, sunrise } = schedule(config, date);
  const complete = Boolean(times?.every(validPrayerTime));
  const ishraq = complete && extraPrayers(config, date, now).find(({ name }) => name === "Ishraq")?.start;
  const nextPrayer = key === today && complete ? times.findIndex((time) => time > now) : -1;
  const tomorrowFajr = key === today && complete && nextPrayer === -1
    ? schedule(config, shift(now, 1)).times?.[0]
    : null;
  useEffect(() => {
    const t = setInterval(() => clock(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => publishWidget(config), [config, today]);
  async function locate() {
    const request = ++locationRequest.current;
    E("Finding location…");
    try {
      const coords = await currentPlace();
      if (request !== locationRequest.current) return;
      if (update({ coords, place: "" })) E("");
    } catch (error) {
      if (request !== locationRequest.current) return;
      E(placeProblem(error) + " You can also enter coordinates below.");
    }
  }
  const locationPanel = (
          <div className="panel">
            <b>Location · {coords?.join(", ") || "Choose a place"}</b>
            <p>Stored on this device. Update when travelling.</p>
            {coords && <input key={"name" + coords} aria-label="Name of this place" placeholder="Name of this place, shown on Today" maxLength={40}
              defaultValue={config.place} onBlur={(e) => e.target.value !== (config.place || "") && update({ place: e.target.value.trim() })} />}
            {coords && <button onClick={() => {
              locationRequest.current++;
              if (update({ coords: null, place: "" })) E("");
            }}>Remove saved location</button>}
            <button className="action" onClick={locate}>
              <MapPin size={18} />
              Use current location
            </button>
            <form
              key={String(coords)}
              onSubmit={(e) => {
                e.preventDefault();
                locationRequest.current++;
                if (update({
                  place: "",
                  coords: ["lat", "lon"].map(
                    (n) => +e.target.elements[n].value,
                  ),
                })) E("");
              }}
            >
              <div className="line">
                {["Latitude", "Longitude"].map((n, i) => (
                  <input
                    key={n}
                    aria-label={n}
                    required
                    type="number"
                    name={i ? "lon" : "lat"}
                    min={i ? -180 : -90}
                    max={i ? 180 : 90}
                    step="any"
                    placeholder={n}
                    defaultValue={coords?.[i]}
                  />
                ))}
              </div>
              <button>Use coordinates</button>
            </form>
          </div>
        );
  return (
    <>
    <main className="prayers prayerPage">
      <div className="prMenu">
        <h1>Prayers</h1>
        {coords && <button className="qiblaButton" onClick={() => showQibla(true)}><Navigation size={18} /> Qibla</button>}
      </div>
      <div className="prContent">
        {error && <p>{error}</p>}
        <div className="line dates">
          <button
            aria-label="Previous day"
            onClick={() => pick(shift(date, -1))}
          >
            <ChevronLeft />
          </button>
          <button onClick={() => pick(null)}>
            {date.toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            <small>
              {hijriDate(date)}
              {picked ? " · Reset" : ""}
            </small>
          </button>
          <button aria-label="Next day" onClick={() => pick(shift(date, 1))}>
            <ChevronRight />
          </button>
        </div>

        {!coords && locationPanel}
        {times && (
          <div className="panel timeList">
            <small>
              Device time zone ·{" "}
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </small>
            {!complete && (
              <p>Some prayer times are unavailable here. Check your local mosque’s timetable.</p>
            )}
            {names.map((n, i) => (
              <div key={n} className={i === nextPrayer ? "nextPrayer" : undefined}>
                <div className="line">
                  <b>{n}</b>
                  {i === nextPrayer && <small className="nextPrayerLabel">Next prayer</small>}
                  {validPrayerTime(times[i])
                    ? <time dateTime={times[i].toISOString()}>{short(times[i])}</time>
                    : <span>Unavailable</span>}
                </div>
                {i === 0 && (
                  <div className="dawnTimes">
                    {[["Sehri ends", times[0]], ["Sunrise", sunrise], ["Ishraq from", ishraq]].map(([label, time]) => validPrayerTime(time) && (
                      <small key={label}>{label} <b>{short(time)}</b></small>
                    ))}
                  </div>
                )}
                <p>{guide[i]}</p>
              </div>
            ))}
            {validPrayerTime(tomorrowFajr) && (
              <div className="line nextPrayer">
                <b>Fajr tomorrow</b>
                <small className="nextPrayerLabel">Next prayer</small>
                <time dateTime={tomorrowFajr.toISOString()}>{short(tomorrowFajr)}</time>
              </div>
            )}
            <small>
              The rakats follow a common Hanafi guide for residents. Asr is shown at the {config.hanafi ? "later, Hanafi" : "earlier time of the other schools. Hanafis can change it below, next to the calculation method"}{config.hanafi ? " time" : ""}. Optional units vary. See
              Tirmidhi 415 and Askimam’s daily rakats table. Confirm local
              times with your mosque.
            </small>
          </div>
        )}
        {complete && (
          <div className="panel extraPrayers">
            <b>Voluntary prayers</b>
            {extraPrayers(config, date, now).map(({ name, start, end }) => (
              <details key={name}>
                <summary><b>{name}</b><span>{short(start)} – {short(end)}</span><ChevronRight size={16} /></summary>
                <p>{extraGuide[name]}</p>
              </details>
            ))}
          </div>
        )}
        <MyMosque key={config.mosque ? config.mosque.name + config.mosque.lat : ""} mosque={config.mosque} update={update} native={native} hasPlace={Boolean(coords)} />
        {coords && <Nearby key={coords.join()} coords={coords} mosque={config.mosque}
          save={({ title, km, ...rest }) => update({ mosque: { ...rest, name: title, events: "" } })} />}
        <details className="prayerSettings">
          <summary><span><b>Prayer settings</b><small>{[coords ? config.place || "Location saved" : "No location", supportsPrayerReminders && (config.reminders ? "reminders on" : "reminders off"), calculationMethods[config.method || "MuslimWorldLeague"]].filter(Boolean).join(", ")}</small></span><ChevronRight size={18} /></summary>
        <div className="panel">
          Calculation method
          <Wheel
            aria-label="Calculation method"
            value={config.method || "MuslimWorldLeague"}
            onChange={(e) => update({ method: e.target.value })}
          >
            {Object.entries(calculationMethods).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Wheel>
          <label>
            High-latitude twilight rule
            <Wheel
              value={config.highLatitudeRule || "recommended"}
              onChange={(e) => update({ highLatitudeRule: e.target.value })}
            >
              <option value="recommended">Recommended for location</option>
              {Object.entries(highLatitudeRules).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Wheel>
          </label>
          <small>Fajr and Isha can vary during short summer nights. Follow your local mosque’s timetable. The Moonsighting Committee method has its own high-latitude adjustments.</small>
          <label>
            <input
              type="checkbox"
              checked={!!config.hanafi}
              onChange={(e) => update({ hanafi: e.target.checked })}
            />{" "}
            Hanafi Asr time
          </label>
        </div>
        <PrayerReminderSettings
          enabled={!!config.reminders}
          extra={Array.isArray(config.extraReminders) ? config.extraReminders : []}
          hasLocation={complete || schedule(config, now).times?.some(validPrayerTime)}
          update={(change) => update(change, true)}
        />
        {coords && locationPanel}
        </details>
      </div>
    </main>
    {qibla && <QiblaSheet close={() => showQibla(false)} />}
    </>
  );
}
