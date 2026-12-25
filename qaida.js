// Qaida: reading the Arabic script step by step, in the order qaidas traditionally teach it.
// The notes, drills and choice of words were made for IlmShelf. Nothing is copied from a printed edition.
// Every word and phrase in `words` is spelled as in the packaged Quran text; qaida.test.js checks this.

const letterRows = `ا|Alif|carries a vowel, or makes a long “aa”
ب|Ba|b
ت|Ta|t, soft
ث|Tha|th as in “think”
ج|Jim|j
ح|Ḥa|a strong, breathy h from the throat
خ|Kha|kh as in Scottish “loch”
د|Dal|d, soft
ذ|Dhal|th as in “this”
ر|Ra|r, lightly rolled
ز|Zay|z
س|Sin|s
ش|Shin|sh
ص|Ṣad|a heavy s
ض|Ḍad|a heavy d from the side of the tongue
ط|Ṭa|a heavy t
ظ|Ẓa|a heavy th as in “this”
ع|ʿAyn|a squeeze in the throat, no English match
غ|Ghayn|gh, like a gargled r
ف|Fa|f
ق|Qaf|a deep k from the back of the throat
ك|Kaf|k
ل|Lam|l
م|Mim|m
ن|Nun|n
ه|Ha|h as in “hat”
و|Waw|w, or a long “oo”
ي|Ya|y, or a long “ee”`.split("\n").map((row) => row.split("|"));
export const letters = letterRows.map(([letter, name, sound]) => ({ ar: letter, say: name, more: sound }));

