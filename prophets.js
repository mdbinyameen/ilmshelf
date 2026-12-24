/**
 * Every chapter retells only what its Quran verse says. The order follows the
 * common traditional sequence. The Quran gives no dates, so none are shown.
 * Name | Arabic | English | people or place | mentions | description
 *   chapter title | verse | text
 */
const source = `
# Adam|آدم|Adam|The first human|25|Taught the names of all things
Made from clay|15:26|Allah created the first human from dry clay, shaped from dark mud.
Taught the names|2:31|Allah taught Adam the names of all things, then asked the angels about them.
Iblis refuses|7:12|Iblis would not bow. He claimed that fire was better than clay.
The tree|7:22|Satan deceived Adam and his wife, and they tasted the forbidden tree.
The first repentance|7:23|Both admitted their wrong and begged Allah for forgiveness and mercy.
Accepted|2:37|Adam received words from his Lord, and Allah accepted his repentance.
# Idris|إدريس|Enoch|Early generations|2|A man of truth, raised high
A man of truth|19:56|The Quran calls Idris truthful and a prophet.
Raised high|19:57|Allah raised him to a high place.
Among the patient|21:85|He is named with Ismail and Dhul-Kifl among those who were patient.
# Nuh|نوح|Noah|His own people, before the flood|43|The grateful servant
A long call|29:14|Nuh stayed with his people for a thousand years less fifty.
Night and day|71:5|He told his Lord that he had called his people by night and by day.
Build the ark|11:37|Allah commanded him to build the ark under His watch.
The flood|11:40|When the command came, Nuh took aboard pairs of each kind, his family and the few believers.
His son|11:42|Nuh called to his son from the ark, but his son stayed apart.
The water settles|11:44|The earth swallowed its water, the sky held back, and the ark came to rest on Al-Judi.
# Hud|هود|Often linked with Eber|ʿAd, in Al-Ahqaf|7|Warned a powerful people
Sent to ʿAd|7:65|Hud told his people to worship Allah, for they had no other god.
Proud of their strength|41:15|ʿAd were arrogant and asked who could be stronger than they were.
A cloud on the horizon|46:24|They thought the cloud was bringing rain. It carried a painful wind.
Saved by mercy|11:58|Allah saved Hud and those who believed with him.
# Salih|صالح|Salih|Thamud, in Al-Hijr|9|The sign of the she-camel
Sent to Thamud|11:61|Salih reminded his people that Allah had brought them from the earth and settled them on it.
The she-camel|7:73|Allah sent a she-camel as a clear sign. They were told to let her graze unharmed.
They kill her|91:14|They rejected him and killed the camel, and punishment followed.
Saved by mercy|11:66|Salih and the believers were saved from the disgrace of that day.
# Ibrahim|إبراهيم|Abraham|Babylon, Canaan and Makkah in tradition|69|The close friend of Allah
Searching the sky|6:76|He saw a star, and when it set he said he did not love things that set.
Breaking the idols|21:58|He broke the idols and left the largest, so his people might think again.
The fire turns cool|21:69|Allah told the fire to be cool and safe for Ibrahim.
A family in the valley|14:37|He settled some of his family in a barren valley beside the Sacred House.
The great test|37:102|He told his son about a dream of sacrifice, and his son agreed to obey.
Raising the House|2:127|Ibrahim and Ismail raised the foundations of the Kaaba and asked Allah to accept it.
Friend of Allah|4:125|Allah took Ibrahim as a close friend.
# Lut|لوط|Lot|The towns of his people|27|Stood alone against corruption
Sent to his people|26:161|Lut asked his people whether they would not fear Allah.
A shameful act|7:80|He told them they were doing an indecency nobody before them had done.
Angels as guests|11:77|When the messengers came, Lut was troubled for them.
Leave by night|11:81|He was told to travel by night with his family. His wife would be left behind.
# Ismail|إسماعيل|Ishmael|Makkah|12|True to his promise
The willing son|37:102|He told his father to do as he was commanded, and promised to be patient.
A great ransom|37:107|Allah ransomed him with a great sacrifice. The Quran does not name the son here.
Builder of the House|2:127|He raised the foundations of the House with his father.
True to his promise|19:54|He was true to his promise, a messenger and a prophet.
# Ishaq|إسحاق|Isaac|Canaan in tradition|17|A promised gift
Good news|11:71|Ibrahim’s wife was given news of Ishaq, and after him Yaqub.
A prophet from the righteous|37:112|Allah gave Ibrahim news of Ishaq as a prophet among the righteous.
Strength and insight|38:45|He is remembered with Ibrahim and Yaqub as men of strength and insight.
# Yaqub|يعقوب|Jacob|Canaan and Egypt in tradition|16|Beautiful patience
A father’s advice|12:5|He warned Yusuf not to tell his brothers about the dream.
Beautiful patience|12:18|When they brought a shirt with false blood, he chose beautiful patience.
Grief to Allah alone|12:86|He said that he complained of his grief only to Allah.
His last question|2:133|Near death he asked his sons what they would worship after him.
# Yusuf|يوسف|Joseph|Egypt|27|From the well to the throne
The dream|12:4|Yusuf told his father that eleven stars, the sun and the moon bowed to him.
The well|12:15|His brothers put him in a well, and Allah comforted him there.
Sold in Egypt|12:21|The man who bought him told his wife to give him an honourable home.
Prison before sin|12:33|He said that prison was dearer to him than what the women asked of him.
The king’s dream|12:47|He advised sowing for seven years and keeping the grain in its ears.
Forgiveness|12:92|He told his brothers that there would be no blame on them that day.
The dream comes true|12:100|He raised his parents to the throne and thanked Allah.
# Shuayb|شعيب|Often linked with Jethro|Madyan|11|Honest measure
Give full measure|11:84|He called Madyan to worship Allah and not to cheat in measure and weight.
I only want reform|11:88|He said he wanted only to put things right as far as he could.
Threatened|7:88|The proud leaders threatened to drive out Shuayb and the believers.
The end of Madyan|11:94|Shuayb and the believers were saved, and a blast seized the wrongdoers.
# Ayyub|أيوب|Job|Place not named in the Quran|4|Patience in illness
His prayer|21:83|He called to his Lord that harm had touched him, and that Allah is the Most Merciful.
Water from the ground|38:42|He was told to strike with his foot, and cool water appeared.
Restored|21:84|Allah removed his harm and gave him back his family, and more like them.
An excellent servant|38:44|Allah found him patient. What an excellent servant he was.
# Dhul-Kifl|ذو الكفل|Sometimes linked with Ezekiel|Place not named in the Quran|2|One of the patient
Among the patient|21:85|The Quran names him with Ismail and Idris among the patient.
Among the best|38:48|He is remembered with Ismail and Al-Yasaʿ among the best.
# Musa|موسى|Moses|Egypt, Madyan and Sinai|136|Allah spoke to him directly
Placed in the river|28:7|His mother was inspired to cast him into the river and not to fear.
Raised in the palace|28:9|Pharaoh’s wife asked that the child be spared.
The fire at Tuwa|20:12|Allah called to Musa and told him to remove his sandals in the sacred valley.
The magicians believe|20:70|The magicians fell in prostration and believed in the Lord of Harun and Musa.
The sea parts|26:63|Musa struck the sea with his staff, and it split like great mountains.
The tablets|7:145|Allah wrote guidance for him on the tablets.
Spoken to directly|4:164|Allah spoke to Musa directly.
# Harun|هارون|Aaron|Egypt and Sinai|20|His brother’s support
Musa asks for him|20:30|Musa asked for his brother Harun as a helper.
Eloquent support|28:34|Musa said that Harun was more eloquent than he was.
The golden calf|20:90|Harun warned the people that the calf was only a trial.
# Dawud|داود|David|The Children of Israel|16|King, prophet and judge
The young fighter|2:251|Dawud killed Jalut, and Allah gave him kingship and wisdom.
Mountains and birds|34:10|The mountains and birds praised Allah with him, and iron was made soft for him.
The Zabur|17:55|Allah gave Dawud the Zabur.
Judge with truth|38:26|He was told to judge between people with truth and not follow desire.
# Sulayman|سليمان|Solomon|The Children of Israel|17|A kingdom like no other
The language of birds|27:16|Sulayman inherited from Dawud and was taught the speech of birds.
The ant|27:18|An ant warned the others to enter their homes before the army arrived.
The queen of Sheba|27:44|The queen entered his palace and submitted with him to Allah.
A humble prayer|27:19|He smiled at the ant’s words and asked to be made thankful.
His death|34:14|Only a creature eating his staff showed the jinn that he had died.
# Ilyas|إلياس|Elijah|A people who called on Baal|3|Called people from an idol
A messenger|37:123|Ilyas was one of the messengers.
Do you call on Baal?|37:125|He asked his people why they called on Baal and left the best Creator.
Peace upon him|37:130|The Quran sends peace upon him.
# Al-Yasaʿ|اليسع|Elisha|The Children of Israel in tradition|2|Among the best
Favoured|6:86|He is named with Ismail, Yunus and Lut, all favoured above the worlds.
Among the best|38:48|He is remembered among the best.
# Yunus|يونس|Jonah|A city of over a hundred thousand|4|The prayer in the darkness
The loaded ship|37:140|He left for a loaded ship.
Inside the fish|37:142|The fish swallowed him while he was blameworthy.
The prayer in the dark|21:87|From the darkness he called that there is no god but Allah, and admitted his wrong.
Rescued|21:88|Allah answered and saved him from distress.
A city believes|37:148|His people believed, and Allah let them enjoy life for a time.
# Zakariyya|زكريا|Zechariah|The Children of Israel|7|A prayer in old age
A quiet prayer|19:3|He called to his Lord in secret.
Guardian of Maryam|3:37|He cared for Maryam and found provision with her that came from Allah.
Good news|19:7|He was given news of a son named Yahya.
# Yahya|يحيى|John|The Children of Israel|5|Wisdom as a child
Hold the Book firmly|19:12|He was told to hold the Scripture firmly, and was given wisdom as a child.
Gentle and pure|19:13|He was given tenderness and purity, and was mindful of Allah.
Kind to his parents|19:14|He was dutiful to his parents, not proud or disobedient.
# Isa|عيسى|Jesus|The Children of Israel|25|The Messiah, son of Maryam
News for Maryam|3:45|Angels gave Maryam news of a word from Allah: the Messiah, Isa son of Maryam.
Under the palm tree|19:23|The pains of birth brought Maryam to the trunk of a palm tree.
Speaking in the cradle|19:30|The infant said that he was a servant of Allah and a prophet.
Signs by Allah’s leave|3:49|He healed the blind and gave life to the dead by Allah’s permission.
Raised up|4:158|Allah raised him to Himself.
News of Ahmad|61:6|He gave news of a messenger to come after him named Ahmad.
# Muhammad|محمد|Muhammad|Makkah and Madinah|4|The Seal of the Prophets
Read|96:1|The first revelation told him to read in the name of his Lord.
An orphan sheltered|93:6|Allah found him an orphan and gave him shelter.
A mercy|21:107|He was sent as a mercy to the worlds.
The night journey|17:1|Allah took His servant by night from the Sacred Mosque to the Furthest Mosque.
The Seal|33:40|He is the Messenger of Allah and the Seal of the Prophets.
`.trim();

