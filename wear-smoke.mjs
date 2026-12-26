import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const apple = process.env.ILMSHELF_SMOKE_PLATFORM === "ios";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4188, strictPort: true },
});
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 384, height: 840 } });
  p.setDefaultTimeout(6000);
  await p.addInitScript((apple) => {
    localStorage.setItem(
      "prayers",
      JSON.stringify({ coords: [51.51, -0.12], logs: {} }),
    );
    if (apple) {
      window.webkit = { ...window.webkit, messageHandlers: { bridge: {} } };
    } else {
      window.androidBridge = {};
    }
    window.sent = [];
    window.Capacitor = {
      PluginHeaders: [
        { name: "Preferences", methods: ["get", "set"].map((name) => ({ name, rtype: "promise" })) },
        {
          name: "PrayerBridge",
          methods: ["publish", "sendWatch", "watchReports", "livePrayer", "openWatchStore", "appleWatchStatus", "watchStatus"].map(
            (name) => ({
              name,
              rtype: "promise",
            }),
          ),
        },
      ],
      nativePromise: async (plugin, name, data) => {
        if (plugin === "Preferences") {
          if (name === "get") return { value: localStorage.getItem(data.key) };
          localStorage.setItem(data.key, data.value);
          return;
        }
        if (name === "appleWatchStatus") return { installed: true, paired: true, ready: true };
        if (name === "watchStatus") return { name: "Galaxy Watch8 (KX4T)" };
        if (name === "openWatchStore") {
          window.watchStoreOpened = true;
          return {};
        }
        if (name === "livePrayer") return window.live || {};
        if (name === "sendWatch") window.sent.push(data);
        if (name === "watchReports") {
          const report = {
            id: "test-session",
            name: "Asr",
            start: Date.now() - 600000,
            seconds: 150,
            times: [2, 2, 2, 2, 2, 2, 2],
            positions: [60, 12, 10, 15, 12, 15, 14],
            samples: 7500,
            stableSamples: 6900,
            rakats: 2,
            bows: 2,
            sujood: 4,
            manual: false,
            interrupted: false,
          };
          return { reports: [report, report] };
        }
      },
    };
  }, apple);
  await p.goto("http://127.0.0.1:4188");
  if (!apple) {
    // A problem report has the newest counts, also when the Watch page was not opened first.
    await p.getByLabel("Open menu").first().click();
    await p.locator(".homeDrawer").getByRole("button", { name: /profile/i }).first().click();
    await p.locator(".problemReport pre", { hasText: "rakats 2, bows 2, sujood 4" }).waitFor({ state: "attached" });
    await p.reload();
  }
  for (const name of ["Ayah", "Hadith"]) {
    const card = p.getByRole("article", { name, exact: true }).first();
    await card.getByLabel("Send to watch", { exact: true }).click();
  }
  await p.getByLabel("Open menu").first().click();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/menu.png" });
  assert.deepEqual((await p.locator(".homeDrawer > button.onRail").allInnerTexts()).map((text) => text.trim()).slice(3, 5), ["Quran Lens", "Watch"]);
  await p.getByRole("button", { name: "Watch", exact: true }).click();
  await p.evaluate(
    () =>
      (window.live = {
        start: 1,
        active: true,
        name: "Asr",
        bows: 1,
        sujood: 0,
        rakats: 0,
      }),
  );
  await p.getByText("1 bows · 0 sujood").waitFor();
  await p.evaluate(() => (window.live = { ...window.live, sujood: 1 }));
  await p.getByText("1 bows · 1 sujood").waitFor();
  await p.evaluate(() => (window.live = { ...window.live, start: Date.now(), rakats: 4 }));
  await p.locator(".dial strong").filter({ hasText: "4" }).waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/watch.png" });
  await p.evaluate(() => (window.live = { ...window.live, active: false }));
  await p.getByRole("button", { name: "Save 4 Fard" }).click();
  await p.getByText("Saved today · 4 Fard").waitFor();
  await p.getByRole("button", { name: "Remove", exact: true }).click();
  await p.getByText("Saved today", { exact: false }).waitFor({ state: "detached" });
  if (apple) {
    await p.getByRole("heading", { name: "Install IlmShelf on Apple Watch" }).waitFor();
    await p.getByText("IlmShelf is installed on your paired Apple Watch.").waitFor();
  } else {
    await p.locator('.deviceCard[data-on="true"]').getByText("Galaxy Watch8 (KX4T)").waitFor();
    const install = p.getByRole("region", { name: "Install IlmShelf on your watch" });
    await install.getByText("Open Google Play and select your Wear OS watch", { exact: false }).waitFor();
    await install.getByRole("button", { name: "Open Google Play" }).click();
    assert.equal(await p.evaluate(() => window.watchStoreOpened), true);
  }
  await p.getByText("Send times to watch").click();
  await p.getByText("Clear watch schedule").click();
  const packets = await p.evaluate(() => window.sent);
  const daily = JSON.parse(packets.find((r) => r.kind === "daily").payload);
  assert.equal(daily.length, 30);
  assert.deepEqual(
    daily[0].cards.map((c) => c.label),
    ["Ayah", "Hadith summary", "Fact"],
  );
  const rows = packets.filter((r) => r.kind !== "daily");
  assert.deepEqual(
    rows.map((r) => r.kind),
    ["reading", "reading", "plan", "plan"],
  );
  assert.ok(JSON.parse(rows[0].payload).body.length > 20);
  assert.ok(JSON.parse(rows[1].payload).body.includes("Hadith summary"));
  const prayerPlan = JSON.parse(rows[2].payload);
  assert.ok(prayerPlan.length > 140);
  const asr = prayerPlan.find((row) => row.name === "Asr");
  assert.ok(asr.startsAt < asr.endsAt);
  assert.ok(prayerPlan.some((row) => row.name === "Maghrib" && row.startsAt === asr.endsAt));
  assert.equal(rows[3].payload, "[]");
  // Reports are grouped by day. Today is open, and a report opens on a tap.
  assert.equal(await p.locator(".reportDay[open] > summary b").innerText(), await p.evaluate(() => new Date(Date.now() - 600000).toDateString() === new Date().toDateString()) ? "Today" : "Yesterday");
  await p.locator(".report summary").first().click();
  await p.getByText("Ruku · bowing").waitFor();
  await p.getByText("2× · 12s").first().waitFor();
  const report = p.getByText("2 rakats · 2 Ruku · 4 sujood");
  await report.waitFor();
  await p.getByRole("button", { name: "Refresh reports" }).click();
  assert.equal(await report.count(), 1);
  await p.reload();
  await p.getByLabel("Open menu").first().click();
  await p.getByRole("button", { name: "Watch", exact: true }).click();
  await report.waitFor();
  console.log(
    `Passed ${apple ? "iPhone" : "Android"} watch setup, sync and report flow with a mock watch`,
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
