import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4188, strictPort: true },
});
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 384, height: 840 } });
  p.setDefaultTimeout(6000);
  await p.addInitScript(() => {
    localStorage.setItem(
      "prayers",
      JSON.stringify({ coords: [51.51, -0.12], logs: {} }),
    );
    window.androidBridge = {};
    window.sent = [];
    window.Capacitor = {
      PluginHeaders: [
        {
          name: "PrayerBridge",
          methods: ["publish", "sendWatch"].map((name) => ({
            name,
            rtype: "promise",
          })),
        },
      ],
      nativePromise: async (plugin, name, data) => {
        if (name === "sendWatch") window.sent.push(data);
      },
    };
  });
  await p.goto("http://127.0.0.1:4188");
  const send = p.getByLabel("Send to watch", { exact: true });
  await send.first().click();
  await send.nth(1).click();
  await p.getByRole("navigation").getByText("Prayers").click();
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
  assert.ok(JSON.parse(rows[2].payload).length > 140);
  assert.equal(rows[3].payload, "[]");
  console.log("Passed phone UI to mock Wear bridge");
} finally {
  await browser.close();
  server.httpServer.close();
}
