import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { decryptBackup, encryptBackup, isEncryptedBackup, maxBackupSize, minimumPassphraseLength } from "./backup-encryption.js";
import { scoped } from "./profiles.js";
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

  async function exportBackup() {
    setBusy(true);
    setStatus("");
    try {
      const text = await encryptBackup(profileBackup(scoped), passphrase);
      if (Capacitor.isNativePlatform()) {
        const path = "profile-backups/ilmshelf-backup-" + Date.now() + ".json";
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
          new Blob([text], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "ilmshelf-profile-backup.json";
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
    let records;
    try {
      if (source instanceof File && source.size > maxBackupSize) throw new Error();
      const text = source instanceof File ? await source.text() : source;
      if (text.length > maxBackupSize) throw new Error();
      const backup = JSON.parse(text);
      encrypted = isEncryptedBackup(backup);
      records = parseProfileBackup(encrypted ? await decryptBackup(backup, passphrase) : text);
    } catch {
      setStatus(encrypted
        ? "Could not unlock this backup. Check the backup passphrase and try again."
        : "Choose or paste a valid IlmShelf profile backup.");
      return;
    } finally {
      setBusy(false);
    }
    if (!window.confirm("Replace this profile’s bookmarks, reading position, and prayer history with this backup?")) return;
    setBusy(true);
    try {
      await restoreProfileBackup(scoped, records);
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
        Includes bookmarks, reading position and prayer history. Keep the passphrase
        somewhere safe so you can restore your backup.
      </p>
      <label>
        Backup passphrase
        <input
          type="password"
          autoComplete="off"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          disabled={busy}
          maxLength={1024}
        />
      </label>
      <p>Use at least {minimumPassphraseLength} characters when exporting.</p>
      {Capacitor.getPlatform() === "android" && (
        <p>Choose Google Drive or another destination in the share menu to keep a copy off this device.</p>
      )}
      <div className="profileActions">
        <button disabled={busy || [...passphrase.trim()].length < minimumPassphraseLength} onClick={exportBackup}>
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
              accept=".json,application/json"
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
