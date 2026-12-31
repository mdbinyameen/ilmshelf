# Google Play

The APKs on GitHub are not the Google Play build. A Play release needs a signed bundle (AAB) and an upload, which the release workflow does when you start it. See [Releasing](releasing.md) for the commands and secrets.

## How the Play build differs

The APK on GitHub contains the whole library. The Play version installs a smaller base app, then Google Play downloads the full search index as a pack.

| Works straight after install | Arrives in a pack |
| --- | --- |
| Every book, word study, prayer, quizzes, Smart search and search in the main books | Search in every book |

**Library downloads**, in **Books**, shows progress and offers a retry. After the download, everything works offline.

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

- Open the app before the pack arrives. Everything except full book search must work.
- After the download, turn on airplane mode. Open a surah as a book, a book in the paper reader and a book-search result.
- Add a PDF of your own, read a few pages, ask Smart search about it, then delete it.
- Restart the app and repeat.
- Turn off Wi-Fi during a download. The app should wait for Wi-Fi and never use mobile data without your approval in the Play prompt.
- Retry a failed download.
- Update from an older version and confirm that bookmarks remain.

## Before public release

- [ ] Add the privacy policy address to Play Console: <https://mdbinyameen.github.io/ilmshelf/ilmshelf-privacy.html>. It is served from the `codex/ilmshelf-privacy-page` branch. Copy [privacy.html](../public/privacy.html) there whenever it changes, without its script and with the GitHub link at the end. The line about usage counts in the [store text](play-listing/listing.md) goes live with version 2.3.0, not before.
- [ ] Add the website <https://bmtechstudios.pages.dev> and its support page, `/support.html`.
- [ ] Set the app to free, with no ads.
- [ ] In App access, choose that no login is needed, and tell the reviewer that every book works at once while full book search downloads in the background.
- [ ] For a build with usage counts, declare in Data safety, as collected, optional and for analytics: app interactions, device or other IDs, and approximate location. Check the list against Google's own guide for the Firebase version in use. Update the privacy policy on the website first.
- [ ] Complete Data safety, Content rating and Target audience.
- [ ] Copy the [store text](play-listing/listing.md) and add the [icon](play-listing/ilmshelf-icon.png), [feature graphic](play-listing/ilmshelf-feature.png) and the screenshots in `play-listing`.
- [ ] Settle every text marked **Permission needed** or **Not clear yet** in [third-party notices](../THIRD_PARTY_NOTICES.md): the Quran.com word meanings and Tajweed marks, Ibn Kathir in English, Tafheem ul Quran in Urdu, the hadith translations and the word grammar. Keep the proof outside the repository.
- [ ] Review the pre-launch report.
- [ ] Complete the closed test if Google requires one. Personal accounts created after 13 November 2023 need 12 testers who stay opted in for 14 days in a row. Internal testing does not count.
- [ ] Add Wear OS under **Advanced settings > Form factors** in Play Console. The watch app has its own bundle, version code and tracks.
- [ ] Test the watch app on a real wrist.
- [ ] Do the [device tests](device-tests.md).

## Declarations

Compare these with the final build before you submit.

| Feature | What to declare |
| --- | --- |
| Location | Asked for when the user taps **Use current location**. A nearby-mosque search sends rounded coordinates to an OpenStreetMap service. **Check for events** opens the saved mosque's website, without the location |
| Microphone | Asked for when the user starts listening in Quran Lens, or asks the phone's assistant to. The user can choose the microphone of connected glasses or earbuds. The phone's speech service may send audio to its provider |
| Camera | Asked for when the user opens the live camera in Quran Lens, or asks the phone's assistant to. Pictures are read on the device and never kept |
| Photos | Quran Lens reads them on the device and does not keep them |
| Files | The user can pick PDFs to read. IlmShelf keeps a copy inside the app and does not upload it. On Android the user can also pick one file for automatic backup. IlmShelf can open only the files that were picked. The backup is encrypted with the user’s passphrase, and holds prayer history, which Play may treat as religious information |
| Connected devices | The Watch and Quran Lens pages show the name of a connected watch, headset or glasses. It is not stored or sent |
| Problem reports | Sent only when the user reads the report and chooses an app to send it with. It holds the device model, errors, counts and, if ticked, the wrist movements of the last prayer. The address is bmtechstudios@gmail.com |
| Physical activity | Used by the watch for prayer counting. It does not read heart rate, body sensors or Health Connect |
| Exact alarms and notifications | Used for prayer times and counters |
| `health` and `specialUse` foreground services | Prayer and Tasbeeh counting on the watch. Google asks for a video that shows how to start and stop each one |

Google's rules: [target API](https://support.google.com/googleplay/android-developer/answer/11926878), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [intellectual property](https://support.google.com/googleplay/android-developer/answer/9888072), [testing for personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465).
