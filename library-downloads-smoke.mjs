import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 4185, strictPort: true } });
let browser;
try {
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {});
  const desktop = await browser.newPage();
  await desktop.goto("http://127.0.0.1:4185/");
  await desktop.getByRole("button", { name: "Open menu" }).waitFor();
  assert.equal(await desktop.getByRole("complementary", { name: "Library download" }).count(), 0);
  await desktop.getByRole("button", { name: "Open menu" }).click();
  await desktop.getByRole("button", { name: "About this app" }).click();
  await desktop.screenshot({ path: ".tools/about.png" });
  await desktop.getByRole("button", { name: "Sources and licences" }).click();
  await desktop.getByRole("heading", { name: "Sources and licences" }).waitFor();
  await desktop.close();

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  // Drive the real Capacitor JS interface but simulate Play status.
  await page.addInitScript(() => {
    window.androidBridge = {};
    window.packState = { count: 1, ready: 0, total: 0, estimate: true, active: false, confirm: false,
      packs: [{ id: "hybrid_search", installed: true, bytes: 42_000_000 }] };
    window.packCalls = [];
    window.Capacitor = {
      PluginHeaders: [
        { name: "LibraryPacks", methods: ["status", "retry", "confirm", "remove"].map((name) => ({ name, rtype: "promise" })) },
        { name: "Preferences", methods: ["get", "set"].map((name) => ({ name, rtype: "promise" })) },
      ],
      nativePromise: async (plugin, request, options) => {
        if (plugin === "Preferences") {
          if (request === "get") return { value: localStorage.getItem(options.key) };
          localStorage.setItem(options.key, options.value);
          return;
        }
        if (plugin !== "LibraryPacks") return {};
        window.packCalls.push(request);
        if (request === "status" && window.offline) return { ...window.packState, statusUnavailable: true };
        if (request === "remove" && options.pack === "hybrid_search") {
          window.packState.packs[0].installed = false;
        }
        if (request === "retry") {
          if (window.retryError) throw new Error(window.retryError);
          window.packState = { ...window.packState, active: true, total: 90_000_000 };
        }
        if (request === "confirm") return { accepted: !window.declineConfirmation };
        return structuredClone(window.packState);
      },
    };
  });
  await page.goto("http://127.0.0.1:4185/");
  // A new install asks how to read before Today, once.
  await page.getByRole("heading", { name: "Your offline library" }).waitFor();
  assert.equal(await page.getByRole("navigation").count(), 0);
  // Two languages are chosen here. Choosing the second one first swaps them.
  const [first, second] = ["First language", "Second language"].map((name) => page.getByLabel(name, { exact: true }));
  assert.deepEqual([await first.inputValue(), await second.inputValue()], ["english_rwwad", "urdu_junagarhi"]);
  await first.selectOption("urdu_junagarhi");
  assert.equal(await second.inputValue(), "english_rwwad");
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/welcome-two.png" });
  await second.selectOption("");
  await page.getByRole("button", { name: "Roman Urdu" }).click();
  const sample = page.locator('.sizeSample [lang="ar"]'), height = () => sample.evaluate((line) => parseFloat(getComputedStyle(line).fontSize)), normal = await height();
  await page.getByRole("button", { name: "Largest" }).click(); assert.ok(await height() > normal * 1.5); assert.ok(await page.evaluate(() => { const box = document.querySelector(".welcome"); return box.scrollWidth <= box.clientWidth; }));
  if (process.env.SHOTS) { await sample.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOTS + "/welcome-size.png" }); }
  await page.getByRole("button", { name: "Large", exact: true }).click();
  await page.getByRole("button", { name: "Dark" }).click();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/welcome.png" });
  await page.getByRole("button", { name: "Start reading" }).click();
  await page.getByRole("button", { name: "Open menu" }).waitFor();
  await page.reload();
  await page.getByRole("button", { name: "Open menu" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Start reading" }).count(), 0);
  const chosen = await page.evaluate(() => JSON.parse(localStorage.getItem("ilmshelf.state.v1")));
  assert.match(JSON.stringify(chosen), /nur\.size[^,]*1\.3/);
  assert.equal(chosen["nur.urdu"], '"Roman"');
  assert.equal(chosen["nur.lessonLanguage"], '"Roman"');
  assert.deepEqual(JSON.parse(chosen["nur.quranOptions"]), ["ayah", "english"]);
  assert.deepEqual(JSON.parse(chosen["nur.translations"]), { main: "urdu_junagarhi", second: "" });
  assert.equal(chosen["nur.tafsir"], '"text-tafheem"');
  assert.equal(chosen.appearance, '"Dark"');
  // Everything about downloads is in Books.
  assert.equal(await page.getByText("Full search not downloaded", { exact: true }).count(), 0);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Books", exact: true }).first().click();
  await page.getByText("Full search not downloaded", { exact: true }).waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/notice.png" });
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByText("Downloading full search (about 90 MB)").waitFor();
  assert.ok((await page.evaluate(() => window.packCalls)).includes("retry"));
  await page.evaluate(() => {
    window.packState = { ...window.packState, confirm: true };
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByText("Search download needs confirmation (about 90 MB)").waitFor();
  await page.evaluate(() => {
    window.declineConfirmation = true;
    window.packState.waitingForWifi = true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByText("Search download waiting for Wi-Fi (about 90 MB)").waitFor();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  assert.ok((await page.evaluate(() => window.packCalls)).includes("confirm"));
  await page.getByText("Download not approved. You can continue later.").waitFor();
  await page.evaluate(() => {
    window.packState = { ...window.packState, ready: 1, active: false, confirm: false, waitingForWifi: false };
  });
  await page.getByText("Full search ready offline").waitFor();
  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  assert.equal(await page.getByText("Full search ready offline").count(), 0);
  await page.evaluate(() => {
    window.packState = { ...window.packState, ready: 0, total: 90_000_000 };
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByRole("button", { name: "Retry", exact: true }).waitFor();
  await page.getByText("Available offline · about 42 MB of content").waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove Full search", exact: true }).click();
  await page.getByRole("button", { name: "Download Full search", exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => {
    window.packState.packs[0].downloading = true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const progress = page.getByRole("button", { name: "Downloading Full search" });
  await progress.waitFor();
  assert.ok(await progress.isDisabled());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => {
    window.offline = true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const warning = page.getByText(/Can’t update download status/);
  await warning.waitFor();
  await page.evaluate(() => { window.offline = false; });
  await warning.waitFor({ state: "hidden", timeout: 8000 });

  await page.evaluate(() => {
    window.packState.packs = [{ id: "hybrid_search", failed: true, errorHint: "Free some space on this device, then retry." }];
    window.retryError = "Google Play couldn’t connect. Check your internet connection and retry.";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByText("Free some space on this device, then retry.").first().waitFor();
  await page.getByRole("button", { name: "Retry Full search" }).click();
  await page.getByText("Google Play couldn’t connect. Check your internet connection and retry.").first().waitFor();

  // A pack which stays queued with no changes must not disable retry forever.
  await page.clock.install();
  await page.evaluate(() => {
    window.packState.packs = [{ id: "hybrid_search", downloading: true, queued: true, downloaded: 0 }];
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByText("Queued by Google Play", { exact: true }).waitFor();
  await page.clock.fastForward(61_000);
  await page.getByText("No recent progress", { exact: true }).waitFor();
  assert.ok(await page.getByRole("button", { name: "Retry Full search" }).isEnabled());

  console.log("Library downloads smoke passed: retry, errors, Wi-Fi, stalled queues and completed state.");
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
