# Content sources

This page records where the content comes from. It is not legal clearance. Check the terms of each edition before a public store release.

| Content | Source | Notes |
| --- | --- | --- |
| Quran text and meanings | [QuranEnc](https://quranenc.com) | Hafs Uthmani Arabic, Rowwad English v1.0.22 and Muhammad Junagarhi Urdu v1.1.3. Footnote markers are hidden |
| Word meanings and Tajweed | [Quran.com API](https://api.quran.com) | English and Urdu word meanings |
| Word grammar | [Quranic Arabic Corpus 0.4](https://corpus.quran.com) | GNU GPL. Keep `public/study/copyright.txt` with the data |
| Numbered hadith | [Hadith API](https://github.com/fawazahmed0/hadith-api) | Six collections. Missing translations are marked |
| Urdu hadith scans | [Internet Archive](https://archive.org/details/all-hadith-books-pdf/) | Only the software-read text of 75 volumes is in the app. The PDFs are not, and the app does not link to them |
| Ibn Kathir, English | [tafsir_api](https://github.com/spa5k/tafsir_api) and a [scanned edition](https://archive.org/details/TafsirIbnKathirVolume0110English_201702) | Abridged. The digital text and the scan differ. The app includes 43 page pictures where the digital text has gaps |
| Tafheem ul Quran, Urdu | [quran-ebook](https://github.com/zeeyado/quran-ebook/releases/tag/v0.10.0) and [scans](https://archive.org/details/tafheem-urdu/) | Text only. A separate commentary, not a translation of Ibn Kathir |
| Other Arabic hadith collections | [OpenITI](https://openiti.org/) | Section numbers differ from the Urdu scans |
| History events | [On This Day](https://history.muffinlabs.com/), from Wikipedia | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Duas from hadith | The six collections of the Hadith API | Chosen by `tools/duas.mjs` and shown with their grade |
| Fonts | [Literata](https://github.com/googlefonts/literata), [Figtree](https://github.com/erikdkennedy/figtree) and [Amiri](https://github.com/aliftype/amiri) | SIL Open Font License |
| Search model | [Potion multilingual 128M](https://huggingface.co/minishlab/potion-multilingual-128M) | MIT, by MinishLab |
| Nearby mosques | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL. Needs internet |

## Written for IlmShelf

Qaida (`qaida.js`), Tajweed lessons (`tajweed.js`), their Urdu (`lesson-urdu.js`), the Arabic lessons (`course.js`), prophet and seerah timelines (`prophets.js`), companion introductions (`story-sources.js`), short facts (`knowledge.js`), kind words on Today (`heart.js`) and search topics (`topic-guide.js`) are original. The verses and reports shown for each feeling were picked by hand in `heart.js`. No scholar or Arabic teacher has reviewed them. The Quran gives no dates for the prophets, so the order shown is the traditional one. The app has no pictures of prophets.

## Rules

- Do not add PDFs, or links that download one. Readers add their own copies, and `scan-sizes.json` only recognises a volume by its size.
- Do not store IslamQA.info answers. Link to them. The build rejects a library that contains them.
- Do not treat software-read text as Quran text.
- Pick verses and reports for a feeling or topic by reading them in full. Searching for a word finds texts about something else.
- Do not guess how numbering in one hadith edition maps to another.
- Roman Urdu is the packaged Urdu text written in Roman letters by the app (`urdu-roman.js`, `public/roman-words.json`). It is not a separate published translation.
