# Play Store library delivery

The Play variant ships a small base and three Google Play fast-follow asset packs. The regular Capacitor build, Android sideload APK, and iOS build continue to use the existing bundled asset layout. This is a Play AAB change, not a <500 MB standalone APK or a reduction in the full installed library.

| Available from the base | Downloaded by Play after install |
| --- | --- |
| Quran verse text and study, Hadith, Tafsir, collections/search metadata, Fatwas research, daily deck, quizzes, prayer features, and enhanced search for core Quran, Tafsir and numbered Hadith editions | Printed Urdu Quran pages, book volumes and the full hybrid book-search index |

Enhanced search is usable before any packs arrive. The full index shares the model already bundled with the starter index. Searches expand to the full catalog once Play delivers the index. Some source pages still need their book or printed-page pack. The app can be opened before all packs arrive. The download indicator reports availability and provides retry or confirmation where required. Fast-follow content needs connectivity once, or again after an update or eviction. After download, the app reads it locally. The full collection still needs its normal storage space.

## Build and verify

1. Prepare the app's reviewed local content tree. Keep original source files, archives, credentials and generated data outside git. If using an already-built local research tree, run `python3 tools/research_packets.py migrate public/research`, then `python3 tools/research_packets.py verify public/research`. For fresh builds the importer already excludes the copied IslamQA.info corpus.
2. Run `npm ci`, `npm test`, `npm run build` and `npx cap sync android`. A clean checkout needs separately prepared library assets, as documented in the repository README.
3. From `android/`, run `./gradlew -PnibrasPlayDelivery=true :app:verifyPlayBundle` with Android SDK 36 and a full JDK 21. Run `node library-downloads-smoke.mjs` for the browser test of the download UI (uses Playwright Chromium), then run `node play-search-smoke.mjs` against the staged assets to exercise starter search, pack arrival and pack loss. The check verifies the layout and bytes of all staged files and fails if the uncompressed base module reaches 500,000,000 bytes. The AAB contains the base plus all packs. Google Play reports the actual device download size.
4. Before copying an AAB to Play, configure Play signing outside the repository and increase the version code if the existing code has already been used.

## Before a public rollout

Use a Play internal-test install on a phone for the delivery and update checks (ordinary sideloading does not exercise Play's delivery). Start without the packs and verify the base still works; complete the asset download, switch to airplane mode, then open a printed Urdu Quran page, a book and a hybrid-search result. Restart the app, verify the same assets still open, and test interrupted Wi-Fi, retry, update with a saved bookmark, and storage recovery. In Fatwas, verify the IslamQA.info link opens the original site and that this source has no copied entries in local results. Do not treat a successful AAB build or simulator test as proof of Play delivery.

### Check retry and recovery on a phone

- On a Play-installed build, watch a fresh download move from queued to downloading to ready. The app should offer Retry if a pack has reported no progress for a minute; retry must keep already-installed packs.
- Turn off Wi-Fi during a large download. If Play pauses it, the app should show Waiting for Wi-Fi. Decline the Play confirmation, reconnect to Wi-Fi, and verify the download can continue. No mobile download should be approved by the app.
- Open **Library downloads** and verify that an individual failed pack can be retried while another is downloading. If Play reports a storage or connection error, the message should tell the tester what to check.
