import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { findTopic, topics } from "./topic-guide.js";
import { authority, bestQuote, clarify, mishkatGrade, parse, repair, sentences, smartSearch } from "./smart-rank.js";

const file = (path) => new URL("./public/" + path, import.meta.url);
const unpack = (path) => JSON.parse(gunzipSync(readFileSync(file(path))));
const installed = existsSync(file("research/bounds.bin")) && existsSync(file("hybrid/refs.bin"));
const read = async (key) => unpack("research/" + key + ".bin");
const topicOf = (query) => findTopic(parse(query), query)?.title;

test("questions find their topic in several languages", () => {
  assert.equal(topicOf("Can I shorten my prayers while travelling?"), "Shortening prayer on a journey");
  assert.equal(topicOf("سفر میں نماز قصر"), "Shortening prayer on a journey");
  assert.equal(topicOf("sabr"), "Patience");
  assert.notEqual(topicOf("can I pray isha together with my family"), "Combining two prayers");
  assert.equal(topicOf("quantum physics"), undefined);
});

test("gradings decide which hadith are preferred", () => {
  assert.equal(authority("Sahih al-Bukhari · 1").grade, "Sahih");
  assert.match(authority("Sunan Abi Dawud · 1", "Al-Albani — Daif · Zubair Ali Zai — Daif").grade, /weak/);
  assert.equal(authority("Jami at-Tirmidhi · 1", "Al-Albani — Hasan").grade, "Al-Albani: Hasan");
  // A grading copied from al-Albani is not counted or shown as a second one.
  assert.equal(authority("Sunan Abi Dawud · 969", "Al-Albani — Daif · Muhammad Muhyi Al-Din Abdul Hamid — Sahih").grade, "Graded weak · Al-Albani: Daif");
  assert.equal(authority("Musnad Ahmad · §1", "OpenITI · Digital section").grade, "");
});

test("quotations are exact text from the source", () => {
  const body = "Narrated Someone: A long opening sentence about another matter that is not relevant at all. " +
    "The strong person is the one who controls himself when he is angry, not the one who overcomes others.";
  const quote = bestQuote(body, parse("controlling anger"), "en").text;
  assert.ok(body.includes(quote) && quote.startsWith("The strong"));
  assert.ok(sentences(body, "en").every((sentence) => body.includes(sentence)));
});

test("every key reference exists and is about its topic", { skip: !installed && "library not built" }, () => {
  const verses = JSON.parse(readFileSync(file("quran/verses.json")));
  const refs = unpack("hybrid/refs.bin");
  assert.equal(verses.length, 114);
  assert.equal(verses.flat().length, 6236);
  for (const topic of topics) {
    for (const ref of topic.quran) {
      const [surah, ayah] = ref.split(":").map(Number);
      const text = verses[surah - 1]?.[ayah - 1]?.[1].toLowerCase() || "";
      assert.ok(topic.phrases.some((phrase) => text.includes(phrase)), topic.title + " " + ref);
    }
    for (const ref of topic.hadith) {
      const [book, number] = ref.split(":");
      assert.ok(refs[book]?.some((entry) => entry[1] === number), topic.title + " " + ref);
    }
  }
});

test("answers cite the right verse and never lead with a weak hadith", { skip: !installed && "library not built" }, async () => {
  for (const [query, expected] of [
    ["Is alcohol haram?", "5:90"], ["What if there is no water for ablution?", "4:43"],
    ["splitting of the moon", "54:1"], ["والدین کے حقوق", "17:23"],
  ]) {
    const { answer } = await smartSearch({ query, read, meaning: { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 } });
    assert.ok(answer.points.some((point) => point.source === "Quran · " + expected), query);
    assert.ok(answer.points.every((point) => !/weak/.test(point.grade)));
  }
});

test("answers stay on the question or say there is none", { skip: !installed && "library not built" }, async () => {
  const refs = unpack("hybrid/refs.bin");
  const meaning = { refs, nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query, read, meaning })).answer.points;
  assert.deepEqual(await ask("how do I cook pasta"), []);
  assert.deepEqual((await ask("is music haram")).map((p) => p.source), ["Quran · 31:6", "Sahih al-Bukhari · 5590"]);
  assert.match((await ask("how to do wudu"))[0].quote, /wash your faces/);
  assert.ok((await ask("rights of parents")).some((p) => p.source === "Quran · 17:23"));
  assert.ok((await ask("Can I shorten my prayers while travelling?")).some((p) => p.source === "Sahih al-Bukhari · 1090"));
});

