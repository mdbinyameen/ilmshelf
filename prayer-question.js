import { names } from "./prayer.js";

const prayers = [/\b(?:fajr|fajar|subh|sehri|suhoor|suhur|sahur)\b|فجر|سحری/i, /\b(?:dhuhr|duhr|zuhr|zuhur|zohar|zohr)\b|ظہر|ظهر/i, /\basr\b|عصر/i, /\b(?:maghrib|magrib|iftar|iftari)\b|مغرب|افطار/i, /\bisha\b|عشاء/i];
const next = /\bnext\s+(?:prayer|salah|salat|namaz)\b|\b(?:agli|aglee)\s+namaz\b|اگلی نماز/i;
const time = /\b(?:when|what time|times?|timings?|until|till|ends?|starts?|begins?|finish(?:es)?|last|latest|late|kab|waqt|now|today)\b|کب|وقت|متى/i;
// A date in the past, a rule or a count is not a question about today's clock.
const other = /\b(?:was|were|did|rakats?|rakahs?|rakaats?|who|why|virtues?|rewards?|sunnah|missed|forgot)\b/i;

/** Which prayer times a question asks about: the place of each prayer from 0 to 4, or "next". Nothing for other questions. */
export function askedPrayers(query) {
  if (other.test(query)) return null;
  if (next.test(query)) return "next";
  if (/\b(?:prayer|salah|salat|namaz)\s+tim(?:e|es|ings?)\b/i.test(query)) return names.map((_, i) => i);
  if (!time.test(query)) return null;
  const found = names.flatMap((_, i) => prayers[i].test(query) ? [i] : []);
  return found.length ? found : null;
}
