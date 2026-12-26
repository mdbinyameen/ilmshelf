import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { backupName, decryptBackup, encryptBackup, isEncryptedBackup, maxBackupSize, minimumPassphraseLength } from "./backup-encryption.js";
import { autoBackup, saveAutoBackup, startAutoBackup, stopAutoBackup, supportsAutoBackup } from "./auto-backup.js";
import { active, profiles } from "./profiles.js";
import {
  profileBackup,
  parseProfileBackup,
  restoreProfileBackup,
} from "./preferences.js";

export default function ProfileData({ onRestore }) {
  const [status, setStatus] = useState("");
  const [importText, setImportText] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [auto, setAuto] = useState(autoBackup);
  const ready = [...passphrase.trim()].length >= minimumPassphraseLength;

  async function changeAuto(action) {
    setBusy(true);
    setStatus("");
    try {
      setAuto(await action() ?? null);
    } catch (error) {
      setAuto(autoBackup());
      if (!/cancel|abort/i.test(error.message)) setStatus(error.message || "Could not change automatic backup.");
    } finally {
      setBusy(false);
    }
  }

  async function exportBackup() {
    setBusy(true);
    setStatus("");
    try {
      const text = await encryptBackup(profileBackup(profiles(), active), passphrase);
      if (Capacitor.isNativePlatform()) {
        const path = "profile-backups/ilmshelf-backup-" + Date.now() + ".ilmshelf";
        const directory = Directory.Cache;
        const { uri } = await Filesystem.writeFile({ path, directory, data: text, encoding: Encoding.UTF8, recursive: true });
        try {
          await Share.share({ title: "IlmShelf profile backup", files: [uri] });
        } catch (error) {
          await Filesystem.deleteFile({ path, directory }).catch(() => {});
          throw error;
        }
      } else {
        const url = URL.createObjectURL(
          new Blob([text], { type: "application/octet-stream" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = backupName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      if (!/cancel|abort/i.test(error.message))
        setStatus("Could not export the encrypted backup.");
    } finally {
      setBusy(false);
    }
  }

  async function restore(source) {
    setBusy(true);
    setStatus("");
    let encrypted = false;
    let found;
    try {
      if (source instanceof File && source.size > maxBackupSize) throw new Error();
      const text = source instanceof File ? await source.text() : source;
      if (text.length > maxBackupSize) throw new Error();
      const backup = JSON.parse(text);
      encrypted = isEncryptedBackup(backup);
      found = parseProfileBackup(encrypted ? await decryptBackup(backup, passphrase) : text);
    } catch {
      setStatus(encrypted
        ? "Could not unlock this backup. Check the backup passphrase and try again."
        : "Choose or paste a valid IlmShelf profile backup.");
      return;
    } finally {
      setBusy(false);
    }
    const who = found.active ? found.profiles.map(({ name }) => `“${name}”`).join(", ") : "this profile";
    if (!window.confirm(`Restore ${who}? The backup replaces the bookmarks, reading position, prayer history, Arabic learning progress and settings saved here.${found.active ? " Other profiles on this device stay as they are." : ""}`)) return;
    setBusy(true);
    try {
      await restoreProfileBackup(found, profiles(), active);
      onRestore();
    } catch {
      setStatus("Could not restore the backup. Check available storage and try again.");
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>Profile backup</h2>
      <p>
        Includes every profile with its name, bookmarks, reading position, prayer history, Arabic learning progress and settings. Your location is
        not included. Nobody can open a backup without its passphrase, so keep it somewhere safe.
      </p>
      <label>
        Backup passphrase
        <input
          type={shown ? "text" : "password"}
          autoComplete="off"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          disabled={busy}
          maxLength={1024}
        />
      </label>
      <button className="showPassphrase" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"} passphrase</button>
      <p>Use at least {minimumPassphraseLength} characters.</p>
      {supportsAutoBackup() && (
        <div className="autoBackup">
          <h3>Automatic backup</h3>
          {auto ? (
            <>
              <p role="status">
                {auto.failed
                  ? `Could not save to ${auto.name}. IlmShelf tries again each time you open or leave the app. If this stays, turn it off and pick a new file.`
                  : `On. Saving to ${auto.name}.`}
                {auto.saved && ` Last saved ${new Date(auto.saved).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`}
              </p>
              <div className="profileActions">
                <button disabled={busy} onClick={() => changeAuto(() => saveAutoBackup(true))}>Back up now</button>
                <button disabled={busy} onClick={() => changeAuto(stopAutoBackup)}>Turn off</button>
              </div>
            </>
          ) : (
            <>
              <p>Enter a passphrase, then pick where to keep the file, such as Google Drive. IlmShelf updates it when something changes. No login is needed.</p>
              <div className="profileActions">
                <button disabled={busy || !ready} onClick={() => changeAuto(() => startAutoBackup(passphrase))}>Turn on automatic backup</button>
              </div>
            </>
          )}
          <h3>One backup now</h3>
        </div>
      )}
      {Capacitor.getPlatform() === "android" && (
        <p>Choose Google Drive or another destination in the share menu to keep a copy off this device.</p>
      )}
      <div className="profileActions">
        <button disabled={busy || !ready} onClick={exportBackup}>
          Export encrypted backup
        </button>
        <button
          disabled={busy}
          aria-expanded={importOpen}
          onClick={() => setImportOpen(!importOpen)}
        >
          Restore backup
        </button>
      </div>
      {importOpen && (
        <>
          <label>
            Choose a backup file
            <input
              disabled={busy}
              type="file"
              onChange={(event) => {
                const file = event.currentTarget.files[0];
                event.currentTarget.value = "";
                if (file) restore(file);
              }}
            />
          </label>
          <label>
            Or paste your backup
            <textarea
              rows={4}
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
            />
          </label>
          <button
            disabled={busy || !importText.trim()}
            onClick={() => restore(importText)}
          >
            Restore from text
          </button>
        </>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
