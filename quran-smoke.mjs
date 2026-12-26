import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
const url = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch();
const tajweed = (p) => p.getByRole("switch", { name: "Tajweed" });
// Folded: the whole surah is one running text, and the place is remembered.
async function checkContinuous(p, button) {
  const text = p.locator('.quranScroll .bookText[lang="ar"]');
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem("nur.reading"))?.ayah);
  await button("Full surah").tap();
  await button("Read").tap();
  await text.waitFor();
  // Read shows the Arabic alone.
  assert.equal(await p.locator('.quranScroll .bookText:not([lang="ar"])').count(), 0);
  assert.equal(await p.locator(".languageOptions").count(), 0);
  assert.equal(await text.count(), 1);
  assert.equal(await text.locator("[data-ayah]").count(), 7);
  // Ayahs share lines instead of starting new ones.
  assert.ok(await text.evaluate((el) => {
    const boxes = [...el.querySelectorAll("[data-ayah]")].map((ayah) => [...ayah.getClientRects()]);
    return boxes.slice(1).some((rects, i) => Math.abs(rects[0].top - boxes[i].at(-1).top) < 12);
  }));
  await p.locator(".nextSurah").tap();
  await text.locator('[data-ayah="286"]').waitFor();
  // Tajweed colours the running text too, not only a single ayah.
  await tajweed(p).tap();
  await text.locator("[data-rule]").first().waitFor();
  assert.ok(await text.evaluate((el) => new Set([...el.querySelectorAll("[data-rule]")].map((part) => getComputedStyle(part).color)).size) >= 3);
  await tajweed(p).tap();
  await p.waitForTimeout(500); // the view ignores its own scrolling for a moment
  await p.locator("main").evaluate((el) => el.scrollTo(0, 6000));
  await p.waitForFunction(() => JSON.parse(localStorage.getItem("nur.reading"))?.ayah > 5);
  const ayah = await stored();
  assert.ok(await p.locator("main").evaluate((el) => el.scrollTop > 5900));
  await button("Translate").tap();
  if (await button("English").getAttribute("aria-pressed") !== "true") await button("English").tap();
  await p.locator('.quranScroll .bookText[lang="en"]').first().waitFor();
  const top = await p.locator(`[data-ayah="${ayah}"]`).evaluate((el) => el.getClientRects()[0].top);
  assert.ok(top > 0 && top < 810, "Lost the place: " + top);
  await p.locator(`[data-ayah="${ayah}"]`).tap();
  await button("Share ayah 2:" + ayah).waitFor();
  await button("Read").tap();
  await button("Index").tap();
  await p.locator(".surahRow").first().tap();
  await button("Ayah mode").tap();
}
// Unfolded: facing pages, right page first, text flowing from one to the next.
async function checkBook(p, button) {
  const pages = p.locator(".bookPaging b");
  const ayah = (n) => p.locator(`[data-ayah="${n}"]`);
  await ayah(1).waitFor();
  await button("Read").tap();
  assert.equal(await p.getByRole("group", { name: "Quran study mode" }).count(), 1);
  await button("Index").tap();
  await p.locator(".surahRow").nth(1).tap();
  await pages.filter({ hasText: /^Al-Baqarah · 1 of \d+$/ }).waitFor();
  const frame = await p.locator(".bookFrame").boundingBox();
  const visible = () => p.locator("[data-ayah]").evaluateAll((list, frame) => list
    .map((el) => [Number(el.dataset.ayah), el.getClientRects()[0]])
    .filter(([, box]) => box.left >= frame.x - 2 && box.right <= frame.x + frame.width + 2)
    .map(([n, box]) => [n, box.left > frame.x + frame.width / 2 ? "right" : "left"]), frame);
  const tapAyah = async (n) => {
    // Playwright's own boundingBox is wrong inside scrolled columns.
    const box = await ayah(n).locator(".ayahMark").evaluate((el) => el.getBoundingClientRect().toJSON());
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const opening = await visible();
  assert.equal(opening[0][1], "right");
  assert.equal(opening.at(-1)[1], "left");
  await button("Next").tap();
  await pages.filter({ hasText: /· 2 of/ }).waitFor();
  const following = await visible();
  assert.equal(following[0][0], opening.at(-1)[0] + 1);
  const n = following[0][0];
  await tapAyah(n);
  const bookmark = button("Bookmark ayah 2:" + n);
  await bookmark.tap();
  assert.equal(await bookmark.getAttribute("aria-pressed"), "true");
  {
    const [picture] = await Promise.all([p.waitForEvent("download"), button("Share ayah 2:" + n).tap()]);
    assert.equal(picture.suggestedFilename(), "ilmshelf-ayah-2-" + n + ".png");
    if (process.env.SHOTS) await picture.saveAs(process.env.SHOTS + "/share-2.png");
  }
  await button("Close ayah actions").tap();
  // The leaf folds over with its own writing on each side, and leaves nothing behind.
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await button("Next").tap();
  // Ten hinged strips. Any filter would flatten them and show mirrored writing.
  assert.equal(await p.locator(".paperLeaf").evaluate((leaf) => leaf.querySelectorAll(".paperStrip").length + [leaf, ...leaf.querySelectorAll(".paperStrip")].map((part) => getComputedStyle(part).filter + getComputedStyle(part).transformStyle).filter((style) => style !== "nonepreserve-3d").join()), "10");
  await p.locator(".paperLeaf, .paperUnder, .paperCast").first().waitFor({ state: "detached" });
  await button("Previous").tap();
  await pages.filter({ hasText: /· 2 of/ }).waitFor();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await tajweed(p).tap();
  await p.locator(".bookFlow [data-rule]").first().waitFor();
  await pages.filter({ hasText: /· 2 of/ }).waitFor();
  await p.keyboard.press("ArrowRight");
  await pages.filter({ hasText: /· 1 of/ }).waitFor();
  await p.keyboard.press("ArrowRight");
  await pages.filter({ hasText: "Al-Fatihah" }).waitFor();
  await p.keyboard.press("ArrowLeft");
  await pages.filter({ hasText: "Al-Baqarah · 1 of" }).waitFor();
  await tapAyah(2);
  await button("Words").tap();
  await p.locator(".verseStudy .wordRow").first().waitFor();
  await button("Read").tap();
  await button("Full surah").tap();
  await ayah(2).waitFor();
  console.log("Quran checks passed 768");
}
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
    });
    await p.goto(url);
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    await button("Quran").click();
    await p.locator(".surahRow").first().waitFor();
    assert.equal(await p.locator(".surahRow").count(), 114);
    assert.equal(await p.getByRole("group", { name: "Quran study mode" }).count(), 0);
    await button("Juz (Para)").click();
    assert.equal(await p.locator(".juzPart").count(), 30);
    assert.match(await p.locator(".juzPart").nth(1).innerText(), /From Al-Baqarah 2:142/);
    assert.equal(await p.locator(".juzPart").nth(29).locator(".juzSurahs button").count(), 37);
    await button("Learn").click();
    await p.locator(".learnRow").filter({ hasText: "Memorisation" }).click();
    await p.getByRole("heading", { name: "Learn Quran Arabic" }).waitFor();
    assert.equal(await p.locator('.learningModes [aria-pressed="true"]').innerText(), "Memorisation");
    await button("Quran").click();
    await button("Surah").click();
    await p.locator(".surahRow").first().click();
    if (width === 768) {
      await checkBook(p, button);
      await p.close();
      continue;
    }
    await checkContinuous(p, button);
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
    const ayah = 1;
    const bookmark = button("Bookmark ayah 1:" + ayah);
    await bookmark.tap();
    assert.equal(await bookmark.getAttribute("aria-pressed"), "true");
    {
      const [picture] = await Promise.all([p.waitForEvent("download"), button("Share ayah 1:" + ayah).tap()]);
      assert.equal(picture.suggestedFilename(), "ilmshelf-ayah-1-" + ayah + ".png");
      if (process.env.SHOTS) await picture.saveAs(process.env.SHOTS + "/share-1.png");
    }
    assert.equal(await p.getByRole("group", { name: "Quran study mode" }).count(), 1);
    {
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
          ? ["dark", "rgb(19, 22, 41)", "rgb(241, 238, 252)"]
          : ["light", "rgb(252, 246, 233)", "rgb(18, 61, 61)"],
      );
    }
    await button("Full page").tap();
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
    await button("Exit full page").tap();
    for (const side of [0.02, 0.5, 0.98]) {
      const box = await p
        .locator(".pageSurface")
        .first()
        .boundingBox();
      const text = await line.boundingBox();
      await p.touchscreen.tap(
        box.x + box.width * side,
        text.y + text.height / 2,
      );
      assert.match(await label.textContent(), /1:1$/);
    }
    // Tajweed only colours the ayah. Grammar belongs to Words. Tafsir can show both languages.
    await tajweed(p).tap();
    for (const tab of ["Read", "Translate", "Tafsir"]) {
      await button(tab).tap();
      await verse.locator(".surahArabic [data-rule]").first().waitFor();
      assert.equal(await p.locator(".studyWord, .wordRow").count(), 0, tab);
    }
    const tafsirs = p.getByRole("group", { name: "Tafsir language" });
    const shownTafsirs = () => p.locator(".ayahTafsir").count();
    assert.equal(await shownTafsirs(), 1);
    await tafsirs.getByRole("button", { name: "Urdu" }).tap();
    await p.locator(".ayahTafsir").nth(1).waitFor();
    await tafsirs.getByRole("button", { name: "Urdu" }).tap();
    assert.equal(await shownTafsirs(), 1);
    await tafsirs.getByRole("button", { name: "English" }).tap();
    assert.equal(await shownTafsirs(), 1);
    await tajweed(p).tap();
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
    await tajweed(p).tap();
    await verse.locator(".studyWord [data-rule]").first().waitFor();
    await verse.locator(".studyWord").first().tap();
    await button("1:1:3").tap();
    await verse.getByText("Grammar · 1:1:3").waitFor();
    assert.equal(await tajweed(p).getAttribute("aria-checked"), "true");
    await button("1:3:1").tap();
    await verse.getByText("Grammar · 1:3:1").waitFor();
    await check(3);
    await button("Next").tap();
    const step = 1;
    await check(3 + step);
    assert.equal(await tajweed(p).getAttribute("aria-checked"), "true");
    await button("Previous").tap();
    await check(3);
    {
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
    await button("Read").tap();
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
    await p.setViewportSize({ width: 768, height: 810 });
    await checkTheme("Dark");
    await p.goto(url);
    await button("Continue: Al-Fatihah · Ayah " + (3 + step)).tap();
    await check(3 + step);
    await p.goto(url);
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
