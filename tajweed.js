// Tajweed rules for the reading of Hafs from Asim, the reading of the packaged Quran text.
// The rules are centuries old. The wording, order and choice of examples were made for IlmShelf.
// Examples: "surah:ayah Arabic=how it is read", with [ ] around the letters the rule is about.
// After a semicolon comes a note, which is translated in lesson-urdu.js.
// lessons.test.js checks each one against the Quran text, and against the packaged Tajweed data where it has the rule.

const pick = (list) => list.split(" ");
const examples = (text) => text.split(" | ").map((part) => {
  const [, surah, ayah, ar, say, note] = part.match(/^(\d+):(\d+) ([^=]+)=([^;]*);?(.*)$/);
  return { surah: +surah, ayah: +ayah, ar, say, note };
});
const cells = (list) => list.split(" ").map((ar) => ({ ar }));
const letters = (rows) => rows.map(([list, say]) => ({ title: say, cells: cells(list) }));

/** What happens to a nun sakin or tanwin, and to a mim sakin, before each letter. */
const clear = pick("ء ه ع ح غ خ"), hum = pick("ي ن م و"), plain = pick("ل ر");
export const alphabet = pick("ء ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي");
export const afterNun = (letter) =>
  clear.includes(letter) ? ["Izhar", "Say the n clearly.", ""]
  : hum.includes(letter) ? ["Idgham with ghunnah", "Merge the n into the next letter and hum for two counts. Inside one word, keep the n clear.", "merge"]
  : plain.includes(letter) ? ["Idgham without ghunnah", "Merge the n into the next letter. No hum.", "merge"]
  : letter === "ب" ? ["Iqlab", "Change the n into a soft m and hum for two counts.", "nasal"]
  : ["Ikhfa", "Hide the n: hum for two counts, ready for the next letter.", "nasal"];
export const afterMim = (letter) =>
  letter === "م" ? ["Idgham shafawi", "Merge the two mims and hum for two counts.", "merge"]
  : letter === "ب" ? ["Ikhfa shafawi", "Close the lips lightly and hum for two counts.", "nasal"]
  : ["Izhar shafawi", "Say the m clearly, with no extra hum.", ""];

