# Development

IlmShelf is a React and Vite app packaged with Capacitor for Android and iOS. The Wear OS app is Java and the Apple Watch app is Swift. The app ID is `app.nur.daily`.

Some folders, storage keys and build options still use the old names `nur` and `nibras`. Keep them. Renaming them would break updates, saved data or watch pairing.

## Requirements

- Node 22.12 or later
- For Android: JDK 21 and Android SDK 37
- For iOS and Apple Watch: a Mac with Xcode
- For the library: Python 3.11 or later, `curl`, `uv` and about 2 GB of free space

## Build the library

`npm run build` stops if the library is missing. Generate it once:

```sh
npm ci
npm run library
```

This downloads the sources into `library/`, builds the databases and writes the app files under `public/`. Both are ignored by Git. Later runs reuse verified downloads.

The search index in `public/hybrid` must match the books. `npm run library` builds it last. If you change a text or the catalog, rebuild it with `npm run shelf`. The index holds no text of its own: it stores where each passage starts, so an index that does not match the books shows the wrong words.

`npm run dev` starts the app in a browser. It also needs the library. `npx vite build` skips that check, but the result has no books.

## Build the apps

Run `npm run sync` after changing web code or data. It builds the web app and copies it into both native projects.

```sh
export JAVA_HOME=/path/to/jdk-21
export ANDROID_HOME="$HOME/Library/Android/sdk"
npm run sync
cd android
./gradlew :app:assembleDebug :wear:assembleDebug :wear:lintDebug
```

| App | Output |
| --- | --- |
| Phone and XR | `android/app/build/outputs/apk/debug/app-debug.apk` |
| Wear OS | `android/wear/build/outputs/apk/debug/wear-debug.apk` |

Install with `adb -s SERIAL install -r FILE`. Sign both with the same key or they will not pair.

GitHub releases use `:app:assembleRelease :wear:assembleRelease`, signed with the same local key. Motion trace recording on the watch needs the debug build.

`tools/local-verify.sh` tests, builds and installs on every connected device. It expects a JDK in `.tools/amazon-corretto-21.jdk`. It sends the watch APK only to `emulator-5556` and the phone APK to everything else, so check `adb devices` first.

Usage counts need a Firebase project. Put its `google-services.json` in `android/app/`. Git ignores the file. A build without it has no usage counts and does not ask about them, so release builds must be made where the file is. `usage.js` lists everything IlmShelf sends: an event such as `open_quran`, and the user properties `translation` and `second_translation`. Add both properties under **Custom definitions** in Google Analytics to see them in reports.

For iPhone, run `npx cap open ios` and choose the **App** scheme. It includes the Apple Watch app and the widget. For the watch alone, use the **NibrasWatch** scheme in `watch/NibrasWatch.xcodeproj`. Do not force the iPhone SDK on the watch target. Device builds need your signing team on every target and the App Group `group.app.nur.daily` on App and PrayerWidget.

For Meta Quest, run `./gradlew :app:assembleDebug -PilmshelfQuest=true` in `android`. It needs Horizon OS based on Android 12L or later and leaves out the Wear OS link. The phone build does not change.

