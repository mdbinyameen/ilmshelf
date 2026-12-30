// The question about anonymous usage, and what is counted after each answer, with a simulated Android phone.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";

const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const url = "http://127.0.0.1:" + server.httpServer.address().port, browser = await chromium.launch(), shots = process.env.SHOTS;
const phone = ({ available, records }) => {
  window.androidBridge = { postMessage() {} };
  const plugin = (name, ...methods) => ({ name, methods: methods.map((method) => ({ name: method, rtype: "promise" })) });
  const calls = () => JSON.parse(sessionStorage.getItem("calls") || "[]");
  window.counted = () => calls().filter(([method]) => method === "count").map(([, options]) => options.tab);
  window.stops = () => calls().filter(([method]) => method === "stop").length;
  window.Capacitor = {
    PluginHeaders: [plugin("Preferences", "get", "set"), plugin("UsageCounts", "state", "count", "stop"), plugin("ProblemReport", "read"),
      ...["Geolocation", "LocalNotifications", "QuranVoice", "LensDevices"].map((name) => plugin(name, "checkPermissions", "addListener", "status", "support"))],
    nativeCallback: () => Promise.resolve("1"),
    nativePromise(name, method, options) {
      if (name === "Preferences") {
        if (method === "set") sessionStorage.setItem("device", options.value);
        return Promise.resolve({ value: sessionStorage.getItem("device") ?? JSON.stringify(records) });
      }
      if (name === "UsageCounts") {
        if (method === "state") return Promise.resolve({ available });
        sessionStorage.setItem("calls", JSON.stringify([...calls(), [method, options]]));
      }
      return Promise.resolve({});
    },
  };
};
async function open(options) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (error) => { throw error; });
  await p.addInitScript(phone, options);
  await p.goto(url);
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true }).first();
const tab = (p, name) => p.getByRole("navigation", { name: "Main sections" }).getByRole("button", { name });
const counted = (p) => p.evaluate(() => window.counted()), stops = (p) => p.evaluate(() => window.stops());
const used = { "nur.setup": "1" };
try {
  // Someone who already uses IlmShelf is told once. Nothing is counted before the answer or the next start.
  let p = await open({ available: true, records: used });
  const notice = p.locator(".usageNotice");
  await notice.waitFor();
  if (shots) await p.screenshot({ path: shots + "/notice.png" });
  await tab(p, "Hadith").click();
  assert.deepEqual(await counted(p), []);
  const [yes, no] = await Promise.all(["Yes", "No"].map((name) => notice.getByRole("button", { name }).boundingBox()));
  assert.ok(Math.abs(yes.width - no.width) < 1 && yes.height >= 44 && yes.height === no.height, "both answers are the same size");
  await notice.getByRole("button", { name: "Yes" }).click();
  await notice.waitFor({ state: "detached" });
  await tab(p, "Quran").click();
  await p.waitForFunction(() => window.counted().length === 2);
  assert.deepEqual(await counted(p), ["hadith", "quran"]);
  await p.reload();
  await p.waitForFunction(() => window.counted().length === 3);
  assert.equal(await notice.count(), 0);
  await button(p, "Open menu").click();
  await button(p, "Profiles").click();
  const choice = p.getByRole("group", { name: "Share anonymous usage?" });
  await choice.scrollIntoViewIfNeeded();
  if (shots) await p.screenshot({ path: shots + "/profiles.png" });
  assert.equal(await choice.getByRole("button", { name: "Yes" }).getAttribute("aria-pressed"), "true");
  const before = await stops(p);
  await choice.getByRole("button", { name: "No" }).click();
  await p.waitForFunction((n) => window.stops() > n, before);
  const soFar = (await counted(p)).length;
  await tab(p, "Duas").click();
  await tab(p, "Prayers").click();
  assert.equal((await counted(p)).length, soFar);
  await p.close();

  // An unanswered notice means yes from the next start.
  p = await open({ available: true, records: used });
  await p.locator(".usageNotice").waitFor();
  await p.waitForFunction(() => sessionStorage.getItem("device")?.includes("seen"));
  assert.deepEqual(await counted(p), []);
  await p.reload();
  await p.waitForFunction(() => window.counted().length > 0);
  assert.equal(await p.locator(".usageNotice").count(), 0);
  await p.close();

  // A new install shows Yes selected, and skipping it means yes. Nothing is counted during the setup.
  p = await open({ available: true, records: {} });
  const setup = p.getByRole("group", { name: "Share anonymous usage?" });
  await setup.scrollIntoViewIfNeeded();
  if (shots) await p.screenshot({ path: shots + "/welcome.png" });
  assert.deepEqual(await setup.locator('[aria-pressed="true"]').allTextContents(), ["Yes"]);
  assert.deepEqual(await counted(p), []);
  await button(p, "Start reading").click();
  await tab(p, "Hadith").click();
  await p.waitForFunction(() => window.counted().includes("hadith"));
  assert.equal(await p.locator(".usageNotice").count(), 0);
  await p.close();

  // No in the setup is kept.
  p = await open({ available: true, records: {} });
  await p.getByRole("group", { name: "Share anonymous usage?" }).getByRole("button", { name: "No" }).click();
  await button(p, "Start reading").click();
  await tab(p, "Hadith").click();
  await p.reload();
  await tab(p, "Quran").click();
  assert.equal(await p.locator(".usageNotice").count(), 0);
  assert.deepEqual(await counted(p), []);
  await p.close();

  // A build without a Firebase project never asks.
  p = await open({ available: false, records: used });
  await button(p, "Open menu").click();
  await button(p, "Profiles").click();
  await p.getByRole("heading", { name: "Report a bug or suggest a feature" }).waitFor();
  assert.equal(await p.getByText("Share anonymous usage").count(), 0);
  assert.deepEqual([await counted(p), await stops(p)], [[], 0]);
  console.log("PASS usage choice");
} finally {
  await browser.close();
  await server.close();
}
