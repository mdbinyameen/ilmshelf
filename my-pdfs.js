import { useSyncExternalStore } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { setStorage } from "./app-storage.js";
import { readPreference } from "./preferences.js";
import sizes from "./scan-sizes.json";

const Native = registerPlugin("ScanReader");
// What is known about each PDF on this device: its name, pages, last page and marked pages.
// The files stay on the device and are not part of a backup.
const key = "ilmshelf.pdfs";
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const listeners = new Set();
let details, files = null;
let shown;
const changed = () => { shown = undefined; listeners.forEach((listener) => listener()); };
const read = () => (details ??= readPreference(key, {}, (value) => object(value) && Object.values(value).every(object)));

export const canAddPdf = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ScanReader");
export function describePdf(id, part) {
  const next = { ...read() };
  if (part) next[id] = { ...next[id], ...part };
  else delete next[id];
  details = next;
  changed();
  return setStorage(key, JSON.stringify(next)).catch(() => {});
}
const refresh = async () => {
  const saved = (await Native.list()).files;
  // A leftover of another size is not that volume.
  files = Object.fromEntries(saved.filter(({ id, size }) => !sizes[id] || sizes[id] === size).map(({ id, size }) => [id, size]));
  changed();
};
let asked;
const subscribe = (listener) => {
  listeners.add(listener);
  if (canAddPdf()) asked ??= refresh().catch(() => { asked = undefined; });
  return () => listeners.delete(listener);
};
/** `files` holds the size of every PDF on this device by id, or null until that is known. */
export const usePdfs = () => useSyncExternalStore(subscribe, () => (shown ??= { files, details: read() }));

export const pdfName = (file) => file.replace(/\.pdf$/i, "").replace(/[_\s]+/g, " ").trim().slice(0, 120) || "My PDF";
export const readsRightToLeft = (name) => /[\u0600-\u06ff]|urdu|arabic/i.test(name);

/** Asks for a PDF and keeps a copy. Resolves to nothing when the reader changes their mind. */
export async function addPdf(progress) {
  const heard = await Native.addListener("adding", progress);
  try {
    const { id, name, size, pages } = await Native.add({ sizes });
    const own = id.startsWith("my-") ? { name: pdfName(name), rtl: readsRightToLeft(name) } : {};
    await describePdf(id, { ...own, pages, page: read()[id]?.page || 1 });
    files = { ...files, [id]: size };
    changed();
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
  await describePdf(id, null);
}
/** One page as a picture, or nothing when the file is not here. */
export async function pdfPage(id, page) {
  const size = files?.[id] ?? sizes[id] ?? 0;
  const { jpeg } = await Native.page({ id, size, page });
  return jpeg && "data:image/jpeg;base64," + jpeg;
}
/** An ordinary web search for a printed edition. The reader chooses where to get it. */
export const findBook = (title) => "https://www.google.com/search?q=" + encodeURIComponent(title.replace(/\s*·\s*/g, " ") + " book");
export const megabytes = (size) => Math.max(1, Math.round(size / 1048576)) + " MB";
