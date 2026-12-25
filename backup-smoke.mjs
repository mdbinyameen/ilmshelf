// Automatic backup, deleting a profile and damaged data, with a stand-in for Android's file picker.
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
  const android = () => {
    window.androidBridge = { postMessage() {} };
    localStorage.setItem("nur.setup", "1"); // not a new install
    window.files = [];
    const plugin = (name, ...methods) => ({ name, methods: methods.map((method) => ({ name: method, rtype: "promise" })) });
    // Kept across reloads, like the phone's own storage.
    const device = () => JSON.parse(sessionStorage.getItem("device") || "{}");
    window.stored = (key) => JSON.parse(JSON.parse(device()["ilmshelf.state.v1"] || "{}")[key] ?? "null");
    window.Capacitor = {
      PluginHeaders: [plugin("Preferences", "get", "set"), plugin("BackupFile", "create", "write", "forget"),
        ...["Geolocation", "LocalNotifications", "QuranVoice", "LensDevices"].map((name) => plugin(name, "checkPermissions", "requestPermissions", "openSettings", "addListener", "status", "support"))],
      nativeCallback: () => Promise.resolve("1"),
      nativePromise(name, method, options) {
        if (name === "Preferences") {
          if (method === "set") sessionStorage.setItem("device", JSON.stringify({ ...device(), [options.key]: options.value }));
          return Promise.resolve({ value: device()[options.key] ?? null });
        }
        if (method === "openSettings") window.settings = options.screen;
        if (/Permissions$/.test(method)) {
          const asked = method === "requestPermissions";
          if (name === "Geolocation") return Promise.resolve({ location: asked ? "denied" : "prompt", coarseLocation: asked ? "granted" : "prompt" });
          return Promise.resolve({ camera: asked ? "denied" : "prompt", microphone: "granted", display: "prompt" });
        }
        if (method === "create") return window.cancelled ? Promise.reject(new Error("Cancelled")) : Promise.resolve({ uri: "content://test/1", name: options.name });
        if (method === "write") {
          if (window.full) return Promise.reject(new Error("Could not save the backup"));
          window.files.push(options.text);
        }
        return Promise.resolve({});
      },
    };
  };
  await p.addInitScript(android);
  const url = "http://127.0.0.1:" + server.httpServer.address().port;
  await p.goto(url);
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
  // Each permission has a reason and is asked for only when tapped. Approximate location is enough.
  await tap("Location: allow");
  await p.locator(".permissions li", { hasText: "Location" }).getByText("Allowed").waitFor();
  await p.locator(".permissions li", { hasText: "Microphone" }).getByText("Allowed").waitFor();
  await tap("Camera: allow");
  await p.getByText("Camera is not allowed.").waitFor();
  await tap("Camera: open settings");
  assert.equal(await p.evaluate(() => window.settings), "app");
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

  // The first profile stays. An added one goes with everything saved in it.
  const remove = p.getByRole("button", { name: "Delete this profile", exact: true });
  assert.equal(await remove.count(), 0);
  await p.getByLabel("Profile name").fill("Ali");
  await tap("Add profile");
  await remove.waitFor();
  const { activeProfile: id } = await p.evaluate(() => JSON.parse(JSON.parse(sessionStorage.getItem("device"))["ilmshelf.state.v1"]));
  await tap("Dark");
  await p.waitForFunction((name) => sessionStorage.getItem("device").includes(name), id + ".appearance");
  p.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  assert.ok(await remove.isVisible());
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/delete.png" });
  p.once("dialog", (dialog) => { assert.match(dialog.message(), /Delete “Ali”/); return dialog.accept(); });
  await remove.click();
  await remove.waitFor({ state: "hidden" });
  await p.waitForFunction((gone) => !sessionStorage.getItem("device").includes(gone), id);
  assert.deepEqual(await p.evaluate(() => window.stored("profiles")), { default: "Me" });
  assert.match(await p.evaluate(() => sessionStorage.getItem("device")), /nur\.glass[\\": ]+Clear/);

  // Damaged data can be left behind without reinstalling, and a copy is kept.
  const broken = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  broken.setDefaultTimeout(8000);
  await broken.addInitScript(() => {
    if (!sessionStorage.getItem("device")) sessionStorage.setItem("device", JSON.stringify({ "ilmshelf.state.v1": '{"profiles":' }));
  });
  await broken.addInitScript(android);
  await broken.goto(url);
  await broken.getByRole("heading", { name: "IlmShelf couldn’t read its saved data" }).waitFor();
  if (process.env.SHOTS) await broken.screenshot({ path: process.env.SHOTS + "/damaged.png" });
  broken.once("dialog", (dialog) => dialog.accept());
  await broken.getByRole("button", { name: "Start fresh", exact: true }).click();
  await broken.getByRole("button", { name: "Start reading" }).click();
  await broken.getByRole("main", { name: "Today’s readings" }).waitFor();
  assert.equal(await broken.evaluate(() => JSON.parse(sessionStorage.getItem("device"))["ilmshelf.state.v1.damaged"]), '{"profiles":');
  console.log("Backup, profile and recovery checks passed");
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
