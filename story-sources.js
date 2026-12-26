// Where each story is told in full. The app shows the exact text of these
// Quran passages and Sahih al-Bukhari reports (printed numbers), never a retelling.
const parse = (source) => Object.fromEntries(source.trim().split("\n").map((line) => {
  const [id, list] = line.split(" ");
  return [id, list.split(",")];
}));

/** Prophet id, then surah:first-last. */
export const passages = parse(`
adam 2:30-39,7:11-25,15:26-43,17:61-65,20:115-127,38:71-85,5:27-31
idris 19:56-57,21:85-86
nuh 71:1-28,11:25-49,7:59-64,10:71-73,23:23-30,26:105-122,54:9-16,29:14-15
hud 11:50-60,7:65-72,26:123-140,46:21-26,41:15-16,69:6-8
salih 11:61-68,7:73-79,26:141-159,27:45-53,54:23-31,91:11-15
ibrahim 6:74-83,21:51-73,37:83-113,2:124-132,14:35-41,19:41-50,26:69-89,11:69-76,51:24-34,2:258-258,2:260-260
lut 11:77-83,7:80-84,15:57-77,26:160-175,27:54-58,29:28-35,54:33-39
ismail 2:125-129,37:101-107,19:54-55
ishaq 11:69-73,37:112-113,21:72-73
yaqub 12:4-18,12:63-68,12:80-87,12:93-100,2:132-133
yusuf 12:3-101
shuayb 11:84-95,7:85-93,26:176-191,29:36-37
ayyub 38:41-44,21:83-84
dhulkifl 21:85-86,38:48-48
musa 28:3-43,20:9-98,7:103-156,26:10-68,18:60-82,10:75-92,40:23-46,2:49-61,2:67-73,5:20-26
harun 20:25-36,7:142-151,20:85-94,19:53-53
dawud 2:246-251,38:17-26,21:78-80,34:10-11
sulayman 27:15-44,38:30-40,34:12-14,21:81-82
ilyas 37:123-132,6:85-85
alyasa 6:86-87,38:48-48
yunus 37:139-148,21:87-88,68:48-50,10:98-98
zakariyya 19:2-11,3:37-41,21:89-90
yahya 19:7-15,3:39-39
isa 3:42-60,19:16-36,5:110-118,4:156-159,43:57-64,61:6-6
muhammad 96:1-5,93:1-11,94:1-8,68:1-4,17:1-1,9:40-40,33:40-46,48:29-29`);

/** Prophet id, then Bukhari numbers. */
export const prophetReports = parse(`
adam 3326,3334,3340,3409
nuh 3339,3337,3340
hud 3343
salih 3377,3379,3380,3381
ibrahim 3364,3365,3358,3350,3349,3353,3356,3361,3370,3371,3372
lut 3375,3387
ismail 3364,3365,3373,3371
ishaq 3382,3371
yaqub 3382
yusuf 3382,3383
ayyub 3391
musa 3401,3394,3397,3404,3405,3407,3408,3409,3410
harun 3393
dawud 3417,3418,3420,3421
sulayman 3423,3424,3427
yunus 3395,3412,3414,3416
zakariyya 3430
yahya 3430
isa 3448,3449,3435,3431,3436,3438,3442,3443,3444
muhammad 3535,3532,3534,3547,3549,3552,3554,3559,3560,3561,3562,3563,3567,3569`);

/** The same order as the seerah timeline in prophets.js. */
export const seerahReports = [
  [], [], [], [3829], [3], [4770], [3872], [3883, 3884, 3896], [3887, 349, 3886], [3905, 3906, 3911, 3932, 3780],
  [40, 399], [3953, 3952, 3988, 3976, 3992, 3985], [4043, 4065, 4072, 4046, 4042], [4101, 4104, 4099, 4109],
  [2731, 4150, 4151, 4169], [4210, 4196, 4234], [4280, 4274, 4287, 4289], [4315, 4317, 4322], [4406, 1739, 4407], [4449, 4454, 4462, 4451],
];

