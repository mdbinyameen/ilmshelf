import list from "./dua-list.json" with { type: "json" };

export const duaBooks = {
  bukhari: ["Bukhari", "Sahih al-Bukhari"],
  muslim: ["Muslim", "Sahih Muslim"],
  abudawud: ["Abu Dawud", "Sunan Abi Dawud"],
  tirmidhi: ["Tirmidhi", "Jami at-Tirmidhi"],
  nasai: ["Nasai", "Sunan an-Nasai"],
  ibnmajah: ["Ibn Majah", "Sunan Ibn Majah"],
};
export const duaCount = (book) => list[book].length;

/** Hadith wording with its last quotation closed, as the edition leaves it open. */
export function closeQuote(text) {
  const value = text.trim().replace(/:(?=\S)/, ": ");
  if ((value.match(/"/g) || []).length % 2) return value + '."';
  return /[.!?"”’')]$/.test(value) ? value : value + ".";
}

/** The supplication reports of one collection. `english` maps numbers to packaged text. */
export const duaReports = (book, english) => list[book].flatMap(([number, grade]) => english[number]
  ? [{
      id: `dua-${book}-${number}`, book, number, grade, text: closeQuote(english[number]),
      source: duaBooks[book][1] + " " + number, place: [book, number],
      // Muslim is numbered differently on sunnah.com.
      url: book === "muslim" ? "" : `https://sunnah.com/${book}:${number}`,
    }]
  : []);

/** Short reports for the feed, in their exact packaged wording. */
export const duaFeed = (reports) => reports
  .filter(({ text }) => text.length >= 60 && text.length <= 420 && /O Allah|Our Lord|my Lord|I seek refuge/i.test(text))
  .map((report) => ({ ...report, type: 5, exact: true, source: report.source + " · " + report.grade }));