const sounds = { ب: "b", ت: "t", ث: "th", ج: "j", ح: "ḥ", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y" };
const consonants = Object.keys(sounds);
const pick = (list) => list.split(" ");
/** Each letter with a mark after it, and how it sounds. The hamza stands in for alif. */
const marked = (mark, vowel, hamza, list = consonants) => [
  ...(hamza ? [{ ar: hamza, say: vowel }] : []),
  ...list.map((letter) => ({ ar: letter + mark, say: sounds[letter] + vowel })),
];
const cells = (text) => text.split(" | ").map((part) => { const [ar, say] = part.split("="); return { ar, say }; });

const joinsBefore = new Set(pick("ا د ذ ر ز و"));
const forms = letterRows.map(([letter, name]) => ({
  ar: joinsBefore.has(letter) ? `${letter}  ـ${letter}` : `${letter}ـ  ـ${letter}ـ  ـ${letter}`, say: name,
}));

/** Lessons: title, what it teaches, notes, then groups of cells. `words` come from the Quran. */
export const qaida = [
  { title: "The 28 letters", goal: "Know each letter by its name.",
    notes: ["Arabic is read from right to left.", "Tap a letter to see its name and sound."], groups: [{ cells: letters }] },
  { title: "Letters that look alike", goal: "Tell them apart by their dots.",
    notes: ["Many letters share a shape. Count the dots, and look whether they are above or below."],
    groups: ["ب ت ث ن ي", "ج ح خ", "د ذ", "ر ز و", "س ش", "ص ض", "ط ظ", "ع غ", "ف ق", "ك ل", "ا ل"].map((row) => ({ cells: pick(row).map((letter) => letters.find(({ ar }) => ar === letter)) })) },
  { title: "Joined letters", goal: "Recognise a letter at the start, middle and end of a word.",
    notes: ["Each box shows the letter at the start, in the middle and at the end.", "Six letters never join to the letter after them: ا د ذ ر ز و. They have two shapes here: alone, and after another letter."],
    groups: [{ wide: true, forms: true, cells: forms }, { title: "Two letters together", cells: cells("با=ba, alif | لا=lam, alif | كا=kaf, alif | بل=ba, lam | كل=kaf, lam | نت=nun, ta | يس=ya, sin | حج=ḥa, jim | عن=ʿayn, nun | في=fa, ya | هو=ha, waw | مه=mim, ha") }] },
  { title: "Opening letters", goal: "Read the letters that begin some surahs.",
    notes: ["Twenty-nine surahs begin with separate letters. Say the name of each letter. Stretch the ones with a wave longer.", "Their meaning is known to Allah. Scholars have mentioned several views."],
    words: "الٓمٓ=alif lām mīm | الٓر=alif lām rā | الٓمٓصٓ=alif lām mīm ṣād | الٓمٓر=alif lām mīm rā | كٓهيعٓصٓ=kāf hā yā ʿayn ṣād | طه=ṭā hā | طسٓمٓ=ṭā sīn mīm | طسٓ=ṭā sīn | يسٓ=yā sīn | صٓ=ṣād | حمٓ=ḥā mīm | قٓ=qāf | نٓ=nūn" },
  { title: "Fathah", goal: "Read a short “a”.", notes: ["A small line above the letter. Keep it short."],
    groups: [{ cells: marked("\u064e", "a", "أَ") }] },
  { title: "Kasrah", goal: "Read a short “i”.", notes: ["A small line below the letter. Keep it short."],
    groups: [{ cells: marked("\u0650", "i", "إِ") }] },
  { title: "Dammah", goal: "Read a short “u”.", notes: ["A small curl above the letter. Keep it short."],
    groups: [{ cells: marked("\u064f", "u", "أُ") }] },
  { title: "First words", goal: "Join two and three short sounds.", notes: ["Read each letter with its vowel, then say them together."],
    words: "هُوَ=hu-wa | هِيَ=hi-ya | لَكَ=la-ka | مَعَ=ma-ʿa | خَلَقَ=kha-la-qa | جَعَلَ=ja-ʿa-la | كَتَبَ=ka-ta-ba | أَمَرَ=a-ma-ra | ضَرَبَ=ḍa-ra-ba | بَلَغَ=ba-la-gha | عَلِمَ=ʿa-li-ma | عَمِلَ=ʿa-mi-la | كُتِبَ=ku-ti-ba | قُتِلَ=qu-ti-la | ذُكِرَ=dhu-ki-ra | وَهُوَ=wa-hu-wa" },
  { title: "Tanwin", goal: "Read “an”, “in” and “un” at the end of a word.",
    notes: ["A doubled vowel sign adds an “n” sound.", "The Quran text draws the two signs level or slightly apart. Both are tanwin. The difference shows how the next word is joined, which comes in “Nun, tanwin and mim”."],
    groups: [{ title: "an", cells: cells("بًا=ban | تًا=tan | دًا=dan | رًا=ran | مًا=man") }, { title: "in", cells: cells("بٍ=bin | تٍ=tin | دٍ=din | رٍ=rin | مٍ=min") }, { title: "un", cells: cells("بٌ=bun | تٌ=tun | دٌ=dun | رٌ=run | مٌ=mun") }],
    words: "أَبَدٗا=a-ba-dan | أَحَدٌ=a-ḥa-dun | عَذَابٌ=ʿa-dhā-bun" },
  { title: "Long vowels", goal: "Hold “aa”, “ee” and “oo” for two counts.",
    notes: ["Alif after a fathah, ya after a kasrah and waw after a dammah make the vowel long. One count is about as long as opening a finger."],
    groups: [{ cells: cells("بَا=bā | بِي=bī | بُو=bū | تَا=tā | تِي=tī | تُو=tū | نَا=nā | نِي=nī | نُو=nū | سَا=sā | سِي=sī | سُو=sū") }],
    words: "قَالَ=qā-la | كَانَ=kā-na | إِذَا=i-dhā | فِيهَا=fī-hā | فِيهِ=fī-hi | لَنَا=la-nā | دُونِ=dū-ni | سَبِيلِ=sa-bī-li | يُرِيدُ=yu-rī-du" },
  { title: "Small vowel letters", goal: "Read the small alif, waw and ya.",
    notes: ["A small upright alif above a letter is read as a long “aa”.", "A small waw or ya after ه makes “hu” or “hi” long when you read on."],
    words: "هَٰذَا=hā-dhā | ذَٰلِكَ=dhā-li-ka | عَلَىٰ=ʿa-lā | إِلَىٰ=i-lā | إِلَٰهَ=i-lā-ha | مُوسَىٰ=mū-sā | لَهُۥ=la-hū | بِهِۦ=bi-hī" },
  { title: "Sukun", goal: "Stop on a letter without a vowel.",
    notes: ["The sign above the letter means it has no vowel. This Quran text draws it as a small open curve; other prints use a small circle.", "Join it to the letter before."],
    words: "مِنۡ=min | قُلۡ=qul | قَدۡ=qad | هُمۡ=hum | لَمۡ=lam | بَلۡ=bal | إِذۡ=idh | لَهُمۡ=la-hum | لَكُمۡ=la-kum | بَعۡدِ=baʿ-di | قَبۡلُ=qab-lu | أَلَمۡ=a-lam" },
  { title: "“Aw” and “ay”", goal: "Glide from a fathah into waw or ya.",
    notes: ["When waw or ya has a sukun after a fathah, say “aw” or “ay” softly and do not stretch it."],
    words: "أَوۡ=aw | لَوۡ=law | يَوۡمَ=yaw-ma | بَيۡنَ=bay-na | كَيۡفَ=kay-fa | غَيۡرَ=ghay-ra | لَيۡسَ=lay-sa | عَلَيۡهِ=ʿa-lay-hi | إِلَيۡكَ=i-lay-ka" },
  { title: "Shaddah", goal: "Say a letter twice.",
    notes: ["The sign that looks like a small w means the letter is doubled: once closing, once with its vowel.", "Hold a doubled ن or م for two counts through the nose."],
    words: "إِنَّ=in-na | ثُمَّ=thum-ma | أَنَّ=an-na | رَبِّ=rab-bi | كُلِّ=kul-li | حَتَّىٰ=ḥat-tā | إِنَّا=in-nā | إِنَّمَا=in-na-mā | رَبِّكَ=rab-bi-ka" },
  { title: "Shaddah in longer words", goal: "Read a doubled letter next to a sukun, a long vowel or another shaddah.",
    notes: ["Go slowly. Split the word at each doubled letter, then join the parts."],
    words: "رَبُّكُمۡ=rab-bu-kum | وَٱلَّذِينَ=wal-la-dhī-na | ٱلنَّبِيُّ=an-na-biy-yu | ٱلۡمُزَّمِّلُ=al-muz-zam-mi-lu | ٱلۡمُدَّثِّرُ=al-mud-dath-thi-ru | يَزَّكَّىٰٓ=yaz-zak-kā | يَذَّكَّرُ=yadh-dhak-ka-ru | ٱلسَّمَٰوَٰتِ=as-sa-mā-wā-ti" },
  { title: "Bouncing letters", goal: "Give five letters a light echo.",
    notes: ["ق ط ب ج د echo lightly when they have a sukun, or when you stop on them. This is called qalqalah. Do not add a vowel."],
    groups: [{ cells: cells("ق=qaf | ط=ṭa | ب=ba | ج=jim | د=dal") }],
    words: "قَدۡ=qad | قَبۡلُ=qab-lu | يَلِدۡ=ya-lid | يُولَدۡ=yū-lad | أَطۡعَمَهُم=aṭ-ʿa-ma-hum | يَجۡعَلۡ=yaj-ʿal" },
  { title: "Heavy and light", goal: "Fill the mouth for heavy letters.",
    notes: ["Seven letters are always heavy: خ ص ض غ ط ق ظ. Raise the back of the tongue.", "Ra is heavy with a fathah or dammah, and light with a kasrah.", "The name Allah is heavy after a fathah or dammah, and light after a kasrah."],
    groups: [{ title: "Light, then heavy", cells: cells("تَ=ta | طَ=ṭa | سَ=sa | صَ=ṣa | دَ=da | ضَ=ḍa | ذَ=dha | ظَ=ẓa | كَ=ka | قَ=qa") }],
    words: "رَبِّ=heavy ra | رِزۡقٗا=light ra | هُوَ ٱللَّهُ=heavy Allah | بِسۡمِ ٱللَّهِ=light Allah" },
  { title: "“Al”, the", goal: "Know when the lam of “al” is silent.",
    notes: ["Moon letters keep the lam: “al-ḥamdu”.", "Sun letters hide the lam and are doubled instead: “ash-shams”. The shaddah shows this.", "Alif with a small ص sign on top is read only when you start with it. After another word it is silent."],
    groups: [{ title: "Sun letters", cells: pick("ت ث د ذ ر ز س ش ص ض ط ظ ل ن").map((ar) => ({ ar, say: "hides the lam" })) }],
    words: "ٱلۡحَمۡدُ=al-ḥam-du | ٱلۡيَوۡمَ=al-yaw-ma | ٱلۡكِتَٰبَ=al-ki-tā-ba | ٱلۡقَوۡمِ=al-qaw-mi | ٱلنَّاسِ=an-nā-si | ٱلدِّينِ=ad-dī-ni | ٱلرَّحِيمُ=ar-ra-ḥī-mu | ٱلسَّمِيعُ=as-sa-mī-ʿu" },
  { title: "Nun, tanwin and mim", goal: "Join them to the next letter.",
    notes: ["Clear: before ء ه ع ح غ خ, say the n plainly.", "Merged: before ي ر م ل و ن, the n goes into the next letter. With ل and ر nothing is heard through the nose; with the others hold two counts.", "Changed: before ب, the n becomes a soft m. A small م shows it.", "Hidden: before the other letters, say the n lightly through the nose for two counts.", "A mim with a sukun merges into another م, is soft before ب, and is clear before the rest."],
    words: "مَنۡ ءَامَنَ=clear | مَن يَقُولُ=merged | مِّن رَّبِّهِمۡ=merged | مِنۢ بَعۡدِ=changed to m | مِن قَبۡلِ=hidden | أَنتَ=hidden | تَرۡمِيهِم بِحِجَارَةٖ=soft mim" },
  { title: "Longer stretches", goal: "See where to hold a vowel longer.",
    notes: ["A wave above a letter means stretch it longer than two counts, usually four or five.", "Before a doubled letter or a fixed sukun, hold it for six.", "Reciters differ a little. Follow one teacher or reciter."],
    words: "جَآءَ=jā-a | شَآءَ=shā-a | يَشَآءُ=ya-shā-u | وَمَآ=wa-mā | ٱلسَّمَآءِ=as-sa-mā-i | ٱلضَّآلِّينَ=aḍ-ḍāl-lī-n (six)" },
  { title: "Stopping, and your first surah", goal: "Stop correctly, then read Al-Fatihah.",
    notes: ["When you stop, drop the last short vowel: ٱلۡعَٰلَمِينَ is read “al-ʿālamīn”.", "A word ending in ة is read with a soft h when you stop. The ending “an” becomes a long “ā”."],
    groups: [{ title: "Stop signs", signs: true, cells: [["ۘ", "must stop"], ["ۗ", "better to stop"], ["ۚ", "stop or go on"], ["ۖ", "better to go on"], ["ۙ", "do not stop"], ["ۛ", "stop at one of the two"]].map(([sign, say]) => ({ ar: "ـ" + sign, say })) }],
    fatihah: true },
].map((lesson) => ({ ...lesson, words: lesson.words && cells(lesson.words) }));
