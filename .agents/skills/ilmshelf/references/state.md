# State

Last updated 30 December 2026, at version 2.3.0. Check `android/app/build.gradle` and the latest GitHub release for the current version.

## Not yet verified on real devices

- Wear OS rakat counting. The user reports about 80 to 90% over many rakats on a wrist, so it stays a beta. Simulated prayers are about 98% exact. Two recordings from a user's wrist (4 and 3 rakats) replay correctly, on the counter before and after the 2.0.2 fix.
- Automatic start on Wear OS through a whole prayer time, including battery use.
- Automatic Tasbeeh. A user found that taps were often missed. 1.2.9 reads the sensors twice as fast and removes arm movement. Tested only with simulated taps.
- Takbir as the start of a prayer, and the recovery after a missed sujood. A user’s watch stayed on the second sujood of the first rakat. The cause was found by simulation, not from a recording. In 2.0.1 a watch also stayed on Qiyam after the second sujood. `leftSecondSujood` in `Pair.java` fixes that in simulation. `watch/Sources/Pair.swift` does not have it.
- Watch notes arriving in the phone’s problem report. Each half was tested on its own emulator.
- The Qibla arrow on Today. It shows only on a device with a compass.
- Arabic listening on phones without an Arabic speech pack.
- The mark in Quran Lens on a real mushaf page. The user says Lens and earbuds translation work, but it picked the ayah beside the one pointed at. After the fix, 12 of 12 were right with a drawn page and a simulated camera.
- Glasses of any kind, with their microphone and speaker. The public texts call the glasses view a beta. Do not write that it was tested. Also Siri or Gemini calling the assistant actions. The Android actions were tested on an emulator. The iPhone ones were only compiled.
- Automatic backup to Google Drive. Saving to a file, restarting and a deleted file were tested on an Android 15 emulator.
- How smooth the glass bars are on a phone.
- Android XR on a headset or glasses. Only the emulator was used.
- Google Play pack delivery.
- The paper reader and Bring your own books with large PDFs. Adding, refusing, reading and going back were tested with small PDFs on an Android 17 emulator. The iPhone version was only compiled.
- The names of connected watches, earbuds and glasses, and the picture chosen for each. They were tested with made-up names.

## Known gaps

- The Apple Watch counter is simpler than the Wear OS one. It moves on after a missed position, but has no automatic start.
- Quran Lens listening works only on Android.
- Phone-connected display glasses are not supported.
- Roman Urdu is made by the app from the Urdu text, with a list of about 7,500 words.
- Speech stops when the phone is locked.
- Automatic backup is for Android only.
- Qaida, Tajweed and their Urdu, the Arabic course, stories, companion introductions, duas, facts, feelings on Today and search topics have not been reviewed by a scholar.
- The first profile cannot be deleted. Added ones can.

## New in 2.3.0

- Usage counts on Android (`usage.js`, `UsageChoice.jsx`) are on unless the reader says no. The owner chose this on 30 December 2026. Nothing is counted before the reader has seen the choice, and a saved no stays a no. The public privacy page and the Play Data safety form must say the same before a release.

- `Wheel.jsx` takes the place of every `<select>`. The real select stays inside it, hidden, for screen readers, keyboards and tests. The choice is made when the wheel closes.
- `haptics.js` sends touch feedback on Android. `watchTouch` covers every choice, tab, slider and snapping card in one place. It never vibrates while Quran Lens listens or in the middle of free scrolling. Not felt on a real phone yet, and iPhone has none.

## New in 2.2.0

- Al-Mukhtasar tafsir in 12 languages (`mokhtasar.js`, `tools/mokhtasar.py`). It is not in Smart search or the Books shelf.
- `tools/verify_texts.py` compares every ayah, translation, tafsir and word meaning with fresh copies. Run it before each release.
- Twelve wrong ayahs and fourteen commentaries are hidden. They were reported to QuranEnc and Tanzil on 30 December 2026. Until they answer, do not replace the text from a printed edition.
- `corrections.js` fetches signed corrections once a day. It is off while `corrections-key.js` is empty.
- The version on the About page comes from `android/app/build.gradle`.

## New in 2.1.0

- `translations.js` holds the two chosen Quran translations and `selected-hadith.js` the HadeethEnc hadith. `ayahs` and `selected` in `tools/text-corrections.json` hide wrong ones. Never rewrite a translation or guess a translator's name.
- Every text was compared with a fresh copy from its source. No scholar or native reader has reviewed the languages. Hausa is the weakest.
- The headset builds have not run on a real Quest or Vision Pro.

## New in 2.0.0

- `tools/text-corrections.json` lists wrong source texts and `tools/corrections.py` applies them. A misplaced translation is hidden, never moved. An AI read them against the Arabic, not a scholar, and more may remain in Muslim.
- Musannaf Ibn Abi Shaybah comes from the Shamela 9944 edition.
- `repair` in `smart-rank.js` fixes a word only when the library never uses it. `PrayerTimesNow.jsx` shows calculated times and no rulings. Topics without a fact only quote.
- An on-device model that picks passages was tested and left out. It adds 136 MB, was confidently wrong on some questions and fails on Roman Urdu and typing mistakes.
- A recorded English voice was tested and left out, because it needs internet. The reader chooses a voice on the phone instead.
- Weather in the greeting was left out for the same reason, and because it would send the location.
- A backup holds every profile and ends in `.ilmshelf`.

## Decisions from earlier versions

- The library holds digital editions only. `currentPlace` in `verse-place.js` sends bookmarks of removed books to the digital edition, and `tools/filter_editions.py` rejects a build that still has their files. `imported` books are the four small hadith collections in `public/classics`.
- Google Play has one pack, the full search index. Every book is in the base app.
- Each profile has its own PDFs. `ownFiles` in `my-pdfs.js` gives a PDF that no profile lists to the first profile.
- The automatic backup key is in Android's key store. `moveKey` in `auto-backup.js` moves a key saved by an older version.
- The manifest must say that ARCore is optional, or Google Play refuses the upload. Android XR brings ARCore in.
- The search index holds no text and uses 4-bit vectors and a cut language model. On 20 questions, 93% of book results stayed the same.
- Meaning only reorders pages of the reader's own PDFs that share words with the question. Scans and many Nastaliq PDFs have no usable letters and are left out.
- The microphone waits while a translation plays, because some speech services silence other sound. The app changes the speech service or microphone when nothing is understood.
- Problem reports go only through the user. Never send them automatically: prayer movements are private.
- The answers on Isha, missed prayers, smoking, women and work, and dogs were not written by a scholar.
- Qaida and Tajweed share `LessonSteps.jsx`. English sentences are the keys of `lesson-urdu.js`. They have no sound yet.

## Release

- 2.0.0 is on GitHub, and on the Google Play internal test for phone and watch. A closed test is drafted in Play Console and not sent for review. 2.0.1 followed on both. 2.0.2 is on GitHub and Play.
- 2.1.0 and 2.2.0 are on GitHub only, not on Google Play. Google Play still has 2.0.2. `main` holds 2.2.0.
- Put `google-services.json` in `android/app/` before a release build from 2.3.0. Git ignores it. A build without it has no usage counts, and GitHub Actions has no copy.
- Merging does not publish. See `docs/releasing.md`.
- The public privacy page is on the `codex/ilmshelf-privacy-page` branch and must be copied from `public/privacy.html` when that changes.
- Not confirmed: the right to publish Ibn Kathir in English, Tafheem ul Quran in Urdu and the English hadith.
- Planned after 2.0.0: move the code files out of the repository root in a pull request of its own.
