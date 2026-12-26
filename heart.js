import { dayNumber } from "./content.js";
/** Feelings, with kind words and ayahs for each. `notes` say who was speaking, so an ayah keeps its story. */
export const feelings = [
  { name: "Grateful", art: "orchard", refs: ["16:18", "27:19"],
    words: "Alhamdulillah. Stay in this feeling a little longer.",
    step: "Name three things out loud. Then thank one person who helped." },
  { name: "Worried", art: "lake", refs: ["13:28", "9:51"],
    words: "That is a lot to hold. Put it down here for a minute.",
    step: "Breathe out slowly. Say “Hasbunallahu wa ni‘mal wakeel” and pick only the next small thing." },
  { name: "Sad", art: "path-twilight", refs: ["94:6", "12:86", "93:3"], care: true,
    words: "I’m sorry it hurts. Tears are not weak faith. Prophets wept too.",
    step: "You can tell Allah exactly how it feels, in your own language." },
  { name: "Lonely", art: "stars", refs: ["2:186", "50:16"], care: true,
    words: "You are seen. Right now, exactly as you are.",
    step: "Send salam to one person. They may be waiting for it too." },
  { name: "Tired", art: "oasis", refs: ["28:24", "2:153", "94:5"],
    words: "You have been carrying things for a long time. Rest is allowed.",
    step: "Drink some water. Do the next prayer gently, and let the rest wait." },
  { name: "Regretful", art: "dawn", refs: ["39:53", "4:110"],
    words: "Feeling this means your heart is alive. The door is still open.",
    step: "Say “Astaghfirullah” once and mean it. Then put right one thing you can." },
  { name: "Angry", art: "harbour", refs: ["3:134", "41:34"],
    words: "Something mattered to you, and it got hurt. Give it a moment before you answer.",
    step: "Sit down, or make wudu. The message can be sent later." },
  { name: "Lost", art: "road", refs: ["93:7", "29:69", "3:8"],
    words: "Not knowing the way is still part of the way.",
    step: "Ask for guidance in your next sujood. You only need the next step." },
];
/** Chosen by hand, because searching for a word finds passages about something else. */
export const moodPicks = {
  Grateful: {
    ayah: "14:7 2:152 93:11 14:34 16:78 31:12 39:66 35:34 25:62",
    hadith: "6412 6406 6446 6490 6405",
    dua: "abudawud-1522 abudawud-4811",
    story: "sulayman-1 sulayman-3 yusuf-6 ibrahim-5",
  },
  Worried: {
    ayah: "65:3 3:173 11:6 64:11 10:62 20:46 94:5 39:36 3:160 33:3 6:17",
    hadith: "5641 6345 6346",
    dua: "21:87 bukhari-6369 2:250 abudawud-1525 10:85 abudawud-1541",
    story: "ibrahim-2 musa-0 yunus-3 musa-4 ibrahim-3",
  },
  Sad: {
    ayah: "2:155 2:156 2:157 9:40 3:139 12:87 21:84 39:10 65:7 15:97 15:98 57:4",
    hadith: "5641 5640 6340",
    dua: "21:83 bukhari-6369 7:126 ibnmajah-3882",
    story: "yaqub-2 ayyub-0 isa-1 yaqub-1 ayyub-2 muhammad-1 yusuf-1",
  },
  Lonely: {
    ayah: "57:4 20:46 8:63 49:10 11:61 9:40 19:96 41:30 59:10",
    hadith: "6168 6011 6321 6000",
    dua: "abudawud-1522 17:80 7:156",
    story: "zakariyya-0 yunus-2 muhammad-1 harun-0 isa-1 ibrahim-3",
  },
  Tired: {
    ayah: "94:6 25:47 4:28 11:115 28:73 20:2 3:200 78:9 39:10 65:7",
    hadith: "39 6462 6465 5641 6125",
    dua: "20:25 2:286 20:26 bukhari-6369",
    story: "ayyub-1 nuh-1 ayyub-3 nuh-5",
  },
  Regretful: {
    ayah: "3:135 25:70 25:71 11:90 28:16 42:25 20:82 5:39 6:54 15:49 9:104 11:114",
    hadith: "6307 6321 6405 6000",
    dua: "7:23 ibnmajah-3850 3:16 abudawud-1516 2:285 abudawud-878",
    story: "adam-4 adam-5 yunus-2 yusuf-5 yunus-4",
  },
  Angry: {
    ayah: "42:37 7:199 7:200 24:22 25:63 42:43 16:126 16:127 73:10 3:159 41:35 17:53 49:10",
    hadith: "6114 6116 6065 6018 6125",
    dua: "abudawud-4781 7:151",
    story: "yusuf-5 muhammad-2 harun-2 yahya-1",
  },
  Lost: {
    ayah: "1:6 18:10 28:22 26:62 64:11 10:25 8:29 5:16 14:12 10:9",
    hadith: "6098 6340 6465",
    dua: "18:24 muslim-6911 3:8 tirmidhi-3489 20:114 muslim-6904",
    story: "ibrahim-0 musa-2 muhammad-0 nuh-5",
  },
};
export const notes = {
  "27:19": "Sulayman said this when he heard the ant.",
  "12:86": "Yaqub said this while he was missing his son Yusuf.",
  "93:3": "Allah said this to the Prophet ﷺ after revelation had paused.",
  "28:24": "Musa said this when he was alone, far from home.",
  "93:7": "Allah said this to the Prophet ﷺ.",
  "3:8": "A prayer of people firm in knowledge.",
};
/** Lines for each part of the day: Fajr, morning, afternoon, evening, night. A new one shows each day. */
const skyLines = [
  ["A new day, and you are in it.", "The light comes slowly. You can too.", "Whatever yesterday was, this morning is new.",
    "Begin with Bismillah, and begin gently.", "One prayer, then one step, then the next.", "It is quiet now. A good time for a dua."],
  ["Whatever today holds, you don’t hold it alone.", "Do the next small thing, with Bismillah.", "Be gentle with the people you meet today.",
    "Say Alhamdulillah for one thing you can see from here.", "A pause for prayer is not time lost.", "Go at the pace you can keep."],
  ["Still time to do one kind thing today.", "Tired? Rest a little, then carry on.", "Is there someone who would love to hear your salam?",
    "Let go of one worry before the sun goes down.", "Small good deeds, done often, add up.", "The day is not over, and neither is your chance."],
  ["The day is closing. Let it be enough.", "Look at the sky for a moment. SubhanAllah.", "Thank Allah for one thing that went right today.",
    "What was heavy today can go into a dua.", "Greet the people at home with salam.", "Another day was given to you. Alhamdulillah."],
  ["Put the day down now. Allah does not sleep.", "You did what you could. Leave the rest with Allah.", "The night is long enough for one quiet dua.",
    "Forgive someone tonight, and rest lighter.", "Rest is a mercy too.", "Ask forgiveness, then rest. Allah is Merciful."],
];
export function skyLine(part, now) {
  if (now.getDay() === 5 && (part === 1 || part === 2)) return "It is Friday. Send salawat on the Prophet ﷺ.";
  return skyLines[part][Math.abs(dayNumber(now)) % skyLines[part].length];
}
/** Between cards. The feed cares more about the reader than about being read. */
export const pauses = [
  { title: "Look up for a moment.", text: "Which of these words stayed with you? Take that one with you today." },
  { title: "Who came to mind?", text: "Someone you miss, or someone having a hard week. Tell them.", salam: true },
  { title: "This will still be here.", text: "If someone at home is waiting for you, go to them. We’ll keep your place." },
  { title: "Make one dua, in your own words.", text: "No Arabic needed. Say it the way you would say it to someone who loves you." },
];
