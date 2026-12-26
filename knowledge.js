import { fold } from "./text-normalization.js";
import { groups } from "./content.js";
import { prophets, seerah } from "./prophets.js";
import { seerahReports } from "./story-sources.js";

/**
 * Short facts for who, what, when, where and how many questions.
 * Each line: phrases that select it | title | text | references.
 * A phrase matches when all its words are in the question. "+" lists other words
 * the text answers. A reference is a Quran place or collection:number, then "~"
 * and words that must appear in it. Dates are CE unless marked AH.
 * Checked by: knowledge.test.js.
 */
const lines = `
prophet|Prophet Muhammad ﷺ|Muhammad ﷺ is the last prophet of Islam. He was born in Makkah around 570, received the first revelation around 610, moved to Madinah in 622 and died there in 632.|33:40~seal
first prophet,first messenger,prophet first,پہلے نبی,+who was sent|The first prophet|Adam is commonly held to be the first prophet. Nuh is called the first messenger sent to the people of the earth.|2:31~adam bukhari:3340~first amongst
prophet born,prophet birth,prophet birthday,prophet birthplace,نبی پیدائش,+old year date mawlid|Birth of the Prophet ﷺ|He was born in Makkah around 570, in the Year of the Elephant. The month is usually given as Rabi al-Awwal. Scholars differ over the exact day.|105:1~elephant
prophet die,prophet died,prophet death,prophet dead,prophet passed away,نبی وفات,+old age year date wisal|Death of the Prophet ﷺ|He died in Madinah in 632 (11 AH), in the month of Rabi al-Awwal, aged about 63.|3:144~messenger
prophet buried,prophet grave,prophet tomb|Where the Prophet ﷺ is buried|He is buried in Madinah, in the room of his wife Aisha, now inside the Prophet’s Mosque. Abu Bakr and Umar are buried beside him.|
prophet wives,prophet wife,prophet marry,prophet married,mothers believers,ummahat mominin,+names list|Wives of the Prophet ﷺ|Eleven wives are commonly counted: Khadijah, Sawdah, Aisha, Hafsah, Zaynab bint Khuzaymah, Umm Salamah, Zaynab bint Jahsh, Juwayriyah, Umm Habibah, Safiyyah and Maymunah. He married no one else while Khadijah was alive. The Quran calls his wives the mothers of the believers.|33:6~mothers
prophet children,prophet sons,prophet daughters,prophet son,prophet daughter,prophet kids,+names list|Children of the Prophet ﷺ|Seven children are commonly counted. Khadijah was the mother of six: Qasim, Abdullah, Zaynab, Ruqayyah, Umm Kulthum and Fatimah. Ibrahim was the son of Mariyah. Only Fatimah outlived him.|
prophet mother,prophet father,prophet parents,aminah,+name|Parents of the Prophet ﷺ|His father was Abdullah, son of Abd al-Muttalib, who died before he was born. His mother was Aminah bint Wahb, who died when he was about six.|93:6~orphan
halimah,prophet foster mother,prophet nurse|Halimah|Halimah of the Banu Sad tribe nursed the Prophet ﷺ when he was a baby and was his foster mother.|
prophet grandfather,abdul muttalib,abd al muttalib|Abd al-Muttalib|Abd al-Muttalib was the grandfather of the Prophet ﷺ. He cared for him after his mother died, for about two years.|
abu talib,prophet uncle,prophet uncles|Uncles of the Prophet ﷺ|Abu Talib raised and protected him after his grandfather died. Hamzah and Abbas became Muslims. Abu Lahab opposed him.|111:1~lahab
prophet tribe,prophet clan,quraysh,banu hashim|Tribe of the Prophet ﷺ|He belonged to the Banu Hashim clan of the Quraysh, the leading tribe of Makkah.|106:1~quraysh
year elephant,abrahah,elephant army|The Year of the Elephant|Around 570, Abrahah marched on Makkah with an army that had an elephant, to destroy the Kaaba. The Quran says Allah sent birds that pelted them with stones.|105:1~elephant 105:3~birds
first revelation,revelation begin,revelation start,cave hira,hira,quran first revealed,first verse revealed,first ayah revealed,first surah revealed,پہلی وحی,+angel jibril gabriel|The first revelation|Around 610, in the cave of Hira near Makkah, the angel Jibril brought the first words of the Quran, the opening of Surah Al-Alaq. The Prophet ﷺ was about 40.|96:1~read
quran revealed,quran revelation,quran sent down,قرآن نازل,+long years take took|When the Quran was revealed|Revelation began around 610, in Ramadan, and continued for about 23 years until shortly before the Prophet ﷺ died in 632.|2:185~ramadān 97:1~night
last verse revealed,last ayah revealed,last surah revealed,last revelation|The last revelation|Scholars differ over the last ayah: 2:281 is often named. Ibn Abbas said that An-Nasr (110) was the last complete surah.|2:281~day 110:1~conquest
prophet miracles,prophet miracle,+greatest splitting moon|Miracles of the Prophet ﷺ|The Quran is his lasting miracle. Others reported include the splitting of the moon, the night journey, and water flowing for his companions.|54:1~moon 17:1~night
isra,miraj,isra miraj,night journey,meraj,shab e meraj,معراج,+date heaven ascension|Isra and Miraj|In one night the Prophet ﷺ was taken from Makkah to Al-Aqsa in Jerusalem (Isra) and then up through the heavens (Miraj), before the Hijrah. The five daily prayers were made obligatory then. Scholars differ over the date.|17:1~night
buraq|Buraq|Buraq is the animal that carried the Prophet ﷺ on the night journey.|17:1~night
year sorrow|The Year of Sorrow|Around 619, both Khadijah and Abu Talib died. It is called the Year of Sorrow.|
taif|The journey to Taif|Around 619 the Prophet ﷺ went to Taif to call its people to Islam. They rejected him and threw stones at him, and he did not ask for their destruction.|
abyssinia,habasha,first hijrah,najashi,negus|Migration to Abyssinia|Around 615, some Muslims fled persecution in Makkah and went to Abyssinia, where its Christian king, the Negus (Najashi), protected them.|
aqabah,pledge aqabah|The pledges of Aqabah|In 621 and 622, people from Yathrib (Madinah) pledged themselves to the Prophet ﷺ at Aqabah near Makkah. This prepared the way for the Hijrah.|
hijrah,hijra,hijrat,hegira,migration madinah,prophet migrate,ہجرت,+date year calendar islamic medina|The Hijrah|In 622 the Prophet ﷺ moved from Makkah to Madinah with Abu Bakr. The Islamic calendar counts its years from this one.|9:40~cave
constitution madinah,charter madinah|The Constitution of Madinah|After the Hijrah in 622, this agreement set out the rights and duties of the Muslims, the Jewish tribes and others in Madinah as one community.|
ansar,muhajirun,muhajirin|Muhajirun and Ansar|The Muhajirun were the Muslims who migrated from Makkah. The Ansar were the people of Madinah who helped them.|9:100~emigrants;helpers;muhāj;muhaj
qibla changed,qibla change,change qibla,first qibla,+direction jerusalem aqsa|The change of qibla|Muslims first prayed towards Jerusalem. About 16 or 17 months after the Hijrah, in 2 AH (624), the direction became the Kaaba.|2:144~mosque
badr,بدر,غزوہ بدر,+battle first muslims won win army date year fought|The Battle of Badr|Badr was the first major battle, in Ramadan 2 AH (624), between Madinah and Makkah. About 313 Muslims defeated around 1,000 Quraysh.|3:123~badr
uhud,ohud,احد,+battle date year won lost hill fought|The Battle of Uhud|In 3 AH (625) a Makkan army fought the Muslims at Mount Uhud near Madinah. The Muslims suffered a setback after archers left their post. About 70 were killed, including Hamzah.|3:121~battle
trench,khandaq,ahzab battle,battle confederates,خندق,+battle date year dig dug idea|The Battle of the Trench|In 5 AH (627) an alliance besieged Madinah. The Muslims dug a trench, an idea suggested by Salman al-Farisi, and the siege failed.|33:9~forces;armies;troops;hosts
hudaybiyyah,hudaibiya,sulh hudaybiyyah,صلح حدیبیہ,+treaty peace date year pact sign signed|The Treaty of Hudaybiyyah|In 6 AH (628) the Muslims and Quraysh agreed a ten-year truce at Hudaybiyyah near Makkah. The Muslims returned without Umrah that year and could come the next.|48:1~conquest
khaybar,khyber battle,+battle date year fought|The Battle of Khaybar|In 7 AH (628) the Muslims captured the fortresses of Khaybar, an oasis north of Madinah.|
mutah,+battle date year fought|The Battle of Mutah|In 8 AH (629) a Muslim force met a Byzantine army at Mutah in today’s Jordan. Zayd ibn Harithah, Jafar and Abdullah ibn Rawahah were killed, and Khalid ibn al-Walid brought the army home.|
conquest makkah,makkah conquered,conquer makkah,fath makkah,fatah makkah,فتح مکہ,+date year fall victory|The conquest of Makkah|In Ramadan 8 AH (January 630) the Prophet ﷺ entered Makkah with about 10,000 people and little fighting. He forgave most of its people and removed the idols from the Kaaba.|110:1~conquest
hunayn,+battle date year fought|The Battle of Hunayn|Soon after the conquest of Makkah in 8 AH (630), the Muslims defeated the Hawazin and Thaqif tribes at Hunayn, after first being thrown back.|9:25~hunayn
tabuk,+battle expedition date year|The expedition to Tabuk|In 9 AH (630) the Prophet ﷺ led a large army north to Tabuk to face the Byzantines. No battle took place.|
farewell sermon,farewell pilgrimage,farewell hajj,last sermon,last khutbah,khutbah hajjatul wida,خطبہ حجۃ الوداع,+prophet date year said|The Farewell Pilgrimage|In 10 AH (632) the Prophet ﷺ made his Hajj and spoke to the people. He declared life, property and honour sacred, ended claims of usury and blood revenge, and told them to treat women well.|5:3~perfected
prophet battles,prophet fight,ghazwa,ghazwat,+number led major|Battles of the Prophet ﷺ|The best known are Badr (624), Uhud (625), the Trench (627), Khaybar (628), Hunayn (630) and the conquest of Makkah (630). Historians count about 27 expeditions that he led. Most had little or no fighting.|3:123~badr
first muslim,first accept islam,first convert,first believer,first believe,first woman islam,first man islam,first child islam,پہلا مسلمان|The first Muslims|Khadijah was the first to believe. Abu Bakr is known as the first free man, Ali as the first child, and Zayd ibn Harithah as the first freed slave.|
first martyr,first shaheed,sumayyah,+woman|The first martyr|Sumayyah, the mother of Ammar ibn Yasir, is known as the first martyr in Islam. She was killed in Makkah for her faith.|
first muadhin,first muezzin,first adhan,first azan,bilal,bilal habashi,بلال,+gave call called|Bilal ibn Rabah|Bilal was a freed slave from an Abyssinian family. He was tortured in Makkah for his faith. The Prophet ﷺ chose him to give the first adhan in Madinah.|
adhan begin,adhan start,adhan history,azan start,adhan dream|How the adhan began|In Madinah, early after the Hijrah, Abdullah ibn Zayd saw the words of the adhan in a dream. The Prophet ﷺ approved them and told Bilal to make the call.|
khadijah,khadija,خدیجہ,+wife prophet first died death die|Khadijah|Khadijah bint Khuwaylid was a merchant of Makkah, the first wife of the Prophet ﷺ and the first person to believe in him. She died around 619.|
aisha,ayesha,عائشہ,+wife prophet died death die daughter|Aisha|Aisha was the daughter of Abu Bakr and a wife of the Prophet ﷺ. She was a leading scholar and narrated more than 2,000 hadith. She died around 678.|24:11~slander;lie;falsehood
fatimah,fatima,فاطمہ,+daughter prophet wife died death die|Fatimah|Fatimah was the youngest daughter of the Prophet ﷺ and Khadijah, the wife of Ali, and the mother of Hasan and Husayn. She died in 632, a few months after her father.|
hafsah|Hafsah|Hafsah was the daughter of Umar and a wife of the Prophet ﷺ. The first written collection of the Quran was kept with her.|
rightly guided caliphs,four caliphs,rashidun,khulafa rashidun,first four caliphs,caliphs,khalifa,four khalifas,خلفائے راشدین,خلفاء راشدین,+names list order years|The four rightly guided caliphs|Abu Bakr (632–634), Umar (634–644), Uthman (644–656) and Ali (656–661).|24:55~successors;succession;succeed;authority
first caliph,first khalifa,abu bakr,ابوبکر,ابو بکر,پہلا خلیفہ,پہلے خلیفہ,+siddiq friend prophet died death die caliph|Abu Bakr|Abu Bakr as-Siddiq was the closest friend of the Prophet ﷺ and the first caliph (632–634). He went with him on the Hijrah and had the Quran collected in one volume. He died in 634.|9:40~cave
second caliph,second khalifa,umar,omar,umar khattab,عمر,+farooq died death die killed caliph martyred|Umar ibn al-Khattab|Umar, called al-Faruq, was the second caliph (634–644). Under him Muslims took Jerusalem, Syria, Egypt and much of Persia, and the Hijri calendar began. He was killed in Madinah in 644.|
third caliph,third khalifa,uthman,usman,osman ghani,عثمان,+died death die killed caliph ghani|Uthman ibn Affan|Uthman was the third caliph (644–656) and married two daughters of the Prophet ﷺ. He had standard copies of the Quran made and sent to the main cities. He was killed in Madinah in 656.|
fourth caliph,fourth khalifa,ali,ali talib,علی,+cousin son in law prophet died death die killed caliph married|Ali ibn Abi Talib|Ali was the cousin of the Prophet ﷺ, the husband of Fatimah and the fourth caliph (656–661). He was killed in Kufa in 661.|
ten promised paradise,ashara mubashara,ashra mubashra,عشرہ مبشرہ,+companions names list|The ten promised Paradise|Abu Bakr, Umar, Uthman, Ali, Talhah, Zubayr, Abd al-Rahman ibn Awf, Sad ibn Abi Waqqas, Said ibn Zayd and Abu Ubaydah.|
sahabah,sahaba,sahabi,companion,صحابہ,+prophet meaning|Companions|A companion (sahabi) is someone who met the Prophet ﷺ as a believer and died as a Muslim.|48:29~messenger 9:100~pleased
hamzah,hamza|Hamzah|Hamzah was an uncle of the Prophet ﷺ, known for his courage. He was killed at Uhud in 625.|
khalid walid,khalid,sword allah,saifullah,+died death die|Khalid ibn al-Walid|Khalid was a great commander, called the Sword of Allah. He became Muslim around 629, led armies in Arabia, Iraq and Syria, and died in 642.|
abu hurayrah,abu huraira,narrated most hadith,most hadith,ابوہریرہ|Abu Hurayrah|Abu Hurayrah was a companion who narrated more hadith than any other, about 5,374 with repetitions.|
salman farsi,salman farisi|Salman al-Farisi|Salman was a Persian companion who travelled far in search of true faith. He suggested the trench that protected Madinah in 627.|
zayd harithah,companion named quran,sahabi named quran|Zayd ibn Harithah|Zayd was freed and raised by the Prophet ﷺ. He is the only companion named in the Quran.|33:37~zayd
hasan,hassan|Hasan ibn Ali|Hasan was the elder son of Ali and Fatimah and a grandson of the Prophet ﷺ. In 661 he gave up the caliphate to Muawiyah to keep peace.|
husayn,hussain,imam husayn,حسین,+killed martyred died death|Husayn ibn Ali|Husayn was the younger son of Ali and Fatimah and a grandson of the Prophet ﷺ. He was killed at Karbala in 680 (61 AH).|
karbala,کربلا,+battle date year happened|Karbala|On 10 Muharram 61 AH (680), Husayn, the grandson of the Prophet ﷺ, and his small group were killed at Karbala in Iraq by the army of the Umayyad ruler Yazid.|
muawiyah|Muawiyah|Muawiyah ibn Abi Sufyan was a companion and scribe of the Prophet ﷺ. He founded the Umayyad caliphate in 661 and ruled from Damascus until 680.|
umar abdul aziz,umar abd al aziz|Umar ibn Abd al-Aziz|He was the Umayyad caliph from 717 to 720, remembered for justice and simple living.|
collected quran,compiled quran,compile quran,compiled,quran written,quran book form,quran collected,+first zayd|How the Quran was collected|After many reciters died in 633, Abu Bakr had Zayd ibn Thabit collect the written Quran in one volume. Around 650, Uthman had standard copies made from it.|
longest surah,biggest surah,largest surah,سب سے بڑی سورت,+quran name|The longest surah|Al-Baqarah, surah 2, is the longest, with 286 ayahs.|2:1~alif
shortest surah,smallest surah,سب سے چھوٹی سورت,+quran name|The shortest surah|Al-Kawthar, surah 108, is the shortest, with 3 ayahs.|108:1~kawthar;abundan
longest ayah,longest verse,longest ayat,+quran|The longest ayah|2:282 in Al-Baqarah is the longest ayah. It is about writing down debts.|2:282~debt
ayatul kursi,ayat kursi,throne verse,ayat al kursi,آیت الکرسی,آیة الكرسي,+surah where|Ayat al-Kursi|Ayat al-Kursi is ayah 255 of Surah Al-Baqarah. It describes the life, knowledge and power of Allah.|2:255~ever-living;living
surah bismillah,surah without bismillah,+two twice begin start no|Bismillah in the surahs|Every surah except At-Tawbah (9) begins with Bismillah. An-Naml (27) has it twice, because it also appears in ayah 30.|27:30~merciful;compassion
makki surahs,madani surahs,makki,madani,meccan surahs,medinan surahs,+difference between|Makki and Madani surahs|Surahs revealed before the Hijrah are called Makki and those after it Madani. By the usual count 86 are Makki and 28 are Madani.|
woman named quran,woman mentioned quran,women named quran,surah named woman|The woman named in the Quran|Maryam is the only woman mentioned by name in the Quran. Surah 19 is named after her.|3:42~mary
sajdah quran,sajda tilawat,prostration verses,verses prostration,sajdahs,+number|Prostration ayahs|Most schools count 14 or 15 ayahs of prostration in the Quran. The well-known Maliki count is 11.|32:15~prostrat
surah fatihah,fatihah,fatiha,سورہ فاتحہ,+ayahs verses|Al-Fatihah|Al-Fatihah is the first surah, with 7 ayahs. It is recited in the rakats of prayer. The schools differ on whether someone praying behind an imam recites it too.|1:2~praise 15:87~seven
surah ikhlas,ikhlas,+one third quran virtue|Al-Ikhlas|Al-Ikhlas, surah 112, declares that Allah is One. The Prophet ﷺ said it equals one third of the Quran.|112:1~one bukhari:5013~one-third
quran,+meaning word book|The Quran|The Quran is the word of Allah revealed in Arabic to the Prophet Muhammad ﷺ through the angel Jibril over about 23 years. It has 114 surahs.|2:2~book;scripture 26:193~trust
islam,اسلام,+mean meaning word religion|Islam|Islam means submitting to Allah. It is the faith of worshipping Allah alone and following the Prophet Muhammad ﷺ. It rests on five pillars.|3:19~islam
five pillars,pillars islam,pillars,ارکان اسلام,+name list|The five pillars|The testimony of faith (shahada), prayer, zakat, fasting in Ramadan and Hajj for those who are able.|bukhari:8~five
articles faith,six articles,pillars iman,iman,ارکان ایمان,ایمان,+mean list|The six articles of faith|Belief in Allah, His angels, His books, His messengers, the Last Day and the divine decree.|4:136~angels
shahada,shahadah,kalima,kalma,testimony faith,کلمہ,+words mean first|The shahada|“There is no god but Allah, and Muhammad is the Messenger of Allah.” Saying it with belief is the first pillar and the way to enter Islam.|47:19~none has the right 48:29~messenger
tawheed,tawhid,oneness,توحید|Tawheed|Tawheed is belief that Allah is One, without partner, and that He alone is worshipped.|112:1~one 2:163~one
names allah,99 names,asma husna,اللہ نام,اسماء الحسنى,+ninety nine beautiful|The names of Allah|A hadith says Allah has 99 names and that whoever knows them will enter Paradise. Scholars say His names are not limited to 99.|7:180~names bukhari:2736~ninety-nine
allah,god,اللہ|Allah|Allah is the one God, the Creator of everything. He has no partner, no parent and no child.|112:1~one 2:255~living
jibril,jibreel,gabriel,جبریل,+angel revelation|Jibril|Jibril (Gabriel) is the angel who brought the revelation to the prophets.|2:97~gabriel 26:193~trust
mikail,michael|Mikail|Mikail (Michael) is an angel named in the Quran with Jibril. Reports connect him with rain and provision.|2:98~michael
israfil,trumpet,blow trumpet,+angel who|Israfil|Israfil is known as the angel who will blow the Trumpet for the Day of Judgement.|39:68~trumpet
angel death,malak maut,azrael,izrail,ملک الموت,+name|The Angel of Death|The Quran calls him the Angel of Death. The name Azrael (Izrail) is popular, but it is not in the Quran or authentic hadith.|32:11~angel of death
munkar,nakir,munkar nakir,questions grave,+angels three asked|Questions in the grave|Two angels, called Munkar and Nakir in a report, ask the dead: Who is your Lord? What is your religion? Who is your prophet?|14:27~firm
kiraman katibin,recording angels,angels write,angels shoulders|The recording angels|Honourable angels write down what every person does.|82:11~honourable;honorable;noble
angels,angel,فرشتے,ملائكة,+made created light names main|Angels|Angels are created from light and never disobey Allah. The Quran names Jibril and Mikail, Malik, the keeper of Hell, and Harut and Marut.|66:6~angels 2:98~gabriel
holy books,divine books,books allah,revealed books,torah,zabur,psalms,injil,gospel,tawrat,scriptures,+four given sent list|The revealed books|The Tawrat was given to Musa, the Zabur to Dawud, the Injil to Isa and the Quran to Muhammad ﷺ. The Quran also mentions scrolls of Ibrahim and Musa.|3:3~gospel;torah 4:163~psalms 87:19~abraham
qadr decree,taqdeer,taqdir,predestination,divine decree,destiny,تقدیر|Divine decree|Belief in decree (qadar) means that Allah knows and has measured everything, while people choose and answer for what they do.|54:49~measure;decree
jinn,jinns,جن,+made created fire|Jinn|Jinn are unseen beings created from fire. Like people, they can believe or disbelieve and will be judged.|55:15~fire 51:56~jinn
iblis,shaytan,satan,devil,شیطان,+angel jinn refused bow|Iblis|Iblis refused to bow to Adam out of pride and became the enemy of people. The Quran says he was one of the jinn.|18:50~jinn
dajjal,دجال,+antichrist false messiah|The Dajjal|The Dajjal is the false messiah who will appear before the Last Day and mislead many people. Isa will kill him. Muslims ask Allah for protection from him in prayer.|
mahdi,مہدی|The Mahdi|Reports describe the Mahdi as a leader from the family of the Prophet ﷺ who will fill the earth with justice near the end of time.|
yajuj majuj,gog magog,yajooj majooj,یاجوج ماجوج|Yajuj and Majuj|Yajuj and Majuj (Gog and Magog) are peoples held behind a barrier built by Dhul-Qarnayn. They will be released near the end of time.|18:94~gog 21:96~gog
signs judgement,signs judgment,signs qiyamah,signs hour,signs last day,major signs,minor signs,قیامت نشانیاں,+day ten list end times|Signs of the Last Day|A hadith lists ten major signs: smoke, the Dajjal, the Beast, the sun rising from the west, the return of Isa, Yajuj and Majuj, three great landslides, and a fire from Yemen. Only Allah knows the time.|7:187~hour 47:18~hour;signs
barzakh,life grave|Barzakh|Barzakh is the stage between death and the resurrection.|23:100~barrier
gates paradise,doors paradise,gates jannah,doors jannah,+eight rayyan|The gates of Paradise|Paradise has eight gates. One is called Ar-Rayyan, for those who fasted.|39:73~gates bukhari:3257~eight gates
gates hell,doors hell,gates jahannam,+seven|The gates of Hell|The Quran says Hell has seven gates.|15:44~seven gates
kaaba,kabah,kaba,kaaba built,built kaaba,build kaaba,کعبہ,خانہ کعبہ,+first who|The Kaaba|The Kaaba in Makkah is the direction of prayer. The Quran says Ibrahim and Ismail raised its foundations. The Quraysh rebuilt it in the lifetime of the Prophet ﷺ.|2:127~foundations 3:96~first house
zamzam,زمزم,+water well start|Zamzam|Zamzam is the well near the Kaaba. It sprang up for Hajar and her baby Ismail when she searched for water.|14:37~valley
black stone,hajar aswad,حجر اسود|The Black Stone|The Black Stone is set in a corner of the Kaaba. Pilgrims begin each round of tawaf there. It is honoured, not worshipped.|
largest mosque,biggest mosque,masjid haram,sacred mosque,سب سے بڑی مسجد,+world makkah|The largest mosque|Masjid al-Haram in Makkah, which surrounds the Kaaba, is the largest mosque in the world.|3:96~first house
first mosque,masjid quba,quba,+built world|The first mosque|Quba mosque, near Madinah, was the first mosque built by the Prophet ﷺ, in 622. The Quran calls the Kaaba the first House set up for people.|9:108~mosque 3:96~first house
masjid nabawi,prophet mosque,+built madinah|The Prophet’s Mosque|Masjid an-Nabawi in Madinah was built by the Prophet ﷺ and his companions in 622. He is buried there.|
aqsa,masjid aqsa,al aqsa,مسجد اقصی,+jerusalem mosque where first qibla|Al-Aqsa|Masjid al-Aqsa is in Jerusalem. It was the first qibla, and the Prophet ﷺ was taken there on the night journey.|17:1~aqsā
dome rock,+built jerusalem|The Dome of the Rock|The Dome of the Rock in Jerusalem was completed in 691–692 under the Umayyad caliph Abd al-Malik.|
zakat rate,zakat percentage,zakat percent,zakat amount,zakat calculate,much zakat,زکوۃ کتنی,+pay money savings gold due|The rate of zakat|Zakat on money, gold, silver and trade goods is 2.5% (one fortieth) once a year, on wealth held for a lunar year above the minimum (nisab). Other rates apply to crops and animals.|9:103~charity;wealth
nisab,zakat threshold,zakat minimum|Nisab|Nisab is the minimum wealth on which zakat is due. It is commonly set at about 85 g of gold or 595 g of silver. Some scholars use about 87.5 g and 612 g.|
zakat,زکوٰۃ,+mean meaning|Zakat|Zakat is a yearly duty on Muslims with enough wealth to give a set share to eligible people. It is one of the five pillars.|9:60~poor
umrah,umra,عمرہ,+steps perform mean difference|Umrah|Umrah is a visit to Makkah that can be made at any time of year. Its acts are ihram, tawaf around the Kaaba, walking between Safa and Marwah, and shaving or cutting the hair.|2:158~safa 2:196~umrah
hajj,حج,+days date month steps mean perform difference|Hajj|Hajj is the pilgrimage to Makkah, required once in a lifetime for those who are able. It takes place from 8 to 13 Dhul-Hijjah. Its main day is at Arafah on the 9th.|3:97~pilgrimage
ramadan,ramadhan,رمضان,+month fast fasting date|Ramadan|Ramadan is the ninth month of the Islamic year. The Quran was sent down in it, and Muslims fast each day from dawn to sunset.|2:185~ramadān
laylatul qadr,lailatul qadr,night power,night decree,laylat qadr,shab qadr,شب قدر,لیلۃ القدر,+date ramadan|Laylat al-Qadr|Laylat al-Qadr is the night the Quran was sent down. It is better than a thousand months. The Prophet ﷺ told people to seek it in the odd nights of the last ten of Ramadan.|97:3~thousand months bukhari:2017~odd nights
eid fitr,eid ul fitr,عید الفطر,+date month celebrate|Eid al-Fitr|Eid al-Fitr is on 1 Shawwal, the day after Ramadan ends. Muslims give zakat al-fitr before the Eid prayer.|2:185~complete
eid adha,eid ul adha,bakra eid,bakrid,qurbani,عید الاضحی,قربانی,+date month celebrate|Eid al-Adha|Eid al-Adha is on 10 Dhul-Hijjah, during Hajj. Those who can offer an animal, remembering how Ibrahim was ready to sacrifice his son.|37:102~sacrific 108:2~sacrifice
eid,eids,عید,+two celebrate date|The two Eids|Islam has two yearly Eids: Eid al-Fitr on 1 Shawwal, after Ramadan, and Eid al-Adha on 10 Dhul-Hijjah.|
islamic months,hijri months,muslim months,months year,اسلامی مہینے,+names list twelve order calendar|The Islamic months|Muharram, Safar, Rabi al-Awwal, Rabi al-Thani, Jumada al-Ula, Jumada al-Akhirah, Rajab, Shaban, Ramadan, Shawwal, Dhul-Qadah and Dhul-Hijjah: 12 months.|9:36~twelve
sacred months,+four names list|The four sacred months|Dhul-Qadah, Dhul-Hijjah, Muharram and Rajab. The Quran says four of the twelve months are sacred.|9:36~sacred
islamic calendar,hijri calendar,islamic new year,hijri,+start begin first year date|The Hijri calendar|The Hijri calendar is lunar, with 12 months and 354 or 355 days. The caliph Umar set it up, counting from the year of the Hijrah, 622. The year begins on 1 Muharram.|9:36~twelve
ashura,عاشورہ,+day muharram date fast|Ashura|Ashura is 10 Muharram. The Prophet ﷺ fasted on it, as the day Allah saved Musa. Husayn was also killed on this day, in 680.|bukhari:2004~moses
day arafah,arafat,arafah,+date fast|The Day of Arafah|The Day of Arafah is 9 Dhul-Hijjah, when pilgrims stand at Arafah. Those not on Hajj are encouraged to fast.|2:198~arafat;‘arafāt;arafāt
taraweeh,tarawih,تراویح,+rakats|Taraweeh|Taraweeh is the night prayer in Ramadan after Isha. Most mosques pray 20 rakats and some pray 8. Both are practised.|
itikaf,اعتکاف|Itikaf|Itikaf is staying in the mosque for worship, especially in the last ten days of Ramadan.|2:187~mosques
sunnah,سنت,+mean meaning|Sunnah|The Sunnah is what the Prophet ﷺ said, did and approved. We know it through hadith.|59:7~messenger
hadith,حدیث,+mean meaning difference|Hadith|A hadith is a report of what the Prophet ﷺ said, did or approved. It has a chain of narrators and a text, and scholars grade it by reliability.|
hadith qudsi|Hadith qudsi|In a hadith qudsi the Prophet ﷺ reports the words or meaning of Allah. It is not part of the Quran.|
six books,kutub sittah,sihah sitta,sahih sitta,صحاح ستہ,+hadith names list authentic|The six hadith books|Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami at-Tirmidhi, Sunan an-Nasai and Sunan Ibn Majah.|
sahih,daif,hasan hadith,+hadith mean grade weak authentic|Hadith grades|Sahih means authentic, hasan means good, and daif means weak. The grade depends on the narrators and whether the chain is complete.|
sharia,shariah,شریعت,+law mean|Sharia|Sharia is the way of life taught by the Quran and Sunnah. Fiqh is the scholars’ understanding of its detailed rules.|45:18~way;path;course
fatwa,فتوی,+mean|Fatwa|A fatwa is a qualified scholar’s answer to a question about Islamic law.|16:43~ask
jihad,جہاد,+mean|Jihad|Jihad means striving for the sake of Allah. It includes striving against one’s own faults and, under strict rules, fighting. The Quran forbids aggression.|22:78~strive 2:190~transgress;aggress
halal,haram,حلال,حرام,+mean difference|Halal and haram|Halal means allowed and haram means forbidden by Allah.|16:116~lawful
sunni,shia,sunni shia,shiite,+difference between split|Sunni and Shia|They are the two main groups of Muslims. The split goes back to who should lead after the Prophet ﷺ: Sunnis accept Abu Bakr as the first caliph, while Shia hold that Ali should have followed him.|
four schools,madhab,madhabs,madhhab,madhhabs,four imams,schools thought,fiqh schools,حنفی شافعی,چار امام,+names list sunni law|The four Sunni schools|Hanafi (Abu Hanifa), Maliki (Malik ibn Anas), Shafii (Al-Shafii) and Hanbali (Ahmad ibn Hanbal).|
abu hanifa,ابوحنیفہ,ابو حنیفہ,+imam born died hanafi founder|Imam Abu Hanifa|Abu Hanifa (699–767) of Kufa was a great jurist. The Hanafi school is named after him.|
imam malik,malik anas,muwatta,+born died maliki founder|Imam Malik|Malik ibn Anas (711–795) taught in Madinah and wrote the Muwatta. The Maliki school is named after him.|
imam shafi,shafii,imam shafii,+born died founder|Imam al-Shafii|Al-Shafii (767–820) wrote the Risalah on the principles of law. The Shafii school is named after him.|
ahmad hanbal,imam ahmad,hanbali,+born died founder musnad|Imam Ahmad ibn Hanbal|Ahmad ibn Hanbal (780–855) of Baghdad compiled the Musnad. The Hanbali school is named after him.|
bukhari,imam bukhari,امام بخاری,+born died book sahih|Imam al-Bukhari|Al-Bukhari (810–870), born in Bukhara, compiled Sahih al-Bukhari, regarded by Sunni scholars as the most authentic hadith collection.|
imam muslim,muslim hajjaj,+born died book sahih|Imam Muslim|Muslim ibn al-Hajjaj (died 875) of Nishapur compiled Sahih Muslim, ranked beside Sahih al-Bukhari.|
abu dawud,+imam born died book|Imam Abu Dawud|Abu Dawud (817–889) compiled Sunan Abi Dawud, one of the six hadith books.|
tirmidhi,tirmizi,+imam born died book|Imam at-Tirmidhi|At-Tirmidhi (about 824–892) compiled the Jami, one of the six hadith books.|
nasai,+imam born died book|Imam an-Nasai|An-Nasai (829–915) compiled Sunan an-Nasai, one of the six hadith books.|
ibn majah,+imam born died book|Imam Ibn Majah|Ibn Majah (824–887) compiled Sunan Ibn Majah, one of the six hadith books.|
nawawi,riyad salihin,+imam born died book forty hadith|Imam an-Nawawi|An-Nawawi (1233–1277) of Syria wrote Riyad as-Salihin and the Forty Hadith.|
ghazali,+imam born died book|Al-Ghazali|Al-Ghazali (about 1058–1111) was a theologian and jurist who wrote The Revival of the Religious Sciences.|
ibn taymiyyah,+imam born died|Ibn Taymiyyah|Ibn Taymiyyah (1263–1328) was a Hanbali scholar of Damascus.|
ibn kathir,+imam born died book tafsir|Ibn Kathir|Ibn Kathir (about 1300–1373) of Damascus wrote a famous Quran commentary and a history, The Beginning and the End.|
umayyad,umayyads,بنو امیہ,+caliphate dynasty empire capital start end began ended|The Umayyad caliphate|The Umayyads ruled from Damascus from 661 to 750. Their empire reached from Spain to the edge of India.|
abbasid,abbasids,بنو عباس,+caliphate dynasty empire capital start end began ended|The Abbasid caliphate|The Abbasids ruled from 750 and founded Baghdad in 762. Mongols destroyed Baghdad in 1258. Abbasid caliphs continued in Cairo without real power until 1517.|
fall baghdad,mongols baghdad,sack baghdad,hulagu,mongol invasion,+destroyed siege date year|The fall of Baghdad|In 1258 the Mongol army of Hulagu captured and destroyed Baghdad, ending Abbasid rule there.|
andalus,andalusia,muslim spain,islamic spain,spain,اندلس,+history rule ruled long fall start end|Al-Andalus|Muslims ruled parts of Spain and Portugal from 711 to 1492. Cordoba became a great centre of learning. Granada was the last Muslim state to fall.|
fall granada,granada,alhambra,+date year last|Granada|Granada, home of the Alhambra palace, was the last Muslim state in Spain. It surrendered in January 1492.|
tariq ziyad,conquered spain,conquest spain,gibraltar,طارق بن زیاد,+spain conquered|Tariq ibn Ziyad|Tariq led the Muslim army that crossed to Spain in 711. Gibraltar is named after him: Jabal Tariq, the mountain of Tariq.|
muhammad qasim,محمد بن قاسم,+sindh conquered bin|Muhammad ibn al-Qasim|He was a young Umayyad general who conquered Sindh, in today’s Pakistan, around 711–712.|
fatimid,fatimids,+caliphate dynasty empire capital start end|The Fatimids|The Fatimids were a Shia dynasty from 909 to 1171. They founded Cairo in 969 and Al-Azhar soon after.|
seljuk,seljuks,manzikert,+dynasty empire battle turks|The Seljuks|The Seljuks were a Turkish dynasty that ruled Persia, Iraq and Anatolia in the 11th and 12th centuries. They defeated the Byzantines at Manzikert in 1071.|
saladin,salahuddin,salahuddin ayyubi,salah din,صلاح الدین,+jerusalem born died ruler|Salah ad-Din (Saladin)|Salah ad-Din al-Ayyubi (about 1137–1193) founded the Ayyubid dynasty. He won the Battle of Hattin and took back Jerusalem from the crusaders in 1187.|
crusades,crusade,صلیبی جنگیں,+date jerusalem captured first start end|The Crusades|The Crusades were wars called by the Western Church from 1095. Crusaders took Jerusalem in 1099. Salah ad-Din regained it in 1187. The last major crusader city, Acre, fell in 1291.|
hattin,+battle date year|The Battle of Hattin|On 4 July 1187 Salah ad-Din defeated the crusader army at Hattin, which opened the way to Jerusalem.|
mamluk,mamluks,ain jalut,baybars,baibars,+battle dynasty sultanate mongols stopped|The Mamluks|The Mamluks ruled Egypt and Syria from 1250 to 1517. They stopped the Mongols at Ain Jalut in 1260.|
ottoman,ottomans,ottoman empire,osmani,سلطنت عثمانیہ,خلافت عثمانیہ,+caliphate start end began ended fall founded founder long last sultan khilafat|The Ottoman Empire|Osman I founded the Ottoman state around 1299. It ended when the sultanate was abolished in 1922. Turkey abolished the caliphate in 1924.|
caliphate end,caliphate abolished,khilafat end,last caliph,+ended fall ottoman year date|The end of the caliphate|Turkey abolished the caliphate on 3 March 1924. Abdulmejid II was the last Ottoman caliph.|
constantinople,istanbul conquered,mehmed,prophet fatih,sultan fatih,conquest istanbul,فتح قسطنطنیہ,قسطنطنیہ,+fall conquer conquered fell date year ii|The conquest of Constantinople|Sultan Mehmed II, called the Conqueror (Fatih), took Constantinople on 29 May 1453. It became the Ottoman capital, now Istanbul.|
suleiman magnificent,sultan suleiman,sulayman magnificent|Suleiman the Magnificent|Suleiman ruled the Ottoman Empire from 1520 to 1566, when it was at the height of its power.|
hagia sophia,ayasofya,+built mosque church|Hagia Sophia|Hagia Sophia in Istanbul was completed as a church in 537, became a mosque in 1453, a museum in the 1930s and a mosque again in 2020.|
safavid,safavids,+dynasty empire persia iran|The Safavids|The Safavids ruled Persia from 1501 to 1736 and made Shia Islam its official religion.|
mughal,mughals,babur,مغل,+empire dynasty india start end founder|The Mughal Empire|Babur founded the Mughal Empire in India in 1526. It ended in 1857. Akbar, Shah Jahan and Aurangzeb were among its rulers.|
taj mahal,تاج محل,+built|The Taj Mahal|The Mughal emperor Shah Jahan built the Taj Mahal in Agra from about 1632 as the tomb of his wife Mumtaz Mahal.|
delhi sultanate,+start end|The Delhi Sultanate|The Delhi Sultanate ruled much of northern India from 1206 to 1526, when Babur defeated it.|
mansa musa,mali empire,timbuktu,+richest king|Mansa Musa|Mansa Musa ruled the Mali Empire in West Africa. His Hajj in 1324, with great amounts of gold, became famous. Timbuktu grew as a centre of learning.|
yarmuk,yarmouk,+battle date year|The Battle of Yarmuk|In 636 a Muslim army defeated the Byzantines at Yarmuk, which opened Syria.|
qadisiyyah,+battle date year|The Battle of al-Qadisiyyah|Around 636 Sad ibn Abi Waqqas defeated the Persian army in Iraq, which led to the fall of the Sasanian Empire.|
jerusalem conquered,conquest jerusalem,muslims jerusalem,umar jerusalem,+date year take took captured|Muslims in Jerusalem|Jerusalem surrendered to the caliph Umar around 637–638. Crusaders took it in 1099, and Salah ad-Din regained it in 1187.|
battle tours,+date year poitiers|The Battle of Tours|In 732 the Frankish leader Charles Martel defeated an Umayyad army between Tours and Poitiers in France.|
golden age,+islamic science date|The Islamic Golden Age|From about the 8th to the 13th century, scholars in cities such as Baghdad, Cairo and Cordoba made major advances in mathematics, medicine, astronomy and optics.|
house wisdom,bayt hikmah,+baghdad founded|The House of Wisdom|The House of Wisdom was a library and centre of study in Baghdad. It grew under Harun al-Rashid and al-Mamun in the early 9th century, when Greek, Persian and Indian works were translated.|
harun rashid,+caliph|Harun al-Rashid|Harun al-Rashid was the Abbasid caliph from 786 to 809, when Baghdad was a leading city of the world.|
ibn sina,avicenna,بو علی سینا,ابن سینا,+medicine born died|Ibn Sina|Ibn Sina (Avicenna, about 980–1037) was a physician and philosopher. His Canon of Medicine was used in Europe for centuries.|
khwarizmi,algebra,algorithm,+invented father born|Al-Khwarizmi|Al-Khwarizmi (about 780–850) worked in Baghdad. His book gave algebra its name, and the word algorithm comes from his own.|
ibn haytham,alhazen,optics,+father born|Ibn al-Haytham|Ibn al-Haytham (about 965–1040) wrote the Book of Optics. He showed that we see because light enters the eye, and tested ideas by experiment.|
zahrawi,abulcasis,surgery,+father born|Al-Zahrawi|Al-Zahrawi (936–1013) of Cordoba wrote a medical encyclopedia describing about 200 surgical tools. He is often called a father of surgery.|
biruni,+born died|Al-Biruni|Al-Biruni (973 – about 1050) was an astronomer and geographer who calculated the size of the Earth and wrote a careful study of India.|
al razi,rhazes,+medicine born died|Al-Razi|Al-Razi (about 865–925) was a Persian physician who described the difference between smallpox and measles.|
ibn rushd,averroes,+born died|Ibn Rushd|Ibn Rushd (Averroes, 1126–1198) of Cordoba was a judge, physician and philosopher known for his commentaries on Aristotle.|
ibn khaldun,muqaddimah,+born died|Ibn Khaldun|Ibn Khaldun (1332–1406), born in Tunis, wrote the Muqaddimah, an early study of history and society.|
ibn battuta,+travelled traveler born died|Ibn Battuta|Ibn Battuta (1304 – about 1369) of Tangier travelled for almost 30 years through Africa, the Middle East, India and China.|
idrisi,+map born|Al-Idrisi|Al-Idrisi was a geographer who made a famous world map for King Roger II of Sicily in 1154.|
qarawiyyin,fatima fihri,first university,oldest university,+world founded|Al-Qarawiyyin|Al-Qarawiyyin in Fez, Morocco, is said to have been founded by Fatima al-Fihri in 859. It is often called the oldest university still working.|
azhar,al azhar,+university founded cairo|Al-Azhar|Al-Azhar in Cairo was founded by the Fatimids around 970. It became a leading centre of Sunni learning.|
rumi,مولانا رومی,+born died|Rumi|Jalal ad-Din Rumi (1207–1273) was a scholar and Persian poet who lived in Konya. His best-known work is the Masnavi.|
muslim population,muslims world,largest muslim country,+many number biggest country there|Muslims in the world|There are about 2 billion Muslims, around a quarter of all people. Indonesia and Pakistan have the largest Muslim populations.|
hawwa,eve,adam wife|Hawwa|Hawwa (Eve) was the wife of Adam. The Quran speaks of her without giving her name.|7:19~wife
habil,qabil,cain,abel,adam sons,sons adam,first murder,+killed brother|Habil and Qabil|The two sons of Adam offered a sacrifice and one was accepted. The other, known as Qabil (Cain), killed his brother Habil (Abel). The Quran does not name them.|5:27~adam 5:30~kill
luqman,لقمان,+prophet wise son|Luqman|Luqman was a wise man whose advice to his son is in surah 31. Most scholars say he was not a prophet.|31:12~wisdom 31:13~son
dhul qarnayn,zulqarnain,ذوالقرنین,+king barrier|Dhul-Qarnayn|Dhul-Qarnayn was a just ruler who travelled east and west and built a barrier against Yajuj and Majuj. The Quran does not say who he was.|18:83~dhul-qarnayn 18:94~gog
people cave,ashab kahf,companions cave,sleepers cave,اصحاب کہف,+long sleep years number story dog|The people of the cave|They were young believers who took shelter in a cave and slept for 300 years and nine more. The Quran says few know how many they were.|18:25~three hundred 18:22~number
khidr,khizr,خضر,+musa moses|Khidr|Musa travelled with a servant of Allah who had special knowledge. Hadith name him Khidr.|18:65~slaves
maryam,mary,مریم,+mother isa jesus prophet daughter imran|Maryam|Maryam (Mary) was the mother of Isa, whom she bore as a virgin. The Quran says Allah chose her above all women. Surah 19 is named after her.|3:42~mary 19:20~touched;child;boy;son
asiyah,asiya,pharaoh wife,wife pharaoh|Asiyah|Asiyah, the wife of Pharaoh, believed in Allah. The Quran gives her as an example for believers.|66:11~pharaoh
pharaoh,firaun,firawn,فرعون,+drowned body died|Pharaoh|Pharaoh was the ruler of Egypt who claimed to be a god and opposed Musa. He drowned, and the Quran says his body was preserved as a sign.|10:92~body 79:24~lord
qarun,korah|Qarun|Qarun was a very rich man from the people of Musa. He was arrogant, and the earth swallowed him and his home.|28:76~moses 28:81~earth
talut,jalut,goliath,saul,david goliath,+killed|Talut and Jalut|Talut (Saul) was made king of the Children of Israel. In the battle, Dawud killed Jalut (Goliath).|2:247~saul 2:251~goliath
harut,marut|Harut and Marut|They were two angels in Babylon who warned people before teaching them magic that they were a test.|2:102~babylon
bilqis,queen sheba,queen saba,sheba,ملکہ سبا,+sulayman solomon|The Queen of Sheba|The Queen of Sheba ruled a rich land and worshipped the sun. After meeting Sulayman she accepted faith in Allah. Tradition calls her Bilqis.|27:23~throne 27:44~solomon
ark judi,nuh ark,noah ark,mount judi,+where rest landed|Nuh’s ark|The Quran says the ark came to rest on Mount Judi.|11:44~judi;jūdi;jūdī
nuh live,nuh age,noah live,noah age,noah old,nuh old,+long years|Nuh’s long call|The Quran says Nuh stayed among his people for a thousand years less fifty: 950 years.|29:14~thousand
prophet people thamud,thamud,she camel,camel salih|Thamud|Thamud carved homes in rock. They killed the she-camel sent as a sign to their prophet Salih and were destroyed.|7:73~camel 26:155~camel
ad people,people ad,+hud|The people of Ad|Ad were a powerful people to whom Hud was sent. A violent wind destroyed them.|69:6~wind
abu lahab,ابو لہب,+uncle surah|Abu Lahab|Abu Lahab was an uncle of the Prophet ﷺ and a bitter enemy of Islam. Surah 111 is about him and his wife.|111:1~lahab
abu jahl,ابو جہل,+killed|Abu Jahl|Abu Jahl was a leader of the Quraysh who persecuted Muslims in Makkah. He was killed at Badr in 624.|
prophet sacrifice son,ibrahim sacrifice,abraham sacrifice,sacrifice ismail,+which son dream ishaq|The sacrifice of Ibrahim|Ibrahim saw in a dream that he was sacrificing his son. Both obeyed, and Allah gave a ransom in the son’s place. Most Muslim scholars say the son was Ismail.|37:102~sacrific 37:107~ransom;sacrifice
shirk,شرک,+mean meaning|Shirk|Shirk is giving any partner to Allah in worship or in what belongs only to Him. The Quran calls it a great wrong.|4:48~partner 31:13~partner
seerah,sirah,+mean|Seerah|Seerah is the study of the life of the Prophet ﷺ.|33:21~example
`.trim().split("\n");

