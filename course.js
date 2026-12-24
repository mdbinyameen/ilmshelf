/**
 * An original beginner course. The order is the usual one for Quranic Arabic:
 * word types, noun endings, phrases, sentences, then verbs.
 *   @ title | Arabic term | what you will be able to do
 *   = which words to highlight, matched on the packaged word grammar
 *   . explanation     + table row     w word = meaning     v verse | note
 *   ? question | right answer | wrong | wrong
 */
const source = `
@ Three kinds of words|اِسْم · فِعْل · حَرْف|Sort any Quran word into one of three groups
= pos:V
. Every Arabic word is a noun, a verb or a particle. That is all there is.
. A noun (ism) names a person, thing, quality or idea. A verb (fiʿl) is an action in time. A particle (harf) is a small helper such as “in” or “from”.
. Quick clues: a word with ال at the front or a doubled ending such as ـٌ is a noun. Most particles are very short.
+ Noun|كِتَاب|book
+ Verb|خَلَقَ|he created
+ Particle|فِي|in
w اللَّه = Allah
w مِنْ = from
w فِي = in
w قَالَ = he said
w رَبّ = Lord
w عَلَى = on, upon
v 96:1|The marked words are verbs: “read” and “created”.
v 1:5|Two verbs: “we worship” and “we ask for help”.
? Which word is a particle?|فِي|رَبّ|خَلَقَ
? A word that starts with ال is always a…|noun|verb|particle
@ “A” and “the”|نَكِرَة · مَعْرِفَة|See whether a noun is general or specific
= pos:DET
. Arabic has no word for “a”. A doubled ending called tanwin does that job: كِتَابٌ is “a book”.
. Put ال at the front to say “the”. The doubled ending then drops to a single vowel: الْكِتَابُ is “the book”.
. A noun never has ال and tanwin together.
+ a book|كِتَابٌ|doubled ending
+ the book|الْكِتَابُ|ال and a single ending
w كِتَاب = book
w الأَرْض = the earth
w السَّمَاء = the sky, heaven
w يَوْم = day
w النَّاس = the people
w الْحَقّ = the truth
v 2:2|The marked word has ال: “the Book”.
v 1:2|“All praise” and “the worlds” both have ال.
? How do you say “the day”?|الْيَوْمُ|يَوْمٌ|الْيَوْمٌ
? What does the doubled ending in رَسُولٌ tell you?|a messenger|the messenger|my messenger
@ Masculine and feminine|مُذَكَّر · مُؤَنَّث|Spot feminine nouns by their ending
= tag:F
. Every noun is masculine or feminine, even things. Masculine is the default.
. The usual sign of a feminine noun is ة at the end, as in رَحْمَة, mercy.
. A few nouns are feminine without a sign. الأَرْض (earth), النَّار (fire) and نَفْس (soul) are the ones you will meet most.
+ masculine|مُؤْمِن|a believing man
+ feminine|مُؤْمِنَة|a believing woman
w رَحْمَة = mercy
w جَنَّة = garden, Paradise
w النَّار = the Fire
w نَفْس = soul, self
w آيَة = sign, verse
w الصَّلَاة = the prayer
v 2:43|“The prayer” and “the zakah” are both feminine.
v 89:27|“Satisfied” takes ة because “soul” is feminine, even without its own ة.
? Which word is feminine?|رَحْمَة|كِتَاب|يَوْم
? نَفْس has no ة. It is…|feminine|masculine|a verb
@ One, two, many|مُفْرَد · مُثَنَّى · جَمْع|Recognise pairs and plurals
= tag:MP,FP
. Arabic has a special form for exactly two. Add ـَانِ or ـَيْنِ to the noun.
. Regular masculine plurals end in ـُونَ or ـِينَ. Regular feminine plurals end in ـَات.
. Many nouns change inside to make a plural, like “foot, feet”. Learn those with the word: رَسُول, رُسُل.
+ one|مُؤْمِن|a believer
+ two|مُؤْمِنَانِ|two believers
+ many|مُؤْمِنُونَ|believers
+ many, feminine|مُؤْمِنَات|believing women
w مُؤْمِنُونَ = believers
w كَافِرُونَ = disbelievers
w مُسْلِمُونَ = Muslims
w رُسُل = messengers
w قُلُوب = hearts
w الْعَالَمِينَ = the worlds
v 23:1|A regular masculine plural.
v 33:35|Pairs of masculine and feminine plurals.
? Which word means “believers”?|مُؤْمِنُونَ|مُؤْمِن|مُؤْمِنَة
? The ending ـَات usually shows a…|feminine plural|pair|verb
@ Three endings|إِعْرَاب|Use the last vowel to find a noun’s job
= tag:NOM
. English shows who did what by word order. Arabic shows it with the last vowel of the noun.
. ـُ is the doer or subject. ـَ is the one the action falls on. ـِ follows a preposition or shows belonging.
. Regular plurals use letters: ـُونَ for the doer and ـِينَ for the other two.
+ doer|اللَّهُ|Allah (does)
+ receiver|اللَّهَ|(someone praises) Allah
+ after a helper|اللَّهِ|(in the name of) Allah
w رَسُول = messenger
w عَبْد = servant, slave
w قَوْم = people, nation
w عَذَاب = punishment
w شَيْء = thing
w خَيْر = good, better
v 110:1|“Help” is the doer, so it ends in ـُ.
v 35:28|Watch this one: “the scholars” are the ones who fear Allah. The endings tell you.
? In خَلَقَ اللَّهُ, the ending ـُ shows that Allah is…|the doer|the receiver|after a preposition
? Which form comes after مِنْ?|اللَّهِ|اللَّهُ|اللَّهَ
@ Small words before nouns|حُرُوف الْجَرّ|Read “in”, “from”, “to”, “with” and more
= pos:P
. Prepositions pull the next noun into the ـِ ending.
. Three of them are one letter and join the next word: بِـ (with, by), لِـ (for), كَـ (like).
. This one lesson covers a large share of the small words on every page.
+ in the name|بِسْمِ|بِـ + اسْم
+ from the heavens|مِنَ السَّمَاءِ|مِنْ + noun
+ to Allah|إِلَى اللَّهِ|إِلَى + noun
w بِـ = with, by, in
w لِـ = for, belonging to
w إِلَى = to, towards
w عَنْ = about, away from
w كَـ = like, as
w حَتَّى = until
v 1:1|The first letter of the Quran is a preposition.
v 114:6|“From among the jinn and mankind”.
? لِلَّهِ means…|for Allah|from Allah|like Allah
? After فِي, the noun ends in…|ـِ|ـُ|ـَ
@ “Of” without a word for it|إِضَافَة|Read phrases such as “Lord of the worlds”
= tag:GEN
. Put two nouns side by side to say “of”: رَبِّ الْعَالَمِينَ is “Lord of the worlds”.
. The first noun never has ال or tanwin. The second noun takes the ـِ ending.
. Chains can be longer: “owner of the Day of Judgement” is three nouns.
+ Lord of the worlds|رَبِّ الْعَالَمِينَ|first noun has no ال
+ Messenger of Allah|رَسُولُ اللَّهِ|second noun ends in ـِ
w يَوْمِ الدِّينِ = Day of Judgement
w سَبِيل = way, path
w أَهْل = people of, family
w أَصْحَاب = companions
w كُلّ = every, all
w بَعْض = some
v 1:4|A chain of three nouns.
v 114:1|“Lord of mankind”.
? How would you say “the Book of Allah”?|كِتَابُ اللَّهِ|الْكِتَابُ اللَّهُ|كِتَابٌ اللَّهُ
? The first noun in an “of” phrase never has…|ال|a vowel|a meaning
@ Describing words|صِفَة|Match an adjective to its noun
= pos:ADJ
. The adjective comes after the noun and copies it in four ways: “the” or “a”, gender, number and ending.
. الصِّرَاطَ الْمُسْتَقِيمَ is “the path the straight”. In English, “the straight path”.
. If the noun has ال and the next word does not, you have a full sentence instead. That is a later lesson.
+ the straight path|الصِّرَاطَ الْمُسْتَقِيمَ|both have ال
+ a great punishment|عَذَابٌ عَظِيمٌ|both have tanwin
w عَظِيم = great
w رَحِيم = merciful
w عَلِيم = all-knowing
w حَكِيم = all-wise
w كَبِير = big, great
w مُبِين = clear
v 1:6|“The straight” follows “the path”.
v 2:7|“A great punishment”.
? Where does an Arabic adjective go?|after the noun|before the noun|anywhere
? “A clear book” is…|كِتَابٌ مُبِينٌ|الْكِتَابُ مُبِينٌ|مُبِينٌ كِتَابٌ
@ He, you, I|ضَمَائِر|Read separate pronouns
= word:هو,هم,هي,انت,انتم,انا,نحن
. Pronouns stand in for people: he, she, they, you, I, we.
. Arabic separates “you” for one man, one woman, two people and a group.
. “We” is often used by Allah in the Quran. It shows majesty, not number.
+ he, they|هُوَ · هُمْ|
+ you, you all|أَنْتَ · أَنْتُمْ|
+ I, we|أَنَا · نَحْنُ|
w هُوَ = he
w هُمْ = they
w أَنْتَ = you (one)
w أَنْتُمْ = you (group)
w أَنَا = I
w نَحْنُ = we
v 112:1|“Say: He is Allah, One.”
v 109:4|“Nor am I a worshipper of what you worshipped.”
? نَحْنُ means…|we|they|you
? Which word means “they”?|هُمْ|أَنْتُمْ|هُوَ
@ His, your, my|ضَمَائِر مُتَّصِلَة|Read the small endings joined to words
= pos:PRON
. The same pronouns shrink and join the end of a word. They are among the most common pieces in the Quran.
. On a noun they mean “his, your, my”. On a verb or preposition they mean “him, you, me”.
. رَبُّكَ is “your Lord”. عَلَيْهِمْ is “upon them”.
+ his, him|ـهُ|رَبُّهُ his Lord
+ your, you|ـكَ|رَبُّكَ your Lord
+ their, them|ـهُمْ|رَبُّهُمْ their Lord
+ our, us|ـنَا|رَبَّنَا our Lord
w لَهُ = for him
w عَلَيْهِمْ = upon them
w رَبَّنَا = our Lord
w لَكُمْ = for you all
w مِنْهُمْ = from them
w فِيهِ = in it
v 93:3|Look for ـكَ, “you”, twice.
v 2:286|Many endings ـنَا: “our” and “us”.
? رَبُّكُمْ means…|your Lord|their Lord|my Lord
? لَهُمْ means…|for them|for us|from them
@ This and that|أَسْمَاء الْإِشَارَة|Point to near and far things
= pos:DEM
. هَذَا is “this” for a masculine noun and هَذِهِ for a feminine one.
. ذَلِكَ is “that” and تِلْكَ is its feminine. The Quran uses “that” for things of high rank too.
. أُولَئِكَ is “those” for people.
+ this|هَذَا · هَذِهِ|near
+ that|ذَلِكَ · تِلْكَ|far
+ these, those|هَؤُلَاءِ · أُولَئِكَ|people
w هَذَا = this
w ذَلِكَ = that
w تِلْكَ = that (feminine)
w أُولَئِكَ = those
w هَؤُلَاءِ = these
w هُدًى = guidance
v 2:2|“That is the Book”.
v 2:5|“Those” appears twice.
? أُولَئِكَ means…|those|this|who
? Which goes with a feminine noun nearby?|هَذِهِ|هَذَا|ذَلِكَ
@ The one who|أَسْمَاء مَوْصُولَة|Follow long verses joined by “who” and “what”
= pos:REL
. الَّذِي is “the one who”. الَّذِينَ is “those who” and is everywhere in the Quran.
. مَنْ is “whoever” for people. مَا is “what” for things.
. When you meet الَّذِينَ, expect a description to follow.
+ the one who|الَّذِي|one man
+ those who|الَّذِينَ|a group
+ whoever, what|مَنْ · مَا|people · things
w الَّذِي = the one who
w الَّذِينَ = those who
w مَنْ = who, whoever
w مَا = what, that which
w آمَنُوا = they believed
w كَفَرُوا = they disbelieved
v 1:7|“Those whom You have blessed”.
v 107:5|“Those who are heedless of their prayer”.
? الَّذِينَ آمَنُوا means…|those who believed|the one who believed|they will believe
? Which word is used for things?|مَا|مَنْ|الَّذِينَ
@ Sentences without a verb|جُمْلَة اِسْمِيَّة|Read “Allah is One” sentences
= tag:NOM
. Arabic has no word for “is”. Put the subject first and the news about it second: اللَّهُ أَحَدٌ, “Allah is One”.
. The subject usually has “the”. The news usually does not. That difference tells you a sentence is complete.
. Both parts take the ـُ ending.
+ Allah is All-Knowing|اللَّهُ عَلِيمٌ|subject, then news
+ Muhammad is the Messenger of Allah|مُحَمَّدٌ رَسُولُ اللَّهِ|a name can be the subject
w أَحَد = one
w إِلَه = god
w نُور = light
w غَفُور = forgiving
w سَمِيع = all-hearing
w قَدِير = able to do all things
v 112:2|“Allah is the Eternal Refuge.”
v 24:35|“Allah is the Light of the heavens and the earth.”
? اللَّهُ غَفُورٌ means…|Allah is Forgiving|the forgiving Allah|Allah forgave
? What is the Arabic word for “is” in this kind of sentence?|there is none|هُوَ|كَانَ
@ Indeed|إِنَّ|Feel the emphasis at the start of a sentence
= pos:ACC
. إِنَّ means “indeed” and makes a statement strong. It changes the subject’s ending from ـُ to ـَ.
. Its family behaves the same way: أَنَّ (that), لَكِنَّ (but), لَعَلَّ (so that, perhaps), كَأَنَّ (as if).
. إِنَّ joins pronouns: إِنَّا is “indeed We”, إِنَّهُ is “indeed he”.
+ indeed Allah|إِنَّ اللَّهَ|note the ـَ
+ so that you may|لَعَلَّكُمْ|لَعَلَّ + you all
w إِنَّ = indeed
w أَنَّ = that
w لَعَلَّ = so that, perhaps
w لَكِنَّ = but
w إِنَّمَا = only
w مَعَ = with
v 94:5|“Indeed, with hardship comes ease.”
v 108:1|“Indeed We” is إِنَّ joined to ـنَا.
? After إِنَّ the subject ends in…|ـَ|ـُ|ـِ
? لَعَلَّكُمْ means…|so that you may|indeed you|but you
@ Roots|جَذْر|Guess new words from three letters
= root:علم
. Most Arabic words grow from three root letters. The letters carry the basic idea.
. ع ل م carries “knowing”. From it come عِلْم (knowledge), عَلِيم (all-knowing), عَالَمِين (worlds) and يَعْلَمُ (he knows).
. When a word is new, look for its three letters first.
+ ك ت ب|كِتَاب · كَتَبَ|writing
+ ر ح م|رَحْمَة · رَحِيم|mercy
+ ع ب د|عَبْد · نَعْبُدُ|serving, worship
w عِلْم = knowledge
w عَمَل = deed, action
w ذِكْر = remembrance
w شُكْر = thanks
w صَبْر = patience
w أَمْر = command, matter
v 96:5|Two words from ع ل م in one verse.
v 2:255|Find the words built on “knowing”.
? Which word shares a root with رَحْمَة?|رَحِيم|حَمْد|حَكِيم
? What do the root letters give you?|the basic idea|the ending|the number
@ He did: the past|فِعْل مَاضٍ|Read completed actions
= tag:PERF
. The simplest verb is “he did”: خَلَقَ, he created. Endings show who did it.
. ـُوا is “they”, ـْتَ is “you”, ـْنَا is “we”, ـَتْ is “she”.
. The doer can stay hidden inside the verb. قَالَ alone means “he said”.
+ he created|خَلَقَ|no ending
+ they created|خَلَقُوا|ـُوا
+ you created|خَلَقْتَ|ـْتَ
+ we created|خَلَقْنَا|ـْنَا
w خَلَقَ = he created
w جَعَلَ = he made
w جَاءَ = he came
w عَمِلَ = he did, worked
w أَنْزَلَ = he sent down
w كَفَرَ = he disbelieved
v 105:1|“Did”: the marked verb is in the past.
v 95:4|“We created”: look for ـْنَا.
? خَلَقْنَا means…|we created|they created|he created
? قَالُوا means…|they said|we said|he said
@ He does: present and future|فِعْل مُضَارِع|Read actions happening now or later
= tag:IMPF
. The present adds a letter to the front. يَـ is he, تَـ is you or she, أَ is I, نَـ is we.
. A group adds ـُونَ at the end: يَعْلَمُونَ, they know.
. Put سَـ or سَوْفَ before it for the future.
+ he knows|يَعْلَمُ|يَـ
+ you all know|تَعْلَمُونَ|تَـ … ـُونَ
+ we worship|نَعْبُدُ|نَـ
+ I seek refuge|أَعُوذُ|أَ
w يَعْلَمُ = he knows
w نَعْبُدُ = we worship
w يُؤْمِنُونَ = they believe
w يَشَاءُ = he wills
w يَقُولُ = he says
w سَوْفَ = soon, will
v 1:5|Both verbs begin with نَـ, “we”.
v 102:3|“You will come to know.”
? تَعْلَمُونَ means…|you all know|they know|we know
? Which letter shows “we” in the present?|نَـ|يَـ|أَ
@ Do! and do not!|أَمْر · نَهْي|Hear direct commands
= tag:IMPV
. A command often begins with ا or is very short: قُلْ, say! اقْرَأْ, read!
. For a group add ـُوا: اعْبُدُوا, worship! all of you.
. For “do not”, use لَا before a present verb.
+ say!|قُلْ|to one person
+ establish!|أَقِيمُوا|to a group
+ do not despair|لَا تَقْنَطُوا|لَا + present
w قُلْ = say!
w اتَّقُوا = be mindful!
w أَقِيمُوا = establish!
w اعْبُدُوا = worship!
w اهْدِنَا = guide us
w أَطِيعُوا = obey!
v 2:43|Three commands to a group.
v 113:1|The Prophet ﷺ is told “Say”.
? قُلْ is…|a command|the past|a noun
? لَا تَحْزَنْ (تَحْزَنْ, you grieve) means…|do not grieve|you grieved|he does not grieve
@ Saying no|نَفْي|Tell the different words for “not” apart
= pos:NEG
. لَا makes the present negative. مَا makes the past negative.
. لَمْ goes with a present verb but means the past: لَمْ يَلِدْ, He did not beget.
. لَنْ means “never will”. لَيْسَ means “is not”.
+ does not|لَا يَعْلَمُ|now
+ did not|لَمْ يَلِدْ|past
+ never will|لَنْ|future
+ is not|لَيْسَ|with nouns
w لَا = no, not
w لَمْ = did not
w لَنْ = never will
w لَيْسَ = is not
w غَيْر = other than, not
w إِلَّا = except
v 112:3|لَمْ appears twice.
v 2:255|Several uses of لَا.
? لَمْ يَلِدْ means…|He did not beget|He does not beget|He will never beget
? Which word means “never will”?|لَنْ|لَمْ|لَيْسَ
@ Asking questions|اِسْتِفْهَام|Notice when a verse asks you something
= pos:INTG
. هَلْ and أَ turn a sentence into a yes or no question.
. مَا and مَاذَا ask “what”, مَنْ “who”, كَيْفَ “how”, مَتَى “when” and أَيْنَ “where”.
. The Quran often asks questions to make us think, not to get information.
+ is there?|هَلْ|yes or no
+ how?|كَيْفَ|manner
+ what?|مَا · مَاذَا|things
w هَلْ = is? does?
w كَيْفَ = how
w أَيْنَ = where
w مَتَى = when
w مَاذَا = what
w أَمْ = or
v 88:17|“How they were created?”
v 101:2|“What is the Striking Calamity?”
? كَيْفَ means…|how|when|who
? أَلَمْ تَرَ begins with أَ, so it is…|a question|a command|a promise
@ Was and used to|كَانَ|Read كَانَ, one of the most common verbs
= lemma:كَانَ
. كَانَ means “was”. The news after it takes the ـَ ending.
. About Allah it means what has always been true: كَانَ اللَّهُ غَفُورًا, Allah is ever Forgiving.
. With a present verb it means “used to”: كَانُوا يَعْمَلُونَ, they used to do.
+ he was|كَانَ|
+ they were|كَانُوا|
+ you all were|كُنْتُمْ|
+ Be!|كُنْ|a command
w كَانَ = was, is ever
w كَانُوا = they were
w كُنْتُمْ = you all were
w يَكُونُ = he or it is, will be
w قَبْل = before
w بَعْد = after
v 110:3|“He is ever Accepting of repentance.”
v 36:82|“Be, and it is.”
? كَانُوا يَعْلَمُونَ means…|they used to know|they know|they will know
? كَانَ اللَّهُ عَلِيمًا means…|Allah is ever All-Knowing|Allah was once knowing|Allah will know
@ If, when and then|شَرْط|Follow a condition to its result
= pos:COND,T
. إِنْ is “if” and may or may not happen. إِذَا is “when” and is expected to happen.
. مَنْ can start a condition: whoever does this, then that.
. فَـ is “so” or “then” and often opens the result.
+ if|إِنْ|possible
+ when|إِذَا|expected
+ if only|لَوْ|did not happen
w إِنْ = if
w إِذَا = when
w لَوْ = if (it had been)
w فَـ = so, then
w ثُمَّ = then, after that
w قَدْ = certainly, already
v 99:7|“Whoever does… will see it.”
v 110:1|“When the help of Allah comes”.
? Which word means “when” for something expected?|إِذَا|لَوْ|إِنْ
? In فَصَلِّ the فَـ means…|so, then|and not|if
@ Verb families|أَبْوَاب|See how extra letters change a verb
= tag:(II),(III),(IV),(V),(VI),(VII),(VIII),(X)
. Extra letters added to a root change its meaning in a regular way.
. نَزَلَ is “it came down”. أَنْزَلَ is “He sent it down”. نَزَّلَ is “He sent it down bit by bit”.
. اِسْتَـ usually means asking for something: غَفَرَ is “he forgave” and اسْتَغْفَرَ is “he asked forgiveness”.
+ basic|عَلِمَ|he knew
+ doubled middle|عَلَّمَ|he taught
+ اِسْتَـ|اسْتَغْفَرَ|he asked forgiveness
w عَلَّمَ = he taught
w أَرْسَلَ = he sent
w كَذَّبَ = he denied
w اتَّبَعَ = he followed
w اسْتَغْفَرَ = he asked forgiveness
w أَسْلَمَ = he submitted
v 55:2|“He taught the Quran.”
v 110:3|“Ask His forgiveness” uses اِسْتَـ.
? عَلِمَ is “he knew”. عَلَّمَ is…|he taught|he was known|he asked
? What does اِسْتَـ often add?|asking for|doing twice|not doing
@ Read Al-Fatihah yourself|الْفَاتِحَة|Put every lesson together in the surah you say daily
= pos:V
. You now know every pattern in this surah. Read each verse slowly and explain each word before you tap it.
. Look for “of” phrases in verses 1, 2 and 4, two “we” verbs in verse 5, and a command in verse 6 that is really a prayer.
. Next, do the same with Al-Ikhlas, Al-Asr and An-Nas. Then bring this habit into your prayer.
w الْحَمْد = all praise
w الرَّحْمَن = the Most Compassionate
w مَالِك = owner, master
w إِيَّاكَ = You alone
w صِرَاط = path
w أَنْعَمْتَ = You blessed
v 1:5|Two verbs. Why does each begin with نَـ?
v 1:6|A command used as a prayer.
v 1:7|Find “those whom”, “upon them” and “not”.
? مَالِكِ يَوْمِ الدِّينِ is…|an “of” phrase|a question|a verb
? In إِيَّاكَ نَعْبُدُ the word “we” is inside…|نَعْبُدُ|إِيَّاكَ|neither
`.trim();

