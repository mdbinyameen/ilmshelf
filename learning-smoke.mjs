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
  await click("Search and library shortcuts");
  await p
    .getByLabel("Smart search query")
    .first()
    .fill("prayer while travelling");
  await p.getByLabel("Smart search query").first().press("Enter");
  const box = p.getByLabel("Search the library", { exact: true });
  assert.equal(await box.inputValue(), "prayer while travelling");
  assert.equal(await p.locator(":focus").textContent(), "Smart search");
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
      assert.ok(await p.locator(".digest").evaluate((summary) =>
        Boolean(summary.compareDocumentPosition(document.querySelector(".researchLinks")) &
          Node.DOCUMENT_POSITION_FOLLOWING),
      ));
      await shot("query");
    }
  }
  await click("Today");
  await click("Fatwas");
  await p.locator(".sources h3").waitFor();
  assert.equal(
    await p
      .getByRole("link", { name: /Search IslamQA.info online/ })
      .getAttribute("href"),
    "https://islamqa.info/en",
  );
  assert.equal(
    await p
      .getByLabel("Fatwa source")
      .getByRole("option", { name: "IslamQA.info" })
      .count(),
    0,
  );
  await p.getByText(/Fatwa answers are opened from their original publisher websites/).waitFor();
  await shot("fatwa");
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
  for (const title of [
    "Tafsir",
    "Hadith",
    "Stories of the Prophets",
    "Stories of the Sahaba",
    "Seerat un Nabi",
  ]) {
    await p.locator(".bookTopics").getByText(title, { exact: true }).click();
    assert.ok(await p.locator(".books .item").count());
  }
  await p
    .getByText(/first revelation and/)
    .first()
    .click();
  await p.locator(".typeset").first().waitFor();
  await click("Duas");
  await click("Bukhari · 105");
  assert.equal(
    (await p.locator("details").evaluateAll((x) => x.length)) ||
      (await p
        .locator("details")
        .first()
        .waitFor()
        .then(() => p.locator("details").count())),
    105,
  );
  await click("Hadith");
  await p.locator("p[lang=en]").first().waitFor();
  await p.waitForFunction(
    () => document.querySelector("p[lang=en]").textContent.length > 40,
  );
  await p.setViewportSize({ width: 745, height: 790 });
  await click("Open menu");
  await click("Explore");
  await shot("explore");
  console.log(
    "Passed landing, feed choices, answers, profiles and translations",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