const stop = new Set("a an the of on in as or for by to at from and with it its this that there he she they them his her him their was were is are am be been being do does did has have had can could will would who whom whose what when where which why how much many number total please tell me about explain describe define information info know mean meaning called name names story history ibn bin bint al ul ur e i we you us our my al-din or if then than some any all ever became become happen happened happens year date kaun kon kab kahan kya kyun kitne kitni kitna tha thi hai hain ka ki ke ko mein se ne konsi kaunsi kis batao کون کب کہاں کیا کیوں کتنے کتنی کتنا تھا تھی تھے ہے ہیں کا کی کے کو میں سے نے کس کونسی من هو هي ما ماذا متى اين كم في على كان كانت ہوئی ہوا ہوئے ہوتا ہوتی hua hui hue hoi hota hoti حضرت hazrat".split(" ").map(fold));
/** Words that can choose an entry but never need an answer of their own. */
const soft = new Set(["islam", "islamic", "muslim", "muslims", "quran", "hadith", "hazrat", "imam", "saint", "battle", "war", "pbuh", "saw", "sahabi"].map(normal));

/** One spelling for the common ways of writing an Arabic name in English. */
function normal(word) {
  word = fold(word);
  if (!/^[a-z]+$/.test(word)) return word;
  word = word.replace(/^(?:mecca|makka|makkah|meccan)$/, "makah").replace(/^(?:medina|madina|madinah)$/, "madinah");
  if (/^(?:muhammad|mohammed|mohammad|muhammed)$/.test(word)) return "muhammad";
  if (/^(?:messenger|rasulullah|rasool|rasul|nabi|prophets?)$/.test(word)) return "prophet";
  if (word.length > 3) word = word.replace(/s$/, "");
  return word.replace(/ph/g, "f").replace(/aye|ai|ay|ei|ey/g, "y").replace(/ee|e/g, "i").replace(/oo|ou|o/g, "u")
    .replace(/q/g, "k").replace(/(.)\1+/g, "$1").replace(/([aiu])h$/, "$1");
}

