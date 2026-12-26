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

/**
 * The day as a strip: each prayer in the middle of its fifth, a smooth curve from the real sunrise to sunset.
 * x runs from 0 to 100. Height is 0 on the horizon and 1 at the top.
 */
export function dayArc(times, sunrise, now) {
  const rise = +sunrise, set = +times[3];
  const x = (time) => {
    if (time <= +times[0]) return 4;
    if (time >= +times[4]) return 96;
    const i = times.findIndex((next) => next > time) - 1;
    return 10 + 20 * (i + (time - times[i]) / (times[i + 1] - times[i]));
  };
  const place = (time) => [x(time), time > rise && time < set ? (1 - Math.cos(2 * Math.PI * (time - rise) / (set - rise))) / 2 : 0];
  return {
    rise: x(rise),
    day: +now >= rise && +now < set,
    now: place(+now),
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
