import { fold } from "./text-normalization.js";

/**
 * Key references for common questions. Each line: title | words that must match
 * (all groups, "," between groups, "/" between alternatives and ";" between
 * different ways to ask) | Quran | a phrase
 * that must appear in the quoted Quran text | hadith as collection:number, with an
 * optional ~word that the quoted sentence must contain.
 * Checked by: topic-guide.test.js reads every reference from the packaged library.
 */
const lines = `
Combining two prayers|combine/combining/combined/join/joining/jam/جمع/together/sath/saath/ساتھ/اکٹھی,dhuhr/zuhr/zuhur/zohar/duhr/ظہر,asr/عصر;combine/combining/combined/join/joining/jam/جمع/together/sath/saath/ساتھ/اکٹھی,maghrib/مغرب,isha/عشاء;combine/combining/combined/join/joining/jam/جمع,pray,travel/shorten;combine/combining/combined/join/joining/jam/جمع,pray|4:103|specific times|bukhari:1107~together on journeys muslim:1629~without being in
Shortening prayer on a journey|pray,travel/shorten|4:101|shorten|bukhari:1090
What breaks the fast|fast,break|2:187|eat and drink|bukhari:1933
Fasting when sick or travelling|fast,sick/travel/skip/elderly/pregnant|2:184 2:185|sick;ill|
Fasting in Ramadan|fast/ramadan|2:183 2:185|fasting;ramadān|bukhari:38 bukhari:1904
Forgetting while fasting|fast,forget|2:286|forget|bukhari:1933
Intoxicants|alcohol/beer/drugs|5:90 5:91 2:219|intoxicant|bukhari:5575
Gambling|gambling/lottery/betting|5:90 5:91 2:219|gambling|
Interest and usury|interest/usury|2:275 2:278 3:130|usury;interest|muslim:4093~cursed
Mortgages and loans with interest|interest/usury,loan/loans/bank/house/home/car/credit/card|2:275 2:278 3:130|usury;interest|muslim:4093~cursed
Forbidden food|pork/carrion/meat|5:3 2:173 6:145|swine;pig|
Parents|parents/mother/father|17:23 31:14 46:15|parents|bukhari:5971 bukhari:527
Dua for parents|dua,parents|17:24 14:41 71:28|parents;mercy|
The pillars of Islam|pillars|2:177 98:5|prayer|bukhari:8
Intentions|intention/sincerity|98:5|devot;sincer|bukhari:1
How to make wudu|ablution|5:6|wash|bukhari:159~washed
When Fajr ends|fajr/subh/فجر,end/ends/until/till/last/latest/late/finish/finishes/over/khatam/tak/ختم|||muslim:1385~you pray fajr bukhari:579~before sunrise
When Dhuhr ends|dhuhr/zuhr/zuhur/zohar/duhr/ظہر,end/ends/until/till/last/latest/late/finish/finishes/over/khatam/tak/ختم|||muslim:1385~you pray zuhr
When Asr ends|asr/عصر,end/ends/until/till/last/latest/late/finish/finishes/over/khatam/tak/ختم/sunset|||muslim:1385~you pray 'asr bukhari:579~before sunset
When Maghrib ends|maghrib/مغرب,end/ends/until/till/last/latest/late/finish/finishes/over/khatam/tak/ختم|||muslim:1385~you pray maghrib
What breaks wudu|ablution,break/toot/toota/tootta/torta/ٹوٹ|5:6|relieved|bukhari:135~hadath bukhari:137~smells
Praying without wudu|pray,ablution,without/bina/baghair/بغیر|5:6|rise up for prayer|bukhari:135~not accepted
Prayer and fasting during periods|pray/fast,period/periods/menses/menstruation/menstruating/menstrual/haiz/hayd/حیض|||bukhari:331~give up the prayer muslim:763~complete the fasts
The funeral prayer|janazah/janaza/funeral/جنازہ,pray/how/perform/tarika/method|||bukhari:1333~four takbir bukhari:1335~al-fatiha
The time of Isha|isha/عشاء,time/when/waqt/kab/وقت|||tirmidhi:151~time for isha muslim:1385~you pray 'isha
The funeral prayer|janazah/janaza/funeral/جنازہ|||bukhari:1333~four takbir bukhari:1335~al-fatiha
What to say when someone dies|die/dies/died/death/passes/calamity,say/dua/condolence/condolences|2:156|we belong|muslim:2126~we belong
Food from the sea|seafood/prawn/prawns/shrimp/shrimps/fish,eat/halal/haram/allowed/lawful/permissible|5:96|seafood|abudawud:83~pure
How to do ghusl|ghusl/janaba/janabah/غسل|5:6|major impurity|bukhari:248~washing his hands
Times when dua is answered|dua/duas/supplication,best/time/times/accepted/answered/when|2:186|near|bukhari:1145~last third abudawud:521~not rejected
Tayammum|tayammum/ablution,water/earth/dust|4:43 5:6|clean earth|bukhari:347
How to make tayammum|tayammum|4:43 5:6|clean earth|bukhari:347
Who receives zakat|charity,receive/who/eligible/recipients/given|9:60|poor|
Zakat on gold and silver|charity,gold/silver|9:34 9:35|gold;treasure|
Zakat|charity/zakah|2:43 9:103 2:267|zakah;charity;spend|bukhari:1395
Backbiting|backbiting|49:12|backbit|
Suspicion and spying|suspicion/spying|49:12|suspicion|bukhari:6064
Mocking others|mock/ridicule/nickname/bullying|49:11|ridicule;mock|
Allah’s forgiveness|forgive|39:53 4:110 3:135|forgive|
Repentance|repent|66:8 39:53 25:70|repent;forgive|bukhari:6309
Patience|patience/hardship/difficulty/calamity|2:153 2:155 94:5 3:200|patien;hardship;steadfast|bukhari:5641
No compulsion in religion|compulsion/forced/forcing|2:256|compulsion|
The Night of Decree|night,power/decree/qadr|97:1 97:3 44:3|night|bukhari:2017
Neighbours|neighbour|4:36|neighb|bukhari:6014 bukhari:6018
Anger|anger|3:134 42:37|anger;angry|bukhari:6114 bukhari:6116
Number of wives|wife,marry/many/four/number/polygamy|4:3 4:129|marry;wives|
Marriage|marry|30:21 24:32 4:3|spouses;marr|bukhari:5066
Divorce waiting period|divorce,wait/iddah/period|2:228 65:4 65:1|divorced;waiting|
Divorce|divorce|2:229 65:1 2:231|divorce|bukhari:5251
After death|death,after/grave/happen/soul|39:42 23:100 3:185|death;barrier|bukhari:1379
Yusuf and the well|joseph,well|12:10 12:15 12:19|well|
Yusuf|joseph|12:4 12:33 12:90|joseph|
Birth of Jesus|jesus/mary,birth/born/born/virgin|19:22 3:45 19:33|conceived;mary;born|
Jesus|jesus|3:45 4:171 5:75|messiah;jesus|bukhari:3435
Mary|mary|3:42 19:16 66:12|mary|
Moses and the sea|moses,sea/pharaoh|26:63 20:77 10:90|sea|
Moses|moses|20:14 28:7 7:143|moses;worship|
Abraham|abraham|2:124 21:69 14:37|abraham;offspring|
Noah|noah|71:1 11:42 29:14|noah|
Friday prayer|friday|62:9 62:10|friday;prayer|bukhari:881
Hijab and modesty|hijab/covering|24:31 33:59|veil;cover;cloak;garment|
Lowering the gaze|gaze/staring|24:30 24:31|gaze|
Orphans|orphan|4:10 4:2 93:9|orphan|bukhari:5304
Truthfulness|truth/lie|9:119 33:70 22:30|truth;false;right|bukhari:6094
Trusting Allah|trust,allah/god/tawakkul|65:3 3:159 8:2|trust|
Gratitude|grateful|14:7 2:152 31:12|grateful;thank|
Inheritance|inheritance|4:11 4:12 4:176|share;half|bukhari:6732
Debt|debt|2:280 2:282|debt;hardship|
Knowledge|knowledge|58:11 39:9 20:114|knowledge;know|bukhari:71
Murder|kill|5:32 4:93 17:33|kill|bukhari:6862
Suicide|suicide/kill,myself/oneself|4:29|kill|bukhari:5778
Eating with the right hand|eat,right|||bukhari:5376
Before sleeping|sleep/bed/sleeping|||bukhari:6312 bukhari:247
Kindness to animals|animal/animals/cat/dog/birds|6:38|communities|bukhari:3318 bukhari:2363
Prayer times|pray,times/time/daily|4:103 17:78 11:114|prayer|bukhari:527
Missed prayer|pray,miss/forget|20:14|prayer|bukhari:597
Prayer|pray/salah|2:43 29:45 23:1|prayer;believers|bukhari:8
Remembrance of Allah|remembrance/dhikr/zikr|13:28 33:41 2:152|remem|bukhari:6407
Dua|dua|2:186 40:60|call|
Pilgrimage|hajj|3:97 2:197 22:27|pilgrimage|bukhari:1521
Theft|steal|5:38|thief;steal;theft|
Adultery|adultery|17:32 24:2|adultery;fornicat|
Justice|justice/fair/fairness/oppression|4:135 5:8 16:90|just|bukhari:2447
Racism and equality|racism/race/equality/colour/tribe|49:13 30:22|nations;colors;colours|
Unity of Allah|tawhid/oneness/one,god/allah|112:1 2:255 2:163|one;god|bukhari:7372
Shirk|shirk/idolatry/idols/partners|4:48 31:13|associat;partner|bukhari:4497
Despair and hope|hope/depression/depressed/sad/anxiety/worry|39:53 94:5 13:28 2:286|despair;hardship;remembrance;burden|bukhari:5641
Husband and wife|husband/wife,treat/rights/kindness/love|30:21 4:19 2:228|love;kind;rights|bukhari:5186
Paradise|paradise|3:133 32:17 9:72|paradise;garden;soul;hidden|bukhari:3244
Hell|hell|66:6 4:56|fire|
Day of Judgement|judgement|99:7 21:47 82:19|weight;scales;soul|
Halal earnings|halal,income/earning/food/money|2:168 2:172|lawful;good|bukhari:52
Bribery|bribe/bribery/corruption|2:188|unjust;wrongful;bribe|
Greeting|greeting|4:86 24:61|greet|bukhari:12
Pride|pride/arrogance/arrogant/showing|31:18 17:37|arrogan;pride;proud|
Menstruation|menstruation|2:222|menstrua|bukhari:304
Qibla|qibla/kaaba/direction|2:144 2:150|mosque|bukhari:399
Tattoos|tattoo/tattoos|||bukhari:5347
Music|music/singing/songs/instruments|31:6|amusement|bukhari:5590
Night prayer|tahajjud/qiyam/night,pray/tahajjud/qiyam|17:79 73:20|night|bukhari:1145 bukhari:990
Witr prayer|witr|||bukhari:990
Istikhara|istikhara/istikharah|||bukhari:1166
Evil eye|evil,eye/nazar|113:5|envie|bukhari:5740
Magic|magic/sorcery/witchcraft|2:102|magic|bukhari:2766
Jinn|jinn|51:56 72:1|jinn|
Envy|envy/jealous/jealousy/hasad|113:5 4:32|envie;wish|bukhari:6064
Keeping trusts|amanah/trusts/hypocrite/hypocrisy|4:58|trusts|bukhari:33
Giving charity|charity/generosity,virtue/give/generosity/spend/benefits|2:261 57:18|spend;charity|bukhari:1410 bukhari:1442
Fasting on Ashura|ashura|||bukhari:2004
Sighting the moon|moon/crescent,sighting/ramadan/start/begin|2:185|month|bukhari:1909
Prayer in congregation|congregation/jamaah/jamaat|2:43|bow|bukhari:645
Brotherhood|brother|49:10|brothers|bukhari:2442
Sending blessings on the Prophet|durood/salawat/darood|33:56|blessings|
Creation of humans|creation/created/embryo,man/human/humans/embryo|23:14 15:26 96:2|clot;clay|
The Prophet Muhammad|muhammad,who/mercy/character/last|33:21 33:40 21:107|messenger;mercy|bukhari:3535
`.trim().split("\n");