test("counting questions get their fact, and other questions do not", () => {
  const fact = (query) => findTopic(parse(query), query)?.fact || "";
  for (const query of ["how many prophets", "How many prophets are there in Islam?", "how many prophet are there",
    "how many prophets are mentioned in the Quran", "names of the prophets", "kitne nabi hain", "کتنے نبی ہیں", "كم عدد الأنبياء"])
    assert.match(fact(query), /names 25 prophets/, query);
  assert.match(fact("who was the first prophet"), /Adam/);
  assert.match(fact("last prophet"), /last prophet/);
  assert.match(fact("how many surahs are in the quran"), /114/);
  assert.match(fact("how many ayahs in quran"), /6,236/);
  assert.match(fact("how many juz"), /30/);
  assert.match(fact("how many times do we pray in a day"), /Five/);
  assert.match(fact("how many rakats in fajr"), /Fajr 2/);
  assert.match(fact("how many angels"), /Only Allah/);
  for (const query of ["how many wives did the prophet have", "how many children did the prophet have", "last sermon of the prophet",
    "how many hajj did the prophet perform", "names of the prophet", "how many prophets were killed", "how many verses in surah baqarah",
    "prayer times", "how many rakats in taraweeh", "first revelation to the prophet", "how many wives allowed"])
    assert.equal(fact(query), "", query);
});

test("rakat questions get their number, in many spellings and only for the prayer asked about", { skip: !installed && "library not built" }, async () => {
  const meaning = { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query: await repair(query, read), read, meaning })).answer;
  for (const [expected, sources, ...queries] of [
    [/^The Friday prayer is 2 .*Witr is an odd number/, /Nasa’i · 1420/, "how many rakat for jumma or witr", "how many rka t for jumma or witr"],
    [/^The Friday prayer is 2 .*Dhuhr instead/, /Nasa’i · 1420/, "how many rakat for jumma", "jumma rakats", "how many rak'ahs in jumu'ah", "jumma ki namaz kitni rakat hai", "جمعہ کی کتنی رکعتیں ہیں"],
    [/^Witr is an odd number/, /Dawud · 1422/, "how many rakath in witr", "witr mein kitni rakat hain", "وتر کی کتنی رکعت ہے", "كم عدد ركعات الوتر"],
    [/Isha 4 rakats\. The Friday prayer .*Witr is an odd/, /Dawud · 1422/, "how many rakats in isha and witr"],
    [/^Each Eid prayer is 2/, /Bukhari · 964/i, "how many rakats in eid prayer"],
    [/no fixed number/, /Bukhari · 990/, "how many rakats in tahajjud"],
    [/12 Sunnah rakats/, /Tirmidhi · 415/, "how many sunnah rakats in fajr"],
    [/has no rakats/, /Bukhari · 1334/, "how many rakats for janazah"],
    [/shortened to 2/, /Bukhari · 350/, "isha rakats", "how many rakats when travelling"],
    [/after midday/, /Bukhari · 904/, "when is jumma prayer"],
    [/duty for men/, /Dawud · 1067/, "is jumma obligatory for women"],
    [/pray the 4 rakats of Dhuhr/, /Majah · 1123/, "I missed jumma"],
    [/schools differ/, /Nasa’i · 1676/, "is witr obligatory", "is witr wajib or sunnah"],
  ]) for (const query of queries) {
    const { fact, points } = await ask(query);
    assert.match(fact, expected, query);
    assert.match(points.map(({ source }) => source).join(), sources, query);
  }
  for (const query of ["i forgot how many rakats i prayed", "how many rakat did i miss", "what to recite in witr", "can I skip jumma for work"])
    assert.doesNotMatch((await ask(query)).fact || "", /rakats|midday/, query);
});

test("a question about mortgages quotes the sources on interest and nothing about pawning", { skip: !installed && "library not built" }, async () => {
  const meaning = { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 };
  const sources = ["Quran · 2:275", "Quran · 2:278", "Quran · 3:130", "Sahih Muslim · 4093"];
  for (const query of ["mortgage is halala?", "is mortgage halal?", "Is it haram to take a mortgage to buy a house?"]) {
    const { answer } = await smartSearch({ query, read, meaning });
    assert.match(answer.fact, /do not mention modern mortgages/, query);
    assert.deepEqual(answer.points.map((point) => point.source), sources, query);
  }
  const loan = (await smartSearch({ query: "is interest on a home loan haram?", read, meaning })).answer;
  assert.deepEqual(loan.points.filter(({ kind }) => kind !== "Tafsir").map((point) => point.source), sources);
});

test("a fact is shown with only its own references", { skip: !installed && "library not built" }, async () => {
  const meaning = { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query, read, meaning })).answer;
  const prophets = await ask("how many prophets");
  assert.deepEqual(prophets.points.map((point) => point.source), ["Quran · 4:164", "Quran · 40:78"]);
  assert.match((await ask("who was the first prophet")).points.at(-1).quote, /first amongst/);
  assert.match((await ask("last prophet")).points.at(-1).quote, /last of the Prophets/);
  assert.match((await ask("how many prayers a day")).points[0].quote, /five times/);
  assert.deepEqual((await ask("how many surahs")).points, []);
});

