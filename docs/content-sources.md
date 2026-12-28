# Content sources

This page records where the content comes from.

| Content | Source | Notes |
| --- | --- | --- |
| Quran text and meanings | [QuranEnc](https://quranenc.com) | Hafs Uthmani Arabic, Rowwad English v1.0.22 and Muhammad Junagarhi Urdu v1.1.3. Footnote markers are hidden |
| More Quran translations | [QuranEnc](https://quranenc.com), and [Tanzil](https://tanzil.net/trans/) for Jalandhry | Listed with their versions in `tools/translations.json` and packed by `tools/translations.py`. The text is kept as published. The app hides the marks for notes, and the ayah numbers inside the text. QuranEnc asks for its name, the version, no changes and the latest version. Tanzil allows non-commercial use only. Nobody has reviewed how these languages look in the app |
| Selected hadith | [HadeethEnc](https://hadeethenc.com) | Texts, gradings and explanations in 16 languages, packed by `tools/hadeethenc.py`, which keeps the version of every language. The words are kept as published. HadeethEnc allows offline copies and use in paid apps, if the texts are not changed, HadeethEnc.com is named, they stay free to read and no inappropriate advertisements are shown beside them. Nobody has reviewed how these languages look in the app |
| Word meanings and Tajweed | [Quran.com API](https://api.quran.com) | English and Urdu word meanings |
| Word grammar | [Quranic Arabic Corpus 0.4](https://corpus.quran.com) | GNU GPL. Keep `public/study/copyright.txt` with the data |
| Numbered hadith | [Hadith API](https://github.com/fawazahmed0/hadith-api) | Six collections. Missing translations are marked |
| Ibn Kathir, English | [tafsir_api](https://github.com/spa5k/tafsir_api) | Abridged |
| Tafheem ul Quran, Urdu | [quran-ebook](https://github.com/zeeyado/quran-ebook/releases/tag/v0.10.0) | A separate commentary, not a translation of Ibn Kathir |
| Other Arabic hadith collections | [OpenITI](https://openiti.org/) | Musnad Ahmad, Al-Mustadrak, Mishkat al-Masabih and Musannaf Ibn Abi Shaybah (Shamela 9944), in Arabic |
| History events | [On This Day](https://history.muffinlabs.com/), from Wikipedia | A short list picked by hand in `history.json`. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Duas from hadith | The six collections of the Hadith API | Chosen by `tools/duas.mjs` and shown with their grade |
| Fonts | [Literata](https://github.com/googlefonts/literata), [Figtree](https://github.com/erikdkennedy/figtree), [Amiri](https://github.com/aliftype/amiri) and [Noto Nastaliq Urdu](https://github.com/notofonts/nastaliq) | SIL Open Font License |
| Search model | [Potion multilingual 128M](https://huggingface.co/minishlab/potion-multilingual-128M) | MIT, by MinishLab |
| Picture of the moon | [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), NASA Scientific Visualization Studio | Public domain. `public/moon.webp` is the near side of its colour map |
| Nearby mosques | [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL. Needs internet |

## Written for IlmShelf

Qaida (`qaida.js`), Tajweed lessons (`tajweed.js`), their Urdu (`lesson-urdu.js`), the Arabic lessons (`course.js`), prophet and seerah timelines (`prophets.js`), companion introductions (`story-sources.js`), short facts (`knowledge.js`), kind words on Today (`heart.js`) and search topics (`topic-guide.js`) are original. The verses and reports shown for each feeling were picked by hand in `heart.js`. No scholar or Arabic teacher has reviewed them. The Quran gives no dates for the prophets, so the order shown is the traditional one. The app has no pictures of prophets.

## Corrections to the sources

`tools/text-corrections.json` lists mistakes found in the source texts. Each was read against the Arabic. A translation that belongs to another hadith, or stops before the hadith, is hidden and the app says it is unavailable. It is not moved or rewritten. Stray code inside a text is removed. `tools/corrections.py` applies the list when the library is built, and to the word study and small collections kept in git.

The check of the Urdu hadith covered every entry that has Arabic and Urdu, but a computer picked the entries to read. Some mistakes may remain, most likely in Sahih Muslim.

The Quran text itself is never changed. Its edition writes some tanwin marks with codes that only its own font draws correctly, so `quran-marks.js` shows the standard marks instead. A test compares every ayah.

## Rules

- Do not add PDFs, or links that download one. Readers add their own copies.
- Do not store IslamQA.info answers. Link to them. The build rejects a library that contains them.
- Add digital editions only, not text that software read from page pictures.
- Pick verses and reports for a feeling or topic by reading them in full. Searching for a word finds texts about something else.
- Do not guess how numbering in one hadith edition maps to another.
- Roman Urdu is the packaged Urdu text written in Roman letters by the app (`urdu-roman.js`, `public/roman-words.json`). It is not a separate published translation.
