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
import { Motion } from "@capacitor/motion";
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
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { quran } from "./library-data";
import { scoped, active, profiles } from "./profiles";
import { readPrayers } from "./preferences.js";
import {
  day,
  pocketDetector,
  names,
  guide,
  types,
  summary,
  schedule,
  calculationMethods,
  highLatitudeRules,
  validPrayerTime,
  nearest,
} from "./prayer";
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
      setMessage("Set your location in Times first.");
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
        <ol>
          <li>Install IlmShelf on your paired Wear OS watch and open the prayer counter.</li>
          <li>On the watch, select Calibrate and follow the five-position practice.</li>
          <li>Set your location in Prayers → Times, then choose a delay and send the schedule below.</li>
          <li>On the watch, turn on Auto and follow any permission prompts. Confirm the next prayer and time on the watch before relying on auto-start.</li>
        </ol>
      </details>}
      <label>
        {hasAppleWatch ? "Watch reminder delay" : "Start delay"}{" "}
        <select value={delay} onChange={(e) => setDelay(+e.target.value)}>
          {[0, 5, 10, 15, 20, 30, 45, 60].map((m) => (
            <option key={m} value={m}>
              {m ? m + " minutes" : "At prayer time"}
            </option>
          ))}
        </select>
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
const options = (list) => list.map((x) => <option key={x}>{x}</option>);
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
    text: summary(config?.logs?.[today] || []),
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
  const config = readPrayers(scoped);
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
      <DeviceCard on={watch?.name} title={watch?.name || (watch ? "No watch in reach" : "Looking for your watch…")}
        art={<WatchArt name={watch?.name} apple={hasAppleWatch} {...nextPrayer(config)} />}>
        {watch?.name ? (hasAppleWatch ? "Paired" : "Connected") : watch ? "Check that it is paired, nearby and switched on." : ""}
      </DeviceCard>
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
      <WatchSettings config={config} />
      <WatchReports bridge={Native} />
    </main>
  );
}