For Apple Vision Pro, install [XcodeGen](https://github.com/yonaskolb/XcodeGen), run `npm run build && npx cap sync ios && python3 vision/prepare.py`, then open `vision/IlmShelfVision.xcodeproj`. Neither headset app has been tried on a real headset yet.

## Tests

| Command | Checks | Needs library |
| --- | --- | --- |
| `npm run test:core` | Logic, without library content | No |
| `npm test` | Logic and generated content | Yes |
| `python3 -m unittest discover -s tools -p '*_test.py'` | Release and library tools | No |
| `python3 tools/public_release_audit.py` | Permissions, privacy text and leaked secrets | No |

Browser checks use Playwright. Install it once with `npx playwright install chromium`. Build the app, then run them all with `npm run test:pages`, or the ones you need with `node`:

| File | Covers |
| --- | --- |
| `smoke.mjs` | Main screens |
| `layout-smoke.mjs` | Narrow, wide and folding layouts |
| `quran-smoke.mjs` | Quran reader and word study |
| `paper-smoke.mjs` | Paper reader, Bring your own books and Find books, with a simulated Android phone |
| `pdf-search-smoke.mjs` | Reading the words of PDFs and finding them in Smart search |
| `course-smoke.mjs` | Arabic course and timelines |
| `learning-smoke.mjs` | Hadith, duas and book browsing |
| `hybrid-smoke.mjs` | Book search |
| `prayer-smoke.mjs`, `prayer-reliability-smoke.mjs` | Prayer screens and counting |
| `usage-smoke.mjs` | The anonymous usage choice, on unless the reader says no, with a simulated Android phone |
| `haptics-smoke.mjs` | When the phone vibrates and that Off stops it, with a simulated Android phone |
| `wear-smoke.mjs` | Phone side of watch sync, with a simulated watch |
| `lens-smoke.mjs` | Quran Lens, live translation with simulated speech, duas, stories, Urdu and glass settings |
| `backup-smoke.mjs` | Automatic backup, deleting a profile, damaged data and the Watch page, with a simulated Android phone |
| `library-downloads-smoke.mjs` | Play download screen |
| `play-search-smoke.mjs` | Search with Play packs. Run `python3 tools/play_assets.py stage` first |

`AssistantServiceTest.kt` calls the Android assistant actions on a connected device with Android 16 or later: `./gradlew :app:connectedDebugAndroidTest`. On the first Android 17 emulator image, every call timed out, including those to Google's own apps. The Canary image works.

Without the library, `library-downloads-smoke.mjs`, `prayer-reliability-smoke.mjs` and `ILMSHELF_CORE_TESTS=1 node prayer-smoke.mjs` still work after `npx vite build`.

Watch replay commands are in the [watch guide](../watch/README.md#test-the-counter). All motion tests use simulated movement. They do not replace a test on a wrist.

## Automated checks

Pull requests run three workflows:

- `ci.yml` has two jobs. `core` runs the checks that need no library, the watch replay and an Android compile. `content` builds or restores the library, then runs every test and every page check.
- `main-policy.yml` confirms the change came through a pull request.
- `codeql.yml` scans Java, Kotlin, JavaScript, Python and the workflows. It does not scan Swift. GitHub's default CodeQL setup must stay off, because it blocks this one.

## Code layout

| Area | Files |
| --- | --- |
| Navigation | `main.jsx`, `AppMenu.jsx`, `GlassBar.jsx`, `glass.css`, `system-bars.js` |
| Today | `TodayIntro.jsx`, `home.css`, `feed.js`, `endless-feed.js`, `content.js`, `knowledge.js`, `scenes.js` |
| Sky, sun and moon on Today | `TodayIntro.jsx`, `Moon.jsx`, `moon.js`, `daySky` in `prayer.js` |
| Feelings on Today | `Heart.jsx`, `heart.js` |
| Quran reader | `QuranHome.jsx`, `QuranText.jsx`, `quran-marks.js`, `QuranScroll.jsx`, `QuranBook.jsx`, `VerseStudy.jsx`, `quran.css` |
| Tafsir, hadith and books | `Books.jsx`, `Hadith.jsx`, `page-turn.js` |
| Duas | `duas.js`, `dua-list.json`, `Learning.jsx` |
| Urdu and Roman Urdu | `Urdu.jsx`, `urdu-roman.js`, `public/roman-words.json` |
| Problem reports | `ProblemReport.jsx`, `problem-log.js`, `ProblemReport.java`, `Diagnostics.java` on the watch |
| Permissions and location | `Permissions.jsx`, `location.js`, `compass.js`, `LensDevices.java` |
| Back button | `back.js` |
| Smart search | `Research.jsx`, `research-worker.js`, `smart-rank.js`, `topic-guide.js`, `prayer-question.js`, `PrayerTimesNow.jsx` |
| Your own PDFs | `MyPdfs.jsx`, `my-pdfs.js`, `pdf-text.js`, `pdf-store.js`, `pdf-search.js` |
| Corrections to source texts | `tools/text-corrections.json`, `tools/corrections.py` |
| Command line and MCP server | `agent/`, `.claude-plugin/`, `packaged-file.js` |
| Phone assistant actions | `BaseAssistantService.kt`, `OpenActivity.java`, `shortcuts.xml`, `AssistantIntents.swift`, `open-request.js` |
| Book search | `hybrid-search.js`, `hybrid-format.js`, `hybrid-ranking.js`, `passage-text.js`, `search-worker.js` |
| Arabic course | `Course.jsx`, `course.js`, `QuranLearning.jsx` |
| Prophets, seerah and companions | `Stories.jsx`, `prophets.js`, `story-sources.js` |
| Quran Lens | `features/quran-ai/` (`picture.js` cleans dark pictures, `layout.js` finds the pages in it, `page.js` finds their place in the Quran and the ayah under the mark, and `recite.js` follows a recitation in Memorisation), `QuranVoice.java`, `WornMicrophone.java`, `LensDevices.java` |
| Prayer | `Prayer.jsx`, `prayer.js`, `prayer-reminders.js` |
| Profiles and storage | `profiles.js`, `preferences.js`, `app-storage.js` |
| Backup | `ProfileData.jsx`, `RestoreBackup.jsx`, `auto-backup.js`, `backup-encryption.js`, `BackupFile.java` |
| Watch sync | `watch-sync.js`, `WatchReports.jsx`, `PrayerBridge.java` |
| Android XR | `XRSpatialHost.kt`, `XRBridge.java`, `xr.js`, `xr.css` |
| Wear OS | `android/wear/src/main/java/app/nur/watch/` |
| Apple Watch | `watch/Sources/` |

Android phone sources are in `android/app/src/main/java/app/nur/daily/`.

The XR version shows the same web app in a movable panel. It starts in Home Space and can switch to Full Space. Its manifest features are optional, so the same APK installs on phones.

`npm run build` ends with `tools/packaged-books.mjs`, which removes page pictures of books that are not in the catalog, so they are never packaged.

To change how a word is spelled in Roman Urdu, edit `public/roman-words.json`. To regenerate `dua-list.json`, run `node tools/duas.mjs`.

To regenerate the card illustrations after editing `scenes.js`, run `node tools/scenes.mjs`.
