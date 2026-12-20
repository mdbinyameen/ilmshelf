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
  await click("Smart search");
  const box = p.getByLabel("Search the library", { exact: true });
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
      assert.equal(await p.locator(".sources h3").count(), 4);
      await shot("query");
    }
  }
  await p.locator("nav").getByText("Today").click();
  await click("Fatwas");
  await p.locator(".sources h3").waitFor();
  await shot("fatwa");
  await p.locator("nav").getByText("Today").click();
  await click("Choose feed topics");
  await shot("topics");
  await click("Dua");
  await click("Fatwa");
  await click("Done");
  await p.locator(".t5").first().waitFor();
  await p.locator(".t6 .parallel summary").first().click();
  await p.waitForFunction(
    () => document.querySelector(".t6 details p").innerText.length > 50,
  );
  await p.reload();
  await p.locator(".t5").first().waitFor();
  await p.locator(".shortcuts button").nth(2).click();
  await p.getByLabel("Profile name").waitFor();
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
  await click("Explore");
  await shot("explore");
  console.log(
    "Passed landing, feed choices, answers, profiles and translations",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
