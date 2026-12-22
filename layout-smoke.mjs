import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4177, strictPort: true },
});
const b = await chromium.launch();
try {
  const p = await b.newPage({
    viewport: { width: 768, height: 800 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto("http://127.0.0.1:4177");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: ".tools/" + name + ".png" });
  };
  await p.locator(".date").first().click();
  await p.getByLabel("Choose deck date").fill("2026-12-20");
  await p.getByLabel("Next month").click();
  assert.ok((await p.locator(".month button").count()) >= 29);
  await p.getByLabel("Choose deck date").fill("2026-12-20");
  await p.locator(".hijriPanel .line").filter({hasText: /Rajab 1448 AH/}).waitFor();
  await shot("calendar7");
  await click("Close");
  await shot("fold7");
  await p.locator(".deck .parallel[open]").first().waitFor({state:"attached"});
  await p.locator(".deck article").nth(2).evaluate(el => el.scrollIntoView());
  assert.ok(await p.locator(".deck").evaluate(el => el.scrollTop > 0));
  assert.ok(await p.locator(".feedTopics").evaluate(el => el.getBoundingClientRect().top >= 0));
  await click("Back to first card");
  await p.waitForFunction(() => document.querySelector(".deck").scrollTop === 0);
  for (const [width, height] of [
    [320, 568],
    [360, 780],
    [390, 844],
    [660, 700],
    [844, 390],
    [1024, 780],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(resolve)),
    );
    assert.ok(
      await p.evaluate(
        () => document.querySelector(".deck").scrollWidth <= innerWidth + 1,
      ),
    );
    await p.waitForFunction(() => Boolean(document.querySelector(".todayCover")) === (innerWidth >= 660));
    const topics = p.getByRole("group", { name: "Feed topics" });
    for (const topic of ["Ayah", "Fact", "Quiz"]) {
      await topics.getByRole("button", { name: topic, exact: true }).locator("svg").waitFor();
    }
    const header = await p.locator(".feedBar header").evaluate((el) => ({
      width: el.clientWidth, scrollWidth: el.scrollWidth,
    }));
    assert.ok(header.scrollWidth <= header.width + 1, JSON.stringify({ width, height, header }));
    assert.equal(await p.locator(".homeSearch").count(), 1);
    assert.equal(await p.locator(".todayLayout .hero").count(), 0);
    if (width < 660) await click("Search and library shortcuts");
    const links = p.getByRole("group", { name: "Library shortcuts" });
    assert.deepEqual(
      (await links.getByRole("button").allTextContents()).map((label) => label.trim()),
      ["Books", "Saved", "Explore"],
    );
    if (width < 660) await click("Close shortcuts");
    assert.equal(await p.locator(".deck").evaluate(el => getComputedStyle(el).scrollSnapType), "y mandatory");
    if (width >= 660) {
      const cover = await p.locator(".todayCover").boundingBox();
      const card = await p.locator(".deck article").first().boundingBox();
      assert.ok(Math.abs(cover.width - card.width) <= 1);
      const shortcuts = await p.locator(".coverLinks").boundingBox();
      assert.ok(shortcuts.y + shortcuts.height <= cover.y + cover.height);
      assert.ok(Math.abs(cover.x + cover.width + card.x - width) <= 1);
    }
    if (width === 360) {
      await shot("phone7");
      const deck = p.locator(".deck");
      const download = p.waitForEvent("download");
      await deck.locator("article").first().getByRole("button", { name: "Share ayah as image" }).click();
      const image = await download;
      const { readFile } = await import("node:fs/promises");
      const bytes = await readFile(await image.path());
      assert.match(image.suggestedFilename(), /^ilmshelf-ayah-\d+-\d+\.png$/);
      assert.equal(bytes.readUInt32BE(16), 1080);
      assert.equal(bytes.readUInt32BE(20), 1920);
      await image.saveAs(".tools/today-ayah-share.png");
      await deck.focus();
      await deck.press("ArrowDown");
      await p.waitForFunction(() => {
        const deck = document.querySelector(".deck");
        const second = deck.querySelectorAll("article")[1];
        return Math.abs(deck.scrollTop - second.offsetTop + deck.firstElementChild.offsetTop) < 2;
      });
      await click("Back to first card");
      await p.waitForFunction(() => document.querySelector(".deck").scrollTop === 0);
    }
    if (width === 390 || width === 660) {
      await p.emulateMedia({colorScheme: "dark"});
      await p.waitForSelector('html[data-theme="Dark"]');
      await shot("today-dark-" + width);
      await p.emulateMedia({colorScheme: "light"});
    }
  }
  await p.setViewportSize({ width: 768, height: 800 });
  assert.deepEqual(await p.locator("nav button").allTextContents(), [
    "Quran",
    "Hadith",
    "Duas",
    "Fatwas",
    "Prayers",
  ]);
  await click("Quran");
  await p.getByText("1. Al-Fatihah", { exact: true }).waitFor();
  await p.locator(".chapter").first().click();
  await p.locator(".prose [lang=ar]").first().waitFor();
  await p.locator(".readingSpread").waitFor();
  await p.locator(".fullPageReader .prose [lang=ar]").first().waitFor();
  assert.equal(await p.locator("nav").isVisible(), false);
  await click("Reading settings");
  await p.getByLabel("Page color").selectOption("Sepia");
  await p.getByLabel("Larger text").click();
  await click("Reading settings");
  const leaves = p.locator(".readingSpread .leafNumber");
  await leaves.nth(1).waitFor();
  assert.deepEqual(await leaves.allTextContents(), ["Al-Fatihah · 1:1", "Al-Fatihah · 1:2"]);
  const first = await leaves.first().boundingBox(),
    second = await leaves.nth(1).boundingBox();
  assert.ok(first.x > second.x && Math.abs(first.y - second.y) < 10);
  await shot("full-page-quran");
  await p.getByRole("button", { name: "Next", exact: true }).first().click();
  await p.locator(".fullPageReader .prose [lang=ar]").first().waitFor();
  await p.getByText("Al-Fatihah · 1:3", { exact: true }).first().waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".readingSpread").waitFor({ state: "detached" });
  await p.setViewportSize({ width: 768, height: 800 });
  await p.locator(".readingSpread .leafNumber").nth(1).waitFor();
  await click("Reading settings");
  await p.getByLabel("Page color").selectOption("Paper");
  await click("Exit full page");
  await click("Today");
  await p.getByLabel("Open menu").first().click();
  await shot("navigation-drawer");
  await click("Profiles");
  await click("Dark");
  await p.locator("html[data-theme=Dark]").waitFor();
  await click("Duas");
  await p.getByText(/Knowledge · Quran/).waitFor();
  await shot("duas7");
  await p.getByLabel("Open menu").first().click();
  await click("Books");
  await p
    .locator(".shelfGrid button:visible")
    .filter({ hasText: "Tafheem ul Quran" })
    .first()
    .click();
  await p.getByLabel("Volume", { exact: true }).selectOption("5");
  await p
    .getByText(/^114\. /)
    .first()
    .click();
  await p.locator(".typeset p[lang=ur]").first().waitFor();
  await p.getByText("Ayah 114:1", { exact: true }).first().waitFor();
  await click("Exit full page");
  await p.getByLabel("Jump to").fill("114:2");
  await click("Go");
  await p.getByText("Ayah 114:2", { exact: true }).first().waitFor();
  await shot("volume7");
  await click("Open menu");
  await click("Explore");
  await p.locator(".studyEntry").click();
  const input = p.getByLabel("Search the library", { exact: true });
  await input.fill("fasting Ramadan");
  await p.locator(".digest").waitFor();
  console.log(await p.locator(".sources h3").allInnerTexts());
  assert.equal(await p.locator(".sources h3").count(), 4);
  await shot("results7");
  await click("Fatwa");
  await input.fill("الصلاة");
  await p.locator(".sources summary").first().waitFor();
  await p.locator(".sources summary").first().click();
  assert.ok((await p.locator(".sources details[open] p").count()) > 0);
  console.log(
    "Arabic result",
    await p.locator(".sources summary").first().innerText(),
  );
  await input.fill("");
  await p.getByLabel("Fatwa source").selectOption("British Fatwa Council");
  await p.getByText(/450 matches/).waitFor();
  await p.locator(".citation").first().click();
  await p.locator("details[open]").first().waitFor();
  await p.getByLabel("Fatwa source").selectOption("London Fatwa Council");
  await p.getByText(/6 matches/).waitFor();
  await p.locator(".directoryLink").click();
  await p.getByLabel("Directory source").selectOption("darulifta-deoband");
  await p.getByText("8,954 listings").waitFor();
  await shot("deoband7");
  let fetched = 0;
  await p.route("https://islamqa.org/hanafi/**", (route) => {
    fetched++;
    return route.fulfill({
      contentType: "text/html",
      body: '<div id="qna_only"><p>Question from the fixture</p><p>Answer for cache verification only.</p></div>',
    });
  });
  await p.locator(".sources summary").first().click();
  await p.getByText("Saved offline").waitFor();
  await click("Scholars");
  await click("Questions");
  await p.locator(".sources summary").first().click();
  await p.getByText("Saved offline").waitFor();
  assert.equal(fetched, 1);
  await click("Scholars");
  await p.getByText("266 scholars").waitFor();
  console.log("Passed UK source filters and scholar listings");
} finally {
  await b.close();
  server.httpServer.close();
}
