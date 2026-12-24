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
  await clickMain("Prayers");
  await click("Use current location");
  await phone.getByText("Finding location…").waitFor();
  await click("Count");
  await phone.getByLabel("Prayer", { exact: true }).selectOption("Fajr");
  await click("Add rakat");
  await click("Save 1 Fard");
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
    1,
  );

  await phone.getByLabel("Prayer", { exact: true }).selectOption("Dhuhr");
  await phone.getByLabel("Rakat type").selectOption("Sunnah");
  await click("Add rakat");
  await click("Times");
  await click("Count");
  assert.equal(await phone.locator(".dial strong").first().innerText(), "1");
  await phone.reload();
  await clickMain("Prayers");
  await click("Count");
  assert.equal(await phone.locator(".dial strong").first().innerText(), "1");
  assert.equal(
    await phone.getByLabel("Prayer", { exact: true }).inputValue(),
    "Dhuhr",
  );
  assert.equal(await phone.getByLabel("Rakat type").inputValue(), "Sunnah");
  await click("Save 1 Sunnah");
  assert.equal(await phone.locator(".dial strong").first().innerText(), "0");
  await click("Open menu");
  await click("Profiles");
  const passphrase = "IlmShelf test passphrase";
  await phone.getByLabel("Backup passphrase").fill(passphrase);
  const download = phone.waitForEvent("download");
  await click("Export encrypted backup");
  const backup = await download;
  const { readFile } = await import("node:fs/promises");
  const text = await readFile(await backup.path(), "utf8");
  assert.doesNotMatch(text, /"Fajr"/);
  const decoded = await decryptBackup(JSON.parse(text), passphrase);
  assert.match(decoded, /"Fajr"/);
  assert.doesNotMatch(decoded, /"coords"/);
  await phone.evaluate(() => localStorage.removeItem("prayers"));
  await click("Restore backup");
  await phone.getByLabel("Or paste your backup").fill(text);
  await phone.getByLabel("Backup passphrase").fill("an incorrect passphrase");
  await click("Restore from text");
  await phone.getByText(/Could not unlock this backup/).waitFor();
  await phone.getByLabel("Backup passphrase").fill(passphrase);
  phone.once("dialog", (dialog) => dialog.accept());
  await click("Restore from text");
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
    "Prayer records survive location updates, drafts survive reload, polar dates render safely.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