export const lessons = source.split("\n@ ").map((block, index) => {
  const [head, ...rows] = block.replace(/^@ /, "").split("\n");
  const [title, arabic, goal] = head.split("|");
  const lesson = { number: index + 1, title, arabic, goal, rule: "", text: [], table: [], words: [], verses: [], questions: [] };
  for (const row of rows) {
    const value = row.slice(2);
    if (row[0] === "=") lesson.rule = value;
    if (row[0] === ".") lesson.text.push(value);
    if (row[0] === "+") lesson.table.push(value.split("|"));
    if (row[0] === "w") lesson.words.push(value.split(" = "));
    if (row[0] === "v") lesson.verses.push(value.split("|"));
    if (row[0] === "?") lesson.questions.push(value.split("|"));
  }
  return lesson;
});

/** Whether a word from the packaged morphology shows the lesson's point. */
export function shows(rule, word) {
  const [, , parts = [], segments = [], root = ""] = word;
  const joined = segments.map((s) => s[4] || "").join("");
  return rule.split("|").every((clause) => {
    const [kind, list] = clause.split(":");
    const wanted = list.split(",");
    if (kind === "pos") return wanted.some((x) => parts.includes(x));
    if (kind === "tag") return wanted.some((x) => segments.some((s) => (s[3] || []).some((f) => f === x || (/^[MF]P$/.test(x) && f.endsWith(x)))));
    if (kind === "word") {
      const plain = word[0].normalize("NFKD").replace(/[^\u0621-\u064a\u0671]/g, "").replace(/[ٱأإآ]/g, "ا");
      return wanted.some((x) => plain === x || plain === "و" + x || plain === "ف" + x);
    }
    if (kind === "lemma") return wanted.some((x) => segments.some((s) => s[2] === x));
    if (kind === "root") return wanted.some((x) => (root + joined).includes(x));
    return false;
  });
}

/** Lessons per week to a finish date, for the learner's plan. */
export function planEnd(done, perWeek, from = new Date()) {
  const left = Math.max(0, lessons.length - done);
  const end = new Date(from);
  end.setDate(end.getDate() + Math.ceil((left / perWeek) * 7));
  return end;
}

const DAY = 86400000;
/** Doubles the gap after each correct answer and starts again after a miss. */
export function schedule(card, right, now = Date.now()) {
  const gap = right ? Math.min(60, (card?.gap || 0.5) * 2) : 0.007;
  return { gap: right ? gap : 0.5, due: now + gap * DAY };
}