/** `rule` names the packaged Tajweed data, `tone` is its colour in the reader, `ask` puts the examples in the practice. */
export const tajweed = [
  { title: "Where letters are said", goal: "Know the five places sounds come from.",
    notes: ["Each letter has its own place. When the place is right, similar letters stop sounding the same.", "The empty space of the mouth and throat carries the long vowels: aa, ee and oo.", "The nose carries the hum called ghunnah."],
    groups: letters([["ء ه", "Deep in the throat"], ["ع ح", "Middle of the throat"], ["غ خ", "Top of the throat"], ["ق ك", "Back of the tongue"], ["ج ش ي", "Middle of the tongue"], ["ض", "Side of the tongue, against the upper back teeth"], ["ل ن ر", "Tip of the tongue, at the gum"], ["ط د ت", "Tip of the tongue, at the root of the upper front teeth"], ["ص ز س", "Tip of the tongue, close behind the front teeth"], ["ظ ذ ث", "Tip of the tongue, at the edge of the upper front teeth"], ["ف ب م و", "Lips"]]) },
  { title: "Heavy letters", goal: "Fill the mouth for seven letters.",
    notes: ["Raise the back of the tongue towards the roof of the mouth. This is called tafkhim.", "An alif follows the letter before it: heavy after a heavy letter, light after a light one."],
    groups: [{ cells: cells("خ ص ض غ ط ق ظ") }],
    examples: "1:7 ٱلۡمَ[غۡضُ]وبِ=al-maghḍūb | 112:2 ٱل[صَّ]مَدُ=aṣ-ṣamad | 113:2 [خَ]لَ[قَ]=khalaq | 1:6 ٱلۡمُسۡتَ[قِ]يمَ=al-mustaqīm" },
  { title: "Heavy and light ra", goal: "Choose how to say ر from its vowel.",
    notes: ["Heavy with a fathah or dammah. Light with a kasrah.", "With a sukun, look at the vowel before it: heavy after a fathah or dammah, light after a kasrah that belongs to the word.", "If a heavy letter that has no kasrah follows it in the same word, it stays heavy even after a kasrah."],
    examples: "1:2 [رَ]بِّ=;heavy | 106:2 [رِ]حۡلَةَ=;light | 79:17 فِ[رۡ]عَوۡنَ=;light, after a kasrah | 108:2 وَٱنۡحَ[رۡ]=;heavy, after a fathah | 78:21 مِ[رۡ]صَادٗا=;heavy, before ص" },
  { title: "The name Allah", goal: "Make its lam heavy or light.",
    notes: ["Heavy after a fathah or dammah. Light after a kasrah.", "In every other word, lam is light."],
    examples: "112:1 هُوَ ٱل[لَّ]هُ=;heavy, after a fathah | 110:1 نَصۡرُ ٱل[لَّ]هِ=;heavy, after a dammah | 1:1 بِسۡمِ ٱل[لَّ]هِ=;light, after a kasrah | 1:2 لِ[لَّ]هِ=;light, after a kasrah" },
  { title: "Qalqalah", goal: "Give five letters a light echo.", rule: "qalaqah", tone: "echo", ask: true,
    notes: ["When one of these letters has a sukun, release it with a small bounce. Do not add a vowel.", "It is stronger when you stop on the letter, and strongest when that letter is doubled."],
    groups: [{ cells: cells("ق ط ب ج د") }],
    examples: "105:2 يَ[جۡ]عَلۡ=yajʿal | 106:4 أَ[طۡ]عَمَهُم=aṭʿamahum | 97:1 ٱلۡقَ[دۡ]رِ=al-qadr | 112:3 يَلِ[دۡ]=yalid;stronger when you stop | 111:1 وَتَ[بَّ]=watabb;strongest when you stop" },
  { title: "Izhar: a clear n", goal: "Say the n plainly before six throat letters.", ask: true,
    notes: ["This lesson and the next ones are about a nun with a sukun, and about tanwin, which ends in the same n sound. The letter after it decides the rule.", "Before a throat letter, say the n clearly and move on. Do not hold it."],
    groups: [{ cells: clear.map((ar) => ({ ar })) }],
    examples: "1:7 أَ[نۡعَ]مۡتَ=anʿamta | 97:3 مِّ[نۡ] [أَ]لۡفِ=min alfi | 106:4 مِّ[نۡ] [خَ]وۡفِۭ=min khawf | 101:11 نَا[رٌ] [حَ]امِيَةُۢ=nārun ḥāmiyah | 108:2 وَٱ[نۡحَ]رۡ=wanḥar" },
  { title: "Idgham with ghunnah", goal: "Merge the n and hum.", rule: "idgham_ghunnah", tone: "merge", counts: "2 counts", ask: true,
    notes: ["Before these four letters the n goes into the next letter, with a hum held for two counts.", "This happens only between two words. In a few words the n and the letter meet inside the word, and there the n stays clear: ٱلدُّنۡيَا، بُنۡيَٰنٞ، صِنۡوَانٞ، قِنۡوَانٞ."],
    groups: [{ cells: hum.map((ar) => ({ ar })) }],
    examples: "99:7 فَمَ[ن] [يَ]عۡمَلۡ=famay-yaʿmal | 111:1 لَهَ[بٖ] [وَ]تَبَّ=lahabiw-watabb | 111:5 حَبۡ[لٞ] [مِّ]ن=ḥablum-min | 92:19 مِ[ن] [نِّ]عۡمَةٖ=min-niʿmah" },
  { title: "Idgham without ghunnah", goal: "Merge the n with no hum.", rule: "idgham_wo_ghunnah", tone: "merge", ask: true,
    notes: ["Before ل and ر the n disappears into the next letter. Nothing is heard through the nose."],
    groups: [{ cells: plain.map((ar) => ({ ar })) }],
    examples: "112:4 يَكُ[ن] [لَّ]هُۥ=yakul-lahū | 104:1 وَيۡ[لٞ] [لِّ]كُلِّ=waylul-likulli | 96:7 أَ[ن] [رَّ]ءَاهُ=ar-raʾāh | 101:7 عِيشَ[ةٖ] [رَّ]اضِيَةٖ=ʿīshatir-rāḍiyah" },
  { title: "Iqlab: n becomes m", goal: "Change the n into a soft m before ب.", rule: "iqlab", tone: "nasal", counts: "2 counts", ask: true,
    notes: ["Close the lips lightly for the m, hum for two counts, then open them for the ب.", "The Quran text helps you: it writes a small م here."],
    examples: "98:4 مِ[نۢ] [بَ]عۡدِ=mim baʿdi | 104:4 لَيُ[نۢبَ]ذَنَّ=layumbadhanna | 80:16 كِرَا[مِۭ] [بَ]رَرَةٖ=kirāmim bararah | 96:15 لَنَسۡفَ[عَۢا] [بِ]ٱلنَّاصِيَةِ=lanasfaʿam bin-nāṣiyah" },
  { title: "Ikhfa: a hidden n", goal: "Hum the n before the other fifteen letters.", rule: "ikhafa", tone: "nasal", counts: "2 counts", ask: true,
    notes: ["Do not press the tongue for a full n, and do not merge it. Hum through the nose for two counts while the mouth gets ready for the next letter.", "The hum is heavy before ص ض ط ظ ق and light before the others."],
    groups: [{ cells: alphabet.filter((letter) => afterNun(letter)[0] === "Ikhfa").map((ar) => ({ ar })) }],
    examples: "114:4 مِ[ن] [شَ]رِّ=min sharri | 109:3 أَ[نتُ]مۡ=antum | 103:2 ٱلۡإِ[نسَٰ]نَ=al-insān | 105:4 مِّ[ن] [سِ]جِّيلٖ=min sijjīl | 98:3 كُتُ[بٞ] [قَ]يِّمَةٞ=kutubun qayyimah;a heavy hum" },
  { title: "Find the rule", goal: "Tap the next letter and see what the n or m does.", finder: true,
    notes: ["Use this while you read. Look at the letter after a nun or mim with a sukun, or after tanwin."] },
  { title: "Mim with a sukun", goal: "Know its three rules.",
    notes: ["Before ب: ikhfa shafawi. Close the lips lightly and hum for two counts.", "Before م: idgham shafawi. Merge the two and hum for two counts.", "Before every other letter: izhar shafawi. Say the m clearly. Take care before و and ف, where it is easily blurred."],
    parts: [
      { title: "Ikhfa shafawi", rule: "ikhafa_shafawi", tone: "nasal", ask: true, examples: "105:4 تَرۡمِيهِ[م] [بِ]حِجَارَةٖ=tarmīhim biḥijārah | 100:11 رَبَّهُ[م] [بِ]هِمۡ=rabbahum bihim | 96:14 يَعۡلَ[م] [بِ]أَنَّ=yaʿlam biʾanna" },
      { title: "Idgham shafawi", rule: "idgham_shafawi", tone: "merge", ask: true, examples: "106:4 أَطۡعَمَهُ[م] [مِّ]ن=aṭʿamahum-min | 104:8 عَلَيۡهِ[م] [مُّ]ؤۡصَدَةٞ=ʿalayhim-muʾṣadah | 83:4 أَنَّهُ[م] [مَّ]بۡعُوثُونَ=annahum-mabʿūthūn" },
      { title: "Izhar shafawi", ask: true, examples: "109:6 لَكُ[مۡ] [دِ]ينُكُمۡ=lakum dīnukum | 1:7 عَلَيۡهِ[مۡ] [وَ]لَا=ʿalayhim walā | 105:1 أَلَ[مۡ] [تَ]رَ=alam tara" },
    ] },
  { title: "Doubled nun and mim", goal: "Always hum for two counts.", rule: "ghunnah", tone: "nasal", counts: "2 counts", ask: true, name: "Ghunnah",
    notes: ["When ن or م has a shaddah, hold it through the nose for two counts, wherever it is in the word."],
    examples: "114:1 ٱل[نَّ]اسِ=an-nās | 108:1 إِ[نَّ]آ=innā | 102:4 ثُ[مَّ]=thumma | 101:6 فَأَ[مَّ]ا=faʾammā" },
  { title: "The lam of “al”", goal: "Say it or hide it.",
    notes: ["Before fourteen letters the lam is silent and the next letter is doubled. These are the sun letters.", "Before the other fourteen, the moon letters, say the lam clearly."],
    parts: [
      { title: "Sun letters: silent lam", rule: "laam_shamsiyah", tone: "silent", ask: true, examples: "1:4 ٱ[ل]دِّينِ=ad-dīn | 91:1 وَٱ[ل]شَّمۡسِ=wash-shams | 95:1 وَٱ[ل]تِّينِ=wat-tīn" },
      { title: "Moon letters: clear lam", ask: true, examples: "1:2 ٱ[لۡ]حَمۡدُ=al-ḥamd | 108:1 ٱ[لۡ]كَوۡثَرَ=al-kawthar | 113:1 ٱ[لۡ]فَلَقِ=al-falaq" },
    ] },
  { title: "The joining alif", goal: "Say it only when you start with it.", tone: "silent",
    notes: ["ٱ is silent when you join it to the word before it.", "Starting with “al”: say “a”.", "Starting with a verb: say “u” if its third letter has a dammah that belongs to it, and “i” otherwise.", "When tanwin comes just before ٱ, join them with a short “i”: the n becomes “ni”. Some prints show a small nun there."],
    examples: "1:2 [ٱ]لۡحَمۡدُ=al-;starting | 1:6 [ٱ]هۡدِنَا=ihdinā;starting | 96:1 [ٱ]قۡرَأۡ=iqraʾ;starting | 2:21 [ٱ]عۡبُدُواْ=uʿbudū;starting | 110:1 نَصۡرُ [ٱ]للَّهِ=naṣrullāh;joined | 2:180 خَيۡ[رًا] [ٱ]لۡوَصِيَّةُ=khayrani-l-waṣiyyah;joined" },
  { title: "Close letters that merge", goal: "Merge a letter with a sukun into its neighbour.", tone: "merge",
    notes: ["When two of the same letter meet and the first has a sukun, read them as one doubled letter. A long waw or ya is not merged.", "Some letters from the same or a close place merge too. The shaddah on the second letter shows it.", "ط before ت merges only partly: keep the heaviness of the ط, then say the ت."],
    parts: [
      { title: "The same letter", examples: "2:16 رَبِحَ[ت] [تِّ]جَٰرَتُهُمۡ=rabiḥat-tijāratuhum" },
      { title: "The same place", examples: "2:256 قَ[د] [تَّ]بَيَّنَ=qat-tabayyan | 109:4 عَبَ[دتُّ]مۡ=ʿabattum | 3:72 وَقَالَ[ت] [طَّ]آئِفَةٞ=waqālaṭ-ṭāʾifah | 4:64 إِ[ذ] [ظَّ]لَمُوٓاْ=iẓ-ẓalamū | 11:42 ٱرۡكَ[ب] [مَّ]عَنَا=irkam-maʿanā | 5:28 بَسَ[طتَ]=basaṭta;partly merged" },
      { title: "A close place", examples: "23:93 قُ[ل] [رَّ]بِّ=qur-rabbi | 77:20 نَخۡلُ[قكُّ]م=nakhlukkum" },
    ] },
  { title: "Natural stretch", goal: "Hold a long vowel for two counts.", rule: "madda_normal", tone: "length", counts: "2 counts", ask: true, name: "Natural madd",
    notes: ["Alif after a fathah, waw after a dammah and ya after a kasrah are long. Hold them for two counts when no hamza or sukun follows.", "The small upright alif, small waw and small ya are read the same way."],
    examples: "1:4 [مَٰ]لِكِ=māliki | 107:2 فَ[ذَٰ]لِكَ=fadhālika | 109:3 [عَٰ]بِدُونَ=ʿābidūn | 100:7 [ذَٰ]لِكَ=dhālika" },
  { title: "Stretch before a hamza", goal: "Hold it for four or five counts.", rule: "madda_obligatory", tone: "length", counts: "4 or 5 counts",
    notes: ["Hamza in the same word: always four or five counts.", "Hamza at the start of the next word: also four or five here. Another way of reading Hafs holds it for two.", "Choose one length and keep it through your whole recitation."],
    parts: [
      { title: "In the same word", rule: "madda_obligatory", tone: "length", ask: true, name: "Connected madd", examples: "110:1 [جَآ]ءَ=jāʾa | 91:5 وَٱلسَّ[مَآ]ءِ=was-samāʾ | 97:4 ٱلۡمَ[لَٰٓ]ئِكَةُ=al-malāʾikah" },
      { title: "In the next word", rule: "madda_obligatory", tone: "length", ask: true, name: "Separated madd", examples: "108:1 إِ[نَّآ] أَعۡطَيۡنَٰكَ=innā aʿṭaynāka | 109:2 [لَآ] أَعۡبُدُ=lā aʿbudu | 104:3 مَالَ[هُۥٓ] أَخۡلَدَهُۥ=mālahū akhladah" },
    ] },
  { title: "Stretch when you stop", goal: "Hold two, four or six counts at the end.", rule: "madda_permissible", tone: "length", counts: "2, 4 or 6 counts", ask: true, name: "Madd for stopping",
    notes: ["When you stop, the last letter loses its vowel. A long vowel just before it may be held for two, four or six counts.", "The soft “aw” and “ay” can be held the same way, only when you stop.", "Keep to one length."],
    examples: "1:2 ٱلۡعَٰلَ[مِي]نَ=al-ʿālamīn | 1:5 نَسۡتَ[عِي]نُ=nastaʿīn | 107:7 ٱلۡمَا[عُو]نَ=al-māʿūn | 106:1 قُ[رَيۡ]شٍ=quraysh | 106:3 ٱلۡ[بَيۡ]تِ=al-bayt" },
  { title: "The six-count stretch", goal: "Hold it before a fixed sukun or shaddah.", rule: "madda_necessary", tone: "length", counts: "6 counts", ask: true, name: "Necessary madd",
    notes: ["When a letter with a permanent sukun or a shaddah follows a long vowel in the same word, hold the vowel for six counts.", "The opening letters of some surahs with a wave above them are held for six too. The ʿayn in 19:1 and 42:2 may be four or six."],
    examples: "1:7 ٱل[ضَّآ]لِّينَ=aḍ-ḍāllīn | 80:33 ٱل[صَّآ]خَّةُ=aṣ-ṣākhkhah | 79:34 ٱل[طَّآ]مَّةُ=aṭ-ṭāmmah | 2:1 ا[لٓمٓ]=alif lām mīm" },
  { title: "The “his” ending", goal: "Stretch ه between two vowels.", tone: "length",
    notes: ["When the ه that means “him” or “his” has a vowel on both sides, make its vowel long: two counts. A small waw or ya shows it.", "If a hamza follows, hold it for four or five.", "Do not stretch it after or before a sukun, or when you stop on it. Two places differ, and the Quran text shows both: 39:7 is short, 25:69 is long."],
    examples: "112:4 لَّ[هُۥ] كُفُوًا=lahū;2 counts | 104:3 مَالَ[هُۥٓ] أَخۡلَدَهُۥ=mālahū;4 or 5 counts | 2:2 فِي[هِۛ]=fīhi;short | 39:7 يَرۡضَ[هُ] لَكُمۡ=yarḍahu;short | 25:69 فِي[هِۦ] مُهَانًا=fīhī;long" },
  { title: "How to stop", goal: "End a word correctly.",
    notes: ["Drop the last short vowel, or the “in” or “un” of tanwin, and stop on a sukun.", "The “an” of tanwin becomes a long “ā” for two counts.", "ة becomes a soft h.", "Stop where the meaning is complete. If you run out of breath earlier, go back a word or two and join again."],
    examples: "1:2 ٱلۡعَٰلَمِي[نَ]=al-ʿālamīn | 112:1 أَحَ[دٌ]=aḥad | 110:3 تَوَّا[بَۢا]=tawwābā | 101:11 حَامِيَ[ةُۢ]=ḥāmiyah" },
  { title: "Special places", goal: "Learn the few words with their own reading.",
    notes: ["These need to be heard. Ask a teacher to read them to you."],
    parts: [
      { title: "A short pause without a breath", examples: "18:1 عِوَ[جَاۜ]=;pause, then read on | 36:52 مَّرۡقَدِ[نَاۜۗ]=;pause, then read on | 75:27 مَ[نۡۜ] رَاقٖ=;pause, so the n is not merged | 83:14 بَ[لۡۜ] رَانَ=;pause, so the l is not merged" },
      { title: "One word each", examples: "11:41 مَجۡ[ر۪ىٰ]هَا=;the “ā” leans towards “ē” | 12:11 تَأۡمَ۬[نَّ]ا=;round the lips silently during the n | 41:44 ءَا۬[عۡ]جَمِيّٞ=;soften the second hamza" },
      { title: "A small س: read s, not ṣ", examples: "2:245 وَيَبۡ[صُۜ]طُ=wayabsuṭu | 7:69 بَ[صۜۡ]طَةٗ=basṭah" },
      { title: "An alif you do not read on", examples: "109:4 أَ[نَا۠]=;ana when you read on, anā when you stop" },
    ] },
  { title: "Name the rule", goal: "Practise with words from the Quran.", quiz: true, notes: ["Look at the coloured letters and choose the rule."] },
].map((lesson) => ({
  ...lesson,
  examples: lesson.examples && examples(lesson.examples),
  parts: lesson.parts?.map((part) => ({ ...part, examples: examples(part.examples) })),
}));

/** Lesson parts that have examples. */
export const taught = tajweed.flatMap((lesson) => lesson.parts?.map((part) => ({ tone: lesson.tone, ...part })) || (lesson.examples ? [lesson] : []));
/** Practice questions: an example and the name of its rule. */
export const questions = taught.filter(({ ask }) => ask).flatMap(({ title, name, tone, examples }) => examples.map((example) => ({ ...example, tone, answer: name || title.split(":")[0] })));
