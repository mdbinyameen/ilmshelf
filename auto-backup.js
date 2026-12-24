import { Capacitor, registerPlugin } from "@capacitor/core";
import { readStorage, setStorage } from "./app-storage.js";
import { encryptWithKept, keepKey } from "./backup-encryption.js";
import { profileBackup } from "./preferences.js";
import { scoped } from "./profiles.js";

// Keeps one encrypted file up to date. The reader picks it once with Android's own
// file picker, which can offer Google Drive, so IlmShelf needs no account or login.
const Native = registerPlugin("BackupFile");
const key = "nur.autoBackup";
export const supportsAutoBackup = () => Capacitor.getPlatform() === "android";

export function autoBackup() {
  try {
    const kept = JSON.parse(readStorage(scoped(key)));
    return typeof kept?.uri === "string" && typeof kept.key === "string" && typeof kept.salt === "string" ? kept : null;
  } catch {
    return null;
  }
}
const keep = (value) => setStorage(scoped(key), value && JSON.stringify(value));

async function digest(text) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

let running;
/** Saves when something changed since the last good save. A failed save is tried again next time. */
export function saveAutoBackup(always = false) {
  return (running ??= save(always).finally(() => { running = undefined; }));
}
async function save(always) {
  const kept = autoBackup();
  if (!kept || !supportsAutoBackup()) return kept;
  const text = profileBackup(scoped);
  const mark = await digest(text);
  if (!always && !kept.failed && kept.mark === mark) return kept;
  let next;
  try {
    await Native.write({ uri: kept.uri, text: await encryptWithKept(text, kept) });
    next = { ...kept, mark, saved: Date.now(), failed: false };
  } catch {
    next = { ...kept, failed: true };
  }
  // It may have been turned off, or moved to another file, while saving.
  if (autoBackup()?.uri !== kept.uri) return autoBackup();
  await keep(next);
  return next;
}

export async function startAutoBackup(passphrase) {
  const kept = await keepKey(passphrase);
  const { uri, name } = await Native.create({ name: "ilmshelf-backup.json" });
  await keep({ ...kept, uri, name });
  return saveAutoBackup(true);
}
export async function stopAutoBackup() {
  const kept = autoBackup();
  await keep(null);
  if (kept) await Native.forget({ uri: kept.uri }).catch(() => {});
}

/** Saves soon after opening and whenever the app is left. */
export function watchAutoBackup() {
  const quietly = () => { saveAutoBackup().catch(() => {}); };
  const left = () => { if (document.hidden) quietly(); };
  const timer = setTimeout(quietly, 4000);
  document.addEventListener("visibilitychange", left);
  return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", left); };
}
