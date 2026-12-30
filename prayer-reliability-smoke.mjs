import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { decryptBackup } from "./backup-encryption.js";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const url = "http://127.0.0.1:" + server.httpServer.address().port;
let browser;
try {
  browser = await chromium.launch();
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await phone.addInitScript(() => {
    Object.defineProperty(navigator.geolocation, "getCurrentPosition", {
      value: (resolve) => {
        window.finishLocation = resolve;
      },
    });
  });
  await phone.goto(url);
  const click = (name) =>
    phone.getByRole("button", { name, exact: true }).click();
  const clickMain = (name) =>
    phone.getByRole("navigation", { name: "Main sections" }).getByRole("button", { name, exact: true }).click();
  await phone.evaluate(() => localStorage.setItem("prayers", JSON.stringify({ logs: { "2026-12-20": [{ name: "Fajr", type: "Fard", count: 2 }, { name: "Dhuhr", type: "Sunnah", count: 2 }] } })));
  await phone.reload();
  await clickMain("Prayers");
  await click("Use current location");
  await phone.getByText("Finding location…").waitFor();
  await phone.waitForFunction(() => window.finishLocation);
  await phone.evaluate(() =>
    window.finishLocation({ coords: { latitude: 51.51, longitude: -0.12 } }),
  );
  await phone.waitForFunction(
    () => JSON.parse(localStorage.getItem("prayers")).coords,
  );
  assert.equal(
    await phone.evaluate(
      () =>
        Object.values(JSON.parse(localStorage.getItem("prayers")).logs).flat()
          .length,
    ),
    2,
  );
  // A place gets its name from the reader. It shows on Today and stays out of backups.
  await phone.getByText("Prayer settings", { exact: true }).click();
  await phone.getByLabel("Name of this place").fill("Test Town");
  await phone.getByLabel("Name of this place").press("Tab");
  await phone.waitForFunction(() => JSON.parse(localStorage.getItem("prayers")).place === "Test Town");
  await click("Today");
  await phone.locator(".skyUntil").getByText("Test Town").waitFor();
  assert.equal(await phone.locator(".skyTimes b").count(), 5);
  await click("Open menu");
  await click("Profiles");
  // The reader names the only profile, and no second one appears.
  await phone.getByLabel("Your name").fill("Sara");
  await click("Save name");
  await phone.waitForFunction(() => localStorage.getItem("profiles") === '{"default":"Sara"}');
  await phone.waitForFunction(() => document.querySelector('[aria-label="Your name"]')?.value === "Sara");
  await click("Today");
  await phone.locator(".skyGreeting").getByText("Sara").waitFor();
  await click("Open menu");
  await click("Profiles");
  const passphrase = "IlmShelf test passphrase";
  await phone.getByLabel("Backup passphrase").fill(passphrase);
  const download = phone.waitForEvent("download");
  await click("Export encrypted backup");
  const backup = await download;
  assert.match(backup.suggestedFilename(), /^ilmshelf-backup-\d{4}-\d\d-\d\d-\d{6}\.ilmshelf$/);
  const { readFile } = await import("node:fs/promises");
  const text = await readFile(await backup.path(), "utf8");
  assert.doesNotMatch(text, /"Fajr"/);
  const decoded = await decryptBackup(JSON.parse(text), passphrase);
  assert.match(decoded, /"Fajr"/);
  assert.doesNotMatch(decoded, /"coords"|Test Town/);
  await phone.evaluate(() => localStorage.removeItem("prayers"));
  const file = (content) => ({ name: "ilmshelf-backup.ilmshelf", mimeType: "application/octet-stream", buffer: Buffer.from(content) });
  await phone.getByLabel("Backup file").setInputFiles(file(text.slice(0, 200)));
  await phone.getByText(/This is not an IlmShelf backup/).waitFor();
  await phone.getByText("Paste a backup instead").click();
  await phone.getByLabel("Backup text").fill(text);
  await click("Open pasted backup");
  await phone.getByRole("heading", { name: "Unlock the pasted backup" }).waitFor();
  // The passphrase is asked for after the file is chosen, and a wrong one can be typed again.
  await phone.getByLabel("Backup file").setInputFiles(file(text));
  await phone.getByRole("heading", { name: "Unlock ilmshelf-backup.ilmshelf" }).waitFor();
  await phone.getByLabel("Passphrase of this backup").fill("an incorrect passphrase");
  await click("Unlock and restore");
  await phone.getByText(/This passphrase does not open the backup/).waitFor();
  await phone.getByLabel("Passphrase of this backup").fill("i" + passphrase.slice(1) + " ");
  phone.once("dialog", (dialog) => dialog.accept());
  await click("Unlock and restore");
  await phone.waitForFunction(
    () =>
      Object.values(JSON.parse(localStorage.getItem("prayers"))?.logs || {}).flat()
        .length === 2,
  );
  await phone.close();

  const recovery = await browser.newPage();
  const failBooks = (route) => route.abort();
  await recovery.route("**/assets/Books-*.js", failBooks);
  await recovery.goto(url);
  await recovery.getByRole("button", { name: "Quran", exact: true }).click();
  await recovery.getByRole("heading", { name: "IlmShelf couldn’t open this screen" }).waitFor();
  await recovery.getByRole("button", { name: "Return to Today" }).click();
  await recovery.getByRole("main", { name: "Today’s readings" }).waitFor();
  await recovery.unroute("**/assets/Books-*.js", failBooks);
  await recovery.reload();
  await recovery.getByRole("button", { name: "Quran", exact: true }).click();
  await recovery.getByRole("heading", { name: "IlmShelf couldn’t open this screen" }).waitFor({ state: "hidden" });
  await recovery.close();

  const polar = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "Europe/Oslo",
  });
  await polar.clock.install({ time: new Date("2026-06-21T10:00:00Z") });
  await polar.addInitScript(() => {
    localStorage.setItem(
      "prayers",
      JSON.stringify({ coords: [69.6492, 18.9553], logs: {} }),
    );
  });
  const errors = [];
  polar.on("pageerror", (error) => errors.push(error.message));
  await polar.goto(url);
  await polar.getByRole("navigation", { name: "Main sections" }).getByRole("button", { name: "Prayers", exact: true }).click();
  await polar.getByText(/Some prayer times are unavailable/).waitFor();
  assert.equal(
    await polar
      .locator(".timeList")
      .getByText("Unavailable", { exact: true })
      .count(),
    3,
  );
  assert.equal(
    await polar.getByText("Next prayer", { exact: true }).count(),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Prayer records survive location updates and backups, polar dates render safely.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
