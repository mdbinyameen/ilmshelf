# App

The code layout is in `docs/development.md`. These are the points that are easy to get wrong.

- `PaperReader.jsx` shows text books (`paper-source.js`) and PDFs on this device (`my-pdfs.js`). The native half is `ScanReader` on Android and iPhone.
- `main.jsx` chooses screens by page number. When adding a page, check that opening an ayah from it still works and that Back returns to it.
- Read and write saved data through `app-storage.js` and `profiles.js`. Direct `localStorage` use loses data on phones.
- Keep the old `nur` and `nibras` names in keys, events and paths.
- Test at 360 px, about 760 px (unfolded) and in both themes. Arabic and Urdu books turn pages from right to left.
- Remove footnote markers with `verse-text.js` before showing QuranEnc text.
- Pass Quran Arabic through `quran-marks.js` before showing it. Tajweed colours and words come from another edition: use `useTajweed` or `studyLikeVerse`, so that every view shows the same letters.
- Ayahs in `AYAH_NEEDS_CONTEXT` (`quran-study.js`) are never shown or asked about on their own.
- Hadith editions number their entries differently. Never match them by a fixed offset. The English Sahih Muslim is a separate database.

## Look and settings

- Dark mode is navy and gold on every page. Use the colour variables in `style.css` and `home.css`. `--green` is the action colour, and is gold in dark mode. Text on `--solid` uses `--on-solid`.
- Every row of tabs is a `GlassBar` with the class `glassTabs`. Do not style a new one.
- Today moves one card for each swipe (`home.css`, scroll snap). Every new kind of block in `.deck` needs a snap point.
- The line on Today is 24 hours, not a scale: prayers are evenly spaced so their names fit. The user wants the day above it and the night below it, so the moon is drawn below by night. Show one moon only.
- Keep one row of topics at the top of Today and one row of sections at the bottom. From 580 px wide, all sections move to a rail on the left, and the bottom row goes. The user removed extra icon rows because they were confusing.
- Ayahs have no box or coloured background. A short gold line closes them.
- The page stays cream or navy. Only the bars are glass, frosted or clear (`data-glass`). Write `-webkit-backdrop-filter` before `backdrop-filter`, or the build drops the standard one.
- The glass top bar lies over the page. A new page needs the spacer in `glass.css`, or its first line is hidden.
- The Arabic in the Quran is always on. The script for Urdu is one app-wide setting. Show Urdu text with `<Urdu>`, and use `urduText` when sharing.
- A new saved setting belongs in `profileKeys` in `app-storage.js`, and in `settingShapes` in `preferences.js` to be in backups.
- Android shows the window, not the page, behind its status and navigation bars. `system-bars.js` colours them.
- Do not use `canvas.toBlob` while a page is animating. The browser can hold it back for seconds.

## Backup

`auto-backup.js` saves when the app opens and when it is left, only if something changed. It keeps the derived key and never the passphrase. The location and the name of the place are never in a backup. Added PDFs and their bookmarks are not in a backup. Keep the backup text in `public/privacy.html` correct.

## Smart search

`research-worker.js` finds passages, `smart-rank.js` orders and shortens them, and `topic-guide.js` maps common questions to checked references. It only quotes. An honest "No direct answer found" is better than a loose match. After a change, run `topic-guide.test.js` and try questions the topic guide does not cover.

Pages of the reader's own PDFs come from `pdf-search.js` and stay in their own section, apart from the checked library. `pdf-text.js` drops pages whose letters are broken. The words are in IndexedDB and never leave the device.

## Command line and MCP

`agent/tools.js` defines every tool once, for both the command line and the MCP server. Search is the app's own `smart-rank.js`, so a ranking change affects both. The server writes only protocol messages to standard output. Keep the tools read-only, and keep the source and grading with every quotation. The guide is `docs/assistants.md`.

## Quran Lens

The code is in `features/quran-ai/` and `QuranVoice.java`. Photos are read on the device. A picture always shows many ayahs: `layout.js` finds each page and removes frames and lines, and each page is read by itself. `page.js` chooses the ayah under the mark from where each line sits in the picture. It must not guess from the next line when the line under the mark was not read. Test changes with a real photo of an open mushaf, not only with drawn lines. Listening uses the phone's speech service, which may send audio to its provider. Keep that statement in `public/privacy.html` correct. `WornMicrophone.java` feeds the speech service from glasses or earbuds on Android 13 and later.

## Phone assistant

Android actions are in `BaseAssistantService.kt` and iPhone ones in `AssistantIntents.swift`. Both open the app through `PrayerBridge.open` and `open-request.js`. Keep `OpenActivity` unexported, so no app or website can start the camera or microphone. Never return the location.

## Library

`public/hybrid` must match the book catalog and texts exactly, because it stores only where each passage starts. `tools/search_format.py` and `hybrid-format.js` describe the same files; change them together. After changing texts, run `npm run shelf`. The build refuses a library that contains IslamQA.info answers.