test("a missed Isha is not taken for the Prophet Isa, and gets a direct answer", { skip: !installed && "library not built" }, async () => {
  const meaning = { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query, read, meaning })).answer;
  for (const query of ["i missed my isa salah now it is passed midnight can i do it ?", "can I pray isha after midnight"]) {
    const { fact, points } = await ask(query);
    assert.match(fact, /still pray it now/, query);
    assert.deepEqual(points.map((point) => point.source), ["Quran · 4:103", "Sahih Muslim · 1385", "Sahih Muslim · 1569"], query);
  }
  for (const query of ["I overslept fajr", "missed prayer", "meri isha ki namaz reh gayi"]) assert.match((await ask(query)).fact, /as soon as you remember/, query);
  assert.match((await ask("who was isa")).fact, /prophet/);
  assert.match((await ask("Should I pray isha before midnight")).fact, /^One hadith/);
  assert.equal(clarify("miracles in prophet isa time"), "miracles in prophet isa time");
  assert.equal(clarify("what did the prophet say about isa prayer"), "what did the prophet say about isha prayer");
  assert.doesNotMatch((await ask("did isa pray")).fact, /midnight|remember/);
});

test("questions about modern life get sources that fit, or no answer", { skip: !installed && "library not built" }, async () => {
  const meaning = { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 };
  const ask = async (query) => (await smartSearch({ query, read, meaning })).answer;
  const sources = async (query) => (await ask(query)).points.map((point) => point.source);
  for (const query of ["is smoking haram", "is vaping allowed", "can I smoke cigarettes", "can I smoke", "smoke haram"]) assert.deepEqual(await sources(query), ["Quran · 2:195", "Quran · 4:29", "Sunan Ibn Majah · 2340"], query);
  for (const query of ["can women work", "can a woman have a job", "is my wife allowed to work outside home"]) assert.deepEqual(await sources(query), ["Quran · 4:32", "Quran · 28:23", "Sahih al-Bukhari · 5224"], query);
  for (const query of ["can I keep a dog", "is dog allowed at home"]) assert.deepEqual(await sources(query), ["Quran · 5:4", "Sahih al-Bukhari · 2322", "Sahih al-Bukhari · 172"], query);
  assert.deepEqual(await sources("tattoo allowed"), ["Sahih al-Bukhari · 5347"]);
  // The word is in the library, but nothing there says whether it is allowed.
  assert.equal((await ask("is smoke allowed in the room")).fact, "");
  for (const query of ["smoke", "smoke in the quran"]) assert.match((await sources(query)).join(), /44:10/, query);
});

test("a misspelt word is repaired only when the library never uses it", { skip: !installed && "library not built" }, async () => {
  for (const [typed, meant] of [["what time till i can pary isha", "pray"], ["i missed fajar what to do", "fajr"], ["what is tahajud time", "tahajjud"], ["can i fast when i am travling", "travell?ing"], ["what does quran say about parants", "parents"]])
    assert.match(await repair(typed, read), new RegExp("\\b" + meant + "\\b"), typed);
  for (const query of ["who is the president of france", "how do i cook pasta", "who was prophet yusuf", "namaz ka tarika", "when does asr end", "isha kab tak parh sakte hain", "fajr ka waqt kab khatam hota hai"])
    assert.equal(await repair(query, read), query);
});

test("everyday questions point at the passage that answers them", { skip: !installed && "library not built" }, async () => {
  for (const [query, source, words] of [
    ["when does fajr end", "Sahih Muslim · 1385", /pray Fajr/], ["till what time can i pray fajr", "Sahih Muslim · 1385", /pray Fajr/], ["fajr ka waqt kab khatam hota hai", "Sahih Muslim · 1385", /pray Fajr/],
    ["until when can i pray maghrib", "Sahih Muslim · 1385", /twilight/],
    ["what breaks wudu", "Sahih al-Bukhari · 135", /Hadath/], ["can i pray without wudu", "Sahih al-Bukhari · 135", /not accepted/],
    ["can women pray during periods", "Sahih al-Bukhari · 331", /Give up the prayer/], ["how to pray janazah", "Sahih al-Bukhari · 1333", /four Takbirs/],
    ["what to say when someone dies", "Quran · 2:156", /We belong/],
    ["can i pray dhuhr and asr together", "Sahih al-Bukhari · 1107", /together on journeys/], ["can i pray dhuhr and asr together", "Sahih Muslim · 1629", /without being in a state of fear/],
    ["can I combine two prayers", "Quran · 4:103", /specific times/], ["combining prayers while travelling", "Sahih al-Bukhari · 1107", /together/],
    ["jam zuhr asr", "Sahih al-Bukhari · 1107", /together/], ["maghrib aur isha ek sath", "Sahih al-Bukhari · 1107", /together/],
  ]) {
    const { answer } = await smartSearch({ query, read, meaning: { refs: unpack("hybrid/refs.bin"), nearest: {}, similarity: () => 0 } });
    assert.match(answer.points.find((point) => point.source === source)?.quote || "", words, query);
  }
});

test("a Mishkat hadith carries its own grade", () => {
  const body = "1 -\n\n[1] (صحيح)\n\nالحديث الأول هنا\n\n2 -\n\n[2] (موضوع)\n\nالحديث الثاني هنا";
  assert.equal(authority("Mishkat al-Masabih · §1", mishkatGrade("Mishkat al-Masabih · §1", body, "الحديث الثاني هنا")).weight, -0.8);
  assert.equal(authority("Mishkat al-Masabih · §1", mishkatGrade("Mishkat al-Masabih · §1", body, "الحديث الأول هنا")).weight, 0.85);
});
