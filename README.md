# IlmShelf

![IlmShelf app icon](public/lantern.png)

An offline Islamic library for phone and watch. Read the Quran, hadith and tafsir in Arabic, Urdu and English, learn Quranic Arabic, and track prayers. IlmShelf is free, with no ads, purchases or account.

## Install

Download test builds from [GitHub Releases](https://github.com/mdbinyameen/ilmshelf/releases/latest).

| Device | File |
| --- | --- |
| Android phone (Android 7 or later) | `IlmShelf-debug.apk` |
| Android XR headset or wired XR glasses | `IlmShelf-debug.apk` |
| Wear OS watch (Wear OS 3 or later) | `IlmShelf-WearOS.apk` |
| iPhone simulator on an Apple Silicon Mac | `IlmShelf-iOS-Simulator.zip` |
| Apple Watch simulator on an Apple Silicon Mac | `IlmShelf-watchOS-Simulator.zip` |

The APKs are signed with a test key. Install the phone and watch APKs from the same release so they can pair.

## What is in the app

- **Today** starts with an ayah, dua, fact, quiz, hadith and history event, then keeps going as an endless feed. Choose one kind of card, or tell it how your heart is and it shows ayahs, duas, hadith and stories picked for that feeling. The feeling is never saved. Tap the date for the Hijri calendar.
- **Smart search** answers with short quotations from the Quran, hadith and tafsir, each with its source. It does not write answers. If nothing fits, it says so.
- **Quran** always shows the Arabic. Read one ayah at a time or a whole surah as running text, and add English, Urdu, Tajweed colours or word-by-word grammar. The index lists surahs and juz.
- **Hadith, tafsir and books** can be read and searched offline. **Duas** come from the Quran and six hadith collections.
- **Learn Quran Arabic** has 24 short lessons for beginners, plus letters, common words and memorisation practice.
- **Prophets, Seerah & Sahabah** covers the 25 prophets named in the Quran, 20 events of the seerah and 29 companions, with the Quran passages and hadith they come from.
- **Prayers** has times, Qibla, phone reminders, a prayer log and an experimental rakat counter.
- **Quran Lens (beta)** finds a verse from the live camera, a photo, typed Arabic or a recitation, then shows and speaks its translation. Live translation follows a reciter ayah by ayah. It has its own settings for earbuds and for mirror or XR glasses.
- **Urdu or Roman Urdu**, light or dark theme, and frosted or clear glass bars can be chosen in Profiles.
- **Watch apps** count rakats and Tasbeeh and show daily readings. See the [watch guide](watch/README.md).
- **Profiles** keep separate settings, bookmarks and prayer logs. Encrypted backups need no account. On Android, automatic backup keeps one file up to date in a place you choose, such as Google Drive.

## Know the limits

- Rakat and Tasbeeh counts are estimates. Check them before you rely on them.
- Prayer times are calculated. Follow your local mosque where they differ.
- Scanned books were converted by software and contain errors. Check the page image before quoting.
- The course, stories, companion introductions, search topics and the cards picked for each feeling have not been reviewed by a scholar.
- Roman Urdu is written by the app from the Urdu text. Some names and rare words may be misspelled.
- Automatic backup has been tested with a file on an Android emulator, not with Google Drive.
- Quran Lens has not been tested with real earbuds, live recitation or XR glasses. Listening works only in the Android app.
- Some actions need internet: nearby mosques, original PDFs and source links. The [privacy policy](public/privacy.html) explains what is sent.

## Run from source

You need Node 22.12 or later. The offline library is generated separately and is not in Git.

```sh
npm ci
npm run test:core
npx vite build
```

These commands work without the library. To build the full app, follow the [development guide](docs/development.md).

## Documentation

- [Development](docs/development.md): library, builds, tests and code layout
- [Content sources](docs/content-sources.md): where the texts come from and their terms
- [Releases](docs/releasing.md): publishing on GitHub
- [Google Play](docs/google-play.md): Play builds, testing and declarations
- [Watch guide](watch/README.md): setup, counting and motion traces
- [Contributing](CONTRIBUTING.md)

The project is `UNLICENSED`. Third-party texts and software keep their own terms.