const split = (text) => fold(text.replace(/[’'‘]s\b/g, "").replace(/[’'‘`ʿʾ]/g, "")).match(/[\p{L}]+|\d+/gu) || [];
const wordsOf = (text) => [...new Set(split(text).map(normal))];
const content = (text) => [...new Set(split(text).filter((word) => !stop.has(word)).map(normal))];

function entry([phrases, title, text, refs = ""]) {
  const list = phrases.split(",");
  return {
    title, text,
    refs: refs.split(/ (?=[a-z]+:\d|\d+:\d)/).filter(Boolean).map((ref) => {
      const [place, hint = ""] = ref.split("~");
      return { place, hints: hint.split(";").filter(Boolean) };
    }),
    phrases: list.filter((phrase) => phrase[0] !== "+").map((phrase) => {
      const words = content(phrase);
      return words.length ? words : wordsOf(phrase);
    }),
    known: new Set([...wordsOf(phrases.replace(/\+/g, "")), ...wordsOf(title), ...wordsOf(text)].flatMap((word) => word === "prophet" ? [word, "muhammad"] : word)),
  };
}

export const entries = [
  ...lines.map((line) => entry(line.split("|"))),
  ...prophets.filter((prophet) => prophet.name !== "Muhammad").map((prophet) => entry([
    [prophet.name, prophet.english, prophet.arabic, "+prophet mentioned times sent people nabi"].join(","),
    prophet.name === prophet.english ? prophet.name : `${prophet.name} (${prophet.english})`,
    `${prophet.name}, peace be upon him, was a prophet${prophet.name === "Dhul-Kifl" ? " according to many scholars" : ""}. ${prophet.about}. His people or place: ${prophet.people.replace(/^The\b/, "the").replace(/^His\b/, "his")}. The Quran names him ${prophet.mentions} times.`,
    prophet.chapters.slice(0, 3).map((chapter) => chapter.ref).join(" "),
  ])),
];

const timeline = [
  // The ayah is about the subject. It does not always tell the event.
  ...seerah.map((item, i) => ({ title: item.title, when: `${item.year} · ${item.place}`, text: item.text,
    source: [seerahReports[i][0] && "Sahih al-Bukhari " + seerahReports[i][0], "Related ayah " + item.ref].filter(Boolean).join(" · ") })),
  ...groups[3].map((item) => ({ title: item.title || "", when: String(item.year), text: item.text, source: item.source, url: item.url })),
].map((item) => ({ ...item, known: new Set(wordsOf(`${item.title} ${item.text} ${item.when}`)) }));

const NUMBER = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;

/** The entry that answers the whole question, and events that mention all its words. */
export function findKnowledge(query) {
  const asked = content(query);
  const words = asked;
  if (!words.length) return { entry: null, events: [] };
  // "Muhammad" alone means the Prophet ﷺ. "Prophet" does not mean everyone called Muhammad.
  const present = new Set(words.includes("muhammad") ? [...words, "prophet"] : words);
  let best = null;
  for (const item of entries) {
    const size = Math.max(0, ...item.phrases.filter((phrase) => phrase.every((word) => present.has(word))).map((phrase) => phrase.length));
    if (!size || !words.every((word) => soft.has(word) || item.known.has(word))) continue;
    if (/\b(?:when|how (?:many|much|long|old))\b/i.test(query) && !NUMBER.test(item.text)) continue;
    if (!best || size > best.size) best = { item, size };
  }
  const events = words.some((word) => !soft.has(word) && word !== "prophet")
    ? timeline.filter((item) => words.every((word) => item.known.has(word))).slice(0, 4).map(({ known: _, ...item }) => item) : [];
  return { entry: best?.item || null, events };
}

/** Questions about a person, time, place or number need a fact, not a passage that shares a word. */
export const wantsFact = (query) =>
  /^\s*(?:who|whose|when|where|how (?:many|much|old|long)|which)\b/i.test(query) || /^\s*(?:کتنے|کتنی|کب|کون|کہاں|من هو|متى|كم)(?:\s|$)/.test(query);
