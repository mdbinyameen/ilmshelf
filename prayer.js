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
export function totals(rows) {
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
// A fitted chest pocket moves through bow, rise, prostration, sitting,
// prostration, rise. Require stable poses, with hysteresis around transitions.
export function detector() {
  let phase = 0,
    since = null,
    previous,
    last = 0;
  const pattern = [true, false, true, false, true, false, true];
  return (v, t) => {
    if (!Number.isFinite(v)) return { phase };
    if (t - previous > 2000 || t - last > 120000) {
      phase = 0;
      since = null;
      last = t;
    }
    previous = t;
    const upright = pattern[phase];
    if (upright ? v < 0.8 : v > 0.64) {
      since = null;
      return { phase };
    }
    since ??= t;
    if (t - since < (upright ? 450 : 650)) return { phase };
    last = t;
    since = null;
    phase++;
    if (phase === 2) return { phase, movement: "bows" };
    if (phase === 4 || phase === 6) return { phase, movement: "sujood" };
    if (phase === pattern.length) {
      phase = 1;
      return { phase, completed: true };
    }
    return { phase };
  };
}
export function distance([a, b], [c, d]) {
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

// Measure torso rotation relative to standing, independent of pocket orientation.
export function pocketDetector() {
  const detect = detector();
  let base, start;
  return ({ x, y, z }, t) => {
    const g = Math.hypot(x, y, z);
    if (!Number.isFinite(g) || g < 8 || g > 12) return { phase: 0 };
    const v = [x / g, y / g, z / g];
    const dot = base?.reduce((sum, a, i) => sum + a * v[i], 0);
    if (!base || (t - start < 700 && dot < 0.97)) {
      base = v;
      start = t;
      return { phase: 0 };
    }
    return detect(t - start < 700 ? 1 : Math.max(0, dot), t);
  };
}