export const prophets = source.split("\n# ").map((block, index) => {
  const [head, ...rows] = block.replace(/^# /, "").split("\n");
  const [name, arabic, english, people, mentions, about] = head.split("|");
  return {
    id: name.toLowerCase().replace(/[^a-z]/g, ""), number: index + 1, name, arabic, english, people,
    mentions: Number(mentions), about,
    chapters: rows.map((row) => {
      const [title, ref, text] = row.split("|");
      return { title, ref, text };
    }),
  };
});

/** Years are the usual scholarly estimates. Early dates differ between sources. */
export const seerah = `
c. 570|Makkah|Birth in the Year of the Elephant|105:1|The Prophet ﷺ was born in Makkah around the year Allah defeated the army with the elephant.
c. 576|Makkah|An orphan|93:6|His father had died before his birth, and his mother Aminah died when he was about six.
c. 595|Makkah|Marriage to Khadijah|30:21|He married Khadijah, who became his strongest support.
c. 605|Makkah|Rebuilding the Kaaba|2:127|Quraysh rebuilt the Kaaba, and he settled their dispute over the Black Stone.
610|Makkah|The first revelation|96:1|In the cave of Hira, Jibril brought the first verses of the Quran.
c. 613|Makkah|The public call|15:94|He was told to proclaim the message openly.
c. 615|Abyssinia|Shelter in Abyssinia|29:56|Persecuted Muslims migrated to a just Christian king.
c. 619|Makkah|The Year of Sorrow|94:5|Khadijah and his uncle Abu Talib both died.
c. 621|Jerusalem|The night journey|17:1|He was taken by night to Jerusalem and then through the heavens.
622|Madinah|The Hijrah|9:40|He left for Madinah with Abu Bakr, sheltering in a cave. The Islamic calendar counts from this year.
624|Madinah|The qiblah changes|2:144|Muslims turned in prayer from Jerusalem to the Kaaba.
624|Badr|The Battle of Badr|3:123|A small Muslim force won with Allah’s help.
625|Uhud|The Battle of Uhud|3:152|Archers left their post, and the Muslims suffered heavy losses.
627|Madinah|The Battle of the Trench|33:9|The confederates besieged Madinah and were driven away by wind.
628|Hudaybiyah|The Treaty of Hudaybiyah|48:1|A treaty that looked like a setback was called a clear victory.
628|Khaybar|Khaybar|48:20|The Muslims took the fortified oasis of Khaybar.
630|Makkah|The conquest of Makkah|110:1|He entered Makkah, forgave its people and cleared the Kaaba of idols.
630|Hunayn|The Battle of Hunayn|9:25|Pride in numbers did not help, until Allah sent calm.
632|Arafah|The farewell pilgrimage|5:3|On the plain of Arafah the religion was declared complete.
632|Madinah|His passing|3:144|He died in Madinah. Abu Bakr recited this verse to the grieving Muslims.
`.trim().split("\n").map((line, index) => {
  const [year, place, title, ref, text] = line.split("|");
  return { id: "s" + index, number: index + 1, year, place, title, ref, text };
});
