# Development state

PR #23 (Quran Lens & Live, 2026-12-24): CI APK is a compile check without the library. Open before release: matching misses standard spelling against Uthmani text (needs an imla'i match field); Android WebView lacks TextDetector and Web Speech, so scan, listen and playback need native plugins (and CAMERA/RECORD_AUDIO permissions). No device testing yet.

Words & grammar includes original word-level trees for surahs 1, 108 and 112, supported active paradigms and corpus examples. Run ./tools/release.sh --check before publication.

IlmShelf Android phone is 1.2.0 (42) at baseline d23ab4e. Core browser tests use a library-free Vite build. Run ILMSHELF_CORE_TESTS=1 node prayer-smoke.mjs for simulated verse recovery and node library-downloads-smoke.mjs for simulated Play delivery. Full library, native AAB and Play device checks remain pending. Older Nibras build results below are historical.

Galaxy Watch 7 physical testing previously missed the fourth Sujood. Wear OS now requires five calibrated poses, uses per-user heights when available, and flags incomplete rakats when a confirmed Qiyam and Ruku resynchronize tracking. Manual and trace sessions require Qiyam first. All 900 synthetic four-rakat combinations and existing replay scenarios pass. Real normal- and fast-paced four-rakat CSVs are still needed for height and dwell tuning. See [the watch guide](../../../../watch/README.md) for trace export and replay.

Wear OS includes prayer, Ayah & Hadith, and Tasbeeh tiles. Tasbeeh uses 15-count rounds and a foreground service during an active auto session. The debug recorder exports labeled raw accelerometer, gyro and linear acceleration traces through ADB. The user reported zero detected prayer and Tasbeeh events on their Galaxy Watch 7. Synthetic tests passed, but actual sensor traces and the watch’s system gesture support are still pending.

Quran pages turn by swipe or paging buttons. Words & grammar uses public/study/word-notes.bin for Urdu, grammar and linked form/root occurrences. QuranEnc supplies no separate Urdu gloss for 280 of 77,429 words. npm test and node quran-smoke.mjs passed. Android APK signature verified, physical testing pending.

Quran full page now defaults to Follow app with a separate profile setting (nur.quranPageColor). Browser checks passed for live dark/light changes, manual Paper override, folding and unfolding. Verified builds/Nibras-Quran-DarkMode.apk.

Full morphology now expands offline using the 114 regenerated study packets. Words & grammar and Tajweed links preserve the tab and exact word. npm test (15 tests) and Quran smoke checks at 360 and 768 px passed, including cross-surah Back. Verified signature and study packets in builds/Nibras-Quran-Morphology.apk. Physical testing pending.
