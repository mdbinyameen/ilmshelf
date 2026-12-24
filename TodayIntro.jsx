import React, { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, MapPin, Search } from "lucide-react";
import { names, schedule, validPrayerTime } from "./prayer.js";
import { readPrayers } from "./preferences.js";
import { scoped } from "./profiles.js";
import { skyLines } from "./heart.js";

const skies = ["dawn", "summit", "path", "qibla", "crescent"];

const clock = (time) => time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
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
  return { sky, times: today.times, next: Math.max(0, index), at };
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
  const prayer = prayerNow(readPrayers(scoped), now);
  const greeting = <>Assalamu alaikum{readerName && readerName !== "Me" && <>, <bdi>{readerName}</bdi></>}</>;
  return (
    <div className={"sky " + skies[prayer.sky]} style={{ "--sky": `url(/scenes/${skies[prayer.sky]}.webp)` }}>
      <div className="skyWords">
        {prayer.at ? (
          <>
            <div className="skyGreeting">{greeting}</div>
            <div className="skyLine">{skyLines[prayer.sky]}</div>
            <h1>{names[prayer.next]} is in {wait(prayer.at - now)}</h1>
          </>
        ) : (
          <>
            <h1>{greeting}</h1>
            <div className="skyLine">{skyLines[prayer.sky]}</div>
          </>
        )}
        {children}
      </div>
      <div className="skyGround">
        {prayer.at ? (
          <button className="skyTimes" onClick={openPrayers} aria-label="Open prayers">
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
        {lastReading && (
          <button className="skyResume" onClick={continueReading}>
            <BookOpen size={17} /><span>Continue: {lastReading}</span><ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
