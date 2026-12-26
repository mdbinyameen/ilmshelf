const format = "IlmShelf encrypted profile backup";
const iterations = 600_000;
const encoder = new TextEncoder();

function base64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function bytes(encoded) {
  if (typeof encoded !== "string") throw new Error("Invalid backup encoding");
  return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
}

async function deriveKey(passphrase, salt, usage, extractable = false) {
  const material = await crypto.subtle.importKey(
    "raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations, salt },
    material,
    { name: "AES-GCM", length: 256 },
    extractable,
    [usage],
  );
}

/** Local date and time, so that backups sort by age. No colon, because some file systems refuse it. No other app opens this ending. */
export function backupName(now = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `ilmshelf-backup-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.ilmshelf`;
}
/** This one file is saved over again and again, so a date in its name would soon be wrong. */
export const autoBackupName = "ilmshelf-auto-backup.ilmshelf";
export const minimumPassphraseLength = 12;
export const maxBackupSize = 10_000_000;

async function newKey(passphrase, extractable) {
  if ([...passphrase.trim()].length < minimumPassphraseLength) {
    throw new Error("Choose a longer backup passphrase.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt, key: await deriveKey(passphrase, salt, "encrypt", extractable) };
}

export async function encryptBackup(text, passphrase) {
  return seal(text, await newKey(passphrase));
}

/** The key for automatic backup, on its way to Android’s key store. The passphrase is never stored. */
export async function keepKey(passphrase) {
  const { salt, key } = await newKey(passphrase, true);
  return { salt: base64(salt), key: base64(new Uint8Array(await crypto.subtle.exportKey("raw", key))) };
}

async function seal(text, { salt, key }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(text));
  return packBackup({ salt: base64(salt), iv: base64(iv), ciphertext: base64(new Uint8Array(ciphertext)) });
}

export function packBackup({ salt, iv, ciphertext }) {
  const backup = JSON.stringify({ format, version: 1, salt, iv, ciphertext });
  if (backup.length > maxBackupSize) throw new Error("Backup exceeds the supported size.");
  return backup;
}

export function isEncryptedBackup(backup) {
  return backup?.format === format;
}

/** Opens a backup also when the keyboard added a space at the end or changed the first letter, here or when it was made. */
export async function unlockBackup(backup, passphrase) {
  const typed = passphrase.trim(), [first = "", ...rest] = typed;
  const other = (first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase()) + rest.join("");
  let problem;
  for (const each of new Set([passphrase, typed, other, typed + " ", other + " "])) {
    try { return await decryptBackup(backup, each); } catch (error) { problem = error; }
  }
  throw problem;
}

export async function decryptBackup(backup, passphrase) {
  if (backup.version !== 1 || !passphrase) throw new Error("Unsupported backup or missing passphrase");
  const salt = bytes(backup.salt);
  const iv = bytes(backup.iv);
  if (salt.length !== 16 || iv.length !== 12 || typeof backup.ciphertext !== "string" ||
      backup.ciphertext.length > maxBackupSize) throw new Error("Invalid backup fields");
  const key = await deriveKey(passphrase, salt, "decrypt");
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytes(backup.ciphertext));
  return new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
}
