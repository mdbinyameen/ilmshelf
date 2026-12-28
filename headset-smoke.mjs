import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
// Quest and Vision Pro get their own layout and Tasbeeh. A phone and Android XR stay as they were.
const server = await preview({ preview: { host: "127.0.0.1", port: 4193, strictPort: true } });
const b = await chromium.launch();
const method = (name, rtype = "promise") => ({ name, rtype });
async function open(platform, environment, viewport) {
  const p = await b.newPage({ viewport, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(({ platform, environment, headers }) => {
    window[platform === "ios" ? "webkit" : "androidBridge"] = platform === "ios" ? { messageHandlers: { bridge: { postMessage() {} } } } : { postMessage() {} };
    localStorage.setItem("nur.setup", "1"); // not a new install
    const saved = {};
    window.Capacitor = {
      PluginHeaders: headers,
      nativeCallback: () => "id",
      nativePromise: async (plugin, name, options) => {
        if (plugin === "XRBridge") { if (environment === "silent") return new Promise(() => {}); return environment; }
        if (plugin === "Preferences") { if (name === "set") saved[options.key] = options.value; return { value: saved[options.key] ?? null }; }
        return {};
      },
    };
  }, { platform, environment, headers: [
    { name: "Preferences", methods: ["get", "set"].map((name) => method(name)) },
    ...(environment ? [{ name: "XRBridge", methods: [method("getEnvironment")] }] : []),
  ] });
  await p.goto("http://127.0.0.1:4193");
  await p.locator(".todayLayout .deck article").first().waitFor();
  return { p, errors };
}
const root = (p) => p.evaluate(() => ({ ...document.documentElement.dataset }));
const watch = (p) => p.getByRole("button", { name: "Watch", exact: true, includeHidden: true });
const tasbeeh = (p) => p.getByRole("button", { name: "Tasbeeh", exact: true, includeHidden: true });
try {
  const wide = { width: 1280, height: 800 }, narrow = { width: 412, height: 915 };
  for (const [name, platform, environment, viewport, headset, xr] of [
    ["phone", "android", { spatial: false, openxr: false, quest: false }, narrow, undefined, "false"],
    ["silent", "android", "silent", narrow, undefined, undefined],
    ["fold", "android", { spatial: false, openxr: false, quest: false }, wide, undefined, "false"],
    ["android-xr", "android", { spatial: true, openxr: true, quest: false }, wide, undefined, "true"],
    ["iphone", "ios", null, narrow, undefined, "false"],
    ["quest", "android", { spatial: false, openxr: false, quest: true }, wide, "quest", "false"],
    ["vision", "ios", { vision: true }, wide, "vision", "true"],
  ]) {
    const { p, errors } = await open(platform, environment, viewport);
    const data = await root(p);
    assert.equal(data.headset, headset, name);
    assert.equal(data.xr, xr, name);
    assert.equal(await watch(p).count() > 0, !headset, name + " watch");
    assert.equal(await tasbeeh(p).count() > 0, Boolean(headset), name + " tasbeeh");
    await p.waitForTimeout(400);
    await p.screenshot({ path: `.tools/headset-${name}.png` });
    if (headset) {
      const shown = p.locator("button:visible", { hasText: /^\s*Tasbeeh$/ });
      if (!await shown.count()) await p.getByRole("button", { name: "Open menu" }).click();
      await shown.first().click();
      const area = p.locator(".tasbeehCount");
      for (let i = 0; i < 33; i++) await area.click({ position: { x: 20 + i * 5, y: 60 } });
      assert.match(await area.innerText(), /^33\s+of 33\s+1 round complete$/);
      await area.press("Space");
      assert.match(await area.innerText(), /^1\s+of 33\s+1 round complete$/);
      await p.screenshot({ path: `.tools/headset-${name}-tasbeeh.png` });
      const small = await p.locator("button:visible").evaluateAll((list) => list.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 47 || r.height < 47; }).map((el) => el.outerHTML.slice(0, 120)));
      assert.deepEqual(small, [], name);
    }
    assert.deepEqual(errors, [], name);
    await p.close();
    console.log(name, "ok");
  }
} finally {
  await b.close();
  await new Promise((done) => server.httpServer.close(done));
}
