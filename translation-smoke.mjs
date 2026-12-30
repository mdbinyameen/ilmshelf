import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
// The reader's own Quran translation follows them through the app.
const server = await preview({ preview: { host: "127.0.0.1", port: 4194, strictPort: true } });
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 412, height: 915 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem("nur.setup", "1"));
  await p.goto("http://127.0.0.1:4194");
  const button = (name) => p.getByRole("button", { name, exact: true });
  const shot = (name) => p.screenshot({ path: `.tools/translation-${name}.png` });
  const settings = async () => { await button("Open menu").click(); await p.locator(".homeDrawer").getByRole("button", { name: "Profiles" }).click(); };
  const ayah = p.locator(".todayLayout .deck > article .meaning").first();
  await ayah.waitFor();
  assert.equal(await ayah.getAttribute("lang") ?? "en", "en");

  await settings();
  const select = p.getByLabel("Quran translation"), second = p.getByLabel("Second translation");
  assert.equal(await select.locator("option").count(), 18);
  await select.selectOption("tamil_baqavi");
  await second.selectOption("bengali_rwwad");
  await shot("settings");
  await button("Today").first().click();
  await p.locator('.deck .meaning[lang="ta"]').first().waitFor();
  assert.match(await p.locator('.deck .meaning[lang="ta"]').first().innerText(), /[\u0b80-\u0bff]/);
  await p.locator(".meaningCredit", { hasText: "Abdulhamid Baqavi, v1.0.1" }).first().waitFor();
  await button("Sad").click();
  assert.match(await p.locator(".heartMeaning[lang=ta]").innerText(), /[\u0b80-\u0bff]/);
  assert.match(await p.locator(".heartUrdu[lang=bn]").innerText(), /[\u0980-\u09ff]/);
  await shot("heart");
  // The hadith on Today are the selected ones in the first language, and open in their section.
  await p.locator(".heartBack").evaluate((button) => button.click());
  await p.getByRole("button", { name: "Hadith", exact: true }).first().click();
  const card = p.locator('.deck article.exact p[lang="ta"], .deck .exact p[lang="ta"]').first();
  await card.waitFor();
  await shot("today-hadith");
  await p.locator(".source", { hasText: "Selected hadith" }).first().click();
  await p.getByLabel("Hadith language").waitFor();
  assert.equal(await p.getByLabel("Hadith language").inputValue(), "ta");
  await p.locator('.selectedText[lang="ta"]').first().waitFor();
  await p.getByText("HadeethEnc.com · v1.36.0").waitFor();
  const report = await p.locator(".selectedHadith .paging b").innerText();
  await shot("selected");
  await p.getByLabel("Search selected hadith").fill("");
  await p.getByLabel("Hadith language").selectOption("ur");
  await p.locator('.selectedText[lang="ur"]').first().waitFor();
  await p.getByLabel("Topic").selectOption("5");
  await p.getByText("Explanation", { exact: true }).click();
  await shot("selected-urdu");
  assert.ok(/^Hadith \d+$/.test(report));
  // A publisher's text that belongs to another hadith is not shown, and the page says so beside the Arabic.
  await p.getByLabel("Search selected hadith").fill("64708");
  await p.getByText("Translation unavailable for this hadith.").waitFor();
  assert.match(await p.locator(".hadithPageSurface p[lang=ar]").innerText(), /سفينة/);
  assert.equal(await p.locator(".hadithPageSurface h2, .hadithPageSurface .selectedText").count(), 0);
  await shot("selected-hidden");
  await p.getByLabel("Search selected hadith").fill("");
  await p.getByRole("button", { name: "Six collections" }).click();
  await p.getByRole("button", { name: "Sahih al-Bukhari", exact: true }).waitFor();

  await button("Today").first().click();
  await p.getByRole("button", { name: "Mix", exact: true }).click();
  // It is kept after a restart, and the reader uses it.
  await p.reload();
  await p.locator('.deck .meaning[lang="ta"]').first().waitFor();
  await shot("today");
  await p.getByRole("navigation").getByRole("button", { name: "Quran", exact: true }).click();
  await p.locator("main.books").waitFor();
  await p.locator("main.books").getByRole("searchbox").first().fill("2:255");
  await p.getByRole("button", { name: /Read .* 2:255/ }).click();
  await p.getByRole("button", { name: "Translate", exact: true }).click();
  await p.locator('p[lang="ta"]', { hasText: "அல்லாஹ்" }).first().waitFor();
  assert.doesNotMatch(await p.locator('p[lang="ta"]').first().innerText(), /^\s*255\./);
  assert.equal(await p.getByLabel("Quran translation").isVisible(), false, "the reader is not asked again");
  await p.getByText("Change languages", { exact: true }).click();
  await button("தமிழ்").waitFor();
  await button("বাংলা").waitFor();
  await p.locator('p[lang="bn"]').first().waitFor();
  await shot("reader");
  for (const [key, lang, words, dir] of [["japanese_saeedsato", "ja", /[\u3040-\u30ff]/, "ltr"], ["persian_ih", "fa", /[\u0600-\u06ff]/, "rtl"], ["english_hilali_khan", "en", /Ever Living/, "ltr"]]) {
    await p.getByLabel("Quran translation").selectOption(key);
    const text = p.locator(`.prose p[lang="${lang}"], .bookText[lang="${lang}"]`).filter({ hasText: words }).first();
    await text.waitFor();
    assert.equal(await text.getAttribute("dir"), dir, key);
    await shot(key);
  }
  await p.getByLabel("Quran translation").selectOption("french_rashid");
  await second.selectOption("");
  await p.locator('p[lang="bn"]').first().waitFor({ state: "detached" });
  assert.equal(await button("Français").count(), 1);
  await p.getByRole("button", { name: "Full surah" }).click();
  await p.locator('.bookText[lang="fr"]').first().waitFor();
  assert.deepEqual(await p.locator(".bookText").evaluateAll((all) => [...new Set(all.map(({ lang }) => lang))]), ["ar", "fr"]);

  // The short tafsir follows the reader's language, can be changed, and says so where the publisher's text is wrong.
  await p.goto("http://127.0.0.1:4194");
  await p.getByRole("navigation").getByRole("button", { name: "Quran", exact: true }).click();
  const openAyah = async (place) => {
    await p.locator("main.books").getByRole("searchbox").first().fill(place);
    await p.getByRole("button", { name: new RegExp("Read .* " + place) }).click();
    await p.getByRole("button", { name: "Tafsir", exact: true }).click();
  };
  await openAyah("112:1");
  const own = (lang) => p.locator(`.ayahTafsir p[lang="${lang}"]`).first(), more = p.getByLabel("Tafsir in another language");
  await own("fr").waitFor();
  assert.match(await own("fr").innerText(), /^Ô Messager, dis: Il est Allah/);
  await p.getByText("Source: QuranEnc.com · Tafsir Center for Quranic Studies, v1.0.0").waitFor();
  assert.equal(await p.locator(".ayahTafsir").count(), 2);
  await p.getByRole("group", { name: "Tafsir language" }).getByRole("button", { name: "English" }).click();
  await p.locator(".ayahTafsir").nth(1).waitFor({ state: "detached" });
  await shot("tafsir");
  await more.selectOption("mokhtasar-fa");
  await own("fa").waitFor();
  assert.equal(await own("fa").getAttribute("dir"), "rtl");
  await p.getByRole("button", { name: "Open Book view" }).or(p.getByRole("button", { name: /book view/i })).first().click();
  await p.locator('.paperReader [lang="fa"]').filter({ visible: true }).first().waitFor();
  await shot("tafsir-book");
  await p.goto("http://127.0.0.1:4194");
  await p.getByRole("navigation").getByRole("button", { name: "Quran", exact: true }).click();
  await openAyah("62:2");
  await more.selectOption("mokhtasar-zh");
  await p.getByText(/^We found a mistake in the published tafsir of this ayah/).waitFor();
  await more.selectOption("none");
  await p.locator(".ayahTafsir h3", { hasText: "Kathir" }).waitFor(); // one tafsir always stays
  await p.goto("http://127.0.0.1:4194");

  // Today still opens at once after the second language is left out.
  await p.getByRole("button", { name: "Dua", exact: true }).click();
  await p.locator(".deck article").first().waitFor();
  await settings();
  await second.selectOption("hausa_gummi");
  await second.selectOption("");
  await button("Today").first().click();
  await p.locator(".deck article").first().waitFor();

  // Smart search looks in the chosen translation and shows verses in it.
  await p.goto("http://127.0.0.1:4194");
  await p.getByRole("searchbox").first().fill("patience prière");
  await p.keyboard.press("Enter");
  await p.getByRole("heading", { name: "Quran in Français" }).waitFor({ timeout: 25000 });
  await p.locator('.sources summary [lang="fr"]', { hasText: /pati|endur/i }).first().waitFor();
  await p.getByRole("heading", { name: "Hadith in Français" }).waitFor();
  await shot("search");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await new Promise((done) => server.httpServer.close(done));
}
