# Content review

This page records what a qualified person has reviewed. A computer check is not a review.

**On 29 December 2026 no scholar, Arabic teacher or native reader had reviewed anything in IlmShelf.** The app says so on the pages listed here.

## Kinds of content

| Kind | Meaning |
| --- | --- |
| Source text | The words of a named source, unchanged. [Content sources](content-sources.md) names it. The app shows the source |
| Written for IlmShelf | Our own words, or our own choice of verses and hadith |
| Made by software | Roman Urdu, search results, Quran Lens results, words read from a PDF, and calculated times |

## Written for IlmShelf

| Content | File | Reviewer needed | Status |
| --- | --- | --- | --- |
| Qaida steps | `qaida.js` | Qaida or Tajweed teacher | Not reviewed |
| Tajweed lessons | `tajweed.js` | Tajweed teacher with an ijazah | Not reviewed |
| Urdu of both | `lesson-urdu.js` | Tajweed teacher who reads Urdu | Not reviewed |
| Arabic lessons and quizzes | `course.js` | Teacher of Quranic Arabic | Not reviewed |
| Prophets and seerah | `prophets.js` | Scholar | Not reviewed |
| Companions | `story-sources.js` | Scholar | Not reviewed |
| Short facts and summaries | `knowledge.js`, `content.js` | Scholar | Not reviewed |
| Words and verses for feelings | `heart.js` | Scholar | Not reviewed |
| Search topics | `topic-guide.js` | Scholar | Not reviewed |
| Meanings of the 99 names | `names-of-allah.js` | Scholar | Not reviewed |

## Record a review

Add a row here in the same pull request. Ask the reviewer first whether their name may be public.

| Date | Content and version | Language | Source or edition checked against | Reviewer and qualification | School, if it matters | Result |
| --- | --- | --- | --- | --- | --- | --- |
| None yet | | | | | | |

Then change the status above and remove the notice from that page of the app. Any later change to the words sets the status back to **Not reviewed**.

## Rules

- New lessons, stories, duas, quizzes and picks for feelings need a review before they are released. What is listed above was released before this rule.
- Where scholars or schools differ, say so. Name the school when a statement belongs to one.
- Quote exactly, name the source, and show the grading of a hadith where the source has one.
- Never present a search result, a calculated time or a count as a ruling.

## Corrections

Readers use **Report a mistake**, or write to bmtechstudios@gmail.com. A serious mistake in a religious text is hidden first and discussed after. `tools/text-corrections.json` keeps every correction with its reason, and Git keeps its history.

### Compare every text with its source

Run `python3 tools/verify_texts.py EMPTY_FOLDER` before each release. It downloads the Quran, every translation, tafsir and word meaning again and compares them word by word with the app. Only the corrections in `tools/text-corrections.json` may differ. It does not cover hadith, and it does not show that a translation is right.

### Correct installed apps

Apps fetch a signed list of corrections about once a day from the same website as the privacy policy, and use a new list from their next start. A correction names the exact wrong words (`was`) and the right ones (`now`), so it reaches the readers, Book view and search alike. An empty `now` hides the text.

1. Check the correction against the source and the Arabic. Record it above.
2. Add it to `tools/live-corrections.json` with its reason (`why`) and raise `version`. Words shorter than 12 letters also need the file they are in (`in`, such as `/study/2.bin`).
3. Add it to `tools/text-corrections.json` or renew the source, so that the next build has it too.
4. Run `node tools/sign-corrections.mjs corrections.json`. It refuses a correction that is found nowhere or that would change the Arabic of the Quran.
5. Publish `corrections.json` on the `codex/ilmshelf-privacy-page` branch.

`node tools/sign-corrections.mjs key` makes the signing key once. Installed apps trust only that key, so keep a safe copy and never commit it. The command line and assistant tools do not fetch corrections.