/** name | Arabic | who they were | Bukhari numbers */
export const companions = `
Abu Bakr as-Siddiq|أبو بكر|The first caliph, with the Prophet ﷺ in the cave|3652,3653,3654,3659,3661,3662,3666,3667,3672,3675,3677,3678,3905
Umar ibn al-Khattab|عمر|The second caliph, whose Islam gave the Muslims strength|3864,3865,3863,3866,3679,3680,3681,3682,3683,3685,3688,3689,3692
Uthman ibn Affan|عثمان|The third caliph, known for his modesty and giving|3695,3696,3698,3699
Ali ibn Abi Talib|علي|The fourth caliph, cousin and son-in-law of the Prophet ﷺ|3701,3702,3703,3705,3706
Khadijah bint Khuwaylid|خديجة|The first wife of the Prophet ﷺ, and his comfort when revelation began|3,3820,3816,3818,3819,3821
Aishah bint Abi Bakr|عائشة|Mother of the Believers, who taught much of what we know|3768,3769,3770,3771,3773,3775
Fatimah|فاطمة|The daughter of the Prophet ﷺ|3715,3714,3705,5361
Al-Hasan and Al-Husayn|الحسن والحسين|The grandsons of the Prophet ﷺ|3746,3747,3749,3750,3752,3753
Bilal ibn Rabah|بلال|Freed by Abu Bakr, he gave the call to prayer|3754,3755
Az-Zubayr ibn al-Awwam|الزبير|The disciple of the Prophet ﷺ|3719,3720,3721,3717
Talhah ibn Ubaydullah|طلحة|He shielded the Prophet ﷺ with his own hand at Uhud|3724,3722
Sad ibn Abi Waqqas|سعد بن أبي وقاص|An early Muslim and an archer|3728,3727,3725
Abu Ubaydah ibn al-Jarrah|أبو عبيدة|The trustworthy one of this community|3744,3745
Zayd and Usamah ibn Zayd|زيد وأسامة|Father and son, both dear to the Prophet ﷺ|3730,3731,3732,3735
Jafar ibn Abi Talib|جعفر|He spoke for the Muslims in Abyssinia and was martyred at Mutah|3708,3709,4262
Al-Abbas|العباس|The uncle of the Prophet ﷺ|3710
Abdullah ibn Abbas|ابن عباس|The Prophet ﷺ prayed for him to be taught the Book|3756
Abdullah ibn Umar|ابن عمر|Known for his night prayer|3738,3740
Abdullah ibn Masud|ابن مسعود|One of the four the Prophet ﷺ named as teachers of the Quran|3758,3762,3763
Ammar ibn Yasir and Hudhayfah|عمار وحذيفة|Early companions praised by Abu ad-Darda|3742,3743
Khalid ibn al-Walid|خالد بن الوليد|A sword among the swords of Allah|3757
Sad ibn Muadh|سعد بن معاذ|A leader of the Ansar in Madinah|3803,3804,3802
Ubayy ibn Kab|أبي بن كعب|Allah named him to the Prophet ﷺ|3809,3808
Zayd ibn Thabit|زيد بن ثابت|He gathered the Quran into one copy|4986,3810
Abu Talhah al-Ansari|أبو طلحة|An archer who stayed with the Prophet ﷺ at Uhud|3811
Abdullah ibn Salam|عبد الله بن سلام|A learned rabbi of Madinah who accepted Islam|3329,3812,3813,3814
Abu Dharr al-Ghifari|أبو ذر|He travelled to Makkah to find the truth|3861
Salman al-Farisi|سلمان|He passed from master to master before he found Islam|3946,3948
Kab ibn Malik|كعب بن مالك|He told the truth when it was hard, and was forgiven|4418
`.trim().split("\n").map((line, index) => {
  const [name, arabic, about, reports] = line.split("|");
  const honour = "رضي الله " + (/^(?:Khadijah|Aishah|Fatimah)/.test(name) ? "عنها" : / and /.test(name) ? "عنهما" : "عنه");
  return { id: "c" + index, number: index + 1, name, arabic, honour, about, reports: reports.split(",").map(Number) };
});
