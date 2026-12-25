# State

Last updated 25 December 2026, at version 1.2.9. Check `android/app/build.gradle` and the latest GitHub release for the current version.

## Not yet verified on real devices

- Wear OS rakat counting. In 1.2.6 the counter was rebuilt after a Galaxy Watch 7 counted 2 of 4 rakats. Simulated prayers are about 96% exact. No recording from a wrist exists yet.
- Automatic start on Wear OS through a whole prayer time, including battery use.
- Automatic Tasbeeh. A user found that taps were often missed. 1.2.9 reads the sensors twice as fast and removes arm movement. Tested only with simulated taps.
- Takbir as the start of a prayer, and the recovery after a missed sujood. A user’s watch stayed on the second sujood of the first rakat. The cause was found by simulation, not from a recording.
- Watch notes arriving in the phone’s problem report. Each half was tested on its own emulator.
- Qibla, and Arabic listening on phones without an Arabic speech pack.
- Quran Lens with a real mushaf page, live recitation, earbuds or glasses. Live translation was tested with typed text and simulated speech and camera.
- The microphone and speaker of real glasses or earbuds, and Siri or Gemini calling the assistant actions. The Android actions were tested on an emulator. The iPhone ones were only compiled.
- Automatic backup to Google Drive. Saving to a file, restarting and a deleted file were tested on an Android 15 emulator.
- How smooth the glass bars are on a phone.
- Android XR on a headset or glasses. Only the emulator was used.
- Google Play pack delivery.
- The paper reader and My PDFs with large scanned books. Adding, refusing, reading and going back were tested with small PDFs on an Android 17 emulator. The iPhone version was only compiled.
- The names of connected watches, earbuds and glasses, and the picture chosen for each. They were tested with made-up names.

## Known gaps

- The Apple Watch counter is simpler than the Wear OS one. It moves on after a missed position, but has no automatic start.
- Quran Lens listening works only on Android.
- Phone-connected display glasses are not supported.
- Roman Urdu is made by the app from the Urdu text, with a list of about 7,500 words. A published Roman Urdu edition needs permission.
- Speech stops when the phone is locked.
- Automatic backup is for Android only.
- The 1.2.6 APK contains page pictures of two books that are no longer listed. New builds leave them out.
- Qaida, Tajweed and their Urdu, the Arabic course, stories, companion introductions, duas, facts, feelings on Today and search topics have not been reviewed by a scholar.
- Rights are not confirmed for every book and dataset. This blocks a public store release.
- The first profile cannot be deleted. Added ones can.

## New in 1.2.9

- `Pair` uses the wearer’s own sujood height and posture when calibration does not match, and never stays on a missed position.
- Tasbeeh listens for a double pinch when its screen opens. Auto listens for 20 minutes when the prayer counter opens.
- Quran Lens was corrected with a user’s photo of two facing pages. Before that it read both pages as one block and found nothing.
- Listening with real earbuds failed for a user. The app now changes the speech service or microphone when nothing is understood. This has not been confirmed on that phone.
- The user heard no translation in real earbuds. The microphone now waits while a translation plays, because some speech services silence other sound. This has not been confirmed on that phone.
- Problem reports go only through the user. Never send them automatically: prayer movements are private.
- A question about what is allowed no longer quotes a passage that only shares a word.
- The answers on Isha, missed prayers, smoking, women and work, and dogs were not written by a scholar.

## New in 1.2.8

- Smart search reads the reader's own PDFs. Scans and many Nastaliq PDFs have no usable letters and are left out. Meaning only reorders pages that share words with the question.
- The search index went from 376 MB to 99 MB: no copy of the text, 4-bit vectors, compact word lists and a language model cut to 103,616 word pieces. On 20 questions, 93% of book results stayed the same.
- First-run setup page, and watch, widget and XR colours that match the phone.

## New in 1.2.7, first published in 1.2.8

- New Today, Quran reader, stories, duas, Quran Lens, glass bars, dark theme, fonts, Roman Urdu and automatic backup.
- Qaida (21 steps) and Tajweed (24 lessons) share `LessonSteps.jsx`. English sentences are the keys of `lesson-urdu.js`. They have no sound yet.
- Today moves one card for each swipe. A very hard flick can still pass a card.
- Quran tab with Read, Translate, Words and Tafsir, all sections on the left when unfolded, paper reader, My PDFs, Find books and device pictures.
- The archive.org download was removed. The app no longer links to or downloads PDFs of books.
- Command line, MCP server, phone assistant actions, icon shortcuts, spoken glasses view and a choice of microphone.
- Damaged saved data can be set aside to start fresh, added profiles can be deleted, and the 6 November history card names Madinah.
- Ordinary Android phones used the Android XR theme.
- The watch did not arm the next prayer when the previous prayer's listening ended at the same moment, and it stopped prayers started by hand after 45 minutes.

## Release

- 1.2.8 is on GitHub and was published from a Mac. It is not on Google Play, because GitHub never supplied a Mac runner. The Play build now runs on Linux and has not been tried yet.
- Since pull request 29, merging any pull request into `main` publishes a GitHub release and uploads to the Play closed test (`alpha` track). See `docs/releasing.md`.
- The public privacy page is on the `codex/ilmshelf-privacy-page` branch and must be copied from `public/privacy.html` when that changes.
- The release workflow has not completed a full run on GitHub.
