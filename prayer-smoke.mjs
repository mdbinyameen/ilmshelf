import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const srv = await preview({
  preview: { host: "127.0.0.1", port: 4195, strictPort: true },
});
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on("pageerror", (e) => console.error(e.message));
  p.setDefaultTimeout(6000);
  await p.goto("http://127.0.0.1:4195");
  const click = (name) => {
    const root = name === "Prayers"
      ? p.getByRole("navigation", { name: "Main sections" })
      : p;
    return root.getByRole("button", { name, exact: true }).click();
  };
  await click("Prayers");
  await click("Count");
  // The replay supplies synthetic sensor samples and a simulated permission grant.
  await p.evaluate(() =>
    Object.defineProperty(DeviceMotionEvent, "requestPermission", {
      value: async () => "granted",
    }),
  );
  await click("Auto count · experimental");
  await p.evaluate(async () => {
    for (const upright of [true, false, true, false, true, false, true]) {
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 50));
        const event = new Event("devicemotion");
        Object.defineProperty(event, "accelerationIncludingGravity", {
          value: upright ? { x: 9.81, y: 0, z: 0 } : { x: 0, y: 0, z: 9.81 },
        });
        window.dispatchEvent(event);
      }
    }
  });
  assert.equal(await p.locator(".dial strong").first().innerText(), "1");
  await click("Stop motion");
  await click("Subtract rakat");
  console.log("Passed simulated pocket motion through the UI");

  await p.getByLabel("Prayer", { exact: true }).selectOption("Dhuhr");
  for (let i = 0; i < 4; i++) await click("Add rakat");
  await click("Save 4 Fard");
  await p.getByLabel("Rakat type").selectOption("Sunnah");
  for (let i = 0; i < 2; i++) await click("Add rakat");
  await click("Save 2 Sunnah");
  const totals = p.getByText("4 Fard · 2 Sunnah", { exact: true });
  await totals.waitFor();
  await p.screenshot({ path: ".tools/prayer.png" });
  await click("Times");
  await p.getByLabel("Latitude", { exact: true }).fill("51.51");
  await p.getByLabel("Longitude").fill("-0.12");
  await click("Use coordinates");
  await p.getByText(/Sunrise/).waitFor();
  const nextPrayer = p.getByText("Next prayer", { exact: true });
  await nextPrayer.waitFor();
  await click("Previous day");
  await nextPrayer.waitFor({ state: "detached" });
  await click("Next day");
  await nextPrayer.waitFor();
  await p.evaluate(() =>
    Object.defineProperty(DeviceOrientationEvent, "requestPermission", {
      value: async () => "granted",
    }),
  );
  await click("Qibla");
  await click("Enable compass");
  await p.getByText("Enable compass").waitFor({ state: "detached" });
  await p.getByText(/119.*true north/).waitFor();
  await p.evaluate(() =>
    window.dispatchEvent(
      new DeviceOrientationEvent("deviceorientationabsolute", {
        absolute: true,
        alpha: (241 + screen.orientation.angle) % 360,
      }),
    ),
  );
  await p.getByText("Facing Qibla").waitFor();
  await p.route("https://overpass-api.de/**", (r) =>
    r.fulfill({
      json: {
        elements: [{ lat: 51.51, lon: -0.12, tags: { name: "Test Mosque" } }],
      },
    }),
  );
  await click("Search within 10 km");
  await p.getByText(/Test Mosque/).waitFor();
  if (process.env.ILMSHELF_CORE_TESTS) {
    // Exercise recovery from a partial local file on library-free CI runners.
    let partial = true;
    await p.route("**/quran/verses.json", (route) => {
      const json = partial ? [] : Array.from({ length: 114 }, () =>
        Array(286).fill(["fixture", "fixture", "fixture"]));
      partial = false;
      return route.fulfill({ json });
    });
  }
  await click("Duas");
  if (process.env.ILMSHELF_CORE_TESTS) await click("Retry loading verses");
  await p.getByText(/Knowledge · Quran/).waitFor();
  await click("Today");
  await p.locator(".date").first().click();
  assert.ok((await p.locator(".month button").count()) >= 29);
  await click("Close");
  await click("Prayers");
  await click("Count");
  assert.deepEqual(await p.locator(".prtabs button").allTextContents(), [
    "Times",
    "Qibla",
    "Count",
  ]);
  await click("Open menu");
  await click("Profiles");
  await p.getByLabel("Profile name").fill("Second");
  await click("Add profile");
  await p
    .locator(".people button:disabled")
    .filter({ hasText: "Second" })
    .waitFor();
  await click("Prayers");
  await click("Count");
  await p.getByText("No rakats logged").waitFor();
  await click("Open menu");
  await click("Profiles");
  await p.locator(".people button").filter({ hasText: "Me" }).click();
  await p
    .locator(".people button:disabled")
    .filter({ hasText: "Me" })
    .waitFor();
  await click("Prayers");
  await click("Count");
  await totals.waitFor();
  console.log(
    "Passed counter, location, calendar, duas, mock mosques, profile isolation and switching",
  );
} finally {
  await b.close();
  srv.httpServer.close();
}
