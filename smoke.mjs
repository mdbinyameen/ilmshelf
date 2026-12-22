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
    await page.getByText(/For indeed/).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".tools/home.png" });
    await find(".read-tafsir").click();
    await page.getByText("Ease after Difficulty", { exact: true }).waitFor();
    await page.locator(".prose [lang=ar]").first().waitFor();
    await page.screenshot({ path: ".tools/reader.png" });
    await page.getByText(/Printed page 526/).click();
    await page.locator(".zoom img").evaluate((img) => img.decode());
    assert.ok((await page.locator(".prose").innerText()).includes("فَإِنَّ"));
    await page.getByText("Back", { exact: true }).click();
    await page.getByText("Back to ayah 94:5").click();
    const nav = (label) =>
      page.getByRole("navigation").getByText(label, { exact: true }).click();
    await page.getByLabel("Open menu").first().click();
    await page.getByRole("dialog", {name:"IlmShelf menu"}).getByRole("button",{name:"Books",exact:true}).click();
    await page.getByText("The Holy Quran", { exact: false }).first().click();
    await page.getByText("1. Al-Fatihah", { exact: true }).click();
    await page.getByLabel("Jump to").fill("6");
    await page.getByText("Go", { exact: true }).click();
    await page.getByText(/Guide us to the straight path/).waitFor();
    await page.screenshot({ path: ".tools/qreading.png" });
    await page.getByLabel("Bookmark ayah 1:6", { exact: true }).click();
    await page.getByText("Maulawi Sher Ali").click();
    await page.locator(".zoom img").evaluate((img) => img.decode());
    await page.getByText("Back", { exact: true }).click();
    await page.getByText("Irfan-ul-Quran").click();
    await page.locator(".zoom img").evaluate((img) => img.decode());
    await page.setViewportSize({width:768,height:840});
    await page.locator(".readingSpread").waitFor();
    const scannedPages = page.locator(".readingSpread .zoom img");
    await scannedPages.nth(1).waitFor();
    await scannedPages.nth(1).evaluate(img=>img.decode());
    assert.deepEqual(await scannedPages.evaluateAll(imgs=>imgs.map(i=>i.alt)), ["Original PDF page 6","Original PDF page 7"]);
    await page.screenshot({path:".tools/full-page-scan.png"});
    const client = await page.context().newCDPSession(page);
    for(const [from,to,expected] of [[260,540,8],[540,260,6]]){
      await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:from,y:413}]});
      await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:to,y:413}]});
      await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await page.getByAltText("Original PDF page "+expected,{exact:true}).waitFor();
    }
    await page.getByRole("button",{name:"Exit full page",exact:true}).click();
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
    await page.getByText("Exit full page").click();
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
    await page.getByText("Back", { exact: true }).click();
    await page.getByText("Save a card for later").waitFor();
    await page.getByLabel("Open menu").first().click();
    await page.locator(".homeDrawer").getByText("Explore").click();
    await find("input").fill("Rhodes");
    await find(".item").click();
    await page.getByText("Negotiations at Rhodes", {exact:true}).waitFor();
    await page.locator(".sectionBar").getByText("Today").click();
    await find(".date").click();
    await page.getByLabel("Choose deck date").fill("2026-12-20");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    for (let i = 0; i < 4; i++) await page.locator(".next").nth(i).click();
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
    await page.getByText("Archive scans").click();
    await page
      .locator("select")
      .selectOption({ label: "1 Sahih Bukhari Urdu Vol 1" });
    await find("input").fill("125");
    await page.getByText("PDF page 125", { exact: true }).waitFor();
    assert.ok(
      (
        await page.getByText("View original scan").getAttribute("href")
      ).includes("/page/n124/"),
    );
    await page.screenshot({ path: ".tools/scan.png" });
    await page.getByText("Numbered texts").click();
    await page.getByText("Hadith 1", { exact: true }).waitFor();

    console.log(
      "Passed numbered Arabic/Urdu, search, scan selection and page links",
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
