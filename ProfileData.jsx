import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { backupName, encryptBackup, minimumPassphraseLength } from "./backup-encryption.js";
import { autoBackup, saveAutoBackup, startAutoBackup, stopAutoBackup, supportsAutoBackup } from "./auto-backup.js";
import { active, profiles } from "./profiles.js";
import { profileBackup } from "./preferences.js";
import RestoreBackup, { Passphrase } from "./RestoreBackup.jsx";

export default function ProfileData({ onRestore }) {
  const [status, setStatus] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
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
        const path = "profile-backups/" + backupName();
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
        link.download = backupName();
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

  return (
    <section>
      <h2>Profile backup</h2>
      <p>
        Includes every profile with its name, bookmarks, reading position, prayer history, Arabic learning progress and settings. Your location is
        not included. Nobody can open a backup without its passphrase, so keep it somewhere safe.
      </p>
      <Passphrase label="Backup passphrase" value={passphrase} onChange={setPassphrase} disabled={busy} />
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
      </div>
      {status && <p role="status">{status}</p>}
      <h3>Restore a backup</h3>
      <p>Choose the file first. IlmShelf then asks for its passphrase.</p>
      <RestoreBackup onRestore={onRestore} />
    </section>
  );
}
