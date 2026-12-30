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
  // The menu matches the page it opens on.
  for (const colorScheme of ["dark", "light"]) {
    await p.emulateMedia({ colorScheme });
    await click("Open menu");
    const [menu, page] = await p.evaluate(() => [".homeDrawer", ".todayLayout"].map((name) => getComputedStyle(document.querySelector(name)).backgroundColor));
    assert.equal(menu, page);
    // Every other page shares the dark colours.
    if (colorScheme === "dark") assert.equal(await p.evaluate(() => { const el = document.body.appendChild(document.createElement("i")); el.style.background = "var(--paper)"; const color = getComputedStyle(el).backgroundColor; el.remove(); return color; }), page);
    await click("Close menu");
  }
  // The heart check-in answers with an ayah and keeps nothing.
  const stored = () => p.evaluate(() => JSON.stringify({ ...localStorage }));
  await p.locator(".heartLine").waitFor();
  const before = await stored();
  await click("Sad");
  assert.match(await p.locator(".heartSource").innerText(), /94:6/);
  assert.equal(await p.locator(".heartCare").count(), 1);
  // The feed follows the feeling: chosen ayahs, duas, hadith and stories first, no quiz or history.
  assert.equal(await p.locator(".heart + article").count(), 1);
  assert.equal(await p.getByRole("button", { name: "Mix", exact: true }).getAttribute("aria-pressed"), "false");
  const kinds = await p.locator(".deck > article").evaluateAll((list) => list.slice(0, 10).map((el) => el.classList[0]));
  assert.ok(kinds.length === 10 && !kinds.includes("t3") && !kinds.includes("t4"), kinds.join());
  assert.equal(await p.locator(".heart + article .category").innerText(), "Ayah");
  await click("Another ayah");
  assert.match(await p.locator(".heartSource").innerText(), /12:86.*Yaqub/);
  assert.equal(await stored(), before);
  await p.locator(".heartBack").click();
  assert.equal(await p.locator(".heart").count(), 0);
  await p.locator(".heartLine").waitFor();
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
  // Choosing a topic keeps the card on screen. The chosen topic follows it.
  const onScreen = () => p.locator(".deck").evaluate((el) => {
    const list = [...el.querySelectorAll(":scope > article")], middle = el.getBoundingClientRect().top + el.clientHeight / 2;
    const at = list.findLastIndex((card) => card.getBoundingClientRect().top < middle);
    return { at, text: list[at].innerText, top: Math.round(list[at].getBoundingClientRect().top), next: list.slice(at + 1, at + 6).map((card) => card.classList[0]) };
  });
  // A plain press at that point: click() would scroll the feed first.
  const feedTopic = async (name) => {
    const box = await p.locator(".feedTopics").getByRole("button", { name, exact: true }).boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await p.waitForTimeout(400);
  const card = await onScreen();
  for (const [name, kinds] of [["Hadith", ["t1"]], ["Quiz", ["t1", "t4"]], ["Hadith", ["t4"]], ["Mix", null]]) {
    await feedTopic(name);
    await p.waitForTimeout(500);
    const { next, ...same } = await onScreen();
    assert.deepEqual(same, { at: card.at, text: card.text, top: card.top }, name);
    assert.ok(next.length === 5 && (kinds ? next.every((kind) => kinds.includes(kind)) : new Set(next).size > 2), name + ": " + next);
  }
  // From the top, the feed starts with the chosen topic.
  await feedTopic("Hadith");
  await click("Back to first card");
  await p.waitForFunction(() => document.querySelector(".deck > article").matches(".t1"));
  await feedTopic("Mix");
  await p.locator(".deck article").nth(2).evaluate(el => el.scrollIntoView());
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
      await topics.getByRole("button", { name: topic, exact: true }).waitFor();
    }
    const header = await p.locator(".feedBar header").evaluate((el) => ({
      width: el.clientWidth, scrollWidth: el.scrollWidth,
    }));
    assert.ok(header.scrollWidth <= header.width + 1, JSON.stringify({ width, height, header }));
    assert.equal(await p.locator(".homeSearch").count(), 1);
    assert.equal(await p.locator(".todayLayout .hero").count(), 0);
    // One row of choices above the feed. Everything else is in the menu.
    assert.equal(await p.locator('.deck > [role="group"]').count(), 1);
    // The greeting stays on one line.
    assert.ok(await p.locator(".skyWords h1").evaluate((el) => el.scrollWidth <= el.clientWidth && el.clientHeight < parseFloat(getComputedStyle(el).fontSize) * 1.6));
    assert.equal(await p.locator(".deck > .feedTopics + article").count(), 1);
    // One card for each swipe: everything in the feed is a stop.
    assert.equal(await p.locator(".deck").evaluate(el => getComputedStyle(el).scrollSnapType), "y mandatory");
    assert.ok(await p.locator(".deck").evaluate((el) => [...el.children].every((child) =>
      child.matches(".feedTopics") || getComputedStyle(child).scrollSnapStop === "always")));
    if (width >= 660) {
      const cover = await p.locator(".todayCover").boundingBox();
      const deck = await p.locator(".deck").boundingBox();
      assert.ok(cover.x + cover.width <= deck.x + 1);
      assert.ok(deck.x + deck.width <= width + 1);
    }
    if (width === 360) {
      await shot("phone7");
      const deck = p.locator(".deck");
      const download = p.waitForEvent("download");
      await deck.locator("article").first().getByRole("button", { name: "Share card" }).click();
      const image = await download;
      const { readFile } = await import("node:fs/promises");
      const bytes = await readFile(await image.path());
      assert.match(image.suggestedFilename(), /^ilmshelf-ayah-\d+-\d+\.png$/);
      assert.equal(bytes.readUInt32BE(16), 1080);
      assert.ok(bytes.readUInt32BE(20) >= 1080);
      await image.saveAs(".tools/today-ayah-share.png");
      await deck.evaluate((el) => el.scrollTo(0, 0));
      await deck.focus();
      for (const index of [0, 1]) {
        await deck.press("ArrowDown");
        await p.waitForFunction((index) => {
          const deck = document.querySelector(".deck");
          const card = deck.querySelectorAll("article")[index];
          return Math.abs(deck.scrollTop - card.offsetTop + parseFloat(getComputedStyle(deck).scrollPaddingTop)) < 2;
        }, index);
      }
      const count = () => deck.locator("article").count();
      for (let i = 0; i < 12; i++) {
        const before = await count();
        await deck.evaluate((el) => el.scrollTo(0, el.scrollHeight));
        await p.waitForFunction((before) => document.querySelectorAll(".deck > article").length > before, before);
      }
      const titles = (await deck.locator("article .reading").allTextContents()).slice(5, 105);
      assert.ok(new Set(titles).size >= 95, "Repeated cards: " + new Set(titles).size);
      assert.ok(await deck.locator(".pause").count() >= 4);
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
  // The glass lens follows a tap and can be dragged to another section.
  await p.setViewportSize({ width: 390, height: 844 });
  const section = (name) => p.locator("nav button").filter({ hasText: name });
  const lensOn = (name) => p.waitForFunction((name) => {
    const lens = document.querySelector("nav .glassLens").getBoundingClientRect();
    const on = document.querySelector("nav [aria-current]");
    return on?.textContent === name && Math.abs(on.getBoundingClientRect().left - lens.left) < 1;
  }, name);
  await p.waitForFunction(() => document.querySelectorAll("nav button").length === 4);
  // The computer running this may have "reduce transparency" on, as GitHub's does, so set both states here.
  const media = await p.context().newCDPSession(p);
  for (const [value, expected] of [["reduce", /^none$/], ["no-preference", /blur/]]) {
    await media.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value }] });
    assert.match(await p.locator("nav").evaluate((el) => getComputedStyle(el).backdropFilter), expected);
  }
  await section("Quran").click();
  await lensOn("Quran");
  const from = await section("Quran").boundingBox(), to = await section("Duas").boundingBox();
  await p.mouse.move(from.x + 30, from.y + 25);
  await p.mouse.down();
  await p.mouse.move(to.x + to.width / 2, to.y + 25, { steps: 6 });
  await p.mouse.up();
  await lensOn("Duas");
  // The page starts below the top bar and passes underneath it.
  assert.ok(await p.evaluate(() => {
    const bar = document.querySelector(".sectionBar"), main = bar.nextElementSibling;
    main.scrollTo(0, 0);
    const clear = main.querySelector("h1").getBoundingClientRect().top >= bar.getBoundingClientRect().bottom;
    return clear && main.getBoundingClientRect().top <= bar.getBoundingClientRect().top + 1;
  }));
  // The end of a page can be read above the bar.
  assert.ok(await p.locator("#root > main").evaluate((main) => {
    main.scrollTo(0, main.scrollHeight);
    const last = [...main.querySelectorAll("button, p, small")].filter((el) => el.offsetHeight).at(-1);
    return last.getBoundingClientRect().bottom <= document.querySelector("nav").getBoundingClientRect().top;
  }));
  await click("Today");
  await p.setViewportSize({ width: 768, height: 800 });
  // Unfolded, every section is on the left. It gives way only to a full page.
  await p.locator("nav button", { hasText: "Books" }).waitFor();
  assert.deepEqual(await p.locator("nav button").allTextContents(), [
    "Today", "Quran", "Hadith", "Duas", "Prayers", "Books", "Stories", "Lens",
    "Learn", "Saved", "Profiles", "More",
  ]);
  await click("Quran");
  await p.locator(".chapter").first().click();
  await p.locator(".bookFlow [data-ayah]").first().waitFor();
  const rail = await p.locator("nav").boundingBox();
  assert.ok(rail.x + rail.width <= (await p.locator(".bookFrame").boundingBox()).x);
  // On a wide window the surah list opens beside the rail, not under it.
  await p.setViewportSize({ width: 1280, height: 720 });
  assert.ok(rail.x + rail.width <= (await p.locator(".readerIndex").boundingBox()).x);
  await p.setViewportSize({ width: 768, height: 800 });
  await click("Full page");
  await p.locator("nav").waitFor({ state: "hidden" });
  await click("Reading settings");
  await p.getByLabel("Page color").selectOption("Sepia");
  await p.getByLabel("Larger text").click();
  await click("Reading settings");
  await shot("full-page-quran");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".quranBook").waitFor({ state: "detached" });
  await p.setViewportSize({ width: 768, height: 800 });
  await p.locator(".quranBook").waitFor();
  await click("Reading settings");
  await p.getByLabel("Page color").selectOption("Paper");
  await click("Today");
  await click("More");
  await p.getByRole("dialog", { name: "IlmShelf menu" }).waitFor();
  await shot("navigation-drawer");
  await p.keyboard.press("Escape");
  await click("Profiles");
  await click("Dark");
  await p.locator("html[data-theme=Dark]").waitFor();
  await click("Duas");
  await p.getByText(/Knowledge · Quran/).waitFor();
  await shot("duas7");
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
  if (!(await p.getByLabel("Jump to").isVisible())) await click("Reading settings");
  await p.getByLabel("Jump to").fill("114:2");
  await click("Go");
  await p.getByText("Ayah 114:2", { exact: true }).first().waitFor();
  await shot("volume7");
  await click("Today");
  await p.getByPlaceholder("Ask or search").fill("fasting Ramadan");
  await p.keyboard.press("Enter");
  const input = p.getByLabel("Search the library", { exact: true });
  await p.locator(".digest").waitFor();
  console.log(await p.locator(".sources h3").allInnerTexts());
  assert.equal(await p.locator(".sources h3").count(), 3);
  await shot("results7");
  await input.fill("الصلاة");
  await p.locator(".sources summary").first().waitFor();
  await p.locator(".sources summary").first().click();
  assert.ok((await p.locator(".sources details[open] p").count()) > 0);
  console.log(
    "Arabic result",
    await p.locator(".sources summary").first().innerText(),
  );
} finally {
  await b.close();
  server.httpServer.close();
}
