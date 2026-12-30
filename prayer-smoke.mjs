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
  await p.getByLabel("Latitude", { exact: true }).fill("51.51");
  await p.getByLabel("Longitude").fill("-0.12");
  await click("Use coordinates");
  await p.getByText(/Sunrise/).waitFor();
  const nextPrayer = p.getByText("Next prayer", { exact: true });
  await nextPrayer.waitFor();
  assert.equal(await p.locator(".extraPrayers summary").count(), 3);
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
  await click("Close");
  await p.locator(".qiblaSheet").waitFor({ state: "detached" });
  await p.route("https://overpass-api.de/**", (r) =>
    r.fulfill({
      json: {
        elements: [{ lat: 51.51, lon: -0.12, tags: { name: "Test Mosque", website: "mosque.example", "contact:facebook": "javascript:alert(1)" } }],
      },
    }),
  );
  await click("Search within 10 km");
  await p.getByText(/Test Mosque/).waitFor();
  assert.match(await p.getByText("Open in Maps").getAttribute("href"), /query=51\.51,-0\.12$/);
  await click("Save as my mosque");
  const mine = p.locator(".myMosque");
  await mine.getByText("Test Mosque").waitFor();
  assert.match(await mine.getByRole("link", { name: "Website" }).getAttribute("href"), /^https:\/\/mosque\.example\/$/);
  assert.equal(await mine.getByRole("link", { name: "Facebook" }).count(), 0, "a script address is not a link");
  await mine.getByRole("button", { name: "Edit" }).click();
  await mine.getByLabel("Instagram page").fill("https://example.com/x");
  await mine.getByRole("button", { name: "Save mosque" }).click();
  await mine.getByRole("alert").waitFor();
  await mine.getByLabel("Instagram page").fill("@testmosque");
  await mine.getByRole("button", { name: "Save mosque" }).click();
  assert.equal(await mine.getByRole("link", { name: "Instagram" }).getAttribute("href"), "https://www.instagram.com/testmosque");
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
  await p.waitForFunction(() => {
    window.dispatchEvent(new DeviceOrientationEvent("deviceorientationabsolute", { absolute: true, alpha: (241 + screen.orientation.angle) % 360 }));
    return document.querySelector(".skyQibla[data-facing] .qiblaDot i");
  });
  await p.locator(".skyQibla").click();
  await p.getByText(/119.*true north/).waitFor();
  await click("Close");
  await p.locator(".date").first().click();
  assert.ok((await p.locator(".month button").count()) >= 29);
  await click("Close");
  await click("Prayers");
  await click("Open menu");
  await click("Profiles");
  await p.getByLabel("Profile name").fill("Second");
  await click("Add profile");
  await p
    .locator(".people button:disabled")
    .filter({ hasText: "Second" })
    .waitFor();
  await click("Prayers");
  await p.getByText("Location · Choose a place").waitFor();
  assert.equal(await p.locator(".myMosque").getByText("Test Mosque").count(), 0, "each profile has its own mosque");
  await click("Open menu");
  await click("Profiles");
  await p.locator(".people button").filter({ hasText: "Me" }).click();
  await p
    .locator(".people button:disabled")
    .filter({ hasText: "Me" })
    .waitFor();
  await click("Prayers");
  assert.equal(await p.getByText("Location · 51.51, -0.12").isVisible(), false, "a saved location is not asked for again");
  await p.getByText("Prayer settings", { exact: true }).click();
  await p.getByText("Location · 51.51, -0.12").waitFor();
  console.log(
    "Passed location, calendar, duas, mock mosques, profile isolation and switching",
  );
} finally {
  await b.close();
  srv.httpServer.close();
}
