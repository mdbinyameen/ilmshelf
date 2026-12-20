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
    });
    page.on("pageerror", console.error);
    page.setDefaultTimeout(3000);
    await page.goto("http://127.0.0.1:4196");
    const find = (s) => page.locator(s).first();
    await find(".date input").fill("2026-12-20");
    await page.getByText(/For indeed/).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: ".tools/home.png" });
    await find(".read-tafsir").click();
    await page.getByText("PDF page 6472", { exact: true }).waitFor();
    await page.locator(".offlineScan img").evaluate((img) => img.decode());
    await page.screenshot({ path: ".tools/commentary.png" });
    await page.getByLabel("Next page").click();
    await page.getByText("PDF page 6473", { exact: true }).waitFor();
    await find("input").fill("hardship");
    await page
      .getByText(/matches/)
      .first()
      .waitFor();
    await page.getByText("Tafheem · UR").click();
    await page.getByLabel("Tafsir volume").selectOption("ur6");
    await find("input").fill("۶۳۷");
    await page.getByText("PDF page 637", { exact: true }).waitFor();
    await page.getByLabel("Previous page").click();
    await page.getByText("PDF page 636", { exact: true }).waitFor();
    await page.screenshot({ path: ".tools/urdu.png" });
    await page.getByText("Back to ayah 94:5").click();
    await find('[aria-label="Save card"]').click();
    await page.getByText("Saved", { exact: true }).click();
    await find(".item").click();
    await find('[aria-label="Remove bookmark"]').click();
    await page.getByText("Back").click();
    await page.getByText("Save a card for later").waitFor();
    await page.getByText("Explore").click();
    await find("input").fill("Rhodes");
    await find(".item").click();
    await page.getByText("Negotiations at Rhodes").waitFor();
    await page.getByText("Today").click();
    await find(".date input").fill("2026-12-20");
    for (let i = 0; i < 4; i++) await page.locator(".next").nth(i).click();
    await find(".choices button").click();
    await find(".correct").waitFor();
    await page.reload();
    await find(".date input").fill("2026-12-20");
    await find(".correct").waitFor();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.locator(".t4").scrollIntoViewIfNeeded();
      await page.screenshot({ path: ".tools/quiz" + width + ".png" });
      assert.equal(
        await page.evaluate(() => document.querySelector(".deck").scrollWidth),
        width,
      );
    }
    await page.getByRole("navigation").getByText("Hadith").click();
    await page.getByText("Hadith 1", { exact: true }).waitFor();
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
