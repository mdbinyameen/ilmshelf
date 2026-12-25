import { bestQuote, languageOf, parse, tokens } from "./smart-rank.js";
import { pdfText, readPdfs } from "./pdf-store.js";

/** Ranks pages of the reader's own PDFs. `books` is [{ id, name, pages: [text] }]. */
export function rankPages(books, query, similarity, most = 6) {
  const groups = parse(query);
  if (!groups.length) return [];
  const language = languageOf(query), found = [];
  for (const { id, name, pages } of books) {
    for (const [i, page] of pages.entries()) {
      if (!page.words) continue;
      const matched = groups.filter((group) => [...group.words].some((word) => page.words.includes(" " + word + " ")));
      // Meaning is only checked on pages that share enough words with the question.
      if (matched.length < Math.max(1, groups.length / 2)) continue;
      found.push({ id, name, number: i + 1, page, share: matched.length / groups.length });
    }
  }
  return found.sort((a, b) => b.share - a.share).slice(0, 40)
    .map((each) => {
      const own = languageOf(each.page.text);
      const quote = bestQuote(each.page.text, groups, own, similarity);
      return { ...each, quote, rank: each.share + quote.score + (own === language ? 0.25 : 0) };
    })
    .sort((a, b) => b.rank - a.rank).slice(0, most)
    .map(({ id, name, number, page, quote }) => ({
      id: `${id}-${number}`, source: `${name} · page ${number}`, title: name, preview: quote.text || page.text.slice(0, 300),
      body: page.text, pdf: { id, page: number },
    }));
}

/** The words of a page as the search compares them. A joined lam-alef can be back to front in a PDF, so both orders count. */
export const comparable = (text) => text && " " + tokens(text).flatMap((word) => /.ال/.test(word) ? [word, word.replace(/(.)ال/g, "$1لا")] : word).join(" ") + " ";

const opened = new Map();
/** `names` has the name of each PDF that is still on this device. */
export async function searchPdfs(names, query, similarity) {
  if (!Object.keys(names).length) return [];
  const books = [];
  for (const about of await readPdfs()) {
    if (!Object.hasOwn(names, about.id) || !about.withText) continue;
    const version = about.size + "/" + about.read;
    if (opened.get(about.id)?.version !== version) {
      const pages = (await pdfText(about.id) || []).map((text) => ({ text, words: comparable(text) }));
      opened.set(about.id, { version, pages });
    }
    books.push({ id: about.id, name: names[about.id], pages: opened.get(about.id).pages });
  }
  return rankPages(books, query, similarity);
}
