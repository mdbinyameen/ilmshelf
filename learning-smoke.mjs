import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4191, strictPort: true },
});
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (err) => console.log(err.message));
  await p.goto("http://127.0.0.1:4191");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = (name) => p.screenshot({ path: ".tools/" + name + "8.png" });
  await p.locator(".t0 .parallel").first().waitFor();
  await shot("today");
  // The search button opens the search itself and closing it returns to the same card.
  await p.locator(".deck > article").nth(1).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await p.waitForTimeout(300);
  const spot = await p.locator(".deck").evaluate((el) => el.scrollTop);
  assert.ok(spot > 0);
  await click("Search");
  assert.equal(await p.locator(":focus").getAttribute("aria-label"), "Search the library");
  await click("Back");
  assert.ok(Math.abs(await p.locator(".deck").evaluate((el) => el.scrollTop) - spot) < 3);
  await click("Back to first card");
  await p
    .getByLabel("Smart search query")
    .first()
    .fill("prayer while travelling");
  await p.getByLabel("Smart search query").first().press("Enter");
  const box = p.getByLabel("Search the library", { exact: true });
  assert.equal(await box.inputValue(), "prayer while travelling");
  assert.equal(await p.locator(":focus").textContent(), "Smart search");
  await box.fill("how many prophets");
  await p.locator(".answerFact").getByText("names 25 prophets", { exact: false }).waitFor();
  await p.locator(".digest[aria-busy=false]").waitFor();
  assert.deepEqual(await p.locator(".answerPoint .citation").allTextContents(), ["Quran · 4:164", "Quran · 40:78"]);
  await shot("fact");
  await box.fill("how many surahs are in the quran");
  await p.locator(".answerFact").getByText("114 surahs", { exact: false }).waitFor();
  for (const q of [
    "Can I shorten my prayers while travelling?",
    "What is the fatwa about paying zakat on gold?",
    "سفر میں نماز قصر کیسے پڑھیں",
  ]) {
    await box.fill(q);
    await p.locator(".digest").waitFor();
    console.log(
      q,
      await p.locator(".sources h3").allTextContents(),
      (await p.locator(".digest").innerText()).slice(0, 340),
    );
    if (q.startsWith("Can")) {
      // Quran, Hadith and Tafsir. Copied fatwa answers are no longer packaged.
      assert.equal(await p.locator(".sources h3").count(), 3);
      await shot("query");
    }
  }
  await click("Today");
  await click("Open menu");
  await click("Profiles");
  assert.equal(await p.getByText("Today feed").count(), 0);
  await click("Today");
  await shot("topics");
  assert.equal(await p.locator(".feedTopics button").count(), 7);
  await p.locator(".feedTopics").getByText("Dua").click();
  await p.locator(".t5").first().waitFor();
  assert.equal(await p.locator(".t6").count(), 0);
  await p.reload();
  await p.locator(".t5").first().waitFor();
  await click("Open menu");
  await click("Profiles");
  await p.getByRole("heading", { name: "Profiles", exact: true }).waitFor();
  await p.getByLabel("Profile name").waitFor();
  await click("Open menu");
  await click("Books");
  // Each story button opens its own list at once, and Back returns to Books.
  for (const [title, view] of [["Stories of the Prophets", "Prophets"], ["Stories of the Sahaba", "Sahabah"], ["Seerat un Nabi", "Seerah"]]) {
    await p.locator(".bookTopics").getByText(title, { exact: true }).click();
    assert.equal(await p.locator('.stories .glassTabs [aria-pressed="true"]').innerText(), view);
    await click("Back");
    await p.locator(".bookTopics").waitFor();
  }
  for (const title of ["Hadith", "Tafsir"]) {
    await p.locator(".bookTopics").getByText(title, { exact: true }).click();
    assert.ok(await p.locator(".books .item").count(), title);
  }
  await p.locator(".books .item").filter({ hasText: "Ibn Kathir" }).first().click();
  await p.locator(".chapter").first().click();
  await p.locator(".bookView").waitFor();
  await click("Duas");
  await click("Bukhari");
  const reports = p.locator(".hadithDuas details");
  await reports.first().waitFor();
  assert.equal(await reports.count(), 40);
  await click("Show more");
  await click("Show more");
  assert.equal(await reports.count(), 106);
  await click("Hadith");
  await p.locator("p[lang=en]").first().waitFor();
  await p.waitForFunction(
    () => document.querySelector("p[lang=en]").textContent.length > 40,
  );
  await p.setViewportSize({ width: 745, height: 790 });
  await click("Saved");
  await shot("saved");
  console.log(
    "Passed landing, feed choices, answers, profiles and translations",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
