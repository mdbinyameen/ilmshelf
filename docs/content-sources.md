# Content sources

This page records where the content comes from. [Third-party notices](../THIRD_PARTY_NOTICES.md) says what each source allows, and which texts still need permission.

| Content | Source | Notes |
| --- | --- | --- |
| Quran text and meanings | [QuranEnc](https://quranenc.com) | Hafs Uthmani Arabic, Rowwad English v1.0.22 and Muhammad Junagarhi Urdu v1.1.3. Footnote markers are hidden |
| More Quran translations | [QuranEnc](https://quranenc.com), and [Tanzil](https://tanzil.net/trans/) for Jalandhry | Listed with their versions in `tools/translations.json` and packed by `tools/translations.py`. The text is kept as published. The app hides the marks for notes, and the ayah numbers inside the text. QuranEnc asks for its name, the version, no changes and the latest version. Tanzil allows non-commercial use only. Nobody has reviewed how these languages look in the app |
| Selected hadith | [HadeethEnc](https://hadeethenc.com) | Texts, gradings and explanations in 16 languages, packed by `tools/hadeethenc.py`, which keeps the version of every language. The words are kept as published. HadeethEnc allows offline copies and use in paid apps, if the texts are not changed, HadeethEnc.com is named, they stay free to read and no inappropriate advertisements are shown beside them. Nobody has reviewed how these languages look in the app |
| Word meanings and Tajweed | [Quran.com API](https://api.quran.com) | English and Urdu word meanings, the word-by-word Arabic and the Tajweed marks. Quran data provided by Quran Foundation. Permission needed |
| Word grammar | [Quranic Arabic Corpus 0.4](https://corpus.quran.com) | Its notice allows use with credit and a link. Its licence page names the GNU GPL. Keep `public/study/copyright.txt` with the data |
| Numbered hadith | [Hadith API](https://github.com/fawazahmed0/hadith-api) | Six collections. Missing translations are marked. `tools/grades.py` packs its gradings. It has none for Bukhari and Muslim. Gradings that nearly always repeat al-Albani’s under another name are left out |
| Ibn Kathir, English | [tafsir_api](https://github.com/spa5k/tafsir_api) | Abridged. Updated on 28 December 2026, after the source moved misplaced commentary in 17 ayahs. No licence is given for this text. Permission needed |
| Al-Mukhtasar, short tafsir | [QuranEnc](https://quranenc.com) | Arabic and 11 other languages, listed in `tools/mokhtasar.json` and packed by `tools/mokhtasar.py`. Published by the Tafsir Center for Quranic Studies. Shown whole, on the same terms as the translations. QuranEnc has none in English, Urdu, German or Hausa. Nobody has reviewed how these languages look in the app |
| Tafheem ul Quran, Urdu | [quran-ebook](https://github.com/zeeyado/quran-ebook/releases/tag/v0.10.0) | A separate commentary, not a translation of Ibn Kathir. Permission needed |
| Other Arabic hadith collections | [OpenITI](https://openiti.org/) | Musnad Ahmad, Al-Mustadrak, Mishkat al-Masabih and Musannaf Ibn Abi Shaybah (Shamela 9944), in Arabic. CC BY-NC-SA 4.0, so non-commercial use only |
| History events | [On This Day](https://history.muffinlabs.com/), from Wikipedia | A short list picked by hand in `history.json`. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Duas from hadith | The six collections of the Hadith API | Chosen by `tools/duas.mjs` and shown with their grade |
| Fonts | [Literata](https://github.com/googlefonts/literata), [Figtree](https://github.com/erikdkennedy/figtree), [Amiri](https://github.com/aliftype/amiri) and [Noto Nastaliq Urdu](https://github.com/notofonts/nastaliq) | SIL Open Font License |
| Search model | [Potion multilingual 128M](https://huggingface.co/minishlab/potion-multilingual-128M) | MIT, by MinishLab |
| Picture of the moon | [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), NASA Scientific Visualization Studio | Public domain. `public/moon.webp` is the near side of its colour map |
| Nearby mosques | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL. Needs internet |

## Authors, translators and publishers

These names are as each source gave them on 28 December 2026. “Not named” means that the source does not say who it is. IlmShelf does not guess. The source of the English Tafsir Ibn Kathir gives no translator, publisher or licence. The English and Urdu meanings of single words are from Quran.com, which does not name their authors.

### Quran translations

| Language | Translator | Publisher or supervisor | Version |
| --- | --- | --- | --- |
| English | Rowwad Translation Center team | Rowwad Translation Center, with the Rabwah Dawah Association, the Islamic Content Service Association in Languages and IslamHouse.com | 1.0.22 |
| English | Saheeh International | Noor International Center | 1.1.2 |
| English | Muhammad Taqi-ud-Din al-Hilali and Muhammad Muhsin Khan | Not named by QuranEnc | 1.1.3 |
| Bengali | Rowwad Translation Center team | Rowwad Translation Center, with the same partners as its English | 1.1.4 |
| Chinese | Muhammad Makeen. Reviewed by Muhammad Sulaiman and others | Not named by QuranEnc | 1.0.8 |
| French | Rachid Maach | Not named by QuranEnc | 1.0.6 |
| German | Frank Bubenheim and Nadeem Elyas | Not named by QuranEnc | 1.1.6 |
| Hausa | Abu Bakr Mahmoud Gumi | Developed under Rowwad Translation Center | 1.2.3 |
| Hindi | Azizul Haq al-Omari | Not named by QuranEnc | 1.1.5 |
| Indonesian | Indonesian Ministry of Religious Affairs | The Ministry. Developed under Rowwad Translation Center | 1.0.1 |
| Japanese | Saeed Sato | Developed under Rowwad Translation Center | 1.0.13 |
| Malayalam | Abdul Hamid Haidar al-Madani and Kunhi Muhammad | Not named by QuranEnc | 1.0.3 |
| Persian | Rowwad Translation Center team | Rowwad Translation Center, with the same partners as its English | 1.1.3 |
| Spanish | Muhammad Isa Garcia | Not named by QuranEnc | 1.0.3 |
| Tamil | Abdulhamid Baqavi | Not named by QuranEnc | 1.0.1 |
| Turkish | Ali Özek and others | Developed under Rowwad Translation Center | 1.0.1 |
| Urdu | Muhammad Ibrahim Junagarhi | Developed under Rowwad Translation Center | 1.1.3 |
| Urdu | Fateh Muhammad Jalandhry | Not named. The text is from Tanzil.net | None given |

All are from QuranEnc.com except the Urdu of Jalandhry.

### Tafsir

| Commentary | Author | Translator | Text from |
| --- | --- | --- | --- |
| Tafsir Ibn Kathir, English, abridged | Ismail ibn Kathir (died 774 AH) | Not named by the source | tafsir_api, from QUL (Tarteel) |
| Tafheem ul Quran, Urdu | Abul A’la Maududi | Written in Urdu | quran-ebook, from the Quran.com API |
| Al-Mukhtasar in Interpreting the Noble Quran, 12 languages | Tafsir Center for Quranic Studies | Not named by QuranEnc | QuranEnc.com |

### Hadith

| Collection | Compiler | Translator | Text from |
| --- | --- | --- | --- |
| Sahih al-Bukhari | Muhammad ibn Ismail al-Bukhari (died 256 AH) | English: Muhammad Muhsin Khan. Urdu: not named | Hadith API |
| Sahih Muslim | Muslim ibn al-Hajjaj (died 261 AH) | English: Abdul Hamid Siddiqui. Urdu: not named | Hadith API |
| Sunan Abi Dawud | Abu Dawud al-Sijistani (died 275 AH) | English and Urdu: not named | Hadith API |
| Jami at-Tirmidhi | Abu Isa al-Tirmidhi (died 279 AH) | English and Urdu: not named | Hadith API |
| Sunan an-Nasa’i | Ahmad ibn Shuayb al-Nasa’i (died 303 AH) | English and Urdu: not named | Hadith API |
| Sunan Ibn Majah | Muhammad ibn Yazid Ibn Majah (died 273 AH) | English and Urdu: not named | Hadith API |
| Muwatta Malik | Malik ibn Anas (died 179 AH) | English: not named | Hadith API |
| Forty Hadith of an-Nawawi | Yahya ibn Sharaf an-Nawawi (died 676 AH) | English: not named | Hadith API |
| Forty Hadith Qudsi | Not named | English: not named | Hadith API |
| Forty Hadith of Shah Waliullah | Shah Waliullah Dehlawi (died 1176 AH) | English: not named | Hadith API |
| Musnad Ahmad | Ahmad ibn Hanbal (died 241 AH) | Arabic only | OpenITI, from Shamela 25794 |
| Al-Mustadrak | Al-Hakim al-Naysaburi (died 405 AH) | Arabic only | OpenITI, from Shamela 2266 |
| Musannaf Ibn Abi Shaybah | Abu Bakr ibn Abi Shaybah (died 235 AH) | Arabic only | OpenITI, from Shamela 9944 |
| Mishkat al-Masabih | Al-Khatib al-Tabrizi (died 741 AH) | Arabic only | OpenITI, from Shamela 8360 |
| Selected hadith, 16 languages | Chosen and explained by the HadeethEnc project | Not named. Every language has its own version number | HadeethEnc.com |

## Written for IlmShelf

Qaida (`qaida.js`), Tajweed lessons (`tajweed.js`), their Urdu (`lesson-urdu.js`), the Arabic lessons (`course.js`), prophet and seerah timelines (`prophets.js`), companion introductions (`story-sources.js`), short facts (`knowledge.js`), kind words on Today (`heart.js`) and search topics (`topic-guide.js`) are original. The verses and reports shown for each feeling were picked by hand in `heart.js`. No scholar or Arabic teacher has reviewed them. The Quran gives no dates for the prophets, so the order shown is the traditional one. The app has no pictures of prophets.

## Corrections to the sources

`tools/text-corrections.json` lists mistakes found in the source texts. Each was read against the Arabic. A translation that belongs to another hadith, or stops before the hadith, is hidden and the app says it is unavailable. So is a misprint that changes the meaning, such as Urdu (Jalandhry) 21:23, where a word for worship stands in place of the word for being questioned. This also covers the selected hadith, the extra Quran translations and Al-Mukhtasar. It is not moved or rewritten. Stray code inside a text is removed. `tools/corrections.py` applies the list when the library is built, and to the word study and small collections kept in git.

The check of the Urdu hadith covered every entry that has Arabic and Urdu, but a computer picked the entries to read. Some mistakes may remain, most likely in Sahih Muslim.

On 28 December 2026 every Quran translation, tafsir, hadith and word meaning was compared with a fresh copy from its source, word by word. They matched, apart from the corrections listed here and the 17 ayahs of Ibn Kathir that were then updated. A match shows that the app has the publisher's words. It does not show that a translation is right. A rough comparison of meaning between the languages then found the wrong texts in the Hausa Quran and the selected hadith. Others may remain. No scholar or native reader has reviewed them.

On 29 December 2026 the whole comparison was run again with `tools/verify_texts.py`, for the Quran, translations, tafsir and word meanings. Everything matched, apart from the corrections listed here. Two more checks looked for texts on the wrong ayah: one compared their length across the languages, the other learned the vocabulary of each language from the ayahs around it. A person did not read every text. They found the ayahs now listed under `ayahs`, and the commentaries under `mokhtasar`. These checks find a text that is missing, cut short or moved. They rarely find a single wrong word.

The Quran text itself is never changed. Its edition writes some tanwin marks with codes that only its own font draws correctly, so `quran-marks.js` shows the standard marks instead. A test compares every ayah.

## Rules

- Do not add PDFs, or links that download one. Readers add their own copies.
- Do not store IslamQA.info answers. Link to them. The build rejects a library that contains them.
- Add digital editions only, not text that software read from page pictures.
- Pick verses and reports for a feeling or topic by reading them in full. Searching for a word finds texts about something else.
- Do not guess how numbering in one hadith edition maps to another.
- Roman Urdu is the packaged Urdu text written in Roman letters by the app (`urdu-roman.js`, `public/roman-words.json`). It is not a separate published translation.
