import { names, schedule, validPrayerTime } from "./prayer.js";

// Send UTC instants only. Coordinates and profile data stay on the phone.
export function prayerPlan(config, now, delay = 0) {
  const entries = [];
  if (!config.coords || !Number.isFinite(delay) || delay < 0 || delay > 60)
    return entries;
  for (let i = -1; i <= 30; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    const { times, sunrise } = schedule(config, date);
    if (!times?.every(validPrayerTime)) continue;
    times.forEach((time, index) => {
      const startsAt = time.getTime();
      const at = startsAt + delay * 60000;
      const endsAt = index === 0 && validPrayerTime(sunrise) ? sunrise.getTime() : null;
      entries.push({ name: names[index], at, startsAt, endsAt });
    });
  }
  entries.sort((a, b) => a.startsAt - b.startsAt);
  return entries.slice(0, -1).map((entry, index) => ({
    ...entry,
    endsAt: entry.endsAt ?? entries[index + 1].startsAt,
  })).filter(({ at, startsAt, endsAt }) =>
    endsAt > startsAt && (endsAt > +now || at > +now - 45 * 60000)
    && startsAt < +now + 30 * 24 * 60 * 60000);
}
