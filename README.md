# IlmShelf

![IlmShelf app icon](public/lantern.png)

A private, offline Islamic study library. Read the Quran, hadith and tafsir with their sources, and learn Quranic Arabic. IlmShelf is free, with no ads, purchases or account.

Prayer times, a watch app and Quran Lens come with it. IlmShelf is for study. It does not give fatwas, so ask a qualified scholar about your own situation.

<p>
  <img src="docs/play-listing/phone-1-today.jpg" width="190" alt="Today: the prayer now, and the day and night on one line">
  <img src="docs/play-listing/phone-3-surah.jpg" width="190" alt="A whole surah as running text">
  <img src="docs/play-listing/phone-4-paper.jpg" width="190" alt="A book in the paper reader">
  <img src="docs/play-listing/phone-7-prayers.jpg" width="190" alt="Prayer times">
</p>

## Install

Download IlmShelf from [GitHub Releases](https://github.com/mdbinyameen/ilmshelf/releases/latest).

| Device | File |
| --- | --- |
| Android phone (Android 7 or later) | `IlmShelf-Android.apk` |
| Android XR headset or wired XR glasses | `IlmShelf-Android.apk` |
| Wear OS watch (Wear OS 3 or later) | `IlmShelf-WearOS.apk` |
| iPhone simulator on an Apple Silicon Mac | `IlmShelf-iOS-Simulator.zip` |
| Apple Watch simulator on an Apple Silicon Mac | `IlmShelf-watchOS-Simulator.zip` |

The APKs are not signed with the Google Play key, so uninstall one before you install the other. Make a backup in Profiles first. Install the phone and watch APKs from the same release so they can pair.

## What is in the app

- **Today** opens on the sky of the hour. One line shows the 24 hours: the day above it, the night below it, and a dot for each prayer. The sun crosses it, and the moon shows its real phase between moonrise and moonset. The page then starts with an ayah, dua, fact, quiz, hadith and history event, and keeps going as an endless feed. Each swipe brings one card. Choose one kind of card, or tell it how your heart is and it shows ayahs, duas, hadith and stories picked for that feeling. The feeling is never saved. Tap the date for the Hijri calendar.
- **Smart search** finds passages in the Quran, hadith and tafsir and quotes them with their sources. For some common facts it also shows a short summary written for IlmShelf. If nothing fits, it says so. It also finds pages in PDFs that you added.
- **Quran** always shows the Arabic. Read one ayah at a time or a whole surah as running text, with or without Tajweed colours. Then choose Read for the Arabic alone, Translate, Words for word-by-word grammar, or Tafsir. English and Urdu can be picked in each. The index lists surahs and juz.
- **Hadith, tafsir and books** can be read and searched offline. In four of the six main collections each hadith shows who graded it and how. The source gives no gradings for Bukhari and Muslim. **Book view** opens a surah, hadith, tafsir or text book full page with an e-ink, cream or night look. An unfolded phone shows two pages with a turning leaf.
- **Bring your own books** (Android and iPhone) keeps your own PDFs on the device and opens them in the same reader. Smart search reads their words on the device. Scanned pages, and Urdu PDFs whose font hides the letters, cannot be searched yet. Find books searches Google by title. IlmShelf does not supply PDFs.
- **Duas** come from the Quran and six hadith collections.
- **Learn Quran Arabic** starts with Qaida: 21 steps from single letters to reading Al-Fatihah. Tajweed has 24 lessons with Quran examples, a rule finder and practice. Both can be read in English, Urdu or Roman Urdu. Then come 24 short lessons on meaning and common words. Memorisation listens while you recite (experimental: it can mishear), says when a phrase does not match and shows the next word if you are stuck (Android).
- **Names of Allah, Prophets & Sahabah** covers the 99 names of Allah, each with its ayah, tafsir and hadith, the 25 prophets named in the Quran, 20 events of the seerah and 29 companions, with the Quran passages and hadith they come from.
- **Prayers** has times with the end of Sehri, sunrise and Ishraq, Qibla, nearby mosques, phone reminders and a calendar. The watch can count rakats (beta: it can be wrong, so do not rely on it for your prayer).
- **Quran Lens** finds a verse from the live camera, a photo, typed Arabic or a recitation, then shows and speaks its translation. On the camera, it shows the ayah under the mark in the middle. Live translation follows a reciter ayah by ayah. It has its own settings for earbuds and for mirror or XR glasses (beta), and the glasses view can speak the translation. The page shows a picture and the name of the connected device.
- **Urdu or Roman Urdu**, light or dark theme, and frosted or clear glass bars can be chosen in Profiles.
- **Unfolded phones and tablets** show every section on the left, and the Quran as two facing pages.
- **Watch apps** count rakats and Tasbeeh and show daily readings. See the [watch guide](watch/README.md).
- **Profiles** keep separate settings, bookmarks, PDFs and prayer logs. Encrypted backups need no account. **Permissions** shows what the app may use and why, and **Report a problem** prepares a report that you read before you send it. A backup holds every profile. On Android, automatic backup keeps one file up to date in a place you choose, such as Google Drive.

## Use it from a terminal or an AI assistant

After [building the library](docs/development.md), the same texts can be read without the app:

```sh
node agent/cli.mjs search how many prophets
node agent/cli.mjs quran 2:255
```

AI assistants can use it through MCP, or as a Claude Code plugin. It is read-only and quotes with sources. See [Command line and AI assistants](docs/assistants.md).

## Know the limits

- Rakat and Tasbeeh counts are estimates. Check them before you rely on them.
- Prayer times are calculated. Follow your local mosque where they differ. The moon is also calculated, and is not for sighting the new moon.
- The course, stories, companion introductions, search topics and the cards picked for each feeling have not been reviewed by a scholar. The app says so on those pages, and [content review](docs/content-review.md) lists them.
- Known wrong or cut-off texts are hidden: some hadith translations, twelve ayahs in the Hausa, Japanese, Turkish and Jalandhry Urdu translations, and fourteen commentaries of Al-Mukhtasar. The app says so in their place. Computer checks found most of them, so some may remain.
- We do not have permission yet for some texts: the single-word meanings and Tajweed marks from Quran.com, the English Ibn Kathir and the Urdu Tafheem. [Third-party notices](THIRD_PARTY_NOTICES.md) shows the status of every source.
- Some sources do not name their translator or publisher. [Content sources](docs/content-sources.md) lists who is known for every text.
- Roman Urdu is written by the app from the Urdu text. Some names and rare words may be misspelled.
- Automatic backup has been tested with a file on an Android emulator, not with Google Drive.
- Quran Lens can pick the wrong verse in poor light or noise, so check it against your mushaf. Total darkness needs the phone’s light. Earbud microphones mostly hear the wearer, so put the phone near a reciter.
- Listening in Quran Lens works only in the Android app.
- Some actions need internet: nearby mosques, a mosque's events, text corrections, finding a book and source links.

## Privacy

There is no account, and your reading, searches, prayer log and PDFs stay on your device. These things do use the internet:

| What | What is sent | Your choice |
| --- | --- | --- |
| Usage counts, Android, from 2.3.0 | Sections opened, chosen translations, random IDs, phone details and a rough location, to Google Analytics | On unless you choose No in the setup or in Profiles |
| Text corrections, from 2.2.0 | A daily request to GitHub for a list that is the same for everyone | On. Turn it off in Profiles |
| Nearby mosques | Your place, rounded to two decimals, to an OpenStreetMap service | Only when you search |
| A saved mosque's events, from 2.3.0 | A normal visit to the mosque's website and its calendar | Only when you tap |
| Listening | Sound, to your phone's speech service, which may send it to its provider | Only when you start it |

Every website you reach sees your IP address. The [privacy policy](public/privacy.html) has the details, and the [public copy](https://mdbinyameen.github.io/ilmshelf/ilmshelf-privacy.html) is on the web.

## Run from source

You need Node 22.12 or later. `.nvmrc` has the version that the checks use. The offline library is generated separately and is not in Git.

```sh
npm ci
npm run test:core
npx vite build
```

These commands work without the library. To build the full app, follow the [development guide](docs/development.md).

## Documentation

- [Development](docs/development.md): library, builds, tests and code layout
- [Command line and AI assistants](docs/assistants.md): CLI, MCP server and plugin
- [Content sources](docs/content-sources.md): where the texts come from
- [Third-party notices](THIRD_PARTY_NOTICES.md): what each source allows
- [Content review](docs/content-review.md): what a scholar has and has not reviewed, and how corrections work
- [Device tests](docs/device-tests.md): what to check by hand before a release
- [Security](SECURITY.md): reporting a weakness, and what the app protects
- [Releases](docs/releasing.md): publishing on GitHub
- [Google Play](docs/google-play.md): Play builds, testing and declarations
- [Watch guide](watch/README.md): setup, counting and motion traces
- [Contributing](CONTRIBUTING.md)

© 2026 BM Tech Studios. All rights reserved. See [LICENSE](LICENSE). This is not open-source software. Third-party texts and software keep their own terms, listed in [third-party notices](THIRD_PARTY_NOTICES.md).
