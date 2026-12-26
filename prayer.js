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
