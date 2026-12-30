# Third-party notices

IlmShelf contains the work of others. The [LICENSE](LICENSE) of IlmShelf does not cover it. This page says what each source allows, as its own pages said on 29 December 2026. It is not legal advice.

- **Allowed, with conditions:** the source says it may be used in this way.
- **Not clear yet:** the source gives a licence, but it may not cover everything here.
- **Permission needed:** we have found no permission for how IlmShelf uses it. Being free to download is not permission.

| Content | Source | Status | What the source says | In IlmShelf |
| --- | --- | --- | --- | --- |
| Quran text and translations | [QuranEnc](https://quranenc.com/en/home) | **Allowed, with conditions** | Republishing is allowed if the text is unchanged, the publisher, QuranEnc.com and the version are named, the version is kept up to date, and there are no inappropriate advertisements. | QuranEnc allowed offline use by email on 30 December 2026, free for every user, and allowed hiding an ayah while a mistake is reviewed. IlmShelf hides the publishers’ notes. Ask QuranEnc whether that is allowed. |
| Al-Mukhtasar, a short tafsir, in 12 languages | [QuranEnc](https://quranenc.com/en/browse/french_mokhtasar) | **Allowed, with conditions** | The same conditions as the translations, and the same email. Credit goes to the Tafsir Center for Quranic Studies. | Shown whole, with the publisher and version. Fourteen commentaries that are missing, cut short or on the wrong ayah are not shown. |
| Urdu translation of Jalandhry | [Tanzil](https://tanzil.net/trans/) | **Allowed, with conditions** | Non-commercial use only. Other use needs permission from the translator or publisher. | IlmShelf is free, with no ads. This would have to change before any paid version. |
| Selected hadith | [HadeethEnc](https://hadeethenc.com/en/home) | **Allowed, with conditions** | The same kind of conditions as QuranEnc. | Not changed. The version of each language is shown. |
| Meanings of single words, Tajweed marks and the word-by-word Arabic | [Quran.com, by Quran Foundation](https://api-docs.quran.foundation/legal/developer-terms/) | **Permission needed** | The developer terms of 28 December 2026 do not allow a data set packed into an app, or a copy in a public repository. An offline copy must be fetched by the app and renewed. | IlmShelf packs this data and keeps it in the public repository. |
| Tafheem ul Quran, Urdu | [quran-ebook, from the Quran.com API](https://github.com/zeeyado/quran-ebook) | **Permission needed** | The project’s licence, GPL 3.0, is for its software. It names Quran.com as the source of the text and gives no permission from the publisher of Tafheem. | Packed into the app. |
| Tafsir Ibn Kathir, English | [tafsir_api](https://github.com/spa5k/tafsir_api) | **Permission needed** | The project’s MIT licence does not replace the terms of the texts, and it gives none for this one. The translator and publisher are not named. | Packed into the app. |
| Six hadith collections and four small ones, in English and Urdu | [Hadith API](https://github.com/fawazahmed0/hadith-api) | **Not clear yet** | The project uses the Unlicense, which gives everything free. It does not show that the translators or publishers agreed. | Packed into the app. Most translators are not named. |
| Musnad Ahmad, Al-Mustadrak, Mishkat and Ibn Abi Shaybah, in Arabic | [OpenITI](https://zenodo.org/records/10007820) | **Allowed, with conditions** | CC BY-NC-SA 4.0: name the source, non-commercial use only, and share changed versions under the same licence. | The words are not changed. They are packed as readable sections. |
| Word grammar | [Quranic Arabic Corpus 0.4](https://corpus.quran.com/download) | **Not clear yet** | Its own notice allows use in any app that names and links to it and keeps the notice. Its licence page names the GNU GPL, which may ask more of a closed app. | The notice is shipped with the data. |
| Quran text under the word grammar | [Tanzil](https://tanzil.net/docs/text_license) | **Allowed, with conditions** | Creative Commons Attribution. The text may not be changed, and Tanzil must be named and linked. | The notice is shipped with the data. |
| History events | [Wikipedia](https://creativecommons.org/licenses/by-sa/4.0/) | **Allowed, with conditions** | CC BY-SA 4.0: name the contributors, link the licence, say what was changed and share changed text under the same licence. | A short list, chosen by hand. The app shows the credit on each card. |
| Nearby mosques | [OpenStreetMap](https://www.openstreetmap.org/copyright) | **Allowed, with conditions** | ODbL: credit OpenStreetMap and link to its copyright page. | Fetched when you ask. Not packed. |
| Fonts | [Literata, Figtree, Amiri and Noto Nastaliq Urdu](https://openfontlicense.org/) | **Allowed, with conditions** | SIL Open Font License 1.1: keep the licence with the fonts. | Shipped in the software licences page. |
| Search model | [Potion multilingual 128M, MinishLab](https://huggingface.co/minishlab/potion-multilingual-128M) | **Allowed, with conditions** | MIT: keep the notice. | The notice is shipped with the model. |
| Picture of the moon | [NASA Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4720) | **Allowed, with conditions** | Public domain. NASA asks to be credited. | Resized. |

Translators, editions and versions are listed in [content sources](docs/content-sources.md).

IlmShelf has no scanned books, no PDFs, and no texts from the Internet Archive, Kalamullah, Quranpedia or fatwa websites. It links to fatwa websites. `excluded-editions.json` keeps old editions out of the build.

## Before a public release

- [ ] **Permission needed:** get written permission for each, replace it with an edition that allows this use, or take it out of the app and the repository. Old versions stay in Git history and in old releases until those are removed too.
- [ ] **Not clear yet:** ask the source or the publisher, and keep the answer.
- [ ] Keep every permission outside this repository, with its date and what it covers. Then change the status here and in `public/sources.html`.
- [ ] Check the pages again if IlmShelf ever takes payment or shows ads. Three sources here allow only non-commercial use, or may: Tanzil’s Jalandhry, OpenITI and Quran.com.

## Software

`public/licenses/software.html` has the licence texts of the npm packages and fonts in the app. The app opens it from **Sources and licences**. After a dependency changes, run `node tools/notices.mjs`. The watch app keeps its font licences in `android/wear/src/main/assets/licenses`.
