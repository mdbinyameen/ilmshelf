const months = [
  "Muharram",
  "Safar",
  "Rabi al-Awwal",
  "Rabi al-Thani",
  "Jumada al-Ula",
  "Jumada al-Thani",
  "Rajab",
  "Sha’ban",
  "Ramadan",
  "Shawwal",
  "Dhul Qa’dah",
  "Dhul Hijjah",
];
// Use only numeric calendar fields. Some WebViews substitute Gregorian
// month names and era labels when formatting the Islamic calendar.
const formatter = new Intl.DateTimeFormat("en", {
  calendar: "islamic-umalqura",
  numberingSystem: "latn",
  day: "numeric",
  month: "numeric",
  year: "numeric",
});
export function hijriParts(date) {
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, Number(p.value)]),
  );
  return { day: parts.day, month: months[parts.month - 1], year: parts.year };
}
export function hijriDate(date) {
  const { day, month, year } = hijriParts(date);
  return [day, month, year, "AH"].join(" ");
}
