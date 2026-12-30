// Quran Lens sections, saved settings, the Roman Urdu setting, and duas from every collection.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const url = "http://127.0.0.1:" + server.httpServer.address().port;
const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(8000);
  // GitHub's Macs ask for less transparency, and the app then has no blur to measure.
  await (await p.context().newCDPSession(p)).send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }, { name: "prefers-reduced-transparency", value: "no-preference" }] });
  p.on("pageerror", (error) => { throw error; });
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  await p.goto(url);
  await p.getByRole("button", { name: "Open menu" }).first().click();
  await button("Quran Lens").click();
  await button("Earbuds").click();
  await p.getByLabel("Voice speed").selectOption("0.8");
  await p.getByLabel("Speak the translation when a verse is found").check();
  await button("Glasses").click();
  await p.getByLabel("Text size").selectOption("1.35");
  await button("Open glasses view").click();
  await p.getByRole("dialog", { name: "Glasses view" }).waitFor();
  await p.evaluate(() => window.dispatchEvent(new Event("nibrasReaderBack", { cancelable: true })));
  await p.getByRole("dialog", { name: "Glasses view" }).waitFor({ state: "detached" });
  await p.locator('.lensKinds button', { hasText: "XR glasses" }).click();
  await p.getByLabel("Window").selectOption("solid");
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("quran.lens")));
  assert.deepEqual([saved.rate, saved.automatic, saved.size, saved.window], [0.8, true, 1.35, "solid"]);
  await button("Find a verse").click();
  await p.locator(".lensCamera:enabled").click();
  await p.waitForFunction(() => document.querySelector("video")?.srcObject?.active);
  await p.evaluate(() => { window.track = document.querySelector("video").srcObject.getTracks()[0]; });
  // The language is chosen on the camera itself and stays chosen.
  const camera = p.getByRole("dialog", { name: "Live camera" });
  await camera.getByRole("button", { name: "Urdu", exact: true }).click();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("quran.lens")).language), "Urdu");
  await camera.getByRole("button", { name: "English", exact: true }).click();
  await button("Close camera").click();
  await p.waitForFunction(() => window.track.readyState === "ended");
  await p.getByLabel("Arabic verse").fill("قل هو الله احد");
  await button("Find verse").click();
  await p.locator(".finderVerse h2").filter({ hasText: "112:1" }).waitFor();

  await button("Duas").click();
  const books = p.locator(".duasPage .glassTabs button");
  assert.equal(await books.count(), 8);
  for (const name of ["Muslim", "Abu Dawud", "Tirmidhi", "Nasai", "Ibn Majah"]) {
    await books.filter({ hasText: name }).click();
    await p.locator(".hadithDuas details").first().waitFor();
    await p.locator(".hadithDuas details summary").first().click();
    await p.locator('.hadithDuas details[open] p[lang="ar"]').waitFor();
  }
  await books.filter({ hasText: "All hadith" }).click();
  await p.getByLabel("Search duas").fill("sleep");
  assert.ok(await p.locator(".hadithDuas details").count() > 5);

  // The Urdu script is one setting in Profiles. The reader always shows the Arabic and has one Urdu button.
  await p.getByRole("button", { name: "Open menu" }).first().click();
  await button("Profiles").click();
  await button("Roman Urdu").click();
  await button("Quran").click();
  await p.locator(".surahRow").first().click();
  assert.deepEqual((await p.locator(".quranView button, .quranModes button").allInnerTexts()).map((text) => text.trim().split("\n").at(-1)), ["Ayah", "Surah", "Tajweed", "Read", "Translate", "Words", "Tafsir"]);
  await button("Read").click();
  await p.locator(".surahArabic").waitFor();
  assert.equal(await p.locator('.prose p[lang="ur-Latn"]').count(), 0);
  await button("Translate").click();
  await p.locator('.prose p[lang="ur-Latn"]').filter({ hasText: "Shuru karta hoon Allah Taala ke naam se" }).waitFor();
  assert.equal(await p.locator('.prose p[lang="ur"]').count(), 0);
  await button("Full surah").click();
  await p.locator('.bookText[lang="ur-Latn"]').filter({ hasText: "Hum sirf teri hi ibadat karte hain" }).waitFor();
  // The choice is for the whole app and stays after a restart.
  await p.reload();
  await button("Duas").click();
  await books.filter({ hasText: "Muslim" }).click();
  await p.locator(".hadithDuas details summary").first().click();
  await p.locator('.hadithDuas details[open] p[lang="ur-Latn"]').waitFor();
  await p.evaluate(() => sessionStorage.setItem("toProfiles", "1"));
  await p.reload();
  assert.equal(await button("Roman Urdu").getAttribute("aria-pressed"), "true");
  // Glass bars: the choice changes the blur at once and stays after a restart.
  const blur = () => p.locator("nav").evaluate((el) => parseFloat(getComputedStyle(el).backdropFilter.match(/blur\((.+?)px/)[1]));
  const frosted = await blur();
  await button("Clear").click();
  assert.ok(await blur() < frosted);
  await p.evaluate(() => sessionStorage.setItem("toProfiles", "1"));
  await p.reload();
  await button("Clear").waitFor();
  assert.equal(await button("Clear").getAttribute("aria-pressed"), "true");
  assert.ok(await blur() < frosted);
  await button("Frosted").click();
  await button("Urdu letters").click();
  await button("Duas").click();
  await p.locator('p[lang="ur"]').first().waitFor();
  assert.equal(await p.locator('p[lang="ur-Latn"]').count(), 0);
  // Whole stories: every Quran passage and hadith opens in place.
  await p.getByRole("button", { name: "Open menu" }).first().click();
  await button("Names of Allah, Prophets & Sahabah").click();
  await button("Prophets").click();
  assert.equal(await p.locator(".storyPath li").count(), 25);
  await p.locator(".storyPath button").nth(5).click();
  const sources = p.locator(".storySources details");
  await sources.filter({ hasText: "Sahih al-Bukhari 3364" }).waitFor();
  assert.ok(await sources.count() > 20);
  await sources.filter({ hasText: "Surah Al-Anbya" }).locator("summary").click();
  await p.locator(".passageAyah").nth(22).waitFor();
  assert.equal(await p.locator(".passageAyah").count(), 23);
  await button("All prophets").click();
  await button("Sahabah").click();
  assert.equal(await p.locator(".storyPath li").count(), 29);
  await p.locator(".storyPath button").nth(8).click();
  await sources.first().locator("summary").click();
  await sources.first().locator('p[lang="ar"]').waitFor();
  await button("All companions").click();
  await button("Seerah").click();
  await p.locator(".seerahPath li").nth(4).locator("summary", { hasText: "Read the hadith" }).click();
  await p.getByText("Sahih al-Bukhari 3", { exact: true }).waitFor();
  console.log("Lens, duas and Roman Urdu checks passed");

  // Live translation with a stand-in for Android's speech service and voice.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  phone.setDefaultTimeout(8000);
  phone.on("pageerror", (error) => { throw error; });
  await phone.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    localStorage.setItem("nur.setup", "1"); // not a new install
    window.spoken = [];
    const listeners = {}, method = (name, rtype = "promise") => ({ name, rtype });
    const shared = [method("addListener", "callback"), method("removeListener", "callback")];
    window.Capacitor = {
      PluginHeaders: [
        ...["Preferences", "PrayerBridge"].map((name) => ({ name, methods: [method("addListener", "callback"), method("removeListener", "callback"), ...["get", "set", "openRequest", "publish", "systemBars"].map((each) => method(each))] })),
        { name: "QuranVoice", methods: [...shared, ...["support", "listen", "stopListening", "speak", "silence", "voices", "voiceSettings"].map((name) => method(name))] },
        { name: "LensDevices", methods: [...shared, method("status"), method("openSettings")] },
      ],
      nativeCallback(plugin, name, options, callback) {
        if (name === "addListener") listeners[options.eventName] = callback;
        return Promise.resolve("1");
      },
      nativePromise(plugin, name, options) {
        if (name === "support") return Promise.resolve({ listen: true, speak: true });
        if (name === "status") return Promise.resolve({ earbuds: window.earbuds ?? "", display: "" });
        if (name === "listen") { window.hearing = true; window.mic = options.mic; }
        if (name === "stopListening") window.hearing = false;
        if (name === "voices") return Promise.resolve({ voices: options.language === "en" ? [["en-in-x-ena-local", "IN"], ["en-gb-x-gbb-local", "GB"], ["en-gb-x-gba-local", "GB"]].map(([name, region]) => ({ name, region })) : [] });
        if (name === "voiceSettings") window.voiceSettings = true;
        if (name === "speak") {
          window.voice = options.voice;
          window.spoken.push(options.text);
          return new Promise((done) => { window.finishSpeaking = done; });
        }
        if (name === "silence") window.finishSpeaking?.();
        return Promise.resolve({ value: null });
      },
    };
    window.wear = (earbuds) => { window.earbuds = earbuds; listeners.changed({ earbuds, display: "" }); };
    window.hear = (text, finished = false) => listeners.heard({ texts: [text], finished });
  });
  await phone.goto(url);
  const tap = (name) => phone.getByRole("button", { name, exact: true }).first().click();
  await tap("Open menu");
  await tap("Quran Lens");
  await tap("Earbuds");
  // The reader chooses among the voices on the phone, by region.
  const voices = phone.getByLabel("English voice");
  await voices.locator("option", { hasText: "India 1" }).waitFor({ state: "attached" });
  assert.deepEqual(await voices.locator("option").allInnerTexts(), ["Automatic", "India 1", "United Kingdom 1", "United Kingdom 2"]);
  await voices.selectOption({ label: "India 1" });
  await tap("Add voices for your region");
  assert.equal(await phone.evaluate(() => window.voiceSettings), true);
  if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + "/voices.png", fullPage: true });
  // Without earbuds, live translation speaks through the phone by itself. Taking earbuds out must not lead to that.
  await phone.getByText("No earbuds connected").waitFor();
  await tap("Start live translation");
  await phone.waitForFunction(() => window.hearing);
  await phone.evaluate(() => window.hear("قل هو الله احد"));
  await phone.waitForFunction(() => window.spoken.length === 1);
  await phone.evaluate(() => window.wear("Test buds"));
  await phone.locator("main").getByText("Test buds").waitFor();
  await phone.evaluate(() => window.wear(""));
  await phone.getByText("so the translation is only shown").waitFor();
  await phone.evaluate(() => { window.finishSpeaking(); window.hear("قل هو الله احد الله الصمد"); });
  await phone.locator(".lensLive h2").filter({ hasText: "112:2" }).waitFor();
  assert.equal(await phone.evaluate(() => window.spoken.length), 1);
  await tap("Stop live translation");
  await phone.evaluate(() => { window.spoken = []; window.wear("Test buds"); });
  await phone.locator("main").getByText("Test buds").waitFor();
  await tap("Start live translation");
  await phone.waitForFunction(() => window.hearing);
  const heading = (name) => phone.locator(".lensLive h2").filter({ hasText: name }).waitFor();
  await phone.evaluate(() => window.hear("قل هو"));
  await phone.locator(".lensLive [role=status]").filter({ hasText: "Heard: قل هو" }).waitFor();
  // Nothing below is marked as finished: the reciter has not paused yet.
  await phone.evaluate(() => window.hear("قل هو الله احد"));
  await heading("112:1");
  await phone.evaluate(() => window.hear("قل هو الله احد الله الصمد"));
  await heading("112:2");
  await phone.evaluate(() => window.hear("قل هو الله احد الله الصمد لم يلد ولم يولد"));
  await heading("112:3");
  if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + "/live.png" });
  // The first translation is not cut off. The others follow it in turn, and none is left out.
  assert.equal(await phone.evaluate(() => window.spoken.length), 1);
  assert.equal(await phone.evaluate(() => window.voice), "en-in-x-ena-local");
  await phone.evaluate(() => window.finishSpeaking());
  await phone.waitForFunction(() => window.spoken.length === 2);
  await phone.evaluate(() => window.finishSpeaking());
  await phone.waitForFunction(() => window.spoken.length === 3);
  assert.deepEqual(await phone.evaluate(async () => {
    const rows = await (await fetch("/quran/verses.json")).json();
    return window.spoken.map((text) => rows[111].findIndex((row) => row[1].replace(/\s*\[\d+\]/g, "").slice(0, 12) === text.slice(0, 12)) + 1);
  }), [1, 2, 3]);
  // An ayah that only the looser check at the end of a phrase finds still leads to the next one.
  await tap("Stop live translation");
  await phone.evaluate(() => window.finishSpeaking());
  await tap("Find a verse");
  const count = await phone.evaluate(() => window.spoken.length);
  await tap("Listen to recitation");
  await phone.waitForFunction(() => window.hearing);
  await phone.evaluate(() => window.hear("عم يتساءلون", true));
  const found = (name) => phone.locator(".finderVerse h2").filter({ hasText: name }).waitFor();
  await found("78:1");
  await phone.evaluate(() => window.hear("عن النبا العظيم", true));
  await found("78:2");
  // With earbuds connected this button speaks the translation too.
  await phone.waitForFunction((before) => window.spoken.length > before, count);
  await tap("Stop listening");
  await phone.waitForFunction(() => !window.hearing);
  // Mirror glasses: listening, then the phone camera, in the same view.
  await tap("Glasses");
  await phone.getByLabel("Listen through").selectOption("worn");
  await tap("Open glasses view");
  // The glasses speak too, through the microphone the reader chose.
  const before = await phone.evaluate(() => { window.finishSpeaking?.(); return window.spoken.length; });
  await tap("Listen");
  await phone.evaluate(() => window.hear("قل هو الله احد"));
  await phone.locator(".glassesWords small").filter({ hasText: "112:1" }).waitFor();
  await phone.waitForFunction((count) => window.spoken.length === count + 1, before);
  assert.equal(await phone.evaluate(() => window.mic), "worn");
  await tap("Voice on");
  await phone.evaluate(() => window.hear("قل هو الله احد الله الصمد"));
  await phone.locator(".glassesWords small").filter({ hasText: "112:2" }).waitFor();
  await tap("Voice off");
  assert.equal(await phone.evaluate(() => window.spoken.length), before + 1);
  await tap("Camera");
  await phone.waitForFunction(() => document.querySelector(".cameraStrip video")?.srcObject?.active);
  assert.equal(await phone.evaluate(() => window.hearing), false);
  await phone.evaluate(() => { window.track = document.querySelector("video").srcObject.getTracks()[0]; });
  await phone.locator(".glassesView").click({ position: { x: 20, y: 20 } });
  await tap("Close");
  await phone.waitForFunction(() => window.track.readyState === "ended");

  // Memorisation: the words come back as they are recited, on into the next ayah.
  const student = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  student.setDefaultTimeout(8000);
  student.on("pageerror", (error) => { throw error; });
  await student.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    localStorage.setItem("nur.setup", "1");
    const listeners = {}, method = (name, rtype = "promise") => ({ name, rtype });
    window.Capacitor = {
      PluginHeaders: [...["Preferences", "PrayerBridge"].map((name) => ({ name, methods: [method("addListener", "callback"), method("removeListener", "callback"), ...["get", "set", "openRequest", "publish", "systemBars"].map((each) => method(each))] })), { name: "QuranVoice", methods: [method("addListener", "callback"), method("removeListener", "callback"), ...["support", "listen", "stopListening", "expect"].map((name) => method(name))] }],
      nativeCallback(plugin, name, options, callback) {
        if (name === "addListener") listeners[options.eventName] = callback;
        return Promise.resolve("1");
      },
      nativePromise(plugin, name) {
        if (name === "listen") window.hearing = true;
        if (name === "stopListening") window.hearing = false;
        return Promise.resolve(name === "support" ? { listen: true, speak: true } : { value: null });
      },
    };
    window.hear = (text, finished = false) => listeners.heard({ texts: [text], finished });
  });
  await student.goto(url);
  const press = (name) => student.getByRole("button", { name, exact: true }).first().click();
  await press("Open menu");
  await press("Learn Quran Arabic");
  assert.equal(await student.getByRole("button", { name: "Ayah of the day" }).count(), 0);
  await press("Memorisation");
  await press("Choose surah and ayah");
  await student.getByLabel("Search surah").fill("112");
  await student.locator(".ayahPickerSurahs button").first().click();
  await press("Ayah 1");
  // Tajweed, translation and grammar can be shown, but never give away hidden words.
  await press("Tajweed colours");
  await student.locator(".lessonArabic [data-rule]").first().waitFor();
  await press("Translation");
  await student.locator(".memoriseMeaning").getByText("Say", { exact: false }).first().waitFor();
  await press("Words & grammar");
  await student.locator(".wordRow").first().click();
  await student.locator(".wordDetails").waitFor();
  if (process.env.SHOTS) await student.screenshot({ path: process.env.SHOTS + "/grammar.png", fullPage: true });
  await press("Hide every other word");
  assert.equal(await student.locator(".verseStudy, .lessonArabic [data-rule]").count(), 0);
  await press("Hide the full ayah");
  await press("Reveal ayah");
  await press("Words & grammar");
  if (process.env.SHOTS) await student.screenshot({ path: process.env.SHOTS + "/helps.png" });
  await press("Reveal by reciting");
  const hidden = (count) => student.waitForFunction((left) => document.querySelectorAll(".hiddenWord").length === left, count);
  await hidden(4);
  await press("Recite");
  await student.waitForFunction(() => window.hearing);
  await student.evaluate(() => window.hear("قل هو"));
  await hidden(2);
  await student.evaluate(() => window.hear("قل هو الله احد الله", true));
  await hidden(1);
  // A wrong phrase is pointed out, and the second one in a row shows the next word.
  const told = (text) => student.getByRole("status").filter({ hasText: text }).waitFor();
  await student.evaluate(() => window.hear("ذهبت الى السوق", true));
  await told("This does not match the next words. Try again.");
  if (process.env.SHOTS) await student.screenshot({ path: process.env.SHOTS + "/wrong.png" });
  await hidden(1);
  await student.evaluate(() => window.hear("ذهبت الى البيت", true));
  await told("here is the next word");
  await student.locator(".missedWord").waitFor();
  if (process.env.SHOTS) await student.screenshot({ path: process.env.SHOTS + "/recite.png" });
  await press("Stop");
  await student.waitForFunction(() => !window.hearing);

  // Opened by the phone's assistant: straight to the camera, from a closed app and from another page.
  const asked = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  asked.setDefaultTimeout(8000);
  asked.on("pageerror", (error) => { throw error; });
  await asked.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    localStorage.setItem("nur.setup", "1"); // not a new install
    window.place = "camera";
    const names = ["get", "set", "openRequest", "publish", "systemBars", "support", "listen", "stopListening", "speak", "silence"];
    const methods = [...names.map((name) => ({ name, rtype: "promise" })), { name: "addListener", rtype: "callback" }, { name: "removeListener", rtype: "callback" }];
    window.Capacitor = {
      PluginHeaders: ["Preferences", "PrayerBridge", "QuranVoice"].map((name) => ({ name, methods })),
      nativeCallback(plugin, name, options, callback) {
        if (options.eventName === "openRequest") window.askAgain = (place) => { window.place = place; callback({}); };
        return Promise.resolve("1");
      },
      nativePromise(plugin, name) {
        if (name === "openRequest") { const { place } = window; window.place = ""; return Promise.resolve({ place }); }
        if (name === "support") return Promise.resolve({ listen: true, speak: true });
        if (name === "listen") window.hearing = true;
        return Promise.resolve({ value: null });
      },
    };
  });
  await asked.goto(url);
  await asked.getByRole("dialog", { name: "Live camera" }).waitFor();
  await asked.getByRole("button", { name: "Close camera" }).click();
  await asked.getByRole("button", { name: "Hadith", exact: true }).click();
  await asked.evaluate(() => window.askAgain("glasses"));
  await asked.getByRole("dialog", { name: "Glasses view" }).waitFor();
  await asked.waitForFunction(() => window.hearing);
  console.log("Live translation, glasses and assistant checks passed");
} finally {
  await browser.close();
  await server.close();
}
