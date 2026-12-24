# IlmShelf

![IlmShelf app icon](public/lantern.png)

**Your offline Islamic library.** Read the Quran, Hadith and tafsir in Arabic, Urdu and English. Search your library offline, study the stories of the prophets, practise quizzes and track prayers. The Android and iPhone apps use React, Vite and Capacitor. The application ID is `app.nur.daily`. Reading, bookmarks, date selection, search and quizzes work offline. Opening an external citation needs internet access. IlmShelf is free, with no ads, subscriptions or in-app purchases. There is no account or backend.

## Downloads

[Get the test builds from GitHub Releases](https://github.com/mdbinyameen/ilmshelf/releases)

- Android phone and Wear OS APKs are debug signed.
- iPhone and Apple Watch simulator ZIPs run on Apple Silicon Macs with Xcode.

For upgrade compatibility, legacy package identifiers, local storage keys, and watch pairing paths still use former internal identifiers. They are not shown in the IlmShelf app; old tagged releases retain their original names.

## On-device data and reading tools

Android and iOS keep profile settings, bookmarks and prayer records in native preferences. Existing profiles are copied from WebView storage on first launch after the update. On the web, profile data uses browser storage. In **Profiles**, export a passphrase-protected backup or restore an encrypted or earlier JSON backup. Exports cover reading and prayer records and omit location and shared watch reports.

Open **Prayers → Times → Phone reminders** to opt in on Android or iOS. IlmShelf schedules up to 10 days and refreshes on reopen or when prayer times change. Android can deliver these reminders late. On a paired Wear OS watch, use **Watch → Auto-start setup** to calibrate, send the schedule and confirm the next start.

The Quran reader offers Tajweed and Words & Grammar in its toolbar. **Report a mistake** prepares a public GitHub issue with the reading reference.

Menu → Learn Quran Arabic opens a free offline course of 24 short lessons for people who do not know Arabic. It follows the usual teaching order: word types, noun endings, phrases, sentences, then verbs. Each lesson explains one idea, marks it in real verses using the packaged word grammar, teaches six words and ends with a quiz. Choose a weekly pace to see a finish date. Learned words return in Practise my words at growing intervals. Other tabs teach the 28 letters and vowel marks, show common Quran words, review saved ayahs and help with memorisation. The lessons in `course.js` are original and have not been reviewed by a scholar or Arabic teacher.

## Today

Tap the date to open the Hijri month calendar, prayer log markers and matching history events. Open the menu and select Profiles to choose System, Light or Dark. Swipe up on Today to move through ayah, dua, fact, quiz, Hadith and Islamic history cards. On phones, tap the search icon for library shortcuts. Use the image action on an ayah card to share a vertical image. Digital Urdu uses the bundled Noto Nastaliq Urdu font.

Choose **Quiz** or **Fact** directly on Today to study the Quran. The bundled text supplies more than 5,000 questions on verse recognition, passage continuation, surah lengths and prophet stories. Open the reference or tafsir after answering. Chapter totals use the bundled edition. Study notes use the common 86 Makki and 28 Madani classification and count six animal-themed surah titles. [Quran chapter list](https://quran.com/surahs) · [Study notes](https://www.notes.co.ke/uploads/CBC-IRE-NOTES-SERIES-GRADE-5.pdf#page=4)

Open **Menu → Stories of the prophets** for a timeline of the 25 prophets named in the Quran. Each story is told in short chapters, and each chapter quotes the verse it comes from and opens it in the reader. The Quran gives no dates, so the order is the traditional one. The Seerah timeline covers 20 events in the life of the Prophet ﷺ with approximate early years. The text is in `prophets.js`. There are no pictures of prophets.


## Daily artwork

Edit `scenes.js` for topic assignments and run `node tools/scenes.mjs` to regenerate the packaged WebP illustrations.

## Prayer and profiles

The daily deck uses 45 offline illustrations matched to passage themes.

Open Prayers to start a counter, check times or find the Qibla. Duas has its own tab with Arabic, English and Urdu. Profiles keep separate prayer logs, saved cards, quizzes and reading positions on the device. Anyone with access to the app can switch profiles.

Select a prayer and type before starting. Use the manual buttons or try motion counting with the phone upright in a fitted chest pocket. Keep the app open. Check and correct the estimated total before saving. Save each type separately. Automatic detection is experimental and has only been tested with simulated motion.

Add IlmShelf from the system widget gallery for a Hijri date, daily ayah, hadith summary and prayer totals. Open the app to refresh the next 30 days of readings. Android also shows the latest active Wear OS count. Widget updates depend on the operating system.

Set your location in **Prayers → Times** for automatic prayer selection. On Android, open **Menu → Watch** to send readings, sync prayer times and review reports. **Prayers → Count** displays an active watch session. Use phone motion counting when the watch is unavailable.

Prayer times use the device time zone. Check local conventions, moon sightings and mosque timetables. The Qibla arrow assumes true north at the top. Mosque lookup requires internet and shares rounded coordinates with overpass-api.de. An optional retry sends rounded coordinates to maps.mail.ru.

Times and bearings use the adhan library. The resident rakat guide presents mainstream Sunni references across the four schools, including Tirmidhi 415. Mosque data is from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL.

For iPhone signing, configure both App and PrayerWidget with the same team and register the App Group `group.app.nur.daily`. If you change it, update Prayer.entitlements, PrayerController.swift and PrayerWidget.swift. Run `npm test`, `npm run smoke` and `node prayer-smoke.mjs` to test calculations and browser flows. The mosque response is mocked in the browser test.

## Run locally

Use Node 22.12 or later. Run `npm run test:core` to check the app before generating the library. The full `npm test` run verifies generated content as well. On a new checkout, run `npm ci` and then `npm run library` once before building. See the requirements below. Run `npm run dev` for browser development. Use `npm test` for content and calendar checks. Run `npx playwright install chromium` once if needed, then `npm run smoke` for browser interaction tests. The screenshots go in .tools.

## Release from this Mac

Run `./tools/release.sh --check` for local tests, browser checks and a web build. With the generated library and native toolchains installed, `./tools/release.sh --signed` selects the next patch, generates notes, builds a signed Play bundle locally, pushes main including local commits and publishes the GitHub test artifacts. For an automated release, run `./tools/release.sh VERSION --bump`, merge that change, then start the **Release IlmShelf** workflow from GitHub Actions. It does not upload to Google Play. Set the four upload environment variables described in [Play submission](docs/play-submission.md). Omit `--signed` for GitHub only. An explicit version and `--notes-file` are optional. The script can resume an exact pending six-file bump. Review any other changes first.

Run `npm run sync` after changing web code, data or artwork. This compiles the frontend and copies the bundled files into both native projects. The checked-in assets can be regenerated using `node artwork.mjs`.

### Android

The initial Mac workspace has a local Corretto 21 JDK and Android SDK 36. Elsewhere, point JAVA_HOME and ANDROID_HOME to equivalent installations.

```sh
export JAVA_HOME="$PWD/.tools/amazon-corretto-21.jdk/Contents/Home"
export ANDROID_HOME="$PWD/.tools/sdk"
npm run sync
(cd android && ./gradlew assembleDebug)
```

The test APK is android/app/build/outputs/apk/debug/app-debug.apk. To install on an authorized Android test device with USB debugging enabled, run `"$ANDROID_HOME/platform-tools/adb" install -r android/app/build/outputs/apk/debug/app-debug.apk`. A store build needs release signing.

### Android XR wired glasses

The Android APK is an Android XR differentiated app for Android XR headsets and wired XR glasses. `XRSpatialHost` embeds the existing Capacitor WebView in a movable and resizable Jetpack XR `SpatialPanel`, so the Quran, Hadith, tafsir, research, prayer, watch sync, profiles and offline library paths remain available without a second content implementation. `XRBridge` detects the Android XR spatial and OpenXR system features, and the web shell switches to its large-panel layout with larger navigation targets and visible keyboard/controller focus states. The optional manifest features use `required="false"`, which keeps the same APK installable on phones.

The XR panel starts in Home Space, labelled AR space for the shared or passthrough experience. Its mode control requests Full Space, labelled VR space, when the user wants IlmShelf to take over the environment. The same control requests Home Space again. Android XR owns the system passthrough and environment behavior, so IlmShelf does not request camera access or duplicate XR tracking permissions.

### Quran Lens & Live (beta)

Open the menu and choose **Quran Lens & Live**. It finds a verse from a photo, a recitation or typed Arabic, then shows the packaged QuranEnc translation and can speak it. Photos are read on the device with Tesseract. Listening uses the phone's speech recognition service and works in the Android app only. Sound follows the system output, including Bluetooth earbuds. When several verses are possible, the reader chooses. Recognition on real mushaf pages, recitation, earbuds and XR glasses still needs device testing.

### iOS

Run `npx cap open ios` after sync. Select the App scheme and a simulator in Xcode. For a physical device, choose your development team and configure signing. The supplied simulator ZIP is for Apple Silicon and can be expanded and installed by dragging App.app onto a running iOS simulator.

## Books and Quran

Use Books to browse the catalog, search across books, continue reading or manage bookmarks. Search runs offline in a worker, returns results as each title finishes, and displays up to 25 matches per title. Search terms are normalized, including Arabic diacritics and Urdu numerals. The Quran index accepts a reference such as `1:6`. Use the reader’s Go control for an ayah, page or hadith number.

The Quran landing screen now separates Arabic reading, Arabic with translations, Tajweed colors, and word-by-word grammar. Translation controls include English, Urdu, both languages and Arabic only. Roman Urdu is not offered until a reviewed edition is available.

- Quran Arabic and verse-aligned translations come from QuranEnc using Hafs Uthmani text, Rowwad English v1.0.22, and Muhammad Junagarhi Urdu v1.1.3. The reader omits footnote markup. See the in-app Sources page for attribution and version details.
- The readable [digital Ibn Kathir edition](https://github.com/spa5k/tafsir_api/tree/main/tafsir/en-tafisr-ibn-kathir) groups commentary by ayah. Volume boundaries follow the ten printed titles. The separate PDF index preserves page numbering. The digital edition is not a verbatim conversion of the scans. Printed volume 10 page 526 has a manual transcription.
- For existing installations that already imported both tafsir and hadith, run `npm run shelf` to generate the new catalog and page images. A clean `npm run library` includes this step. Use `node tools/print.mjs` with Playwright Chromium, then `python3 tools/merge.py` with pypdf to generate the optional searchable reading PDF. Generated editions remain outside Git.

## Offline hadith database

Use Python 3.11+ with SQLite serialization and FTS5, curl and Poppler's pdfinfo. Allow approximately 7 GB for all three archives and generated databases. The commentary import also requires pdftoppm, uv, a POSIX shell and Python 3.12 for the OCR environment. Run `npm run library` from the repository root. This downloads the sources into the ignored library directory, builds the SQLite files and compares every row. Reruns reuse verified archive downloads. Delete cached numbered JSON files to fetch newer copies. The PDFs, master database and generated mobile databases are excluded from git.

- The [Internet Archive collection](https://archive.org/details/all-hadith-books-pdf/) contains 75 original Urdu PDFs. The importer checks archive SHA-1 hashes, PDF page counts and character offsets in the matching OCR. It skips redundant PDF derivatives. The first import yielded 54,509 pages including 74 empty OCR pages. Some pages are introductions, commentary or indexes. Automated text recognition is unreliable for these scans. Consult the original page before quoting.
- [Hadith API](https://github.com/fawazahmed0/hadith-api/tree/1/editions) supplies separate Arabic and Urdu reference editions for the six numbered collections. The importer matches edition numbers, checks shared book references and excludes entry zero and pairs without any text. The initial result contains 34,348 numbered records, including 2,464 without Urdu and 195 without Arabic. These are source records, not deduplicated narrations. There is no inferred mapping from their numbers to PDF pages. The daily deck remains independent of both datasets.
- The master file `library/nur.sqlite` contains volumes, entries, pages and hadiths views and a full-text search index. The mobile reader opens one compressed SQLite file at a time from public/hadith and searches within the selected book. On Android and iOS, download each original Urdu PDF once for offline reading and zoom. Run `python3 tools/scan-index.py` after changing the archive sources to refresh the expected file sizes.

Search across all volumes locally with SQLite FTS5.

```sql
SELECT v.title, v.kind, e.number, substr(e.urdu,1,120)
FROM search JOIN entries e ON e.id=search.rowid
JOIN volumes v ON v.id=e.volume
WHERE search MATCH 'رسول' LIMIT 20;
```

## Tafsir library

Run `npm run commentary` to fetch the two works independently of the hadith library. It is included in `npm run library`. The importer verifies Internet Archive checksums and PDF page counts before building `library/tafsir/commentary.sqlite` and individual offline volumes in `public/tafsir/`. Original PDFs, OCR caches and generated database files stay outside source control.

- [Tafsir Ibn Kathir (Abridged)](https://archive.org/details/TafsirIbnKathirVolume0110English_201702) is one English PDF. Its ten volumes use the original PDF page numbers throughout the app. Run `python3 tools/split_volumes.py` with pypdf installed for optional individual PDFs under `library/tafsir/volumes/`.
- [Tafheem ul Quran](https://archive.org/details/tafheem-urdu/) has six Urdu PDFs. Each volume starts at PDF page 1. This is a separate commentary, not a translation of the English work.
- Search uses the current volume. Enter a PDF page number or a word or phrase. The desktop SQLite database also supports full-text queries across works via `search` joined on `search.rowid = pages.id`.
- Page transcription comes from Internet Archive OCR, with Tesseract fallback for missing text. OCR is especially error-prone for Arabic passages and Urdu script. Blank or decorative pages may contain meaningless OCR. Verify wording against the printed scan. The 14 current daily verses open selected English commentary pages via `tafsir-links.json`. These pages have offline scan images. Other original scan links require internet.
- The reader does not treat the OCR as canonical Quran text.

## Editorial scope

- The five cards change at local civil midnight. The date control browses other daily decks. Today returns to the current date.
- Each of the four non-history categories rotates through 14 entries. Questions and facts share references on different days. Append entries to preserve saved IDs. Add new facts and quiz questions together in the lessons array. See content.js.
- Arabic verses use standard Arabic orthography. English meanings are brief renderings. Hadith summaries link to their cited reports.
- The calendar contains 235 distinct anniversary dates and two year-only entries spanning 622–2001 CE. A day with no anniversary displays a rotating entry labelled “From Islamic history” with its actual date or year. Historic dates follow source conventions, including pre-Gregorian dates. They are not conversions from today's Hijri date. The calendar is weighted toward political and military events and needs further editorial review.
- history.json contains selected entries from English Wikipedia contributors via [On This Day](https://history.muffinlabs.com/). Each card links to the corresponding month/day article and its revision history is available there. These excerpts remain under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Selection and JSON formatting were changed. Additional history cards cite their sources individually.
- Native builds are for testing. Confirm the brand and bundle ID, complete content and device QA, and configure distribution signing and store metadata before release.

## Wide screens and research preview

The deck uses two panes from 660 CSS pixels. The book reader opens as a two-page spread from 580 CSS pixels or on two horizontal viewport segments. Swipe horizontally or tap an outer edge to turn a spread. Swipe right to advance in Arabic and Urdu, or left in English. Tap a printed Quran page near its centre to zoom. Reset zoom before swiping again. Exit full page to use the side index. Open Books for reflowable editions and expand Original print editions for page images. The six Urdu Tafheem volumes use [Maududi via zeeyado](https://github.com/zeeyado/quran-ebook/releases/tag/v0.10.0). Some upstream notes are incomplete. The additional Arabic collections are [OpenITI](https://openiti.org/) texts. Section numbers and translations differ from the original Urdu scans.

Explore → Search the library searches local Quran, Hadith, Tafsir and collected answers. Answers are short quotes with their sources. Read the full context and consult a scholar about personal matters.

[IslamQA.org](https://islamqa.org/scholars/) is a separate directory of scholars and URL-derived listings. Opening a listing requests its public page and caches the text in IndexedDB on that device. This includes Deoband mirror listings. These on-demand pages are outside the full-text summary index.

Run `python3 tools/editions.py`, `python3 tools/research.py` and `python3 tools/reading.py` after generating the source collection. Verify the resulting local packets with `python3 tools/research_packets.py verify public/research`. The research importer stores only publisher-approved offline material; external fatwa pages remain links. Run `npm run build` then `node layout-smoke.mjs` for the new flows.

## Beta 8

Today has Smart search. Open the left menu for Explore, Saved and Profiles. Select Profiles to change your theme or feed topics. A profile's selection controls the scrolling deck. Clear it to return to the daily mix. Search ranks shared terms, multilingual synonyms and title matches. Always read the cited texts in context.

Smart search quotes, it does not write. `smart-rank.js` combines word matching, synonyms, the offline meaning index and a guide of about 85 common topics in `topic-guide.js`, then shows up to a few short passages. Each has its source, and hadith show a grade when the source gives one. Tap a source to read the full text. If nothing matches well, it says so. The topic guide has not been reviewed by a scholar.

Duas includes full Quran verses containing supplications and related passages, plus Arabic, English and Urdu reports from Sahih al-Bukhari's Book of Invocations (including etiquette). The Hadith and Books readers load separate English translations for the six numbered collections. Missing translations remain marked. English Ibn Kathir and Urdu Tafheem are independent commentaries presented by verse. Rebuild reading packets with python3 tools/reading.py after generating the research database.

[Watch setup and calibration](watch/README.md) covers both watch apps. Phone auto count uses native accelerometers and learns the upright orientation at startup. Keep the phone fixed against the torso with the app open. All counts are experimental. Review them before saving.

Run npm test, npm run build and node learning-smoke.mjs for the core logic and new browsing flows. Run node prayer-smoke.mjs to replay synthetic web motion and check profile switching. Device motion requires physical testing.

## Offline hybrid book search

Open **Books** and search for a phrase, passage or reference such as `2:255`. You can also open book results from Smart search. IlmShelf combines BM25 with compact multilingual passage embeddings. Each result opens its source page, verse or hadith. Scan-derived text is labelled. The search does not generate answers.

`npm run library` builds the search files last with `tools/hybrid-index.py`, after downloading a pinned copy of [MinishLab's multilingual Potion model](https://huggingface.co/minishlab/potion-multilingual-128M). Rebuild them whenever the catalog or a text changes. A stale index points to missing books. The files belong in `public/hybrid`.

Embedding model attribution goes to MinishLab and contributors. IlmShelf uses the first 96 dimensions of the MIT-licensed model and stores quantized vectors. Exact verse and hadith lookups remain available without model inference.

## Google Play library delivery

See [Play Store library delivery](docs/play-library-delivery.md) for the smaller Play base install, offline packs, and release checks. The GitHub sideload builds still include the full library.

See the [Google Play submission checklist](docs/play-submission.md) for signing, disclosures, and test tracks.
