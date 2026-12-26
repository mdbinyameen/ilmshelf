import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, MapPin, Search } from "lucide-react";
import { dayArc, names, schedule, validPrayerTime } from "./prayer.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import { skyLines } from "./heart.js";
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
  const at = index < 0 ? schedule(config, tomorrow).times?.[0] : today.times[index];
  return { sky, sunrise: today.sunrise, bearing: today.bearing, times: today.times, next: Math.max(0, index), at };
}

// A new moon is lost beside the sun.
const shown = ({ part }) => part > 0.03 && part < 0.97;

/** The sky from Fajr to Isha above the times. It is lit around the present hour, and dark from Isha to Fajr. */
function DayStrip({ times, sunrise, now, moon, south }) {
  const { rise, day, now: [x, height] } = dayArc(times, sunrise, now);
  return (
    <div className={"dayStrip" + (now < times[0] || now >= times[4] ? " night" : "")} aria-hidden="true" style={{ "--rise": rise + "%", "--now": x + "%" }}>
      <div>
        {moon.up && shown(moon) && (
          <Moon className={day ? "moon pale" : "moon"} part={moon.part} south={south}
            style={{ left: 4 + moon.across * 92 + "%", top: 88 - Math.sin(Math.PI * moon.across) * 44 + "px" }} />
        )}
        {day && <i className="sun" style={{ left: x + "%", top: 96 - height * 50 + "px" }} />}
      </div>
      <svg viewBox="0 0 100 92" preserveAspectRatio="none">
        <path d="M0 14C6 8 11 7 17 12S29 21 37 15 50 4 59 10 72 22 80 15 93 7 100 12V92H0Z" opacity=".35" />
        <path d="M0 21C9 15 16 17 25 22S42 26 52 20 68 14 78 20 92 25 100 19V92H0Z" opacity=".5" />
      </svg>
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
  const south = config.coords?.[0] < 0;
  const moonHere = moonNow(now, config.coords);
  // Without a place only the shape is known, so the moon stays.
  const moon = prayer.sky === 4 && moonHere.up !== false && shown(moonHere) && <Moon className="skyMoon" part={moonHere.part} south={south} />;
  const greeting = <>Assalamu alaikum{readerName && readerName !== "Me" && <>, <bdi>{readerName}</bdi></>}</>;
  return (
    <div className={"sky " + skies[prayer.sky]} style={{ "--sky": `url(/scenes/${skies[prayer.sky]}.webp)` }}>
      <div className="skyWords">
        {prayer.at ? (
          <>
            <div className="skyGreeting">{greeting}</div>
            <div className="skyLine">{skyLines[prayer.sky]}</div>
            <div className="skyNow"><h1>{names[prayer.next]} is in {wait(prayer.at - now)}</h1>{moon}</div>
          </>
        ) : (
          <>
            <div className="skyNow"><h1>{greeting}</h1>{moon}</div>
            <div className="skyLine">{skyLines[prayer.sky]}</div>
          </>
        )}
        {children}
      </div>
      <div className="skyGround">
        {prayer.at ? (
          <button className="skyTimes" onClick={openPrayers} aria-label="Open prayers">
            <DayStrip times={prayer.times} sunrise={prayer.sunrise} now={now} moon={moonHere} south={south} />
            {names.map((name, i) => (
              <span key={name} className={i === prayer.next ? "next" : ""}>
                {name}<b>{clock(i === 0 && prayer.at > prayer.times[4] ? prayer.at : prayer.times[i])}</b>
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
