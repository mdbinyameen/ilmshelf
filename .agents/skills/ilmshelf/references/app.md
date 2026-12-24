# Phone app and content

React, Vite and Capacitor. main.jsx owns navigation and the daily deck. Look in profiles.js for scoped settings, feed.js and scenes.js for cards, wide.css for foldable overrides. Feed choices belong on Today. Fatwas have their own tab. Books, Saved, Explore, Profiles and Watch live in the drawer.

Prayer.jsx opens Times, Qibla, Count in that order. Books.jsx and page-turn.js handle RTL two-page Quran spreads and single-column digital tafsir. Test narrow phones and unfolded screens around 760 px in both themes.

VerseStudy.jsx uses public/study packets from tools/quran_study.py. Tanzil supplies the Arabic text and QuranEnc supplies the meanings. Preserve their attribution, version and update requirements. Ayah 32:3 falls back to plain Arabic because of malformed source markup.

Hadith.jsx and Learning.jsx handle editions. Sahih Muslim's English edition has 7,458 entries with independent numbering. Keep the Urdu edition and labelled summaries distinct. Never align by a guessed numerical offset. tools/muslim_english.py builds the separate database. tools/hadith_shelf.py generates additional classics. Check source numbers against SQLite row IDs.

Search uses search-worker.js, hybrid-search.js and research-worker.js. Large data under library/ and parts of public/ are ignored. Check tools/prepare.mjs before trying to regenerate assets.

Use npm test and the relevant layout-smoke.mjs, prayer-smoke.mjs, learning-smoke.mjs or hybrid-smoke.mjs with node after npm run build.
