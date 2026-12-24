# State

Last updated 24 December 2026, at version 1.2.6. Check `android/app/build.gradle` and the latest GitHub release for the current version.

## Not yet verified on real devices

- Wear OS rakat counting. In 1.2.6 the counter was rebuilt after a Galaxy Watch 7 counted 2 of 4 rakats. Simulated prayers are about 96% exact. No recording from a wrist exists yet.
- Automatic start on Wear OS through a whole prayer time, including battery use.
- Automatic Tasbeeh. An earlier version counted nothing on a Galaxy Watch 7.
- Quran Lens with a real mushaf page, live recitation, earbuds or glasses. Live translation was tested with typed text and simulated speech and camera.
- Automatic backup to Google Drive. Saving to a file, restarting and a deleted file were tested on an Android 15 emulator.
- How smooth the glass bars are on a phone.
- Android XR on a headset or glasses. Only the emulator was used.
- Google Play pack delivery.

## Known gaps

- The Apple Watch counter did not get the 1.2.6 improvements.
- Quran Lens listening works only on Android.
- Phone-connected display glasses are not supported.
- Roman Urdu is made by the app from the Urdu text, with a list of about 7,500 words. A published Roman Urdu edition needs permission.
- Speech stops when the phone is locked.
- Automatic backup is for Android only.
- The 1.2.6 APK contains page pictures of two books that are no longer listed. New builds leave them out.
- The Arabic course, stories, companion introductions, duas, facts, feelings on Today and search topics have not been reviewed by a scholar.
- Rights are not confirmed for every book and dataset. This blocks a public store release.
- The first profile cannot be deleted. Added ones can.

## Fixed after 1.2.6, not released

- New Today, Quran reader, stories, duas, Quran Lens, glass bars, dark theme, fonts, Roman Urdu and automatic backup.
- Damaged saved data can be set aside to start fresh, added profiles can be deleted, and the 6 November history card names Madinah.
- Ordinary Android phones used the Android XR theme.
- The watch did not arm the next prayer when the previous prayer's listening ended at the same moment, and it stopped prayers started by hand after 45 minutes.

## Release

- 1.2.6 is on GitHub and was published from a Mac. It is not on Google Play.
- The release workflow has not completed a full run on GitHub.
- Old branches still contain a `release.yml` that publishes when their pull request is merged. Merging 1.2.6 started such runs, and they were cancelled. See `docs/releasing.md`.
