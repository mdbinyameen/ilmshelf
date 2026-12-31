---
name: ilmshelf
description: Develop, debug, test or release IlmShelf, the offline Islamic library for Android, Android XR, iOS, Wear OS and watchOS. Use for any work in this repository.
---

# IlmShelf

Work from the repository root. Start with `git status -sb` and `git log -3 --oneline`, and keep any unfinished work you find. The code is the authority. If a document disagrees with it, fix the document.

Read only what the task needs:

- [State](references/state.md): what is unverified or unfinished
- [App](references/app.md): traps in the phone app, search and content
- [Watch](references/watch.md): traps in the counter and sync
- [Builds](references/builds.md): building, testing and releasing

The user guides are in `README.md`, `watch/README.md` and `docs/`. Do not repeat them here.

## The family

IlmShelf, IlmMaktab (children and teachers) and IlmFiqh (finds hadith and fatwas) are three repositories of one maker, BM Tech Studios. They share one look, and `Wheel.jsx` is the same in all three. Pull requests may be stacked: check `gh pr list` before you branch.

## Rules

- **Authenticity first.** One wrong religious text costs all three apps their credibility. Never rewrite a translation or guess a translator's name. Hide doubtful text and say so.
- When what the app keeps or sends changes, change `public/privacy.html`, `README.md` and `SECURITY.md` together.
- Use `Wheel.jsx` for a list of choices, never a plain `<select>`, and `haptics.js` for touch feedback.
- Publish, push to `main`, or upload to Google Play only when the user asks for that release. An earlier request does not cover a later one.
- Never create, change or print credentials.
- Add only digital editions that may be republished, and record the source in `docs/content-sources.md`.
- Treat religious content with care. Quote it with its source, do not generate it, and say when no scholar has reviewed it.
- Say whether a result came from a simulation, an emulator or a real device.
- Do not print generated libraries or full build logs. Search them.
- After meaningful work, update `references/state.md`. Remove what is no longer true.