function Counter({ save, saveDraft, draft, suggested, today, rows }) {
  const { selected = "", type = types[0], count = 0 } = draft;
  const N = (selected) => saveDraft((current) => ({ ...current, selected }));
  const T = (type) => saveDraft((current) => ({ ...current, type }));
  const C = (count) => saveDraft((current) => ({
    ...current, selected: current.selected || name,
    count: typeof count === "function" ? count(current.count || 0) : count,
  }));
  const [running, R] = useState(false),
    [status, S] = useState(""),
    [watch, setWatch] = useState(null),
    [motions, setMotions] = useState({ bows: 0, sujood: 0 });
  const name = selected || suggested || names[0];
  useEffect(() => {
    if (!today || !supportsWatch) return;
    let cancelled = false;
    async function read() {
      try {
        const current = await Native.livePrayer();
        if (cancelled) return;
        if (current?.active) {
          R(false);
          setWatch(current);
        } else
          setWatch((old) =>
            old?.active ? (current?.start === old.start ? current : null) : old,
          );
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
  }, [today]);
  const token = useRef(0);
  useEffect(() => {
    if (!running) return;
    let cancelled = false,
      received = false,
      listener;
    const detect = pocketDetector();
    const pause = () => {
      if (document.hidden) {
        R(false);
        S("Paused. Review your count before resuming.");
      }
    };
    document.addEventListener("visibilitychange", pause);
    if (native) Native.awake({ on: true }).catch(() => {});
    (native ? Native : Motion)
      .addListener("accel", (e) => {
        if (cancelled) return;
        const a = native ? e : e.accelerationIncludingGravity;
        if (!Number.isFinite(a?.y)) return;
        const g = Math.hypot(a.x, a.y, a.z);
        if (g < 8 || g > 12) return;
        received = true;
        const { phase, completed, movement } = detect(a, performance.now());
        if (movement)
          setMotions((old) => ({ ...old, [movement]: old[movement] + 1 }));
        if (completed) C((n) => n + 1);
        S(
          [
            "Stand upright",
            "Waiting for bow",
            "Rise from bow",
            "First sujood",
            "Sit upright",
            "Second sujood",
            "Rise or sit upright",
          ][phase],
        );
      })
      .then((l) => {
        listener = l;
        if (cancelled) return l.remove();
        if (native) return Native.motion({ on: true });
      })
      .catch(() => {
        if (!cancelled) {
          R(false);
          S("Motion sensor unavailable. Count manually.");
        }
      });
    const timer = setTimeout(() => {
      if (!received) {
        R(false);
        S("No motion signal. Use the manual buttons.");
      }
    }, 6000);
    return () => {
      cancelled = true;
      if (native) Native.motion({ on: false }).catch(() => {});
      listener?.remove();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pause);
      if (native) Native.awake({ on: false }).catch(() => {});
    };
  }, [running]);
  useEffect(
    () => () => {
      token.current++;
    },
    [],
  );
  async function start() {
    const id = ++token.current;
    try {
      if (
        !native &&
        window.DeviceMotionEvent?.requestPermission &&
        (await DeviceMotionEvent.requestPermission()) !== "granted"
      )
        throw Error();
      if (token.current === id) {
        N(name);
        R(true);
        S("Stand upright");
      }
    } catch {
      S("Motion permission unavailable. Count manually.");
    }
  }
  if (watch)
    return (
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
              disabled={
                rows.some((r) => r.watchStart === watch.start) || !watch.rakats
              }
              onClick={() => {
                const saved = save({
                  name: names.includes(watch.prayer) ? watch.prayer : names.includes(watch.name) ? watch.name : name,
                  type: types.includes(watch.name) ? watch.name : type,
                  count: watch.rakats,
                  watchStart: watch.start,
                });
                if (saved) setWatch(null);
              }}
            >
              Save {watch.rakats}{" "}
              {types.includes(watch.name) ? watch.name : type}
            </button>
            <button onClick={() => setWatch(null)}>Dismiss</button>
          </>
        )}
      </div>
    );
  return (
    <div className="panel counter">
      <div className="line">
        <select
          aria-label="Prayer"
          disabled={running}
          value={name}
          onChange={(e) => N(e.target.value)}
        >
          {options(names)}
        </select>
        <select
          aria-label="Rakat type"
          disabled={running}
          value={type}
          onChange={(e) => T(e.target.value)}
        >
          {options(types)}
        </select>
      </div>
      {!suggested && today && (
        <small>
          Choose a prayer manually when automatic selection is unavailable.
        </small>
      )}
      {(running || motions.bows > 0) && (
        <p>
          {motions.bows} bows · {motions.sujood} sujood
        </p>
      )}
      <p>{guide[names.indexOf(name)]}</p>
      <div className="line dial">
        <button
          disabled={!count}
          aria-label="Subtract rakat"
          onClick={() => C(Math.max(0, count - 1))}
        >
          <Minus />
        </button>
        <strong aria-live="polite">{count}</strong>
        <button aria-label="Add rakat" onClick={() => C(count + 1)}>
          <Plus />
        </button>
      </div>
      <p aria-live="polite">{status || "Rakats this session"}</p>
      <button
        className={running || !count ? "action" : ""}
        onClick={() =>
          running ? (R(false), S("Review the count before saving.")) : start()
        }
      >
        {running ? "Stop motion" : "Auto count · experimental"}
      </button>
      <button
        className={!running && count ? "action" : ""}
        disabled={running || !count}
        onClick={() => {
          if (!save({ name, type, count }, true)) return;
          setMotions({ bows: 0, sujood: 0 });
          S("Saved " + count + " " + type);
        }}
      >
        Save {count} {type}
      </button>
      {count > 0 && !running && (
        <button onClick={() => {
          if (!window.confirm("Discard this unfinished count?")) return;
          saveDraft(() => null);
          setMotions({ bows: 0, sujood: 0 });
          S("");
        }}>Discard unfinished count</button>
      )}
      <small>
        Keep the app open in a fitted chest pocket. Stand still for one second
        after starting to calibrate. Each bow followed by two prostrations adds
        one. Movement can be missed or counted twice. Check before saving.
      </small>
    </div>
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
function QiblaCompass({ coords, bearing }) {
  const [heading, setHeading] = useState(null);
  const [permission, setPermission] = useState(
    typeof window.DeviceOrientationEvent?.requestPermission === "function" &&
      !hasWear,
  );
  const [hint, setHint] = useState("");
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
  useEffect(() => {
    if (permission) return;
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
  }, [permission, coords[0], coords[1]]);
  const turn = ((bearing - (heading ?? 0) + 540) % 360) - 180;
  const side = useRef(null);
  side.current = heading === null ? null : direction(turn, side.current);
  return (
    <div className="panel counter qiblaCompass">
      <div className="qiblaDial">
        <span style={{ transform: "rotate(" + -(heading ?? 0) + "deg)" }}>
          N
        </span>
        <Navigation
          size={56}
          style={{ transform: "rotate(" + (turn - 45) + "deg)" }}
        />
      </div>
      <h2>{bearing.toFixed(1)}° from true north</h2>
      {permission && (
        <button className="action" onClick={enable}>
          Enable compass
        </button>
      )}
      <p>
        {heading === null
          ? "Align the top of your phone with true north to use the fixed arrow."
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

function Nearby({ coords, bearing }) {
  const [results, set] = useState(null);
  async function find(alternate = false) {
    set("Searching…");
    try {
      const query =
        "[out:json][timeout:16];nwr(around:10000," +
        coords.map((v) => v.toFixed(2)).join(",") +
        ')["amenity"="place_of_worship"]["religion"="muslim"];out center tags;';
      const url =
        (alternate
          ? "https://maps.mail.ru/osm/tools/overpass/api/interpreter?data="
          : "https://overpass-api.de/api/interpreter?data=") +
        encodeURIComponent(query);
      const data = native
        ? (
            await CapacitorHttp.get({
              url,
              headers: { "User-Agent": "IlmShelf/1.0 (app.nur.daily)" },
              responseType: "json",
              readTimeout: 30000,
            })
          ).data
        : await (
            await fetch(url, { signal: AbortSignal.timeout(25000) })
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
    <>
      <QiblaCompass coords={coords} bearing={bearing} />
      <div className="panel">
        <b>Nearest mosques</b>
        <p>
          Search sends your location rounded to two decimal places to
          the selected mapping service. Results use © OpenStreetMap contributors, ODbL.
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
                {x.address} {x.lat.toFixed(5)}, {x.lon.toFixed(5)}
              </p>
            ))
          : results}
        {typeof results === "string" &&
          results.startsWith("Search unavailable") && (
            <button onClick={() => find(true)}>
              Retry by sharing rounded coordinates with maps.mail.ru
            </button>
          )}
      </div>
    </>
  );
}
export default function Prayer({ initial = "Times" }) {
  const [tab, setTab] = useState(initial),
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
    { logs, coords } = config,
    rows = logs[key] || [],
    people = profiles();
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
  const savePrayer = (entry, clearDraft = false) => update((current) => {
    // A watch prayer belongs to the day it began, even when saved after midnight.
    const target = entry.watchStart ? day(new Date(entry.watchStart)) : key;
    const records = current.logs[target] || [];
    const logs = entry.watchStart && records.some((row) => row.watchStart === entry.watchStart)
      ? current.logs
      : { ...current.logs, [target]: [...records, entry] };
    const drafts = { ...current.drafts };
    if (clearDraft) delete drafts[key];
    return { logs, drafts };
  });
  const saveDraft = (change) => update((current) => {
    const drafts = { ...current.drafts };
    const draft = change(drafts[key] || {});
    if (draft) drafts[key] = draft;
    else delete drafts[key];
    return { drafts };
  });
  const { times, bearing, sunrise } = schedule(config, date);
  const complete = Boolean(times?.every(validPrayerTime));
  const nextPrayer = key === today && complete ? times.findIndex((time) => time > now) : -1;
  const tomorrowFajr = key === today && complete && nextPrayer === -1
    ? schedule(config, shift(now, 1)).times?.[0]
    : null;
  useEffect(() => {
    const t = setInterval(() => clock(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => publishWidget(config), [config, today]);
  const suggested = complete
    ? names[
        times.reduce(
          (latest, time, i) => (time <= now ? i : latest),
          names.length - 1,
        )
      ]
    : "";
  async function locate() {
    const request = ++locationRequest.current;
    E("Finding location…");
    try {
      const coords = await currentPlace();
      if (request !== locationRequest.current) return;
      if (update({ coords })) E("");
    } catch (error) {
      if (request !== locationRequest.current) return;
      E(placeProblem(error) + " You can also enter coordinates below.");
    }
  }
  const locationPanel = ["Times", "Qibla"].includes(tab) && (
          <div className="panel">
            <b>Location · {coords?.join(", ") || "Choose a place"}</b>
            <p>Stored on this device. Update when travelling.</p>
            {coords && <button onClick={() => {
              locationRequest.current++;
              if (update({ coords: null })) E("");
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
    <main className="prayers prayerPage">
      <div className="prMenu">
        <h1>Prayers</h1>
        <div className="prtabs">
          {["Times", "Qibla", "Count"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="prContent" data-tab={tab}>
        {error && <p>{error}</p>}
        {tab !== "Qibla" && (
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
        )}

        {tab === "Count" &&
          (key > today ? (
            <p>Choose today or a past day to log a prayer.</p>
          ) : (
            <Counter
              key={key}
              today={key === today}
              suggested={key === today ? suggested : ""}
              rows={rows}
              draft={config.drafts?.[key] || {}}
              saveDraft={saveDraft}
              save={savePrayer}
            />
          ))}
        {tab === "Count" && (
          <div className="panel">
            <b>{summary(rows)}</b>
            {rows.map((r, i) => (
              <div key={i} className="line">
                {r.name} · {r.count} {r.type}
                <button onClick={() => update((current) => ({
                  logs: { ...current.logs, [key]: (current.logs[key] || []).filter((_, j) => j !== i) },
                }))}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {!coords && locationPanel}
        {tab === "Times" && (
          <>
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
                    {i === 0 && <small>Sunrise {short(sunrise)}</small>}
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
                  Common Hanafi guide for residents. Optional units vary. See
                  Tirmidhi 415 and Askimam’s daily rakats table. Confirm local
                  times with your mosque.
                </small>
              </div>
            )}
            <div className="panel">
              Calculation method
              <select
                aria-label="Calculation method"
                value={config.method || "MuslimWorldLeague"}
                onChange={(e) => update({ method: e.target.value })}
              >
                {Object.entries(calculationMethods).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <label>
                High-latitude twilight rule
                <select
                  value={config.highLatitudeRule || "recommended"}
                  onChange={(e) => update({ highLatitudeRule: e.target.value })}
                >
                  <option value="recommended">Recommended for location</option>
                  {Object.entries(highLatitudeRules).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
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
              hasLocation={complete || schedule(config, now).times?.some(validPrayerTime)}
              update={(change) => update(change, true)}
            />
          </>
        )}
        {tab === "Qibla" && coords && (
          <Nearby key={coords.join()} coords={coords} bearing={bearing} />
        )}
        {coords && locationPanel}
      </div>
    </main>
  );
}
