import { Capacitor, registerPlugin } from "@capacitor/core";
import { readStorage, writeStorage } from "./app-storage.js";
import { autoBackupName, keepKey, packBackup } from "./backup-encryption.js";
import { profileBackup } from "./preferences.js";
import { active, profiles } from "./profiles.js";

// Keeps one encrypted file up to date. The reader picks it once with Android's own
// file picker, which can offer Google Drive, so IlmShelf needs no account or login.
const Native = registerPlugin("BackupFile");
const key = "nur.autoBackup";
export const supportsAutoBackup = () => Capacitor.getPlatform() === "android";

// One file holds every profile. Up to 1.2.10 each profile had its own, so one of those may still be in use.
const slot = () => [key, ...Object.keys(profiles()).map((id) => id + "." + key)].find((name) => readStorage(name)) || key;
export function autoBackup() {
  try {
    const kept = JSON.parse(readStorage(slot()));
    return typeof kept?.uri === "string" && typeof kept.salt === "string" ? kept : null;
  } catch {
    return null;
  }
}
const keep = (value) => writeStorage({ [slot()]: null, [key]: value && JSON.stringify(value) });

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
  let kept = autoBackup();
  if (!kept || !supportsAutoBackup()) return kept;
  if (kept.key) kept = await moveKey(kept);
  if (!kept || kept.key) return kept;
  const text = profileBackup(profiles(), active);
  const mark = await digest(text);
  if (!always && !kept.failed && kept.mark === mark) return kept;
  let next;
  try {
    await Native.write({ uri: kept.uri, text: packBackup({ salt: kept.salt, ...await Native.seal({ salt: kept.salt, text }) }) });
    next = { ...kept, mark, saved: Date.now(), failed: false };
  } catch {
    next = { ...kept, failed: true };
  }
  // It may have been turned off, or moved to another file, while saving.
  if (autoBackup()?.salt !== kept.salt) return autoBackup();
  await keep(next);
  return next;
}
/** Up to 1.2.9 the key was saved with the settings. It stays there until Android has it. */
async function moveKey({ key: old, ...kept }) {
  let next = kept;
  try { await Native.keepKey({ salt: kept.salt, key: old }); } catch { next = { ...kept, key: old, failed: true }; }
  if (autoBackup()?.salt !== kept.salt) {
    await Native.forget({ salt: kept.salt }).catch(() => {});
    return autoBackup();
  }
  await keep(next);
  return next;
}

export async function startAutoBackup(passphrase) {
  const { salt, key: secret } = await keepKey(passphrase);
  const { uri, name } = await Native.create({ name: autoBackupName });
  try {
    await Native.keepKey({ salt, key: secret });
    await keep({ salt, uri, name });
  } catch (error) {
    await Native.forget({ uri, salt }).catch(() => {});
    throw error;
  }
  return saveAutoBackup(true);
}
export async function stopAutoBackup() {
  const kept = autoBackup();
  await keep(null);
  if (kept) await Native.forget({ uri: kept.uri, salt: kept.salt }).catch(() => {});
}

/** Before a profile is deleted, so that the backup does not go with it. */
export const keepAutoBackup = async () => {
  const kept = autoBackup();
  if (kept) await keep(kept);
};

/** Saves soon after opening and whenever the app is left. */
export function watchAutoBackup() {
  const quietly = () => { saveAutoBackup().catch(() => {}); };
  const left = () => { if (document.hidden) quietly(); };
  const timer = setTimeout(quietly, 4000);
  document.addEventListener("visibilitychange", left);
  return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", left); };
}
