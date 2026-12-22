import React, { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { scoped } from "./profiles.js";
import {
  profileBackup,
  parseProfileBackup,
  restoreProfileBackup,
} from "./preferences.js";

export default function ProfileData({ onRestore }) {
  const [status, setStatus] = useState("");
  const [importText, setImportText] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  async function exportBackup() {
    const text = profileBackup(scoped);
    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: "IlmShelf profile backup", text });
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
        setStatus("Could not export the backup.");
    }
  }

  async function restore(source) {
    let records;
    try {
      if (source instanceof File && source.size > 5_000_000) throw new Error();
      records = parseProfileBackup(
        source instanceof File ? await source.text() : source,
      );
    } catch {
      setStatus("Choose or paste a valid IlmShelf profile backup.");
      return;
    }
    if (
      !window.confirm(
        "Replace this profile’s bookmarks, reading position, and prayer history with this backup?",
      )
    )
      return;
    try {
      restoreProfileBackup(scoped, records);
      onRestore();
    } catch {
      setStatus(
        "Could not restore the backup. Check available storage and try again.",
      );
    }
  }

  return (
    <section>
      <h2>Profile backup</h2>
      <p>
        Includes bookmarks, reading position and prayer history. Keep your
        backup in a private place.
      </p>
      <div className="profileActions">
        <button onClick={exportBackup}>Export backup</button>
        <button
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
            disabled={!importText.trim()}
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
