import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, MapPin, Search } from "lucide-react";
import { daySky, names, schedule, validPrayerTime } from "./prayer.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import { skyLine } from "./heart.js";
import Moon from "./Moon.jsx";
import { moonNow } from "./moon.js";
import { QiblaButton } from "./Prayer.jsx";

const skies = ["dawn", "summit", "path", "qibla", "moonless"];

// The sky behind the times shows morning and night, so AM and PM are left out.
const clock = (time) => new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).formatToParts(time)
  .filter(({ type }) => type !== "dayPeriod").map(({ value }) => value).join("").trim();
function wait(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(minutes / 60);
  return [hours && hours + "\u00a0hr", minutes % 60 && (minutes % 60) + "\u00a0min"].filter(Boolean).join(" ");
}

/** The current and next prayer, or only a sky for the hour when no location is saved. */
export function prayerNow(config, now) {
  const today = schedule(config, now);
  if (!today.times?.every(validPrayerTime)) {
    const hour = now.getHours();
    return { sky: hour < 5 || hour >= 20 ? 4 : hour < 8 ? 0 : hour < 15 ? 1 : hour < 18 ? 2 : 3 };
  }
  const index = today.times.findIndex((time) => time > now);
  const current = index < 0 ? 4 : index - 1;
  const sky = current === -1 ? 4 : current === 0 && now > today.sunrise ? 1 : current;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  const nextFajr = schedule(config, tomorrow).times[0];
  const at = index < 0 ? nextFajr : today.times[index];
  return { sky, sunrise: today.sunrise, bearing: today.bearing, times: today.times, next: Math.max(0, index), at, nextFajr };
}

// A new moon is lost beside the sun.
const shown = ({ part }) => part > 0.03 && part < 0.97;

// The horizon, and how far the sun rises above it and sinks below it, in pixels from the top of the strip.
const horizon = 84, y = (height) => horizon + 1 - height * (height > 0 ? 52 : 26);

/** The horizon as the line of the day: the day above it, the night below it, a dot for each prayer and the current stretch lit. */
function DayStrip({ stretch, sun: [x, height], path, current, moon, south }) {
  const place = { left: x + "%", top: y(height) + "px" };
  // The moon keeps the time of day like the sun, so by day and at dusk it stands beside it.
  const bright = moon.up && shown(moon);
  return (
    <div className={"dayStrip" + (height < 0 ? " night" : "")} aria-hidden="true" style={{ "--horizon": horizon + "px" }}>
      <div>
        <svg className="path">{path.slice(1).map(([a, h], i) => <line key={i} x1={path[i][0] + "%"} y1={y(path[i][1])} x2={a + "%"} y2={y(h)} />)}</svg>
        {current >= 0 && stretch.map(([from, to]) => <i key={from} className="stretch" style={{ left: from + "%", width: to - from + "%" }} />)}
        {names.map((name, i) => <i key={name} className={"start" + (i === current ? " now" : "")} style={{ left: 10 + i * 20 + "%" }} />)}
        <i className="rise" />
        {current !== 4 ? <i className={height >= 0 ? "sun" : "sun down"} style={place} /> : !bright && <i className="dark" style={place} />}
        {bright && <Moon className={height >= 0 ? "moon pale" : "moon"} part={moon.part} south={south}
          style={current === 4 ? place : { left: `calc(${x}% - 34px)`, top: y(height >= 0 ? Math.max(0.3, Math.sin(Math.PI * moon.across) * 0.85) : height) + "px" }} />}
      </div>
    </div>
  );
}

export function Sky({ readerName, search, openPrayers, lastReading, continueReading, children }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 20000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const config = readPrayers(scoped);
  const prayer = prayerNow(config, now);
  const day = prayer.at && daySky(prayer.times, prayer.sunrise, prayer.nextFajr, now);
  const south = config.coords?.[0] < 0;
  const moonHere = moonNow(now, config.coords);
  // Without a place there is no line of the day, so the moon stands beside the greeting.
  const moon = !prayer.at && prayer.sky === 4 && shown(moonHere) && <Moon className="skyMoon" part={moonHere.part} south={south} />;
  const named = readerName && readerName !== "Me";
  const greeting = <>Assalamu alaikum{named && <>, <bdi>{readerName}</bdi></>}</>;
  const line = skyLine(prayer.sky, now);
  const place = typeof config.place === "string" && config.place.trim();
  const wayToNext = prayer.at && `${names[prayer.next]} is in ${wait(prayer.at - now)}`;
  // Between sunrise and Dhuhr there is no current prayer, so the next one is the heading. Only Fajr ends before the next prayer begins.
  const ongoing = day?.current >= 0;
  const details = [day?.current === 0 && `Fajr ends at ${clock(day.ends[0])}`, place && <bdi key="place">{place}</bdi>].filter(Boolean);
  return (
    <div className={"sky " + skies[prayer.sky]} style={{ "--sky": `url(/scenes/${skies[prayer.sky]}.webp)` }}>
      <div className="skyWords">
        {prayer.at ? (
          <>
            <div className="skyGreeting">{greeting}</div>
            <div className="skyLine">{line}</div>
            <div className="skyNow"><h1>{ongoing ? names[day.current] + " now" : wayToNext}</h1>{ongoing && <span className="skyNext">{wayToNext}</span>}</div>
            {details.length > 0 && <div className="skyUntil">{details.map((detail, i) => <React.Fragment key={i}>{i > 0 && " · "}{detail}</React.Fragment>)}</div>}
          </>
        ) : (
          <>
            <div className="skyNow"><h1>{greeting}</h1>{moon}</div>
            <div className="skyLine">{line}</div>
          </>
        )}
        {children}
      </div>
      <div className="skyGround">
        {prayer.at ? (
          <button className="skyTimes" onClick={openPrayers} aria-label="Open prayers">
            <DayStrip {...day} moon={moonHere} south={south} />
            {names.map((name, i) => (
              <span key={name} className={i === day.current ? "now" : undefined}>
                {name}<b>{clock(prayer.times[i])}</b>
              </span>
            ))}
          </button>
        ) : (
          <button className="skyLocation" onClick={openPrayers}>
            <MapPin size={18} /> Set your location to see prayer times
          </button>
        )}
        <div className="skyActions">
        <form
          className="homeSearch"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(String(new FormData(e.currentTarget).get("question")).trim());
          }}
        >
          <Search size={19} />
          <input type="search" dir="auto" aria-label="Smart search query" placeholder="Ask or search" name="question" />
          <button type="submit" aria-label="Smart search"><ArrowRight size={20} /></button>
        </form>
        {prayer.at && <QiblaButton config={config} bearing={prayer.bearing} />}
        </div>
        {lastReading && (
          <button className="skyResume" onClick={continueReading}>
            <BookOpen size={17} /><span>Continue: {lastReading}</span><ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
