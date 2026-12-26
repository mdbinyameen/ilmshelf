import { useSyncExternalStore } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { setStorage } from "./app-storage.js";
import { openPdf } from "./pdf-text.js";
import { forgetPdfText, readPdfs, savePdfText } from "./pdf-store.js";
import { readPreference } from "./preferences.js";
import { active, profiles, scoped } from "./profiles.js";

const Native = registerPlugin("ScanReader");
// What is known about each PDF on this device: its name, pages, last page and marked pages.
// The files stay on the device and are not part of a backup.
const key = "ilmshelf.pdfs";
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const listeners = new Set();
let details, files = null, texts = {};
let shown;
const changed = () => { shown = undefined; listeners.forEach((listener) => listener()); };
const stored = (name) => readPreference(name, {}, (value) => object(value) && Object.values(value).every(object));
const read = () => (details ??= stored(scoped(key)));

export const canAddPdf = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ScanReader");
export function describePdf(id, part) {
  const next = { ...read() };
  if (part) next[id] = { ...next[id], ...part };
  else delete next[id];
  details = next;
  changed();
  return setStorage(scoped(key), JSON.stringify(next)).catch(() => {});
}
/** The PDFs of this profile. One that no profile has listed belongs to the first profile. */
async function ownFiles() {
  const others = Object.assign({}, ...Object.keys(profiles()).filter((id) => id !== "default").map((id) => stored(id + "." + key)));
  const own = active === "default" ? (id) => !Object.hasOwn(others, id) : (id) => Object.hasOwn(read(), id);
  return Object.fromEntries((await Native.list()).files.filter(({ id }) => own(id)).map(({ id, size }) => [id, size]));
}
const refresh = async () => {
  files = await ownFiles();
  changed();
  readWords();
};

let reading;
/** Reads the words of each PDF once, in the background, so Smart search can find them. */
function readWords() {
  return (reading ??= readEach().catch((error) => console.warn("PDF words could not be saved", error)).finally(() => { reading = undefined; }));
}
async function readEach() {
  texts = Object.fromEntries((await readPdfs()).map((about) => [about.id, about]));
  changed();
  const failed = new Set();
  for (;;) {
    // Books can be added or deleted while another is being read.
    const id = Object.keys(files).find((each) => !failed.has(each) && !(texts[each]?.size === files[each] && texts[each].read === texts[each].pages));
    if (!id) return;
    try { await readOne(id, files[id]); } catch (error) {
      console.warn("PDF words could not be read", id, error);
      failed.add(id);
      texts = { ...texts, [id]: { id, failed: true } };
      changed();
    }
  }
}
async function readOne(id, size) {
  const pdf = await openPdf(size, async (start, length) => {
    const { data } = await Native.read({ id, start, length });
    return Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));
  });
  try {
    const pages = [];
    const about = () => ({ id, size, pages: pdf.pages, read: pages.length, withText: pages.filter(Boolean).length });
    while (pages.length < pdf.pages) {
      if (files[id] !== size) return;
      pages.push(await pdf.words(pages.length + 1).catch(() => ""));
      if (pages.length % 20 === 0) { texts = { ...texts, [id]: about() }; changed(); }
    }
    if (files[id] !== size) return;
    await savePdfText(about(), pages);
    texts = { ...texts, [id]: about() };
    changed();
  } finally {
    pdf.close();
  }
}
let asked;
const subscribe = (listener) => {
  listeners.add(listener);
  if (canAddPdf()) asked ??= refresh().catch(() => { asked = undefined; });
  return () => listeners.delete(listener);
};
/** `files` holds the size of every PDF on this device by id, or null until that is known. `texts` says how far each was read. */
export const usePdfs = () => useSyncExternalStore(subscribe, () => (shown ??= { files, details: read(), texts }));

export const pdfName = (file) => file.replace(/\.pdf$/i, "").replace(/[_\s]+/g, " ").trim().slice(0, 120) || "My book";
export const readsRightToLeft = (name) => /[\u0600-\u06ff]|urdu|arabic/i.test(name);

/** Asks for a PDF and keeps a copy. Resolves to nothing when the reader changes their mind. */
export async function addPdf(progress) {
  const heard = await Native.addListener("adding", progress);
  try {
    const { id, name, size, pages } = await Native.add();
    await describePdf(id, { name: pdfName(name), rtl: readsRightToLeft(name), pages, page: 1 });
    files = { ...files, [id]: size };
    changed();
    readWords();
    return id;
  } catch (error) {
    if (/^cancelled$/i.test(error.message)) return undefined;
    throw error;
  } finally {
    heard.remove();
  }
}
export const cancelAdding = () => Native.cancel();
export async function removePdf(id) {
  await Native.remove({ id });
  const { [id]: gone, ...rest } = files || {};
  files = rest;
  const { [id]: forgotten, ...others } = texts;
  texts = others;
  await forgetPdfText(id).catch(() => {});
  await describePdf(id, null);
}
/** Part of deleting a profile. */
export async function removeAllPdfs() {
  if (!canAddPdf()) return;
  files = await ownFiles();
  for (const id of Object.keys(files)) await removePdf(id);
}
/** One page as a picture, or nothing when the file is not here. */
export async function pdfPage(id, page) {
  const size = files?.[id] ?? 0;
  const { jpeg } = await Native.page({ id, size, page });
  return jpeg && "data:image/jpeg;base64," + jpeg;
}
/** An ordinary web search for a printed edition. The reader chooses where to get it. */
export const findBook = (title) => "https://www.google.com/search?q=" + encodeURIComponent(title.replace(/\s*·\s*/g, " ") + " book");
export const megabytes = (size) => Math.max(1, Math.round(size / 1048576)) + " MB";
