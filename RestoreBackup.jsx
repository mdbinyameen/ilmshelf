import React, { useEffect, useRef, useState } from "react";
import { FileUp, LockKeyhole } from "lucide-react";
import { isEncryptedBackup, maxBackupSize, unlockBackup } from "./backup-encryption.js";
import { active, profiles } from "./profiles.js";
import { parseProfileBackup, restoreProfileBackup } from "./preferences.js";

/** The keyboard must not add capitals or corrections to a passphrase, also while it is shown. */
export function Passphrase({ label, value, onChange, disabled, inputRef }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <label>
        {label}
        <input
          ref={inputRef}
          type={shown ? "text" : "password"}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          maxLength={1024}
        />
      </label>
      <button type="button" className="showPassphrase" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"} passphrase</button>
    </>
  );
}

/** Pick a file, then unlock it with the passphrase it was made with. */
export default function RestoreBackup({ onRestore }) {
  const [backup, setBackup] = useState(null); // an encrypted backup that waits for its passphrase
  const [name, setName] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [pasted, setPasted] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef(null), secret = useRef(null);
  useEffect(() => { if (backup) secret.current?.focus(); }, [backup]);

  async function open(source, label) {
    setStatus("");
    setBackup(null);
    setPassphrase("");
    let text, found;
    try {
      if (source.size > maxBackupSize) throw new Error();
      text = typeof source === "string" ? source : await source.text();
      if (text.length > maxBackupSize) throw new Error();
      found = JSON.parse(text);
    } catch {
      setStatus("This is not an IlmShelf backup, or it is not complete. Choose the file named ilmshelf-backup.");
      return;
    }
    setName(label);
    if (isEncryptedBackup(found)) setBackup(found);
    else await restore(text);
  }

  async function unlock(event) {
    event.preventDefault();
    setBusy(true);
    setStatus("Unlocking…");
    let text;
    try {
      text = await unlockBackup(backup, passphrase);
    } catch {
      setStatus("This passphrase does not open the backup. Tap Show passphrase to check it. Use the one you typed when you made this backup or turned on automatic backup.");
      setBusy(false);
      return;
    }
    await restore(text);
  }

  async function restore(text) {
    let found;
    setBusy(false);
    try {
      found = parseProfileBackup(text);
    } catch {
      setStatus("The backup opened, but this version of IlmShelf cannot read what is in it. Update the app and try again.");
      return;
    }
    setStatus("");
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
    <div className="restoreBackup">
      <input ref={picker} type="file" hidden aria-label="Backup file" onChange={(event) => {
        const file = event.currentTarget.files[0];
        event.currentTarget.value = "";
        if (file) open(file, file.name);
      }} />
      <button className="chooseBackup" disabled={busy} onClick={() => picker.current.click()}><FileUp size={20} /> {backup ? "Choose another file" : "Choose backup file"}</button>
      {backup && (
        <form onSubmit={unlock}>
          <h3><LockKeyhole size={18} /> Unlock <bdi>{name}</bdi></h3>
          <Passphrase label="Passphrase of this backup" value={passphrase} onChange={setPassphrase} disabled={busy} inputRef={secret} />
          <button className="chooseBackup" disabled={busy || !passphrase}>Unlock and restore</button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
      <details>
        <summary>Paste a backup instead</summary>
        <label>
          Backup text
          <textarea rows={4} value={pasted} onChange={(event) => setPasted(event.target.value)} />
        </label>
        <button className="chooseBackup" disabled={busy || !pasted.trim()} onClick={() => open(pasted, "the pasted backup")}>Open pasted backup</button>
      </details>
    </div>
  );
}
