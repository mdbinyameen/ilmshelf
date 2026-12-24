// Automatic backup, with a stand-in for Android's file picker.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { decryptBackup } from "./backup-encryption.js";

const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (error) => { throw error; });
  await p.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    window.files = [];
    const plugin = (name, ...methods) => ({ name, methods: methods.map((method) => ({ name: method, rtype: "promise" })) });
    let state = null;
    window.stored = (key) => JSON.parse(JSON.parse(state || "{}")[key] ?? "null");
    window.Capacitor = {
      PluginHeaders: [plugin("Preferences", "get", "set"), plugin("BackupFile", "create", "write", "forget")],
      nativeCallback: () => Promise.resolve("1"),
      nativePromise(name, method, options) {
        if (name === "Preferences") {
          if (method === "set") state = options.value;
          return Promise.resolve({ value: state });
        }
        if (method === "create") return window.cancelled ? Promise.reject(new Error("Cancelled")) : Promise.resolve({ uri: "content://test/1", name: options.name });
        if (method === "write") {
          if (window.full) return Promise.reject(new Error("Could not save the backup"));
          window.files.push(options.text);
        }
        return Promise.resolve({});
      },
    };
  });
  await p.goto("http://127.0.0.1:" + server.httpServer.address().port);
  const tap = (name) => p.getByRole("button", { name, exact: true }).first().click();
  await p.getByRole("button", { name: "Open menu" }).first().waitFor();
  const kept = () => p.evaluate(() => window.stored("nur.autoBackup"));
  const passphrase = "IlmShelf test passphrase";
  await tap("Open menu");
  // Everything for the watch is one tap from the menu.
  await tap("Watch");
  for (const name of ["Send today’s ayah", "Send today’s hadith", "Send times to watch", "Refresh reports", "Open Google Play"])
    await p.getByRole("button", { name }).waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/watch.png", fullPage: true });
  await tap("Open menu");
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/watchmenu.png" });
  await tap("Profiles");
  const on = p.getByRole("button", { name: "Turn on automatic backup", exact: true });
  await p.getByLabel("Backup passphrase").fill("short");
  assert.ok(await on.isDisabled());
  await p.getByLabel("Backup passphrase").fill(passphrase);
  // Closing the file picker changes nothing.
  await p.evaluate(() => { window.cancelled = true; });
  await on.click();
  await p.waitForFunction(() => !document.querySelector(".autoBackup button").disabled);
  assert.equal(await kept(), null);
  await p.evaluate(() => { window.cancelled = false; });
  await on.click();
  await p.getByText(/^On\. Saving to ilmshelf-backup\.json\. Last saved/).waitFor();
  assert.ok(!JSON.stringify(await kept()).includes(passphrase));
  const open = async () => JSON.parse(await decryptBackup(JSON.parse(await p.evaluate(() => window.files.at(-1))), passphrase)).records;
  assert.equal((await open())["nur.glass"], undefined);
  // Leaving the app saves only when something changed.
  const leave = () => p.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const count = () => p.evaluate(() => window.files.length);
  await leave();
  await p.waitForTimeout(400);
  assert.equal(await count(), 1);
  await tap("Clear");
  await leave();
  await p.waitForFunction(() => window.files.length === 2);
  assert.equal((await open())["nur.glass"], "Clear");
  // A failed save is shown, and tried again without another change.
  await p.waitForFunction(() => window.stored("nur.autoBackup").failed === false);
  await p.evaluate(() => { window.full = true; });
  await tap("Back up now");
  await p.getByText(/^Could not save to ilmshelf-backup\.json/).waitFor();
  await p.evaluate(() => { window.full = false; });
  await leave();
  await p.waitForFunction(() => window.files.length === 3 && window.stored("nur.autoBackup").failed === false);
  await tap("Turn off");
  await on.waitFor();
  assert.equal(await kept(), null);
  console.log("Automatic backup checks passed");
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
