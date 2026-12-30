import { mkdirSync } from "node:fs";
mkdirSync(".tools", { recursive: true });
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4196, strictPort: true },
});
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
      hasTouch:true,
    });
    page.on("pageerror", console.error);
    page.on("console", (msg) => {
      if (msg.type() === "error") console.log(msg.text());
    });
    page.setDefaultTimeout(3000);
    await page.goto("http://127.0.0.1:4196");
    const find = (s) => page.locator(s).first();
    await find(".date").click();
    await page.getByLabel("Choose deck date").fill("2026-12-20");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.locator(".deck article .meaning").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".tools/home.png" });
    await find(".read-tafsir").click();
    await page.getByText("Ease after Difficulty", { exact: true }).waitFor();
    await page.locator(".prose [lang=ar]").first().waitFor();
    await page.screenshot({ path: ".tools/reader.png" });
    await page.getByText("Back to ayah 94:5").click();
    await page.getByLabel("Open menu").first().click();
    await page.getByRole("dialog", {name:"IlmShelf menu"}).getByRole("button",{name:"Books",exact:true}).click();
    await page.getByText("The Holy Quran", { exact: false }).first().click();
    await page.locator(".surahRow").first().click();
    await page.getByRole("button", { name: "Reading settings" }).click();
    await page.getByLabel("Jump to").fill("6");
    await page.getByText("Go", { exact: true }).click();
    await page.getByText(/Guide us to the straight path/).waitFor();
    await page.screenshot({ path: ".tools/qreading.png" });
    await page.getByLabel("Bookmark ayah 1:6", { exact: true }).click();
    assert.equal(await page.getByText("Maulawi Sher Ali", { exact: true }).count(), 0);
    await page.locator(".sectionBar").getByText("Today").click();
    await page.getByLabel("Open menu").first().click();
    await page.getByRole("dialog", {name:"IlmShelf menu"}).getByRole("button",{name:"Books",exact:true}).click();
    await page.getByText("Continue reading").waitFor();
    await page.screenshot({ path: ".tools/shelf.png" });
    await page
      .getByPlaceholder("Search titles or text across books")
      .fill("Guide us to the straight path");
    await page
      .getByText("Search complete", { exact: true })
      .waitFor({ timeout: 90000 });
    await page.locator(".match").first().click({ timeout: 10000 });
    await page.getByText(/Guide us to the straight path/).waitFor();
    await page.locator(".sectionBar").getByText("Today").click();
    await find(".date").click();
    await page.getByLabel("Choose deck date").fill("2026-12-20");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await find('[aria-label="Save card"]').click();
    await page.getByLabel("Open menu").first().click();
    await page.locator(".homeDrawer").getByText("Saved", { exact: true }).click();
    await find(".library > .item").click();
    await find('[aria-label="Remove bookmark"]').click();
    await page.getByText("Back", { exact: true }).click();
    await page.getByRole("button", { name: "Al-Fatihah · Ayah 6", exact: true }).click();
    await page.getByRole("button", { name: "Bookmark ayah 1:6", exact: true }).click();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByText("Save a card for later").waitFor();
    await page.locator(".sectionBar").getByText("Today").click();
    await find(".date").click();
    await page.getByLabel("Choose deck date").fill("2026-12-20");
    // Hijri and Gregorian dates never share a colour.
    for (const theme of ["Light", "Dark"]) {
      const [hijri, gregorian] = await page.evaluate((theme) => {
        const root = document.documentElement, before = root.dataset.theme;
        root.dataset.theme = theme;
        const colours = [".dateKey b", ".dateKey span"].map((name) => getComputedStyle(document.querySelector(name)).color);
        root.dataset.theme = before;
        return colours;
      }, theme);
      assert.notEqual(hijri, gregorian, theme);
    }
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await find(".choices button").click();
    await find(".correct").waitFor();
    await page.reload();
    await find(".date").click();
    await page.getByLabel("Choose deck date").fill("2026-12-20");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await find(".correct").waitFor();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await find(".t4").scrollIntoViewIfNeeded();
      const brand = find(".feedBar .brand");
      assert.match(await brand.innerText(), /IlmShelf|Top/);
      const box = await brand.boundingBox();
      const date = await find(".feedBar .date").boundingBox();
      assert.ok(box.x + box.width <= date.x && date.x + date.width <= width);
      await page.screenshot({ path: ".tools/quiz" + width + ".png" });
      assert.equal(
        await page.evaluate(() => document.querySelector(".deck").scrollWidth),
        width,
      );
    }
    await page.getByRole("navigation").getByText("Hadith").click();
    await page.getByText("Hadith 1", { exact: true }).waitFor();
    const hadithTouch = await page.context().newCDPSession(page);
    const gesture = async (from,to) => {
      await hadithTouch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:from,y:345}]});
      await hadithTouch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:to,y:345}]});
      await hadithTouch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    };
    await page.locator(".hadithPageSurface").evaluate(el=>el.scrollIntoView());
    await gesture(90,270);
    await page.getByText("Hadith 2", {exact:true}).waitFor();
    await page.locator(".hadithPageSurface").evaluate(el=>el.scrollIntoView());
    await gesture(270,90);
    await page.getByText("Hadith 1", {exact:true}).waitFor();
    await page.locator('p[lang="ur"]').waitFor();
    await page.locator('p[lang="ar"]').waitFor();
    await page.screenshot({ path: ".tools/texts.png" });
    await find("input").fill("۱۲");
    await page.getByText("Hadith 12", { exact: true }).waitFor();
    await page.getByLabel("Next entry").click();
    await page.getByText("Hadith 13", { exact: true }).waitFor();
    await find("input").fill("رسول");
    await page.getByText(/matches/).waitFor();
    // Changing the book keeps the open hadith on the page until the next one is ready.
    await page.evaluate(() => {
      window.gaps = 0;
      new MutationObserver(() => {
        if (!document.querySelector(".hadithPageSurface") || /Opening volume|Loading…|No matching/.test(document.querySelector(".hadith").innerText)) window.gaps++;
      }).observe(document.querySelector(".hadith"), { childList: true, subtree: true, characterData: true });
    });
    for (const name of [/Muslim/, /Tirmidhi/, /Bukhari/]) {
      await page.getByRole("group", { name: "Collection" }).getByRole("button", { name }).click();
      await page.locator(".provenance").waitFor();
      await page.waitForFunction((source) => new RegExp(source).test(document.querySelector(".hadithPageSurface a")?.href ? decodeURIComponent(document.querySelector(".hadithPageSurface a").href).replaceAll("+", " ") : ""), name.source);
      await page.getByText("Hadith 1", { exact: true }).waitFor();
      await page.locator(".hadithGrade").filter({ hasText: /^(From Sahih|Grading: )/ }).waitFor();
    }
    assert.equal(await page.evaluate(() => window.gaps), 0);
    // Books lists digital editions only.
    await page.getByRole("button", { name: "Open menu" }).first().click();
    await page.getByRole("button", { name: "Books", exact: true }).first().click();
    await page.locator(".shelfGrid").waitFor();
    assert.equal(await page.getByText(/scans|print editions/i).count(), 0);
    assert.equal(await page.locator('a[href*="archive.org"]').count(), 0);
    await page.locator("summary", { hasText: "Hadith studies" }).click();
    await page.getByRole("button", { name: /Forty Hadith of an-Nawawi/ }).first().click();
    await page.locator(".chapter").first().click();
    await page.locator('.prose p[lang="ar"]').first().waitFor();
    await page.getByRole("link", { name: /Source edition/ }).waitFor();
    await page.getByRole("navigation").getByRole("button", { name: "Hadith", exact: true }).first().click();
    await page.getByText("Hadith 1", { exact: true }).waitFor();

    console.log(
      "Passed numbered Arabic/Urdu, search and digital editions",
    );
    console.log(
      "Passed calendar, navigation, search, bookmarks, quiz persistence and widths",
    );
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
