// Which touches vibrate, and that Off stops them, with a simulated Android phone.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";

const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const url = "http://127.0.0.1:" + server.httpServer.address().port, browser = await chromium.launch();
const phone = () => {
  window.androidBridge = { postMessage() {} };
  window.felt = [];
  const plugin = (name, ...methods) => ({ name, methods: methods.map((method) => ({ name: method, rtype: "promise" })) });
  window.Capacitor = {
    PluginHeaders: [plugin("Preferences", "get", "set"), plugin("TouchFeedback", "feel", "blocked", "openSettings"), plugin("ProblemReport", "read"),
      ...["Geolocation", "LocalNotifications", "QuranVoice", "LensDevices"].map((name) => plugin(name, "checkPermissions", "addListener", "status", "support"))],
    nativeCallback: () => Promise.resolve("1"),
    nativePromise(name, method, options) {
      if (name === "Preferences") {
        if (method === "set") sessionStorage.setItem("device", options.value);
        return Promise.resolve({ value: sessionStorage.getItem("device") ?? JSON.stringify({ "nur.setup": "1" }) });
      }
      if (name === "TouchFeedback" && method === "blocked") return Promise.resolve({ why: window.quiet ?? "setting" });
      if (name === "TouchFeedback" && method === "feel") window.felt.push(options.kind);
      return Promise.resolve({});
    },
  };
};
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (error) => { throw error; });
  await p.addInitScript(phone);
  await p.goto(url);
  const felt = () => p.evaluate(() => window.felt.splice(0));
  const deck = p.locator(".deck");
  await deck.locator("article").first().waitFor();
  await p.waitForTimeout(500);
  assert.deepEqual(await felt(), [], "opening the app is still");

  // The next card on Today ticks after a touch, and not when the page moves by itself.
  const next = () => deck.evaluate((box) => { const card = [...box.querySelectorAll("article")].find((item) => item.getBoundingClientRect().top > 200); box.scrollTop += card.getBoundingClientRect().top - 100; });
  await next();
  await p.waitForTimeout(400);
  assert.deepEqual(await felt(), []);
  await deck.dispatchEvent("pointerdown", { button: 1 });
  await next();
  await p.waitForFunction(() => window.felt.length > 0);
  assert.deepEqual([...new Set(await felt())], ["tick"]);

  const nav = p.getByRole("navigation", { name: "Main sections" });
  await nav.getByRole("button", { name: "Hadith" }).click();
  assert.deepEqual(await felt(), ["tap"]);

  await p.getByRole("button", { name: "Open menu", exact: true }).first().click();
  await p.getByRole("button", { name: "Profiles", exact: true }).first().click();
  // The language wheel ticks at each language and chooses only when it closes.
  const bar = p.locator(".translationChoice .wheelBar").first(), language = p.getByLabel("Quran translation", { exact: true }), before = await language.inputValue();
  await bar.click();
  await felt();
  const rows = p.locator(".wheelRows");
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/wheel.png" });
  await p.waitForTimeout(100); // ticks closer than 50 ms to the tap are left out
  await rows.evaluate((box) => { box.scrollTop = 48 * 5; });
  await p.waitForFunction(() => window.felt.includes("tick"));
  assert.equal(await language.inputValue(), before);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/wheel-french.png" });
  await p.getByRole("heading", { name: "Quran translation", exact: true }).click();
  assert.equal(await language.inputValue(), "french_rashid");
  assert.equal(await rows.count(), 0);
  assert.match(await bar.innerText(), /Français/);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/wheel-closed.png" });
  // One tap on a name is enough.
  await bar.click();
  await rows.locator("> div").nth(4).click();
  await rows.waitFor({ state: "detached" });
  assert.notEqual(await language.inputValue(), "french_rashid");
  const choice = p.getByRole("group", { name: "Touch feedback" });
  // The phone's own setting can stop every vibration, so the app says so.
  await p.getByText(/Touch feedback is off in your phone/).waitFor();
  await p.getByRole("button", { name: "Open phone settings" }).waitFor();
  await p.evaluate(() => { window.quiet = ""; document.dispatchEvent(new Event("visibilitychange")); });
  await p.getByText(/Touch feedback is off in your phone/).waitFor({ state: "detached" });
  await choice.getByRole("button", { name: "Off" }).click();
  await felt();
  await nav.getByRole("button", { name: "Quran" }).click();
  await p.reload();
  await nav.getByRole("button", { name: "Duas" }).click();
  assert.deepEqual(await felt(), [], "Off is kept");
  console.log("PASS touch feedback");
} finally {
  await browser.close();
  await server.close();
}