/**
 * Plain facts, mostly counts, that no single passage states. Same columns, then
 * the fact. Every word of the question must be listed here, so a fact is never
 * shown for a different question. A "+" group lists words that may also appear.
 */
const facts = `
How many prophets|prophets/messengers/nabi/anbiya/rasul/نبی/انبیاء/پیغمبر/رسول/الأنبياء/الرسل/نبي,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/names/list/named,+mentioned/sent/came;prophet/messenger,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد,+mentioned/sent/came|4:164 40:78|mentioned;some we have not||The Quran names 25 prophets by the usual count: Adam, Idris, Nuh, Hud, Salih, Ibrahim, Lut, Ismail, Ishaq, Yaqub, Yusuf, Ayyub, Shuayb, Musa, Harun, Dhul-Kifl, Dawud, Sulayman, Ilyas, Al-Yasa, Yunus, Zakariyya, Yahya, Isa and Muhammad. It also says that other messengers were sent whose stories were not told, so it gives no total. Reports with a total such as 124,000 exist, but scholars differ over whether they are authentic.
The first prophet|prophet/prophets/messenger/nabi/rasul/نبی/پیغمبر/نبي/رسول,first/pehla/pehle/پہلا/پہلے/أول/اول,+sent/earth|2:31 3:33|adam|bukhari:3340~first amongst|Adam is commonly held to be the first prophet. Nuh is called the first messenger sent to the people of the earth.
The last prophet|prophet/prophets/messenger/nabi/rasul/نبی/پیغمبر/نبي/رسول,last/final/seal/aakhri/akhri/آخری/آخر/خاتم,+sent|33:40|seal|bukhari:3535~last of the prophets|Muhammad ﷺ is the last prophet.
Surahs in the Quran|surah/surahs/sura/suras/chapters/سورتیں/سورت/سورة/سور,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد||||The Quran has 114 surahs.
Ayahs in the Quran|ayah/ayahs/ayat/ayaat/verses/آیات/آیت/آية/آيات,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد||||The Quran has 6,236 ayahs in the numbering this app uses. Other traditional numberings divide the same text a little differently.
Parts of the Quran|juz/para/paras/siparah/sipara/ajza/پارے/سپارے/جزء/أجزاء,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد||||The Quran is divided into 30 parts, called juz or para.
The five daily prayers|pray/prayer/prayers/salah/salat/namaz/namazein/نماز/نمازیں/صلاة/الصلوات/صلوات,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد,+times/time/day/daily/every/each/obligatory/compulsory/fard/farz/five/din/فرض/دن|||bukhari:46~five times bukhari:1395~five prayers|Five prayers are obligatory every day: Fajr, Dhuhr, Asr, Maghrib and Isha.
When the Friday prayer is|friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة,when/time/times/timing/timings/kab/waqt/کب/وقت/متى,+prayer/prayers/pray/salah/salat/salaah/namaz/نماز/صلاة/صلاه/is/it/the/a/for/to/i/do/does/on/of/my/in/at/and/start/starts/begin/begins/what/today/khutbah/khutba/sermon|||bukhari:904~after midday|The Friday prayer takes the place of Dhuhr and is prayed in its time, after midday, with a sermon before it. Each mosque sets its own time, so check with yours.
Who must pray the Friday prayer|friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة,obligatory/compulsory/must/fard/farz/wajib/mandatory/necessary/duty/women/woman/ladies/female/child/children/sick/ill/فرض/واجب/عورت/عورتوں,+prayer/prayers/pray/salah/salat/salaah/namaz/نماز/صلاة/صلاه/is/it/the/a/for/to/i/do/does/on/of/my/in/at/and/who/are/attend/go/have/should/can/men/man/every/muslim/muslims/mosque/masjid/kya/par|62:9|friday|abudawud:1067~necessary duty|The Friday prayer in congregation is a duty for men. This hadith excepts women, children and the sick, and scholars also except travellers. Women may attend, and one who does not go prays the 4 rakats of Dhuhr.
Missing the Friday prayer|friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة,missed/miss/late/forgot/overslept/chhut/reh/chhoot/قضا,+prayer/prayers/pray/salah/salat/salaah/namaz/نماز/صلاة/صلاه/is/it/the/a/for/to/i/do/does/on/of/my/in/at/and/if/what/when/how/make/up/qada/qaza/gayi/gai/ho/ki/can/was/am/you/one/should/today|||ibnmajah:1123~caught the prayer|If you missed it, pray the 4 rakats of Dhuhr. If you join late but still catch one full rakat with the imam, you have caught the Friday prayer: complete the other rakat yourself.
Whether Witr is obligatory|witr/witar/vitr/vitar/witir/وتر/الوتر,obligatory/compulsory/must/fard/farz/wajib/mandatory/necessary/sunnah/sunnat/فرض/واجب/سنت,+prayer/prayers/pray/salah/salat/salaah/namaz/نماز/صلاة/صلاه/is/it/the/a/for/to/i/do/does/on/of/my/in/at/and/or/have/kya/should/are/can/skip/leave|||nasai:1676~not essential abudawud:1422~duty|The schools differ. Most scholars call Witr a strongly stressed Sunnah. The Hanafi school calls it wajib, a duty just below the obligatory prayers. All agree that it should not be neglected.
Rakats of Friday and Witr|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة,witr/witar/vitr/vitar/witir/وتر/الوتر,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/sunnah/sunnat/sunna/sunnahs/sunan/sunnats/nafl/nafil/سنت/نفل|||nasai:1420~two rak abudawud:1422~five rak|The Friday prayer is 2 obligatory rakats. Witr is an odd number: 1, 3 or 5 are all in the hadith, and 3 is the most common. Hanafis pray the 3 together with one salam. Many others pray 2, give salam, and then pray 1.
Rakats of the Friday prayer|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/sunnah/sunnat/sunna/sunnahs/sunan/sunnats/nafl/nafil/سنت/نفل|||nasai:1420~two rak muslim:2036~should observe four muslim:2041~two rak|The Friday prayer is 2 obligatory rakats, prayed in congregation after the sermon. Sunnah prayers are extra: hadith mention both 4 and 2 rakats after it. Someone who misses the Friday prayer prays the 4 rakats of Dhuhr instead.
Rakats of Witr|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,witr/witar/vitr/vitar/witir/وتر/الوتر,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/sunnah/sunnat/sunna/sunnahs/sunan/sunnats/nafl/nafil/سنت/نفل/night|||abudawud:1422~five rak bukhari:990~one rak|Witr is an odd number of rakats after Isha: 1, 3 or 5 are all in the hadith, and 3 is the most common. Hanafis pray the 3 together with one salam. Many others pray 2, give salam, and then pray 1.
Rakats of the Eid prayer|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,eid/eids/عید/عيد/العيد,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/fitr/adha/ul/al/فطر/الفطر/اضحی/الأضحى|||nasai:1420~two rak bukhari:964~two rak|Each Eid prayer is 2 rakats, with extra takbirs. The schools differ on the number of extra takbirs, so follow the imam.
Rakats of the night prayer|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,tahajjud/qiyam/تہجد/التهجد,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/sunnah/sunnat/sunna/sunnahs/sunan/sunnats/nafl/nafil/سنت/نفل/night/layl/lail/prophet|||bukhari:990~two rak bukhari:1147~eleven rak|Tahajjud has no fixed number. It is prayed two rakats at a time, so even 2 are enough, and Witr comes last. Aisha said the Prophet ﷺ did not pray more than eleven at night, Witr included.
Rakats of the Sunnah prayers|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,sunnah/sunnat/sunna/sunnahs/sunan/sunnats/nafl/nafil/سنت/نفل,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/فجر/ظہر/عصر/مغرب/عشاء/before/after/muakkadah/muakkada/regular/confirmed|||tirmidhi:415~twelve rak|One hadith counts 12 Sunnah rakats a day: 2 before Fajr, 4 before Dhuhr and 2 after it, 2 after Maghrib and 2 after Isha. The obligatory rakats are separate.
The funeral prayer has no rakats|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,janazah/janaza/janazah/funeral/jenazah/جنازہ/جنازة/الجنازة,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there|||bukhari:1334~four takbir|The funeral prayer has no rakats. It is prayed standing, with 4 takbirs, and without bowing or prostration.
Rakats in the daily prayers|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد,+fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/فجر/ظہر/عصر/مغرب/عشاء/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/travel/travelling/traveling/traveller/journey/safar/musafir/qasr/سفر;rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/فجر/ظہر/عصر/مغرب/عشاء,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there/travel/travelling/traveling/traveller/journey/safar/musafir/qasr/سفر;rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,travel/travelling/traveling/traveller/journey/safar/musafir/qasr/سفر,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/فجر/ظہر/عصر/مغرب/عشاء/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there|||bukhari:350|The obligatory prayers are Fajr 2, Dhuhr 4, Asr 4, Maghrib 3 and Isha 4 rakats. Sunnah and Witr prayers are extra. On a journey the prayers of 4 are shortened to 2.
Rakats of each prayer|rakat/rakats/rakah/rakahs/rakaat/raka/rakaats/rakaah/rakaahs/rakath/rakaths/rakhat/rakhats/رکعت/رکعات/رکعتیں/رکعتين/ركعة/ركعات,fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/فجر/ظہر/عصر/مغرب/عشاء/friday/jumuah/jummah/jumma/jumah/juma/jumua/jumaa/جمعہ/جمعه/الجمعة/witr/witar/vitr/vitar/witir/وتر/الوتر/eid/eids/عید/عيد/العيد,+many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد/prayer/prayers/pray/prayed/salah/salat/salaah/namaz/نماز/صلاة/fard/farz/فرض/obligatory/compulsory/daily/day/each/every/there|||bukhari:350 nasai:1420~two rak abudawud:1422~five rak|The obligatory prayers are Fajr 2, Dhuhr 4, Asr 4, Maghrib 3 and Isha 4 rakats. The Friday prayer and each Eid prayer are 2. Witr is an odd number, most often 3.
Smoking and vaping|smoking/smoker/cigarette/cigarettes/tobacco/vape/vaping/shisha/hookah/sigaret/سگریٹ/تمباکو/التدخين,+smoke/is/are/can/i/a/the/it/in/my/to/for/do/does/what/about/of/on/or/and/keep/have/get/own/us/we/be/if/at/halal/halala/haram/haraam/allowed/permissible/permitted/forbidden/sin/islam/islamic/ok/okay/muslim/muslims/ruling/fatwa/jaiz/kya/hai/quran/hadith/say/says/bad/wrong/makruh/quit/stop/person/health/harm/harmful/nicotine/during/while;smoke,i/we/haram/haraam/halal/halala/allowed/permissible/permitted/forbidden/sin/makruh/jaiz/fast/fasting/quit,+is/are/can/i/a/the/it/in/my/to/for/do/does/what/about/of/on/or/and/keep/have/get/own/us/we/be/if/at/halal/halala/haram/haraam/allowed/permissible/permitted/forbidden/sin/islam/islamic/ok/okay/muslim/muslims/ruling/fatwa/jaiz/kya/hai/quran/hadith/say/says/bad/wrong/makruh/quit/stop/person/health/harm/harmful/nicotine/during/while|2:195 4:29|destruction;kill|ibnmajah:2340~harming|These sources do not mention tobacco or vaping. They forbid harming yourself and others. Many scholars today say smoking is forbidden because of its harm, and some say it is disliked. Ask a qualified scholar.
Women and work|women/woman/wife/wives/girl/girls/lady/ladies/female/aurat/khawateen/عورت/خواتین/المرأة,work/working/works/job/jobs/career/earn/earning/employment/office/business/کام/نوکری/ملازمت/عمل,+is/are/can/i/a/the/it/in/my/to/for/do/does/what/about/of/on/or/and/keep/have/get/own/us/we/be/if/at/halal/halala/haram/haraam/allowed/permissible/permitted/forbidden/sin/islam/islamic/ok/okay/muslim/muslims/ruling/fatwa/jaiz/kya/hai/quran/hadith/say/says/bad/wrong/makruh/outside/home/house/money/with/men/husband/married/their/her/his/she/after/marriage/go|4:32 28:23|women|bukhari:5224~carry|These sources show women working. The Quran mentions two women with their flocks, and Asma bint Abu Bakr worked with her husband’s horse and carried date stones from his land. Scholars add conditions and differ on the details, so ask one about your own situation.
Keeping a dog|dog/dogs/puppy/kutta/کتا/الكلب/كلب,keep/keeping/have/having/own/pet/pets/home/house/indoors/inside/allowed/halal/haram/permissible/permitted/buy/get/touch/saliva/lick/licks/licked/impure/najis/unclean/raise,+is/are/can/i/a/the/it/in/my/to/for/do/does/what/about/of/on/or/and/keep/have/get/own/us/we/be/if/at/halal/halala/haram/haraam/allowed/permissible/permitted/forbidden/sin/islam/islamic/ok/okay/muslim/muslims/ruling/fatwa/jaiz/kya/hai/quran/hadith/say/says/bad/wrong/makruh/pet/pets/home/house/indoors/inside/keeping/having/buy/touch/saliva/lick/licks/licked/impure/najis/unclean/raise/clothes/guard/guide/hunting/farm|5:4|hunting|bukhari:2322~guarding bukhari:172~seven times|These hadith allow a dog for hunting, herding or guarding a farm. They say that keeping one without such a need reduces a person’s reward each day. A dish that a dog drinks from is washed seven times. The schools of law differ on the details, so ask a scholar.
Mortgages and interest|mortgage/mortgages/remortgage,+halal/halala/haram/allowed/permissible/permitted/forbidden/islam/islamic/ok/okay/home/house/bank/loan/loans/interest/riba/usury/buy/buying/take/taking/get/can/muslim/muslims/ruling/house/property/usa/uk/west|2:275 2:278 3:130|usury;interest|muslim:4093~cursed|These sources forbid riba, which is interest or usury. They do not mention modern mortgages. Whether a particular contract involves riba, and what to do if you have no other way, are questions for a qualified scholar.
Praying Isha before midnight|isha/عشاء,midnight,before/by,+pray/prayer/prayers/salah/salat/namaz/نماز/fard/farz/now/still/just/already/today/tonight/yesterday/last/night/past/passed/late/time/make/up/qada/qaza/qadha/can/do/it/ok/okay/allowed/valid/accepted/before/after/until/till/fajr/dawn/midnight/12/am/clock/asleep/sleep/slept/fell/woke/forgot/forget/busy/work/because/so/but/should/isha/عشاء/بعد/رات/آدھی/قضا/kya/kar/sakta/sakte/sakti/hoon/hun/baad/raat/aadhi/ab/gayi/gai/ho/meri/reh/chhut/mised/miised/missed/miss/delay/delayed|4:103|prayer|muslim:1385~half of the night|One hadith gives the time of Isha as until half of the night, so pray it before then. That is halfway between Maghrib and Fajr, which is not always 12 o’clock.
Praying Isha after midnight|isha/عشاء,midnight/12/late/passed/past/aadhi/آدھی,+pray/prayer/prayers/salah/salat/namaz/نماز/fard/farz/now/still/just/already/today/tonight/yesterday/last/night/past/passed/late/time/make/up/qada/qaza/qadha/can/do/it/ok/okay/allowed/valid/accepted/before/after/until/till/fajr/dawn/midnight/12/am/clock/asleep/sleep/slept/fell/woke/forgot/forget/busy/work/because/so/but/should/isha/عشاء/بعد/رات/آدھی/قضا/kya/kar/sakta/sakte/sakti/hoon/hun/baad/raat/aadhi/ab/gayi/gai/ho/meri/reh/chhut/mised/miised/missed/miss/delay/delayed|4:103|prayer|muslim:1385~half of the night muslim:1569~remembers it bukhari:597~remembers it|Yes, still pray it now. If you slept or forgot, the Prophet ﷺ said to pray when you remember. One hadith gives the time of Isha as until half of the night. That is halfway between Maghrib and Fajr, which is not always 12 o’clock. Many scholars say Isha may still be prayed until Fajr, though delaying it past the middle of the night without a reason is disliked. Others say its time has then ended and you make it up. Either way, pray it and do not leave it.
When Isha ends|isha/عشاء,end/ends/until/till/last/deadline/finish/finishes/khatam/tak/ختم/تک,+کا/کی/ہے/parh/parhna/padh/sakte/sakta/sakti/hain/ho/hota/hoti/karna/ka/time/times/when/prayer/salah/salat/namaz/نماز/can/pray/i/waqt/وقت/kab/does/what/latest|4:103|prayer|muslim:1385~half of the night muslim:1569~remembers it bukhari:597~remembers it|One hadith gives the time of Isha as until half of the night. That is halfway between Maghrib and Fajr, which is not always 12 o’clock. Many scholars say Isha may still be prayed until Fajr, though delaying it past the middle of the night without a reason is disliked. Others say its time has then ended and you make it up. If you slept or forgot, pray it when you remember.
Missed prayer|fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/prayer/prayers/salah/salat/namaz/namazein/نماز/نمازیں/فجر/ظہر/عصر/مغرب/عشاء,missed/miss/mised/miised/overslept/oversleep/forgot/forgotten/forget/qada/qaza/qadha/chhut/reh/rah/choot/chhoot/قضا,+pray/prayer/prayers/salah/salat/namaz/نماز/fard/farz/now/still/just/already/today/tonight/yesterday/last/night/past/passed/late/time/make/up/qada/qaza/qadha/can/do/it/ok/okay/allowed/valid/accepted/before/after/until/till/fajr/dawn/midnight/12/am/clock/asleep/sleep/slept/fell/woke/forgot/forget/busy/work/because/so/but/should/isha/عشاء/بعد/رات/آدھی/قضا/kya/kar/sakta/sakte/sakti/hoon/hun/baad/raat/aadhi/ab/gayi/gai/ho/meri/reh/chhut/mised/miised/missed/miss/delay/delayed/what/how/many/some/one/do/morning/sun/sunrise/fajr/dhuhr/zuhr/zuhur/zohar/asr/maghrib/isha/school/office|20:14|prayer|muslim:1569~remembers it bukhari:597~remembers it|Pray it as soon as you remember or wake up. The Prophet ﷺ said this about a prayer missed through sleep or forgetting. If it was missed on purpose, most scholars say to repent and make it up as well. If you missed several, many scholars say to pray them in order.
How many angels|angel/angels/farishte/فرشتے/ملائكة/الملائكة,many/number/count/total/kitne/kitni/kitna/کتنے/کتنی/کتنا/تعداد/كم/عدد|74:31|none knows||The Quran gives no total number of angels. Only Allah knows it.
`.trim().split("\n");

