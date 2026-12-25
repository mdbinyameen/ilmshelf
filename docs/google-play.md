# Google Play

The GitHub releases do not go to Google Play. A Play release needs a signed bundle (AAB) and an upload. See [Releasing](releasing.md) for the commands and secrets.

## How the Play build differs

The APK on GitHub contains the whole library. The Play version installs a smaller base app, then Google Play downloads three packs.

| Works straight after install | Arrives in a pack |
| --- | --- |
| Quran text and word study, hadith, tafsir, prayer, quizzes, Smart search and core search | Printed Urdu Quran pages, books and the full book-search index |

**Library downloads** in the app shows progress and offers a retry. After the download, everything works offline.

## Build and check the bundle

1. Generate the library and run the tests in the [development guide](development.md).
2. Run `npm run sync`.
3. Build and verify:

   ```sh
   cd android
   ./gradlew -PnibrasPlayDelivery=true :app:verifyPlayBundle
   ```

   The check compares every packed file and fails if the base reaches 500,000,000 bytes before compression.
4. Run `node library-downloads-smoke.mjs` and `node play-search-smoke.mjs` from the repository root.
5. Without the upload key variables, the bundle is unsigned. Confirm a signed one with `jarsigner -verify`.

Each upload needs a version code that Play has not seen. The upload tool checks this and stops if the code is not newer.

## Test on a phone

Pack delivery works only when the app is installed from a Play test track.

- Open the app before the packs arrive. The base features must work.
- After the download, turn on airplane mode. Open a printed Quran page, a book and a book-search result.
- Restart the app and repeat.
- Turn off Wi-Fi during a download. The app should wait for Wi-Fi and never use mobile data without your approval in the Play prompt.
- Retry one failed pack. Installed packs must stay.
- Update from an older version and confirm that bookmarks remain.

## Before public release

- [ ] Confirm the right to publish every translation, book, scan and dataset in [content sources](content-sources.md).
- [ ] Put the [privacy policy](../public/privacy.html) at a public HTTPS address and add it to Play Console.
- [ ] Add a support contact.
- [ ] Set the app to free, with no ads.
- [ ] Complete Data safety, App access, Content rating and Target audience.
- [ ] Add the [icon](play-listing/ilmshelf-icon.png), [feature graphic](play-listing/ilmshelf-feature.png) and current screenshots.
- [ ] Review the pre-launch report.
- [ ] Complete the closed test if Google requires one for the account.
- [ ] Test the watch app on a real wrist and submit it with its own version code.

## Declarations

Compare these with the final build before you submit.

| Feature | What to declare |
| --- | --- |
| Location | Asked for when the user taps **Use current location**. A nearby-mosque search sends rounded coordinates to an OpenStreetMap service |
| Microphone | Asked for when the user starts listening in Quran Lens, or asks the phone's assistant to. The user can choose the microphone of connected glasses or earbuds. The phone's speech service may send audio to its provider |
| Camera | Asked for when the user opens the live camera in Quran Lens, or asks the phone's assistant to. Pictures are read on the device and never kept |
| Photos | Quran Lens reads them on the device and does not keep them |
| Files | On Android the user can pick one file for automatic backup. IlmShelf can open only that file. The backup is encrypted with the user’s passphrase, and holds prayer history, which Play may treat as religious information |
| Physical activity | Used by the watch for prayer counting. It does not read heart rate, body sensors or Health Connect |
| Exact alarms and notifications | Used for prayer times and counters |
| `health` and `specialUse` foreground services | Prayer and Tasbeeh counting on the watch. Google asks for a video that shows how to start and stop each one |

Google's rules: [target API](https://support.google.com/googleplay/android-developer/answer/11926878), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [intellectual property](https://support.google.com/googleplay/android-developer/answer/9888072), [testing for personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465).
