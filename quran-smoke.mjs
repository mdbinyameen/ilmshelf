import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
const url = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch();
try {
  for (const width of [360, 768]) {
    const p = await browser.newPage({
      viewport: { width, height: 810 },
      hasTouch: true,
      colorScheme: "dark",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => console.error(e.message));
    await p.addInitScript(() => {
      localStorage.setItem("nur.pageColor", JSON.stringify("Paper"));
      Object.defineProperty(navigator, "share", { value: undefined });
      Object.defineProperty(navigator.clipboard, "writeText", {
        value: async (text) => { window.sharedAyah = text; },
      });
    });
    await p.goto(url);
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    await button("Quran").click();
    await p.getByRole("heading", { name: "Study the Quran", exact: true }).waitFor();
    await p.locator(".quranModeCard").filter({ hasText: "Arabic reading" }).click();
    const verse = p.locator(".verseStudy").first();
    const line = verse.locator("p").first();
    await line.waitFor();
    const label = p.locator(".paging b").first();
    const check = async (n) => {
      await p
        .locator(".paging b")
        .filter({ hasText: new RegExp("1:" + n + "$") })
        .first()
        .waitFor();
      await verse.waitFor();
    };
    await check(1);
    const ayah = width === 768 ? 2 : 1;
    const bookmark = button("Bookmark ayah 1:" + ayah);
    await bookmark.tap();
    assert.equal(await bookmark.getAttribute("aria-pressed"), "true");
    await button("Share ayah 1:" + ayah).tap();
    await p.waitForFunction(() => window.sharedAyah);
    assert.match(await p.evaluate(() => window.sharedAyah), new RegExp("https://quran.com/1/" + ayah + "$"));
    assert.equal(await p.getByRole("group", { name: "Quran study mode" }).count(), 1);
    if (width === 360) {
      const report = p.getByRole("link", { name: /Report a mistake/ }).first();
      assert.match(new URL(await report.getAttribute("href")).searchParams.get("body"), /Quran 1:1/);
    }
    const reader = p.locator(".fullPageReader");
    const settings = p.getByLabel("Page color");
    async function checkTheme(theme) {
      await p.locator(`html[data-theme="${theme}"]`).waitFor();
      await reader.waitFor();
      assert.deepEqual(
        await reader.evaluate((el) => {
          const style = getComputedStyle(el);
          return [style.colorScheme, style.backgroundColor, style.color];
        }),
        theme === "Dark"
          ? ["dark", "rgb(17, 35, 34)", "rgb(241, 239, 224)"]
          : ["light", "rgb(255, 253, 247)", "rgb(18, 61, 61)"],
      );
    }
    if (width < 580) await button("Full page").tap();
    await checkTheme("Dark");
    await p.emulateMedia({ colorScheme: "light" });
    await checkTheme("Light");
    await p.emulateMedia({ colorScheme: "dark" });
    await checkTheme("Dark");
    await button("Reading settings").tap();
    await settings.selectOption("Paper");
    assert.equal(
      await reader.evaluate((el) => getComputedStyle(el).colorScheme),
      "light",
    );
    await settings.selectOption("Follow app");
    await checkTheme("Dark");
    await button("Reading settings").tap();
    await button("Exit full page").tap();
    await button("Full page").tap();
    await checkTheme("Dark");
    if (width < 580) await button("Exit full page").tap();
    for (const side of [0.02, 0.5, 0.98]) {
      const box = await p
        .locator(".pageSurface,.readingSpread")
        .first()
        .boundingBox();
      const text = await line.boundingBox();
      await p.touchscreen.tap(
        box.x + box.width * side,
        text.y + text.height / 2,
      );
      assert.match(await label.textContent(), /1:1$/);
    }
    await button("Words & grammar").tap();
    await verse.getByText("ساتھ نام").waitFor();
    await verse.locator(".irab summary").tap();
    assert.equal(await verse.locator(".irab button").count(), 4);
    await verse.locator(".irab button").first().tap();
    await verse.getByText("Grammar · 1:1:1").waitFor();
    await verse.locator(".studyWord").nth(2).tap();
    await verse.getByText("21 occurrences in 21 ayahs").waitFor();
    await verse
      .locator(".wordDetails > span")
      .filter({ hasText: "Masculine Singular · Genitive" })
      .waitFor();
    await button("Same root").tap();
    await verse.getByText("339 occurrences in 313 ayahs").waitFor();
    assert.ok(
      await verse.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await verse.getByText("Full morphology").waitFor();
    await verse.getByText("Prefix · Article").waitFor();
    await verse.getByText("Stem · Adjective").waitFor();
    const crossChapter = verse
      .locator(".verseLinks button")
      .filter({ hasText: /^2:37:/ })
      .first();
    const target = await crossChapter.textContent();
    await crossChapter.tap();
    await verse.getByText("Grammar · " + target, { exact: true }).waitFor();
    await p.evaluate(() => window.dispatchEvent(new Event("nibrasReaderBack")));
    await verse.getByText("Grammar · 1:1:3").waitFor();
    await button("Same root").tap();
    await button("1:3:2").tap();
    await verse.getByText("Grammar · 1:3:2").waitFor();
    assert.equal(
      await button("Words & grammar").getAttribute("aria-pressed"),
      "true",
    );
    await button("Same root").tap();
    await button("1:3:1").tap();
    await verse.getByText("Grammar · 1:3:1").waitFor();
    await button("Tajweed").tap();
    await verse.locator(".studyWord [data-rule]").first().waitFor();
    await verse.locator(".studyWord").first().tap();
    await button("1:1:3").tap();
    await verse.getByText("Grammar · 1:1:3").waitFor();
    assert.equal(await button("Tajweed").getAttribute("aria-pressed"), "true");
    await button("1:3:1").tap();
    await verse.getByText("Grammar · 1:3:1").waitFor();
    await check(3);
    await button("Next").tap();
    const step = width > 580 ? 2 : 1;
    await check(3 + step);
    assert.equal(await button("Tajweed").getAttribute("aria-pressed"), "true");
    await button("Previous").tap();
    await check(3);
    if (width === 360) {
      await button("Next").tap();
      await check(4);
      await button("Next").tap();
      await check(5);
      if (await button("Words & grammar").getAttribute("aria-pressed") !== "true") await button("Words & grammar").tap();
      await verse.locator(".wordRow").nth(3).tap();
      await verse.locator(".advancedToggle").tap();
      await verse.locator(".conjugationTable table").waitFor();
      assert.equal(await verse.locator("tbody tr").count(), 13);
      assert.ok((await verse.locator("tbody").innerText()).includes("نَسْتَعِينُ"));
      await verse.locator(".observed > summary").tap();
      await verse.locator(".observed details").first().waitFor();
      await button("Previous").tap();
      await check(4);
      await button("Previous").tap();
      await check(3);
    }
    await button("Ayah mode").tap();
    await line.waitFor();
    const session = await p.context().newCDPSession(p);
    const box = await line.boundingBox();
    const point = { x: box.x + 20, y: box.y + 30 };
    for (const [type, dx] of [
      ["touchStart", 0],
      ["touchMove", 60],
      ["touchMove", 110],
      ["touchEnd", 0],
    ]) {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ ...point, x: point.x + dx }],
      });
    }
    await check(3 + step);
    await p.setViewportSize({ width: width === 360 ? 768 : 360, height: 810 });
    if (width === 768) await button("Full page").tap();
    await checkTheme("Dark");
    await p.goto(url);
    if (width === 768) await button("Search and library shortcuts").tap();
    await button("Continue reading Al-Fatihah · Ayah " + (3 + step)).tap();
    await check(3 + step);
    await p.goto(url);
    if (width === 768) await button("Search and library shortcuts").tap();
    await button("Saved").tap();
    await button("Al-Fatihah · Ayah " + ayah).tap();
    await check(ayah);
    assert.equal(await bookmark.getAttribute("aria-pressed"), "true");
    await bookmark.tap();
    assert.equal(await bookmark.getAttribute("aria-pressed"), "false");
    console.log("Quran checks passed", width);
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