const fillers = "allah god hain hai ka ki ke mein me tha the kaun total".split(" ");

export const topics = [...facts, ...lines].flatMap((line) => {
  const [title, matches, ...rest] = line.split("|");
  return matches.split(";").map((match) => [title, match, ...rest]);
}).map(([title, match, quran, phrases, hadith, fact = ""]) => {
  const groups = match.split(",");
  const list = (text, by = " ") => text.split(by).filter(Boolean);
  return {
    title,
    fact,
    match: groups.filter((group) => group[0] !== "+").map((group) => group.split("/")),
    known: new Set([...fillers, ...match.replace(/\+/g, "").split(/[,/]/)].map(fold)),
    quran: list(quran),
    phrases: list(phrases, ";"),
    hadith: list(hadith, / (?=[a-z]+:)/).map((ref) => ref.split("~")[0]),
    words: Object.fromEntries(list(hadith, / (?=[a-z]+:)/).filter((ref) => ref.includes("~")).map((ref) => ref.split("~"))),
  };
});

/** The most specific topic whose every word group is in the question. */
export function findTopic(groups, query) {
  const raw = new Set(query.toLowerCase().match(/[\p{L}]+/gu) || []);
  const folded = new Set(fold(query).match(/[\p{L}]+/gu) || []);
  const fact = topics.find((topic) => topic.fact &&
    topic.match.every((group) => group.some((word) => folded.has(fold(word)))) &&
    groups.every((group) => topic.known.has(group.word)));
  if (fact) return { ...fact, alone: true };
  const has = (word) => raw.has(word) || groups.some((group) => group.words.has(word) || group.word === word);
  const found = topics
    .filter((topic) => !topic.fact && topic.match.every((group) => group.some(has)))
    .sort((a, b) => b.match.length - a.match.length);
  // Two equally specific topics mean the question is about how they relate.
  return found.length ? { ...found[0], alone: found[1]?.match.length !== found[0].match.length } : null;
}
