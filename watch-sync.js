import { names, schedule, validPrayerTime } from "./prayer.js";

// Send UTC instants only. Coordinates and profile data stay on the phone.
export function prayerPlan(config, now, delay = 0) {
  const entries = [];
  if (!config.coords || !Number.isFinite(delay) || delay < 0 || delay > 60)
    return entries;
  for (let i = -1; i < 30; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    const { times } = schedule(config, d);
    if (!times?.every(validPrayerTime)) continue;
    times.forEach((time, j) => {
      const at = time.getTime() + delay * 60000;
      // Keep the active window for Plan.armCurrent when syncing after prayer begins.
      if (Number.isFinite(at) && at > now.getTime() - 45 * 60000)
        entries.push({ name: names[j], at });
    });
  }
  return entries.sort((a, b) => a.at - b.at);
}
