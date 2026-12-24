import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { lessons } from "./course.js";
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

  await click("Open menu");
  await click("Stories of the prophets");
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
  await click("Seerah timeline");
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
