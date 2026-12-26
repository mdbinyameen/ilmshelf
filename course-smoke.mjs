import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { lessons } from "./course.js";
import { daily } from "./content.js";
const server = await preview({ preview: { host: "127.0.0.1", port: 4197, strictPort: true } });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(18000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  await p.goto("http://127.0.0.1:4197");
  await p.locator(".t0 .parallel").first().waitFor();
  const click = (name) => p.getByRole("button", { name }).first().click();
  const shot = (name) => p.screenshot({ path: ".tools/" + name + ".png" });
  const fits = async (name) => assert.ok(await p.evaluate(() => document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth + 1), name + " overflows");

  await click("Open menu");
  await click("Learn Quran Arabic");
  await p.locator(".courseList li").nth(23).waitFor();
  await shot("course");
  await fits("course");
  await click(/^Start: /);
  await p.locator(".courseWords .marked").first().waitFor();
  await shot("lesson");
  await p.locator(".courseWords .marked").first().click();
  assert.equal(await p.locator(".courseGloss").first().innerText(), "Read");
  await p.locator(".courseWords").first().scrollIntoViewIfNeeded();
  await shot("lesson-verse");
  await fits("lesson");
  await p.getByRole("button", { name: "Practise", exact: true }).click();
  const answers = new Map([...lessons[0].words, ...lessons[0].questions]);
  for (let i = 0; i < answers.size; i++) {
    const prompt = await p.locator(".coursePrompt").innerText();
    await p.locator(".courseOptions button").filter({ hasText: answers.get(prompt) }).first().click();
    if (!i) await shot("quiz");
    await p.getByRole("button", { name: "Next", exact: true }).click();
  }
  await click("Next lesson");
  await p.getByRole("heading", { name: lessons[1].title }).waitFor();
  await click("All lessons");
  await p.getByText("1 of 24 done", { exact: false }).waitFor();
  await p.reload();
  await p.locator(".t0 .parallel").first().waitFor();
  await click("Open menu");
  await click("Learn Quran Arabic");
  await p.getByText("1 of 24 done", { exact: false }).waitFor();

  // Qaida: sounds can be hidden, and a finished step is remembered.
  await p.getByRole("button", { name: "Qaida", exact: true }).click();
  assert.equal(await p.locator(".courseList li").count(), 21);
  await click("Start: The 28 letters");
  assert.equal(await p.locator(".qaidaCells button").count(), 29);
  await p.getByRole("switch", { name: "Show how it is read" }).click();
  const ba = p.locator(".qaidaCells button").nth(1);
  assert.equal((await ba.innerText()).includes("Ba"), false);
  await ba.click();
  assert.match(await ba.innerText(), /Ba/);
  await click(/Next step/);
  await p.getByRole("heading", { name: "Letters that look alike" }).waitFor();
  await fits("qaida");
  await click("All steps");
  await p.locator(".courseList button").nth(7).click();
  const boxes = await p.locator(".qaidaCells button:visible").count();
  await p.getByText("More practice: 14 words").click();
  assert.equal(await p.locator(".qaidaCells button:visible").count(), boxes + 14);
  await fits("qaida practice");
  await click("All steps");
  await p.getByText("1 of 21 done").waitFor();
  await p.locator(".courseList button").last().click();
  assert.equal(await p.locator(".lessonArabic").count(), 7);
  await fits("qaida end");

  // Tajweed: the finder names a rule, the language is kept, and practice reaches a result.
  await p.getByRole("button", { name: "Tajweed", exact: true }).click();
  assert.equal(await p.locator(".courseList li").count(), 24);
  // The phone's Back button closes the lesson first, not the whole page.
  const goBack = () => p.evaluate(() => window.dispatchEvent(new Event("nibrasBack", { cancelable: true })));
  await p.locator(".courseList button").first().click();
  await p.locator(".courseLesson").waitFor();
  await goBack();
  await p.locator(".courseList").waitFor();
  assert.equal(await p.locator(".courseLesson").count(), 0);
  await p.locator(".courseList button", { hasText: "Find the rule" }).click();
  await p.locator(".finder button", { hasText: "ل" }).click();
  await p.locator(".ruleFound", { hasText: "Idgham without ghunnah" }).waitFor();
  await p.getByRole("button", { name: "Mim", exact: true }).click();
  await p.locator(".ruleFound", { hasText: "Izhar shafawi" }).waitFor();
  await fits("tajweed finder");
  await p.getByRole("button", { name: "Roman Urdu", exact: true }).click();
  await p.locator('.courseLesson h2[lang="ur-Latn"]', { hasText: /qaida/i }).waitFor();
  await p.getByRole("group", { name: "Lesson language" }).getByRole("button", { name: "Urdu", exact: true }).click();
  await p.locator('.courseLesson h2[lang="ur"]').waitFor();
  await fits("tajweed Urdu");
  await p.getByRole("button", { name: "Qaida", exact: true }).click();
  await p.locator('.coursePlan h2[lang="ur"]').waitFor();
  await p.getByRole("button", { name: "English", exact: true }).click();
  await p.getByRole("button", { name: "Tajweed", exact: true }).click();
  await p.locator(".courseList button").last().click();
  for (let i = 0; i < 10; i++) {
    await p.locator(".ruleOptions button").first().click();
    await click("Next question");
  }
  await p.getByText(/You named \d+ of 10/).waitFor();

  const ayah = p.locator(".lessonArabic");
  await p.getByRole("button", { name: "Memorisation", exact: true }).click();
  await click("Choose surah and ayah");
  await p.getByLabel("Search surah").fill("ikhlas");
  await p.locator(".ayahPickerSurahs button").first().click();
  await click("Ayah 2");
  await p.locator(".ayahPill b").filter({ hasText: "Al-Ikhlas" }).waitFor();
  const complete = await ayah.innerText();
  await click("Hide every other word");
  await click("Hide the full ayah");
  assert.match(await ayah.innerText(), /^[… ]+$/);
  await click("Reveal ayah");
  assert.equal(await ayah.innerText(), complete);
  await p.getByRole("button", { name: "Ayah review", exact: true }).click();
  await p.getByText("Bookmark an ayah in the Quran reader", { exact: false }).waitFor();
  await p.evaluate(() => localStorage.setItem("nur.pages", JSON.stringify([{ id: "quran", vi: 0, at: 2, ayah: 255 }])));
  await p.reload();
  await p.locator(".t0 .parallel").first().waitFor();
  await click("Open menu");
  await click("Learn Quran Arabic");
  await p.getByRole("button", { name: "Ayah review", exact: true }).click();
  await click("Add 1 bookmarked ayah");
  await p.getByText("Quran 2:255").waitFor();
  await click("Remembered");
  await p.getByText("No reviews are due right now.").waitFor();

  // The Muslim card must open Sahih Muslim, not the same number in Bukhari.
  const day = new Date(2026, 11, 20);
  while (!daily(day)[1].source.includes("Muslim")) day.setDate(day.getDate() + 1);
  await p.clock.setFixedTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12));
  await p.reload();
  await p.locator(".t1 .source").first().click();
  await p.getByText("Hadith 6602", { exact: true }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Sahih Muslim", exact: true }).getAttribute("aria-pressed"), "true");
  await p.getByText("Kindness is not to be found", { exact: false }).waitFor();
  await click("Today");

  await click("Open menu");
  await click("Prophets, Seerah & Sahabah");
  assert.equal(await p.locator(".storyPath li").count(), 25);
  await shot("prophets");
  await fits("prophets");
  await p.locator(".storyPath button").nth(14).click();
  await p.getByRole("heading", { name: "Musa" }).waitFor();
  await p.locator(".storyVerse blockquote").first().waitFor();
  await shot("story");
  await click("Next chapter");
  await p.waitForFunction(() => document.querySelectorAll(".storyControls i")[1].className === "on");
  await fits("story");
  await click("All prophets");
  await click("Seerah");
  assert.equal(await p.locator(".seerahPath li").count(), 20);
  await shot("seerah");
  await fits("seerah");
  await p.locator(".seerahPath summary").nth(1).click();
  await p.locator(".seerahPath li").nth(1).getByRole("button", { name: /Read/ }).click();
  await p.locator(".stories").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log("Course and timelines passed");
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}
