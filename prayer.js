import {
  CalculationMethod,
  PrayerTimes,
  Coordinates,
  Qibla,
  Madhab,
  HighLatitudeRule,
} from "adhan";
export const calculationMethods = {
  MuslimWorldLeague: "Muslim World League",
  Karachi: "Karachi",
  NorthAmerica: "North America",
  UmmAlQura: "Umm al-Qura",
  Egyptian: "Egyptian",
  MoonsightingCommittee: "Moonsighting Committee",
  Dubai: "Dubai",
  Kuwait: "Kuwait",
  Singapore: "Singapore",
  Turkey: "Turkey",
};
export const highLatitudeRules = {
  [HighLatitudeRule.MiddleOfTheNight]: "Middle of the night",
  [HighLatitudeRule.SeventhOfTheNight]: "One-seventh of the night",
  [HighLatitudeRule.TwilightAngle]: "Twilight angle",
};

export const names = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
export const types = ["Fard", "Sunnah", "Nafl", "Witr"];
export const guide = [
  "2 Sunnah before · 2 Fard",
  "4 Sunnah before · 4 Fard · 2 Sunnah after · 2 optional Nafl",
  "2 or 4 optional Sunnah before · 4 Fard",
  "3 Fard · 2 Sunnah after · 2 optional Nafl",
  "2 or 4 optional Nafl before · 4 Fard · 2 Sunnah after · 3 Witr · 2 optional Nafl",
];
export const day = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const validPrayerTime = (time) => time instanceof Date && Number.isFinite(time.getTime());
export function schedule(
  { coords, method = "MuslimWorldLeague", hanafi, highLatitudeRule },
  date,
) {
  if (!Array.isArray(coords) || coords.length !== 2 ||
      !coords.every(Number.isFinite) || Math.abs(coords[0]) > 90 || Math.abs(coords[1]) > 180) return {};
  const point = new Coordinates(...coords),
    params = (Object.hasOwn(CalculationMethod, method) ? CalculationMethod[method] : CalculationMethod.MuslimWorldLeague)();
  params.madhab = hanafi ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = Object.hasOwn(highLatitudeRules, highLatitudeRule)
    ? highLatitudeRule
    : HighLatitudeRule.recommended(new Coordinates(Math.abs(coords[0]), coords[1]));
  const t = new PrayerTimes(point, date, params);
  return {
    bearing: Qibla(point),
    times: names.map((n) => t[n.toLowerCase()]),
    sunrise: t.sunrise,
  };
}
function totals(rows) {
  return types.map((t) =>
    rows.reduce((n, r) => n + (r.type === t ? r.count : 0), 0),
  );
}
export function summary(rows) {
  return (
    totals(rows)
      .map((n, i) => (n ? n + " " + types[i] : ""))
      .filter(Boolean)
      .join(" · ") || "No rakats logged"
  );
}
function distance([a, b], [c, d]) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a - c) * r) / 2) ** 2 +
            Math.cos(a * r) *
              Math.cos(c * r) *
              Math.sin(((b - d) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export function nearest(coords, items) {
  return items
    .flatMap((i) => {
      const { lat, lon } = i.center || i;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
      return [
        {
          title: i.tags?.name || "Mosque",
          address: [i.tags?.["addr:street"], i.tags?.["addr:city"]]
            .filter(Boolean)
            .join(", "),
          lat,
          lon,
          km: distance(coords, [lat, lon]),
        },
      ];
    })
    .sort((a, b) => a.km - b.km)
    .slice(0, 10);
}

// Where the middle of the night, Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha and the next middle of the night stand, from 0 to 100.
const marks = [0, 10, 20, 30, 50, 70, 90, 100];
/**
 * The 24 hours from the middle of one night to the next: where the sun is, whose time it is and when each prayer ends.
 * The sun is [x, height]. Height is 0 on the horizon, 1 at the top and below 0 when the sun is down.
 */
export function daySky(times, sunrise, nextFajr, now) {
  const length = 86400000, start = (+times[4] - length + +times[0]) / 2;
  const moments = [start, times[0], sunrise, ...times.slice(1), start + length].map(Number);
  // The sun rises at 20, is highest at Dhuhr, sets at 70 and is lowest between Isha and Fajr.
  const height = (x) => x < 20 || x > 70 ? -Math.sin((Math.PI * ((x + 30) % 100)) / 50)
    : x < 30 ? Math.sin((Math.PI * (x - 20)) / 20) : Math.cos((Math.PI * (x - 30)) / 80);
  // A smooth way across (monotone cubic), so the sun's path has no corners where the times change pace.
  const span = moments.slice(1).map((moment, i) => moment - moments[i]), last = span.length - 1;
  const pace = span.map((length, i) => (marks[i + 1] - marks[i]) / length);
  const turn = marks.map((_, i) => i && i <= last ? 2 / (1 / pace[i - 1] + 1 / pace[i]) : pace[Math.min(i, last)]);
  const across = (i, t) => marks[i] * (2 * t ** 3 - 3 * t ** 2 + 1) + marks[i + 1] * (3 * t ** 2 - 2 * t ** 3)
    + span[i] * (turn[i] * (t ** 3 - 2 * t ** 2 + t) + turn[i + 1] * (t ** 3 - t ** 2));
  const stretchOf = (time) => Math.max(0, moments.findLastIndex((moment, i) => i <= last && moment <= time));
  const place = (time) => across(stretchOf(time), Math.min(1, (time - moments[stretchOf(time)]) / span[stretchOf(time)]));
  // The date changes at midnight, a little before or after the middle of the night.
  const shift = now < start ? length : now >= start + length ? -length : 0;
  const at = stretchOf(+now + shift), x = place(+now + shift);
  return {
    sun: [x, height(x)],
    // The 24 hours that are drawn: when they began, and where another moment of them stands.
    began: new Date(start - shift),
    at: (moment) => place(+moment + shift),
    // The whole way of the sun, to draw it.
    path: Array.from({ length: 51 }, (_, i) => [i * 2, height(i * 2)]),
    // The parts of the line that belong to the current prayer. Isha has both ends.
    stretch: at === 0 || at === last ? [[90, 100], [0, 10]] : [[marks[at], marks[at + 1]]],
    // The prayer whose time it is. There is none between sunrise and Dhuhr.
    current: [4, 0, -1, 1, 2, 3, 4][at],
    ends: [sunrise, times[2], times[3], times[4], now < times[0] ? times[0] : nextFajr],
  };
}

export const extraNames = ["Tahajjud", "Ishraq", "Chasht"];
/** Start and end of the voluntary prayers on a day. The night of Tahajjud is the one still running, or the coming one. */
export function extraPrayers(config, date, now = date) {
  const beside = (days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
  const today = schedule(config, date);
  const early = day(now) === day(date) && now < today.times?.[0];
  const sunset = early ? schedule(config, beside(-1)).times?.[3] : today.times?.[3];
  const fajr = early ? today.times?.[0] : schedule(config, beside(1)).times?.[0];
  const minutes = (time, more) => new Date(+time + more * 60000);
  const noon = minutes(today.times?.[1], -10);
  return [
    [new Date(fajr - (fajr - sunset) / 3), fajr],
    [minutes(today.sunrise, 20), noon],
    [new Date(+today.sunrise + (today.times?.[3] - today.sunrise) / 4), noon],
  ].map(([start, end], i) => ({ name: extraNames[i], start, end }))
    .filter(({ start, end }) => validPrayerTime(start) && validPrayerTime(end) && start < end);
}
